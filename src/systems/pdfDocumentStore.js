/* ======================================================
   MONTESERIN ACADEMY - PDF DOCUMENT STORE (OPCIÓN 1)
   Gestión unificada de documentos PDF con fuente única en public/assets/docs/:
   - Línea base del repositorio compilada con hash SHA-256 (virtual:repo-assets)
   - Lectura de docs_manifest.json (asignación dinámica + ?v=sha256 anti-caché)
   - Persistencia temporal de pruebas en IndexedDB (marcada como "Solo local")
   ====================================================== */

import { registryCatalog } from '../ui/registry/registryCatalog.js';
import {
    getRepoBuildTimestamp,
    getRepoAssetHashInfo,
    getRepoBaselineDocsManifest,
    resolveVersionedAssetUrl
} from './repoAssetResolver.js';

const DB_NAME = 'monteserin_pdf_store_v1';
const DB_VERSION = 1;
const STORE_PDFS = 'pdfs';
const STORE_META = 'meta';
const BINDINGS_META_KEY = 'catalogBindings';

let dbPromise = null;
let initPromise = null;

// Estado en memoria sincronizado con línea base del repo, servidor y IndexedDB
let serverManifest = getRepoBaselineDocsManifest();
let localPdfs = new Map();       // lowerFilename -> record
let localBindings = {};          // catalogId -> { filename, updatedAt }

function extractFilename(urlOrName) {
    if (!urlOrName || typeof urlOrName !== 'string') return '';
    const clean = urlOrName.split('#')[0].split('?')[0].trim();
    if (!clean || clean.startsWith('data:') || clean.startsWith('blob:')) return '';
    const parts = clean.split('/');
    const last = parts[parts.length - 1] || '';
    try {
        return decodeURIComponent(last);
    } catch {
        return last;
    }
}

export function isPdfSource(urlOrName) {
    if (!urlOrName || typeof urlOrName !== 'string') return false;
    return /\.pdf(\?.*|#.*)?$/i.test(urlOrName) || urlOrName.startsWith('data:application/pdf');
}

export function isImageDocSource(urlOrName) {
    if (!urlOrName || typeof urlOrName !== 'string') return false;
    return /\.(jpe?g|png|webp)(\?.*|#.*)?$/i.test(urlOrName) || /^data:image\/(jpeg|jpg|png|webp)/i.test(urlOrName);
}

export function inferDocMimeType(filenameOrDataUri) {
    const str = String(filenameOrDataUri || '');
    const dataMatch = str.match(/^data:([^;]+);base64,/i);
    if (dataMatch) return dataMatch[1].toLowerCase();
    const clean = str.split('#')[0].split('?')[0].toLowerCase();
    if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
    if (clean.endsWith('.png')) return 'image/png';
    if (clean.endsWith('.webp')) return 'image/webp';
    return 'application/pdf';
}

export function base64ToUint8Array(base64OrDataUri) {
    const clean = String(base64OrDataUri || '').replace(/^data:.*?;base64,/i, '').trim();
    const binary = atob(clean);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export function base64ToFileBlob(base64OrDataUri, filename = '') {
    const bytes = base64ToUint8Array(base64OrDataUri);
    const mime = inferDocMimeType(
        String(base64OrDataUri || '').startsWith('data:') ? base64OrDataUri : filename
    );
    return new Blob([bytes], { type: mime });
}

export function base64ToPdfBlob(base64OrDataUri, filename = '') {
    return base64ToFileBlob(base64OrDataUri, filename);
}

function resolveWithTimeout(promise, ms, fallbackValue = undefined) {
    let timer = null;
    return Promise.race([
        promise,
        new Promise((resolve) => {
            timer = setTimeout(() => resolve(fallbackValue), ms);
        })
    ]).finally(() => {
        if (timer) clearTimeout(timer);
    });
}

function openDatabase() {
    if (typeof indexedDB === 'undefined') {
        return Promise.resolve(null);
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve) => {
        let settled = false;
        const finish = (result, resetCache = false) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (resetCache) {
                dbPromise = null;
            }
            resolve(result);
        };

        const timer = setTimeout(() => {
            finish(null, true);
        }, 1800);

        try {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_PDFS)) {
                    db.createObjectStore(STORE_PDFS, { keyPath: 'key' });
                }
                if (!db.objectStoreNames.contains(STORE_META)) {
                    db.createObjectStore(STORE_META, { keyPath: 'key' });
                }
            };
            req.onsuccess = () => finish(req.result, false);
            req.onerror = () => finish(null, true);
            req.onblocked = () => finish(null, true);
        } catch {
            finish(null, true);
        }
    });

    return dbPromise;
}

async function loadIndexedDbState() {
    const db = await openDatabase();
    if (!db) return false;

    return new Promise((resolve) => {
        let settled = false;
        const finish = (ok) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(ok);
        };

        const timer = setTimeout(() => finish(false), 2000);

        try {
            const tx = db.transaction([STORE_PDFS, STORE_META], 'readonly');
            const pdfStore = tx.objectStore(STORE_PDFS);
            const metaStore = tx.objectStore(STORE_META);

            const pdfReq = pdfStore.getAll();
            const bindReq = metaStore.get(BINDINGS_META_KEY);

            pdfReq.onsuccess = () => {
                localPdfs.clear();
                const rows = Array.isArray(pdfReq.result) ? pdfReq.result : [];
                rows.forEach((row) => {
                    if (row && row.filename && row.base64Data) {
                        localPdfs.set(String(row.filename).toLowerCase(), row);
                    }
                });
            };
            pdfReq.onerror = () => {};

            bindReq.onsuccess = () => {
                const res = bindReq.result;
                localBindings = (res && res.bindings && typeof res.bindings === 'object') ? { ...res.bindings } : {};
            };
            bindReq.onerror = () => {};

            tx.oncomplete = () => finish(true);
            tx.onerror = () => finish(false);
            tx.onabort = () => finish(false);
        } catch {
            finish(false);
        }
    });
}

export async function refreshManifestFromServer() {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    try {
        const cacheToken = getRepoBuildTimestamp() || Date.now();
        const res = await fetch(`./assets/docs/docs_manifest.json?v=${cacheToken}`, {
            cache: 'no-store',
            signal: controller ? controller.signal : undefined
        });
        if (!res.ok) return serverManifest;
        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (!ctype.includes('application/json') && !ctype.includes('text/plain')) return serverManifest;
        const parsed = await res.json();
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            serverManifest = parsed;
        }
    } catch {
        // Mantenemos el manifiesto compilado del repositorio como respaldo
    } finally {
        if (timer) clearTimeout(timer);
    }
    return serverManifest;
}

export function setServerManifestCache(manifestObj) {
    if (manifestObj && typeof manifestObj === 'object' && !Array.isArray(manifestObj)) {
        serverManifest = { ...manifestObj };
    }
}

export function getServerManifestCache() {
    return { ...serverManifest };
}

export async function initPdfDocumentStore() {
    if (!initPromise) {
        const currentInit = Promise.all([
            loadIndexedDbState().catch(() => false),
            refreshManifestFromServer().catch(() => serverManifest)
        ]).then(([idbOk]) => Boolean(idbOk)).catch(() => false);

        initPromise = currentInit;
        const completed = await resolveWithTimeout(currentInit, 2500, null);
        if (completed !== true && initPromise === currentInit) {
            // Si expiró el timeout o IndexedDB quedó bloqueada, no envenenar futuros reintentos
            initPromise = null;
        }
        return;
    }

    await resolveWithTimeout(initPromise, 2500, null);
}

export async function saveLocalPdfOverride({
    filename,
    base64Data,
    size,
    updatedAt = Date.now(),
    missionId = 'unassigned',
    missionLabel = '',
    title = '',
    catalogId = ''
}) {
    await initPdfDocumentStore();
    if (!filename || !base64Data) return null;

    const cleanName = extractFilename(filename) || filename;
    const key = cleanName.toLowerCase();
    const fallbackMime = inferDocMimeType(cleanName);
    const normalizedDataUri = String(base64Data).startsWith('data:')
        ? String(base64Data)
        : `data:${fallbackMime};base64,${String(base64Data).replace(/^data:.*?;base64,/i, '')}`;

    const record = {
        key,
        filename: cleanName,
        base64Data: normalizedDataUri,
        size: Number(size) || base64ToUint8Array(normalizedDataUri).length,
        updatedAt: Number(updatedAt) || Date.now(),
        missionId: String(missionId || 'unassigned'),
        missionLabel: String(missionLabel || ''),
        title: String(title || ''),
        catalogId: String(catalogId || '')
    };

    localPdfs.set(key, record);

    const db = await openDatabase();
    if (db) {
        await new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_PDFS], 'readwrite');
                tx.objectStore(STORE_PDFS).put(record);
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
            } catch {
                resolve();
            }
        });
    }

    if (catalogId) {
        await setLocalCatalogBinding(catalogId, cleanName, record.updatedAt);
    }

    return record;
}

export async function updateLocalPdfMetadata(filename, { missionId, missionLabel, title, catalogId } = {}) {
    await initPdfDocumentStore();
    const cleanName = extractFilename(filename) || filename;
    const key = cleanName.toLowerCase();
    const existing = localPdfs.get(key);

    if (existing) {
        if (missionId !== undefined) existing.missionId = String(missionId || 'unassigned');
        if (missionLabel !== undefined) existing.missionLabel = String(missionLabel || '');
        if (title !== undefined) existing.title = String(title || '');
        if (catalogId !== undefined) existing.catalogId = String(catalogId || '');
        existing.updatedAt = Math.max(Number(existing.updatedAt) || 0, Date.now());

        const db = await openDatabase();
        if (db) {
            await new Promise((resolve) => {
                try {
                    const tx = db.transaction([STORE_PDFS], 'readwrite');
                    tx.objectStore(STORE_PDFS).put(existing);
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                } catch {
                    resolve();
                }
            });
        }
    }

    if (catalogId !== undefined) {
        if (catalogId) {
            await setLocalCatalogBinding(catalogId, cleanName, Date.now());
        } else {
            await clearLocalBindingForFilename(cleanName);
        }
    }
}

export async function setLocalCatalogBinding(catalogId, filename, updatedAt = Date.now()) {
    await initPdfDocumentStore();
    if (!catalogId) return;
    const cleanName = extractFilename(filename) || filename;
    const ts = Number(updatedAt) || Date.now();

    Object.keys(localBindings).forEach((cid) => {
        if (cid !== catalogId && localBindings[cid]?.filename?.toLowerCase() === cleanName.toLowerCase()) {
            localBindings[cid] = { filename: '', updatedAt: ts };
        }
    });

    localBindings[catalogId] = { filename: cleanName, updatedAt: ts };

    const db = await openDatabase();
    if (db) {
        await new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_META], 'readwrite');
                tx.objectStore(STORE_META).put({ key: BINDINGS_META_KEY, bindings: localBindings });
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
            } catch {
                resolve();
            }
        });
    }
}

export async function clearLocalBindingForFilename(filename) {
    await initPdfDocumentStore();
    const cleanLower = (extractFilename(filename) || filename || '').toLowerCase();
    if (!cleanLower) return;
    let changed = false;
    const now = Date.now();
    Object.keys(localBindings).forEach((cid) => {
        if (localBindings[cid]?.filename?.toLowerCase() === cleanLower) {
            localBindings[cid] = { filename: '', updatedAt: now };
            changed = true;
        }
    });
    if (!changed) return;

    const db = await openDatabase();
    if (db) {
        await new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_META], 'readwrite');
                tx.objectStore(STORE_META).put({ key: BINDINGS_META_KEY, bindings: localBindings });
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
            } catch {
                resolve();
            }
        });
    }
}

export async function removeLocalPdfOverride(filename) {
    await initPdfDocumentStore();
    const cleanLower = (extractFilename(filename) || filename || '').toLowerCase();
    if (!cleanLower) return;
    localPdfs.delete(cleanLower);

    const db = await openDatabase();
    if (db) {
        await new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_PDFS], 'readwrite');
                tx.objectStore(STORE_PDFS).delete(cleanLower);
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
            } catch {
                resolve();
            }
        });
    }
}

export function getLocalPdfRecord(filename) {
    const cleanLower = (extractFilename(filename) || filename || '').toLowerCase();
    return cleanLower ? (localPdfs.get(cleanLower) || null) : null;
}

export function getAllLocalPdfRecords() {
    return Array.from(localPdfs.values());
}

export function getLocalCatalogBindings() {
    return { ...localBindings };
}

export function getPdfCatalogSlots() {
    const slots = [];
    Object.entries(registryCatalog || {}).forEach(([catalogId, entry]) => {
        if (!entry || entry.type !== 'document' || catalogId === 'aspirantCard') return;
        const looksLikeManagedDoc =
            isPdfSource(entry.documentImage) ||
            isImageDocSource(entry.documentImage) ||
            /\.(pdf|jpe?g|png|webp)$/i.test(String(entry.downloadFilename || ''));
        if (!looksLikeManagedDoc) return;
        slots.push({
            catalogId,
            title: entry.title || catalogId,
            defaultFilename: extractFilename(entry.documentImage || ''),
            downloadFilename: entry.downloadFilename || ''
        });
    });
    return slots;
}

/**
 * Resuelve qué nombre de archivo PDF le corresponde actualmente a un slot del catálogo,
 * comparando enlaces locales válidos (IndexedDB), docs_manifest.json y registryCatalog.js.
 */
export function resolveFilenameForCatalogId(catalogId) {
    if (!catalogId) return '';

    const localBind = localBindings[catalogId];
    let manifestMatch = null;

    for (const [fname, meta] of Object.entries(serverManifest || {})) {
        if (meta && meta.catalogId === catalogId) {
            const ts = Number(meta.updatedAt) || 0;
            if (!manifestMatch || ts > manifestMatch.updatedAt) {
                manifestMatch = { filename: fname, updatedAt: ts };
            }
        }
    }

    const localTs = Number(localBind?.updatedAt) || 0;
    const manifestTs = Number(manifestMatch?.updatedAt) || 0;
    const buildTs = getRepoBuildTimestamp();
    const effectiveManifestTs = Math.max(manifestTs, buildTs);

    if (localBind && localTs > effectiveManifestTs) {
        if (localBind.filename) {
            const localRec = getLocalPdfRecord(localBind.filename);
            const hasActiveLocalBytes = Boolean(localRec && localRec.base64Data && Number(localRec.updatedAt) > buildTs + 1500);
            const existsInRepo = Boolean(
                serverManifest[localBind.filename] ||
                getRepoAssetHashInfo(`assets/docs/${localBind.filename}`) ||
                hasActiveLocalBytes
            );
            if (existsInRepo) {
                return localBind.filename;
            }
        }
    }
    if (manifestMatch && manifestMatch.filename) {
        return manifestMatch.filename;
    }

    const entry = registryCatalog?.[catalogId];
    return extractFilename(entry?.documentImage || '');
}

/**
 * Indica qué filename está consolidado en la línea base compilada del repositorio para un catalogId.
 */
export function resolveBaselineFilenameForCatalogId(catalogId) {
    if (!catalogId) return '';
    const baselineManifest = getRepoBaselineDocsManifest();
    let best = null;
    for (const [fname, meta] of Object.entries(baselineManifest)) {
        if (meta && meta.catalogId === catalogId) {
            const ts = Number(meta.updatedAt) || 0;
            if (!best || ts > best.updatedAt) {
                best = { filename: fname, updatedAt: ts };
            }
        }
    }
    if (best?.filename) return best.filename;
    const entry = registryCatalog?.[catalogId];
    return extractFilename(entry?.documentImage || '');
}

/**
 * Devuelve un mapa filenameLower -> { catalogId, title, isExplicit, inRepoBaseline } para F9.
 */
export function getActivePdfCatalogLinkMap() {
    const map = new Map();
    const slots = getPdfCatalogSlots();

    slots.forEach((slot) => {
        const activeFname = resolveFilenameForCatalogId(slot.catalogId);
        if (!activeFname) return;
        const baselineFname = resolveBaselineFilenameForCatalogId(slot.catalogId);
        const baselineManifest = getRepoBaselineDocsManifest();
        const isExplicit = Boolean(
            (localBindings[slot.catalogId]?.filename) ||
            Object.values(serverManifest || {}).some((m) => m?.catalogId === slot.catalogId)
        );
        const inRepoBaseline = Boolean(
            baselineFname &&
            baselineFname.toLowerCase() === activeFname.toLowerCase() &&
            (
                baselineManifest[activeFname]?.catalogId === slot.catalogId ||
                slot.defaultFilename.toLowerCase() === activeFname.toLowerCase()
            )
        );
        map.set(activeFname.toLowerCase(), {
            catalogId: slot.catalogId,
            title: slot.title,
            downloadFilename: slot.downloadFilename || activeFname,
            isExplicit,
            inRepoBaseline
        });
    });

    return map;
}

/**
 * Indica si existe una copia local en IndexedDB más reciente que el archivo del proyecto/servidor.
 */
export function isLocalOverrideNewerThanServer(filename, serverDocMeta = null) {
    const localRec = getLocalPdfRecord(filename);
    if (!localRec) return false;
    if (!serverDocMeta) return true;
    const manifestEntry = serverManifest[localRec.filename] || serverManifest[filename] || null;
    const serverTs = Math.max(
        Number(manifestEntry?.updatedAt) || 0,
        Number(serverDocMeta?.manifestUpdatedAt) || 0,
        getRepoBuildTimestamp()
    );
    return Number(localRec.updatedAt) > serverTs + 1500;
}

/**
 * Resuelve la fuente final de un documento para abrirlo o descargarlo.
 * Usa ?v=<sha256> automático para evitar caché vieja en GitHub Pages.
 */
export async function resolveDocumentAsset({ catalogId = '', defaultSrc = '', downloadFilename = '' } = {}) {
    await initPdfDocumentStore();

    const srcStr = String(defaultSrc || '');
    const slotDefaultSrc = catalogId && registryCatalog?.[catalogId]?.documentImage
        ? registryCatalog[catalogId].documentImage
        : srcStr;
    const effectiveDefault = srcStr || slotDefaultSrc;

    const isDocsFolderAsset = /(?:^|\/)assets\/docs\//i.test(effectiveDefault);
    const isManagedSlot = Boolean(catalogId && getPdfCatalogSlots().some((s) => s.catalogId === catalogId));

    if (!isPdfSource(effectiveDefault) && !isImageDocSource(effectiveDefault) && !isDocsFolderAsset && !isManagedSlot) {
        const versionedStatic = resolveVersionedAssetUrl(effectiveDefault);
        return {
            isPdf: false,
            isImage: false,
            url: versionedStatic || effectiveDefault,
            filename: extractFilename(effectiveDefault),
            downloadFilename: downloadFilename || extractFilename(effectiveDefault) || 'documento',
            sourceType: 'static'
        };
    }

    const boundFilename = catalogId ? resolveFilenameForCatalogId(catalogId) : '';
    const targetFilename = boundFilename || extractFilename(effectiveDefault);
    const targetIsPdf = isPdfSource(targetFilename || effectiveDefault);
    const targetIsImage = !targetIsPdf && isImageDocSource(targetFilename || effectiveDefault);

    const localRec = getLocalPdfRecord(targetFilename);
    const manifestEntry = serverManifest[targetFilename] || null;
    const repoHashInfo = getRepoAssetHashInfo(`assets/docs/${targetFilename}`);
    const serverTs = Math.max(Number(manifestEntry?.updatedAt) || 0, getRepoBuildTimestamp());
    const localTs = Number(localRec?.updatedAt) || 0;
    const useLocalBytes = Boolean(localRec && localRec.base64Data && localTs > serverTs + 1500);

    const hashOrTs = manifestEntry?.sha256 || repoHashInfo?.hash || Math.max(localTs, serverTs, 1);
    const cleanUrl = targetFilename
        ? (isDocsFolderAsset || isManagedSlot || targetIsPdf || targetIsImage
            ? resolveVersionedAssetUrl(`assets/docs/${targetFilename}`, hashOrTs)
            : resolveVersionedAssetUrl(effectiveDefault, hashOrTs))
        : effectiveDefault;

    const finalDownloadName = downloadFilename || targetFilename || (targetIsImage ? 'documento.jpg' : 'documento.pdf');

    return {
        isPdf: targetIsPdf,
        isImage: targetIsImage,
        filename: targetFilename,
        url: cleanUrl,
        localBase64: useLocalBytes ? localRec.base64Data : null,
        downloadFilename: finalDownloadName,
        updatedAt: Math.max(localTs, serverTs, 1),
        hash: repoHashInfo?.hash || manifestEntry?.sha256 || '',
        sourceType: useLocalBytes ? 'indexeddb' : 'repo'
    };
}

/**
 * Descarga el documento resuelto (usando copia local IndexedDB si hay prueba reciente, o archivo versionado del repo).
 */
export async function triggerResolvedDocumentDownload({ catalogId = '', defaultSrc = '', downloadFilename = '' } = {}) {
    const resolved = await resolveDocumentAsset({ catalogId, defaultSrc, downloadFilename });
    const finalName = resolved.downloadFilename || resolved.filename || 'documento.pdf';

    if (!resolved.isPdf && !resolved.localBase64) {
        try {
            const res = await fetch(resolved.url, { cache: 'no-cache' });
            if (res.ok) {
                const blob = await res.blob();
                if (blob && blob.size > 0) {
                    const blobUrl = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = blobUrl;
                    link.download = finalName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
                    return;
                }
            }
        } catch {
            // Fallback directo al enlace
        }
        const link = document.createElement('a');
        link.href = resolved.url;
        link.download = finalName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
    }

    let blob = null;

    if (resolved.localBase64) {
        blob = base64ToFileBlob(resolved.localBase64, finalName);
    } else {
        try {
            const res = await fetch(resolved.url, { cache: 'no-cache' });
            const ctype = (res.headers.get('content-type') || '').toLowerCase();
            if (res.ok && !ctype.includes('text/html')) {
                const buf = await res.arrayBuffer();
                if (buf && buf.byteLength > 0) {
                    blob = new Blob([buf], { type: inferDocMimeType(finalName) });
                }
            }
        } catch {
            // Fallback directo al enlace
        }
    }

    if (!blob) {
        const link = document.createElement('a');
        link.href = resolved.url;
        link.download = finalName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
    }

    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = finalName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
}

/**
 * Construye el paquete limpio listo para fijar en public/assets/docs/ (Opción 1):
 * - docs_manifest.json actualizado
 * - lista de archivos PDF nuevos/modificados respecto al snapshot del repositorio
 * - texto listo para pedirle al agente en AI Studio que consolide los cambios
 */
export async function buildExportableDocsPackage(serverDocsList = []) {
    await initPdfDocumentStore();
    const now = Date.now();
    const mergedManifest = { ...(serverManifest || {}) };
    const filesToExportMap = new Map();

    // 1. Consolidar estado actual del disco del servidor
    (serverDocsList || []).forEach((doc) => {
        if (!doc || !doc.filename) return;
        const prev = mergedManifest[doc.filename] || {};
        mergedManifest[doc.filename] = {
            missionId: doc.missionId || prev.missionId || 'unassigned',
            missionLabel: doc.missionLabel || prev.missionLabel || 'Sin misión asignada',
            title: doc.title ?? prev.title ?? '',
            ...(doc.catalogId || prev.catalogId ? { catalogId: doc.catalogId || prev.catalogId } : {}),
            updatedAt: Number(doc.manifestUpdatedAt || prev.updatedAt || now)
        };

        // Si fue subido o modificado en runtime respecto al baseline del repo, marcar para exportar
        if (!doc.localOnly && (!doc.inRepoBaseline || !doc.matchesRepoHash)) {
            filesToExportMap.set(doc.filename.toLowerCase(), {
                filename: doc.filename,
                size: Number(doc.size || 0),
                base64Data: doc.localBase64 || null,
                url: doc.url,
                reason: !doc.inRepoBaseline ? 'Nuevo en disco (falta en snapshot)' : 'Modificado en disco'
            });
        }
    });

    // 2. Superponer archivos locales en IndexedDB
    localPdfs.forEach((rec) => {
        const prev = mergedManifest[rec.filename] || {};
        const prevTs = Number(prev.updatedAt) || 0;
        const recTs = Number(rec.updatedAt) || now;
        if (recTs >= prevTs) {
            mergedManifest[rec.filename] = {
                missionId: rec.missionId || prev.missionId || 'unassigned',
                missionLabel: rec.missionLabel || prev.missionLabel || 'Sin misión asignada',
                title: rec.title || prev.title || '',
                ...(rec.catalogId || prev.catalogId ? { catalogId: rec.catalogId || prev.catalogId } : {}),
                updatedAt: recTs
            };

            const size = Number(rec.size) || base64ToUint8Array(rec.base64Data).length;
            filesToExportMap.set(rec.filename.toLowerCase(), {
                filename: rec.filename,
                size,
                base64Data: rec.base64Data,
                url: `./assets/docs/${encodeURIComponent(rec.filename)}`,
                reason: 'Copia en navegador (IndexedDB)'
            });
        }
    });

    // 3. Aplicar enlaces de catálogo más recientes de IndexedDB
    Object.entries(localBindings || {}).forEach(([cid, bind]) => {
        if (!bind) return;
        const bindTs = Number(bind.updatedAt) || 0;
        Object.keys(mergedManifest).forEach((fname) => {
            if (mergedManifest[fname]?.catalogId === cid && fname.toLowerCase() !== String(bind.filename || '').toLowerCase()) {
                if ((Number(mergedManifest[fname].updatedAt) || 0) <= bindTs) {
                    delete mergedManifest[fname].catalogId;
                }
            }
        });
        if (bind.filename && mergedManifest[bind.filename]) {
            if ((Number(mergedManifest[bind.filename].updatedAt) || 0) <= bindTs) {
                mergedManifest[bind.filename].catalogId = cid;
                mergedManifest[bind.filename].updatedAt = bindTs;
            }
        }
    });

    // Eliminar metadatos de sha256/size generados en build del JSON editable
    const cleanManifest = {};
    Object.entries(mergedManifest).forEach(([fname, entry]) => {
        if (!entry || typeof entry !== 'object') return;
        cleanManifest[fname] = {
            missionId: entry.missionId || 'unassigned',
            missionLabel: entry.missionLabel || 'Sin misión asignada',
            title: entry.title || '',
            ...(entry.catalogId ? { catalogId: entry.catalogId } : {}),
            updatedAt: Number(entry.updatedAt || now)
        };
    });

    const manifestJson = JSON.stringify(cleanManifest, null, 2) + '\n';
    const localOnlyFiles = Array.from(filesToExportMap.values());

    const activeLinksSummary = Object.entries(cleanManifest)
        .filter(([, e]) => Boolean(e.catalogId))
        .map(([fname, e]) => `${e.catalogId} -> ${fname}`)
        .join(', ');

    const aiStudioPrompt = activeLinksSummary
        ? `Fija en el repositorio public/assets/docs/ el docs_manifest.json y los enlaces actuales (${activeLinksSummary}) antes del commit a GitHub.`
        : `Fija en el repositorio public/assets/docs/ los PDFs y el docs_manifest.json actuales antes del commit a GitHub.`;

    return {
        manifestJson,
        localOnlyFiles,
        aiStudioPrompt,
        updatedAt: now
    };
}

/**
 * Sincroniza hacia el servidor Vite local (public/assets/docs/) cualquier PDF o enlace
 * pendiente guardado en IndexedDB cuando el servidor /api/upload-pdf está disponible.
 */
export async function syncPendingDocsToDevServer() {
    await initPdfDocumentStore();
    try {
        const listRes = await fetch(`/api/upload-pdf?v=${Date.now()}`, { cache: 'no-store' });
        const listType = (listRes.headers.get('content-type') || '').toLowerCase();
        if (!listRes.ok || !listType.includes('application/json')) {
            return { available: false, uploadedCount: 0, patchedCount: 0 };
        }
        const listData = await listRes.json();
        const serverDocs = Array.isArray(listData?.docs) ? listData.docs : [];
        if (listData?.manifest) setServerManifestCache(listData.manifest);
        const serverMap = new Map(serverDocs.map((d) => [String(d.filename || '').toLowerCase(), d]));

        let uploadedCount = 0;
        let patchedCount = 0;

        for (const rec of localPdfs.values()) {
            const lower = String(rec.filename || '').toLowerCase();
            const existing = serverMap.get(lower);
            const serverTs = Math.max(Number(existing?.updatedAt) || 0, Number(existing?.manifestUpdatedAt) || 0);
            if (!existing || (Number(rec.updatedAt) || 0) > serverTs) {
                const upRes = await fetch('/api/upload-pdf', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        filename: rec.filename,
                        base64Data: rec.base64Data,
                        overwrite: true,
                        missionId: rec.missionId || existing?.missionId || 'unassigned',
                        missionLabel: rec.missionLabel || existing?.missionLabel || 'Sin misión asignada',
                        title: rec.title || existing?.title || '',
                        catalogId: rec.catalogId || existing?.catalogId || ''
                    })
                });
                if (upRes.ok) {
                    const upData = await upRes.json().catch(() => ({}));
                    uploadedCount++;
                    serverMap.set(lower, {
                        filename: upData.filename || rec.filename,
                        updatedAt: upData.updatedAt || Date.now(),
                        manifestUpdatedAt: upData.updatedAt || Date.now(),
                        catalogId: upData.catalogId || rec.catalogId || ''
                    });
                }
            }
        }

        // Aplicar bindings locales más recientes
        const currentManifest = listData?.manifest && typeof listData.manifest === 'object'
            ? { ...listData.manifest }
            : { ...serverManifest };
        for (const [cid, bind] of Object.entries(localBindings || {})) {
            if (!bind || !bind.filename) continue;
            const fname = bind.filename;
            const serverDoc = serverMap.get(fname.toLowerCase());
            if (!serverDoc) continue;
            const currentEntry = currentManifest[serverDoc.filename];
            const serverBindTs = Number(currentEntry?.updatedAt) || 0;
            if ((Number(bind.updatedAt) || 0) > serverBindTs && currentEntry?.catalogId !== cid) {
                const patchRes = await fetch('/api/upload-pdf', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        filename: serverDoc.filename,
                        catalogId: cid
                    })
                });
                if (patchRes.ok) {
                    const patchData = await patchRes.json().catch(() => ({}));
                    if (patchData?.manifest) {
                        setServerManifestCache(patchData.manifest);
                    }
                    patchedCount++;
                }
            }
        }

        return { available: true, uploadedCount, patchedCount };
    } catch {
        return { available: false, uploadedCount: 0, patchedCount: 0 };
    }
}


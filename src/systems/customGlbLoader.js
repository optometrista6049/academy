import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { resolveVersionedAssetUrl } from './repoAssetResolver.js';
import { isLocalEditorRuntime, isViteDevServerRuntime } from '../config/devConfig.js';

const GLB_DB_NAME = 'MonteserinCustomModelsDB';
const GLB_STORE_NAME = 'glb_models';

function readGlbFromIndexedDb(key) {
    if (!key || typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
        try {
            const req = indexedDB.open(GLB_DB_NAME, 1);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(GLB_STORE_NAME)) {
                    db.createObjectStore(GLB_STORE_NAME, { keyPath: 'key' });
                }
            };
            req.onsuccess = () => {
                try {
                    const db = req.result;
                    const tx = db.transaction(GLB_STORE_NAME, 'readonly');
                    const store = tx.objectStore(GLB_STORE_NAME);
                    const getReq = store.get(key);
                    getReq.onsuccess = () => resolve(getReq.result?.data || null);
                    getReq.onerror = () => resolve(null);
                } catch (_) {
                    resolve(null);
                }
            };
            req.onerror = () => resolve(null);
        } catch (_) {
            resolve(null);
        }
    });
}

function getBasePath(url) {
    const clean = String(url || '').split('?')[0].split('#')[0];
    const idx = clean.lastIndexOf('/');
    return idx >= 0 ? clean.slice(0, idx + 1) : './';
}

function isDirectUrl(raw) {
    return /^(https?:|data:|blob:)/i.test(String(raw || '').trim());
}

/**
 * Carga un modelo .glb / .gltf validando que la respuesta HTTP sea binaria real
 * (detecta páginas 404/HTML en GitHub Pages) y registra diagnóstico claro en consola.
 * En entorno de desarrollo local, ofrece rescate desde IndexedDB si aún no está en disco.
 */
export async function loadCustomGlbAsset(rawPath, options = {}) {
    const cleanPath = String(rawPath || '').trim();
    if (!cleanPath) {
        throw new Error('Ruta de modelo vacía');
    }

    const loader = new GLTFLoader();

    if (/^(data:|blob:)/i.test(cleanPath)) {
        return new Promise((resolve, reject) => {
            loader.load(cleanPath, resolve, undefined, reject);
        });
    }

    const url = isDirectUrl(cleanPath)
        ? cleanPath
        : (resolveVersionedAssetUrl(cleanPath) || cleanPath);

    try {
        const res = await fetch(url, {
            cache: isLocalEditorRuntime() ? 'no-cache' : 'default'
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status} (${res.statusText || 'Error'}) al pedir ${url}`);
        }

        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (ctype.includes('text/html')) {
            throw new Error(`El servidor devolvió HTML en lugar de modelo 3D (${url})`);
        }

        const buffer = await res.arrayBuffer();
        if (!buffer || buffer.byteLength < 12) {
            throw new Error(`Archivo vacío o truncado (${buffer?.byteLength || 0} bytes) en ${url}`);
        }

        const lowerPath = cleanPath.split('?')[0].toLowerCase();
        if (lowerPath.endsWith('.glb')) {
            const header = new Uint8Array(buffer, 0, 4);
            const isGlbMagic =
                header[0] === 0x67 && // 'g'
                header[1] === 0x6c && // 'l'
                header[2] === 0x54 && // 'T'
                header[3] === 0x46;   // 'F'
            if (!isGlbMagic) {
                throw new Error(`El recurso descargado no es un binario .glb válido (${buffer.byteLength} bytes) en ${url}`);
            }
        }

        return await new Promise((resolve, reject) => {
            loader.parse(buffer, getBasePath(url), resolve, reject);
        });
    } catch (err) {
        const filename = (cleanPath.split('/').pop() || '').split('?')[0];
        const reason = err?.message || String(err);

        // En desarrollo local únicamente, intentar rescate desde IndexedDB avisando que falta en disco
        if (options.allowLocalCacheRescue !== false && isLocalEditorRuntime() && filename) {
            const normUrl = `./assets/models/custom/${filename}`;
            const cachedData =
                (await readGlbFromIndexedDb(normUrl)) ||
                (await readGlbFromIndexedDb(cleanPath)) ||
                (await readGlbFromIndexedDb(filename));

            if (cachedData) {
                console.warn(
                    `[CustomGlbLoader] ⚠️ "${filename}" falló en servidor (${reason}). Rescatando copia local de IndexedDB; si no se guarda en public/assets/models/custom/ no viajará al hacer Push a GitHub.`
                );
                if (isViteDevServerRuntime()) {
                    fetch('/api/upload-custom-model', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ filename, base64Data: cachedData })
                    }).catch(() => {});
                }
                return await new Promise((resolve, reject) => {
                    loader.load(cachedData, resolve, undefined, reject);
                });
            }
        }

        console.warn(`[CustomGlbLoader] No se pudo cargar "${cleanPath}" (${url}): ${reason}`);
        throw err;
    }
}

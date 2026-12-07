/* ======================================================
   MONTESERIN ACADEMY - GITHUB DIRECT PUBLISHER (OPCIÓN 1)
   Publicación directa y atómica a GitHub usando Git Data API
   con Fine-Grained Personal Access Token guardado SOLO en
   localStorage del navegador del usuario (nunca en código).
   ====================================================== */

import {
    resolveVersionedAssetUrl,
    getRepoAssetHashInfo
} from './repoAssetResolver.js';
import {
    base64ToUint8Array,
    buildExportableDocsPackage
} from './pdfDocumentStore.js';
import { getGlbFromLocalCache } from './worldObjectsManager.js';
import { isViteDevServerRuntime } from '../config/devConfig.js';

const GITHUB_CONFIG_STORAGE_KEY = 'monteserin_github_sync_cfg_v1';
const GITHUB_API_BASE = 'https://api.github.com';

const LOGO_REPO_FILES = [
    { localPath: 'assets/ui/monteserin_academy_logo_clean.png', repoPath: 'public/assets/ui/monteserin_academy_logo_clean.png', primary: true },
    { localPath: 'assets/ui/monteserin_academy_logo.png', repoPath: 'public/assets/ui/monteserin_academy_logo.png', primary: false },
    { localPath: 'assets/ui/monteserin_academy_logo_trans.png', repoPath: 'public/assets/ui/monteserin_academy_logo_trans.png', primary: false },
    { localPath: 'assets/ui/monteserin_official_logo.png', repoPath: 'public/assets/ui/monteserin_official_logo.png', primary: false },
    { localPath: 'assets/ui/monteserin_academy_logo_raw.png', repoPath: 'public/assets/ui/monteserin_academy_logo_raw.png', primary: false }
];

const CARNET_REPO_FILES = [
    { localPath: 'assets/ui/ASPIRANTE.jpg', repoPath: 'public/assets/ui/ASPIRANTE.jpg', primary: true },
    { localPath: 'assets/carnet/carnet_oficial.jpg', repoPath: 'public/assets/carnet/carnet_oficial.jpg', primary: false }
];

export function inferOwnerRepoFromLocation() {
    if (typeof window === 'undefined' || !window.location) return '';
    const host = String(window.location.hostname || '').toLowerCase();
    if (!host.endsWith('.github.io')) return '';
    const owner = host.slice(0, -'.github.io'.length).trim();
    const pathParts = String(window.location.pathname || '')
        .split('/')
        .map((p) => p.trim())
        .filter(Boolean);
    const repo = pathParts[0] || '';
    if (owner && repo) {
        return `${owner}/${repo}`;
    }
    return '';
}

export function parseOwnerRepo(raw) {
    const val = String(raw || '').trim();
    if (!val) return null;

    // Formato URL GitHub Pages: https://usuario.github.io/repo/...
    const pagesMatch = val.match(/^https?:\/\/([a-zA-Z0-9-]+)\.github\.io\/([^/?#]+)/i);
    if (pagesMatch) {
        return {
            owner: pagesMatch[1],
            repo: pagesMatch[2].replace(/\.git$/i, ''),
            ownerRepo: `${pagesMatch[1]}/${pagesMatch[2].replace(/\.git$/i, '')}`
        };
    }

    // Formato URL GitHub: https://github.com/usuario/repo(.git)
    const webMatch = val.match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/?#\s]+)/i);
    if (webMatch) {
        const cleanRepo = webMatch[2].replace(/\.git$/i, '');
        return {
            owner: webMatch[1],
            repo: cleanRepo,
            ownerRepo: `${webMatch[1]}/${cleanRepo}`
        };
    }

    // Formato SSH: git@github.com:usuario/repo.git
    const sshMatch = val.match(/^git@github\.com:([^/\s]+)\/([^\s]+)$/i);
    if (sshMatch) {
        const cleanRepo = sshMatch[2].replace(/\.git$/i, '');
        return {
            owner: sshMatch[1],
            repo: cleanRepo,
            ownerRepo: `${sshMatch[1]}/${cleanRepo}`
        };
    }

    // Formato directo: usuario/repo
    const simpleMatch = val.replace(/^\/+|\/+$/g, '').match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
    if (simpleMatch) {
        const cleanRepo = simpleMatch[2].replace(/\.git$/i, '');
        return {
            owner: simpleMatch[1],
            repo: cleanRepo,
            ownerRepo: `${simpleMatch[1]}/${cleanRepo}`
        };
    }

    return null;
}

export function getGitHubConfig() {
    const inferredRepo = inferOwnerRepoFromLocation();
    const fallback = { ownerRepo: inferredRepo, branch: 'main', token: '' };
    if (typeof localStorage === 'undefined') return fallback;
    try {
        const raw = localStorage.getItem(GITHUB_CONFIG_STORAGE_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return {
            ownerRepo: String(parsed?.ownerRepo || inferredRepo || '').trim(),
            branch: String(parsed?.branch || 'main').trim() || 'main',
            token: String(parsed?.token || '').trim()
        };
    } catch {
        return fallback;
    }
}

export function saveGitHubConfig({ ownerRepo, branch, token } = {}) {
    if (typeof localStorage === 'undefined') return;
    const prev = getGitHubConfig();
    const parsedRepo = parseOwnerRepo(ownerRepo !== undefined ? ownerRepo : prev.ownerRepo);
    const next = {
        ownerRepo: parsedRepo ? parsedRepo.ownerRepo : String(ownerRepo ?? prev.ownerRepo ?? '').trim(),
        branch: String(branch !== undefined ? branch : prev.branch).trim() || 'main',
        token: String(token !== undefined ? token : prev.token).trim()
    };
    try {
        localStorage.setItem(GITHUB_CONFIG_STORAGE_KEY, JSON.stringify(next));
    } catch {
        // Ignorar errores de cuota de almacenamiento
    }
    return next;
}

export function clearGitHubToken() {
    const prev = getGitHubConfig();
    return saveGitHubConfig({ ownerRepo: prev.ownerRepo, branch: prev.branch, token: '' });
}

export function buildGitHubUploadFolderUrl(ownerRepo, branch = 'main', subPath = 'public/assets/docs') {
    const parsed = parseOwnerRepo(ownerRepo);
    if (!parsed) return 'https://github.com';
    const cleanBranch = String(branch || 'main').trim() || 'main';
    const cleanSub = String(subPath || '').replace(/^\/+|\/+$/g, '');
    return cleanSub
        ? `https://github.com/${parsed.owner}/${parsed.repo}/upload/${encodeURIComponent(cleanBranch)}/${cleanSub}`
        : `https://github.com/${parsed.owner}/${parsed.repo}/upload/${encodeURIComponent(cleanBranch)}`;
}

export function textToUint8Array(str) {
    return new TextEncoder().encode(String(str || ''));
}

export function uint8ToBase64(uint8) {
    if (!uint8 || !uint8.length) return '';
    const CHUNK = 0x8000;
    const parts = [];
    for (let i = 0; i < uint8.length; i += CHUNK) {
        parts.push(String.fromCharCode.apply(null, uint8.subarray(i, i + CHUNK)));
    }
    return btoa(parts.join(''));
}

export async function computeGitBlobSha1(uint8) {
    const data = uint8 instanceof Uint8Array ? uint8 : new Uint8Array(uint8 || 0);
    const header = textToUint8Array(`blob ${data.byteLength}\0`);
    const combined = new Uint8Array(header.byteLength + data.byteLength);
    combined.set(header, 0);
    combined.set(data, header.byteLength);
    const digest = await crypto.subtle.digest('SHA-1', combined);
    const hexBytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < hexBytes.length; i++) {
        hex += hexBytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}

async function githubRequest(endpoint, { token = '', method = 'GET', body = null } = {}) {
    const headers = {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
    };
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    if (body !== null) {
        headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${GITHUB_API_BASE}${endpoint}`, {
        method,
        headers,
        cache: 'no-store',
        ...(body !== null ? { body: JSON.stringify(body) } : {})
    });

    const text = await res.text();
    let json = {};
    try {
        json = text ? JSON.parse(text) : {};
    } catch {
        json = {};
    }

    if (!res.ok) {
        const ghMsg = String(json?.message || `HTTP ${res.status}`);
        if (res.status === 401) {
            throw new Error('Token rechazado por GitHub (401). Verifica que el token sea válido y no haya caducado.');
        }
        if (res.status === 403) {
            throw new Error(`Permiso denegado por GitHub (403): ${ghMsg}. Asegúrate de que el token tenga "Contents: Read and write" en este repositorio.`);
        }
        if (res.status === 404) {
            throw new Error(`No encontrado en GitHub (404): verifica "usuario/repositorio", la rama o el acceso del token.`);
        }
        throw new Error(`Error de GitHub (${res.status}): ${ghMsg}`);
    }

    return json;
}

export async function fetchGitHubRepoState({ ownerRepo, branch = '', token = '' } = {}) {
    const parsed = parseOwnerRepo(ownerRepo);
    if (!parsed) {
        throw new Error('Indica un repositorio válido con formato usuario/repositorio.');
    }
    if (!token || !String(token).trim()) {
        throw new Error('Pega tu Fine-Grained Token de GitHub para consultar o publicar.');
    }

    const repoData = await githubRequest(`/repos/${parsed.owner}/${parsed.repo}`, { token });
    const targetBranch = String(branch || '').trim() || repoData.default_branch || 'main';

    const refData = await githubRequest(
        `/repos/${parsed.owner}/${parsed.repo}/git/ref/heads/${encodeURIComponent(targetBranch)}`,
        { token }
    );
    const headCommitSha = refData?.object?.sha;
    if (!headCommitSha) {
        throw new Error(`No se encontró la rama "${targetBranch}" en ${parsed.ownerRepo}.`);
    }

    const commitData = await githubRequest(
        `/repos/${parsed.owner}/${parsed.repo}/git/commits/${headCommitSha}`,
        { token }
    );
    const baseTreeSha = commitData?.tree?.sha;
    if (!baseTreeSha) {
        throw new Error('No se pudo leer el árbol de archivos actual en GitHub.');
    }

    const treeData = await githubRequest(
        `/repos/${parsed.owner}/${parsed.repo}/git/trees/${baseTreeSha}?recursive=1`,
        { token }
    );

    const remoteTreeMap = new Map();
    const remoteDocsPdfs = [];

    (treeData?.tree || []).forEach((item) => {
        if (!item || item.type !== 'blob' || !item.path) return;
        remoteTreeMap.set(item.path, { sha: item.sha, size: Number(item.size || 0) });
        if (/^public\/assets\/docs\/[^/]+\.(pdf|jpe?g|png|webp)$/i.test(item.path)) {
            remoteDocsPdfs.push(item.path.split('/').pop());
        }
    });

    return {
        owner: parsed.owner,
        repo: parsed.repo,
        ownerRepo: parsed.ownerRepo,
        branch: targetBranch,
        defaultBranch: repoData.default_branch || 'main',
        canPush: repoData?.permissions?.push !== false,
        htmlUrl: repoData.html_url || `https://github.com/${parsed.owner}/${parsed.repo}`,
        headCommitSha,
        baseTreeSha,
        remoteTreeMap,
        remoteDocsPdfs
    };
}

async function fetchLocalAssetBytes(localPath, hashHint = '') {
    const url = resolveVersionedAssetUrl(localPath, hashHint || Date.now());
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (!bytes.byteLength) {
        throw new Error('Archivo vacío');
    }
    if (ctype.includes('text/html') && !localPath.toLowerCase().endsWith('.html')) {
        throw new Error('El servidor devolvió HTML en lugar del binario');
    }
    return bytes;
}

function looksLikeValidDocBytes(uint8, filename = '') {
    if (!uint8 || uint8.byteLength < 4) return false;
    const lower = String(filename || '').toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
        return uint8[0] === 0xff && uint8[1] === 0xd8 && uint8[2] === 0xff;
    }
    if (lower.endsWith('.png')) {
        return uint8.byteLength >= 8 && uint8[0] === 0x89 && uint8[1] === 0x50 && uint8[2] === 0x4e && uint8[3] === 0x47;
    }
    if (lower.endsWith('.webp')) {
        return (
            uint8.byteLength >= 12 &&
            uint8[0] === 0x52 && uint8[1] === 0x49 && uint8[2] === 0x46 && uint8[3] === 0x46 &&
            uint8[8] === 0x57 && uint8[9] === 0x45 && uint8[10] === 0x42 && uint8[11] === 0x50
        );
    }
    return uint8.byteLength >= 5 && uint8[0] === 0x25 && uint8[1] === 0x50 && uint8[2] === 0x44 && uint8[3] === 0x46 && uint8[4] === 0x2d; // %PDF-
}

export async function collectLocalAssetsForGitHub({
    pdfDocs = [],
    modelsList = [],
    pendingLogoDataUrl = null,
    pendingCarnetDataUrl = null,
    remoteTreeMap = new Map(),
    includeWorldBake = true
} = {}) {
    const toUpload = [];
    const toDelete = [];
    const errors = [];
    let syncedCount = 0;
    let totalChecked = 0;

    // 1. RANURA 1: Logotipo oficial (solo archivos existentes localmente o reemplazados en memoria)
    const pendingLogoBytes = pendingLogoDataUrl ? base64ToUint8Array(pendingLogoDataUrl) : null;
    for (const item of LOGO_REPO_FILES) {
        const existsLocally = Boolean(getRepoAssetHashInfo(item.localPath));
        if (!pendingLogoBytes && !existsLocally) continue;
        try {
            const bytes = pendingLogoBytes || await fetchLocalAssetBytes(item.localPath);
            totalChecked++;
            const gitSha = await computeGitBlobSha1(bytes);
            const remoteEntry = remoteTreeMap.get(item.repoPath);
            if (!remoteEntry || remoteEntry.sha !== gitSha) {
                toUpload.push({
                    slot: 'logo',
                    label: item.primary ? 'Logotipo Oficial' : `Alias logo (${item.repoPath.split('/').pop()})`,
                    repoPath: item.repoPath,
                    bytes,
                    size: bytes.byteLength,
                    gitSha,
                    status: remoteEntry ? 'modified' : 'new'
                });
            } else {
                syncedCount++;
            }
        } catch (err) {
            if (item.primary) {
                errors.push(`Logo (${item.repoPath}): ${err?.message || err}`);
            }
        }
    }

    // 2. RANURA 2: Carnet de Aspirante
    const pendingCarnetBytes = pendingCarnetDataUrl ? base64ToUint8Array(pendingCarnetDataUrl) : null;
    for (const item of CARNET_REPO_FILES) {
        const existsLocally = Boolean(getRepoAssetHashInfo(item.localPath));
        if (!pendingCarnetBytes && !existsLocally) continue;
        try {
            const bytes = pendingCarnetBytes || await fetchLocalAssetBytes(item.localPath);
            totalChecked++;
            const gitSha = await computeGitBlobSha1(bytes);
            const remoteEntry = remoteTreeMap.get(item.repoPath);
            if (!remoteEntry || remoteEntry.sha !== gitSha) {
                toUpload.push({
                    slot: 'carnet',
                    label: item.primary ? 'Carnet de Aspirante' : 'Copia Carnet Oficial',
                    repoPath: item.repoPath,
                    bytes,
                    size: bytes.byteLength,
                    gitSha,
                    status: remoteEntry ? 'modified' : 'new'
                });
            } else {
                syncedCount++;
            }
        } catch (err) {
            if (item.primary) {
                errors.push(`Carnet (${item.repoPath}): ${err?.message || err}`);
            }
        }
    }

    // 3. RANURA 3: Documentos PDF + docs_manifest.json
    try {
        const pkg = await buildExportableDocsPackage(pdfDocs);
        const manifestBytes = textToUint8Array(pkg.manifestJson);
        const manifestRepoPath = 'public/assets/docs/docs_manifest.json';
        totalChecked++;
        const manifestSha = await computeGitBlobSha1(manifestBytes);
        const remoteManifest = remoteTreeMap.get(manifestRepoPath);
        if (!remoteManifest || remoteManifest.sha !== manifestSha) {
            toUpload.push({
                slot: 'manifest',
                label: 'Manifiesto docs_manifest.json',
                repoPath: manifestRepoPath,
                bytes: manifestBytes,
                size: manifestBytes.byteLength,
                gitSha: manifestSha,
                status: remoteManifest ? 'modified' : 'new'
            });
        } else {
            syncedCount++;
        }
    } catch (err) {
        errors.push(`docs_manifest.json: ${err?.message || err}`);
    }

    const localPdfLowerSet = new Set();
    for (const doc of (pdfDocs || [])) {
        if (!doc || !doc.filename) continue;
        localPdfLowerSet.add(doc.filename.toLowerCase());
        const repoPath = `public/assets/docs/${doc.filename}`;
        try {
            let bytes = null;
            if (doc.localBase64) {
                bytes = base64ToUint8Array(doc.localBase64);
            } else {
                bytes = await fetchLocalAssetBytes(doc.assetPath || `assets/docs/${doc.filename}`, doc.hash || doc.updatedAt || Date.now());
            }
            if (!looksLikeValidDocBytes(bytes, doc.filename)) {
                throw new Error('Binario de documento o imagen no válido (posible 404 local)');
            }
            totalChecked++;
            const gitSha = await computeGitBlobSha1(bytes);
            const remoteEntry = remoteTreeMap.get(repoPath);
            if (!remoteEntry || remoteEntry.sha !== gitSha) {
                toUpload.push({
                    slot: 'pdf',
                    label: doc.filename,
                    repoPath,
                    bytes,
                    size: bytes.byteLength,
                    gitSha,
                    status: remoteEntry ? 'modified' : 'new'
                });
            } else {
                syncedCount++;
            }
        } catch (err) {
            errors.push(`PDF ${doc.filename}: ${err?.message || err}`);
        }
    }

    // Detectar PDFs huérfanos en GitHub que ya fueron borrados localmente (ej: antiguo higiene_visual.pdf)
    remoteTreeMap.forEach((entry, repoPath) => {
        if (/^public\/assets\/docs\/[^/]+\.(pdf|jpe?g|png|webp)$/i.test(repoPath)) {
            const fname = repoPath.split('/').pop();
            if (fname && !localPdfLowerSet.has(fname.toLowerCase())) {
                toDelete.push({
                    slot: 'pdf',
                    filename: fname,
                    label: `${fname} (eliminado del proyecto)`,
                    repoPath,
                    size: entry?.size || 0
                });
            }
        }
    });

    // 4. RANURA 4: Modelos 3D (.GLB / .GLTF)
    for (const model of (modelsList || [])) {
        if (!model || !model.filename) continue;
        const repoPath = `public/assets/models/custom/${model.filename}`;
        try {
            let bytes = null;
            const cachedDataUri = model.localOnly
                ? (await getGlbFromLocalCache(model.url) || await getGlbFromLocalCache(model.filename))
                : null;
            if (cachedDataUri) {
                bytes = base64ToUint8Array(cachedDataUri);
            } else {
                bytes = await fetchLocalAssetBytes(model.assetPath || `assets/models/custom/${model.filename}`, model.hash || Date.now());
            }
            totalChecked++;
            const gitSha = await computeGitBlobSha1(bytes);
            const remoteEntry = remoteTreeMap.get(repoPath);
            if (!remoteEntry || remoteEntry.sha !== gitSha) {
                toUpload.push({
                    slot: 'model',
                    label: model.filename,
                    repoPath,
                    bytes,
                    size: bytes.byteLength,
                    gitSha,
                    status: remoteEntry ? 'modified' : 'new'
                });
            } else {
                syncedCount++;
            }
        } catch (err) {
            errors.push(`Modelo 3D ${model.filename}: ${err?.message || err}`);
        }
    }

    // 5. RANURA 5 (Opcional / por defecto): Escenario de Modo Dios (.js + .json)
    if (includeWorldBake) {
        const coveredRepoPaths = new Set();
        if (isViteDevServerRuntime()) {
            try {
                const bundleRes = await fetch(`/api/baked-world-bundle?v=${Date.now()}`, { cache: 'no-store' });
                const ctype = (bundleRes.headers.get('content-type') || '').toLowerCase();
                if (bundleRes.ok && ctype.includes('application/json')) {
                    const bundleData = await bundleRes.json();
                    const files = Array.isArray(bundleData?.files) ? bundleData.files : [];
                    for (const item of files) {
                        if (!item?.repoPath || typeof item.content !== 'string') continue;
                        coveredRepoPaths.add(item.repoPath);
                        const bytes = textToUint8Array(item.content);
                        totalChecked++;
                        const gitSha = await computeGitBlobSha1(bytes);
                        const remoteEntry = remoteTreeMap.get(item.repoPath);
                        if (!remoteEntry || remoteEntry.sha !== gitSha) {
                            const isJs = item.repoPath.endsWith('.js');
                            toUpload.push({
                                slot: isJs ? 'world-code' : 'world-data',
                                label: isJs ? `Código Escenario (${item.repoPath.split('/').pop()})` : `Manifiesto Escenario (${item.repoPath.split('/').pop()})`,
                                repoPath: item.repoPath,
                                bytes,
                                size: bytes.byteLength,
                                gitSha,
                                status: remoteEntry ? 'modified' : 'new'
                            });
                        } else {
                            syncedCount++;
                        }
                    }
                }
            } catch (err) {
                errors.push(`Escenario (.js/.json): ${err?.message || err}`);
            }
        }

        const worldJsonFiles = ['world_placed_objects.json', 'world_layout.json', 'custom_3d_items.json'];
        for (const fname of worldJsonFiles) {
            const pubRepoPath = `public/assets/data/${fname}`;
            if (coveredRepoPaths.has(pubRepoPath)) continue;
            try {
                const bytes = await fetchLocalAssetBytes(`assets/data/${fname}`);
                totalChecked++;
                const gitSha = await computeGitBlobSha1(bytes);
                const remoteEntry = remoteTreeMap.get(pubRepoPath);
                if (!remoteEntry || remoteEntry.sha !== gitSha) {
                    toUpload.push({
                        slot: 'world-data',
                        label: `Escenario (${fname})`,
                        repoPath: pubRepoPath,
                        bytes,
                        size: bytes.byteLength,
                        gitSha,
                        status: remoteEntry ? 'modified' : 'new'
                    });
                } else {
                    syncedCount++;
                }
            } catch (_) {
                // Ignorar si algún JSON opcional no existe en la vista estática
            }
        }
    }

    return {
        toUpload,
        toDelete,
        syncedCount,
        totalChecked,
        errors
    };
}

export async function publishAssetsToGitHub({
    ownerRepo,
    branch = '',
    token,
    filesToUpload = [],
    filesToDelete = [],
    commitMessage = '',
    onProgress = null
} = {}) {
    const parsed = parseOwnerRepo(ownerRepo);
    if (!parsed) {
        throw new Error('Repositorio inválido. Usa formato usuario/repositorio.');
    }
    if (!token || !String(token).trim()) {
        throw new Error('Falta el Fine-Grained Token de GitHub.');
    }
    if (filesToUpload.length === 0 && filesToDelete.length === 0) {
        throw new Error('No hay archivos pendientes para publicar en GitHub.');
    }

    const report = (msg) => {
        if (typeof onProgress === 'function') onProgress(msg);
    };

    report('Conectando con la rama en GitHub...');
    const latestState = await fetchGitHubRepoState({
        ownerRepo: parsed.ownerRepo,
        branch,
        token
    });

    if (!latestState.canPush) {
        throw new Error('Tu token o usuario no tiene permiso de escritura (Contents: Read and write) sobre este repositorio.');
    }

    const treeEntries = [];
    const totalUploads = filesToUpload.length;

    for (let i = 0; i < totalUploads; i++) {
        const f = filesToUpload[i];
        report(`Subiendo archivo ${i + 1}/${totalUploads}: ${f.repoPath}...`);
        const blobRes = await githubRequest(
            `/repos/${latestState.owner}/${latestState.repo}/git/blobs`,
            {
                token,
                method: 'POST',
                body: {
                    content: uint8ToBase64(f.bytes),
                    encoding: 'base64'
                }
            }
        );
        if (!blobRes?.sha) {
            throw new Error(`No se pudo crear el blob en GitHub para ${f.repoPath}`);
        }
        treeEntries.push({
            path: f.repoPath,
            mode: '100644',
            type: 'blob',
            sha: blobRes.sha
        });
    }

    for (const d of filesToDelete) {
        treeEntries.push({
            path: d.repoPath,
            mode: '100644',
            type: 'blob',
            sha: null
        });
    }

    report('Construyendo commit atómico...');
    const newTreeRes = await githubRequest(
        `/repos/${latestState.owner}/${latestState.repo}/git/trees`,
        {
            token,
            method: 'POST',
            body: {
                base_tree: latestState.baseTreeSha,
                tree: treeEntries
            }
        }
    );

    const summaryParts = [];
    if (filesToUpload.length > 0) summaryParts.push(`+${filesToUpload.length} recurso(s)`);
    if (filesToDelete.length > 0) summaryParts.push(`-${filesToDelete.length} obsoleto(s)`);
    const hasWorldChanges = filesToUpload.some((f) => f.slot === 'world-code' || f.slot === 'world-data');
    const finalMsg = String(commitMessage || '').trim() ||
        `${hasWorldChanges ? 'World & F9 Asset Sync' : 'F9 Asset Sync'}: ${summaryParts.join(', ')}`;

    const newCommitRes = await githubRequest(
        `/repos/${latestState.owner}/${latestState.repo}/git/commits`,
        {
            token,
            method: 'POST',
            body: {
                message: finalMsg,
                tree: newTreeRes.sha,
                parents: [latestState.headCommitSha]
            }
        }
    );

    report(`Actualizando rama ${latestState.branch}...`);
    await githubRequest(
        `/repos/${latestState.owner}/${latestState.repo}/git/refs/heads/${encodeURIComponent(latestState.branch)}`,
        {
            token,
            method: 'PATCH',
            body: {
                sha: newCommitRes.sha,
                force: false
            }
        }
    );

    return {
        ownerRepo: latestState.ownerRepo,
        branch: latestState.branch,
        commitSha: newCommitRes.sha,
        commitUrl: `${latestState.htmlUrl}/commit/${newCommitRes.sha}`,
        actionsUrl: `${latestState.htmlUrl}/actions`,
        repoUrl: latestState.htmlUrl,
        uploadedCount: filesToUpload.length,
        deletedCount: filesToDelete.length
    };
}

import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { resolveVersionedAssetUrl } from './repoAssetResolver.js';
import { isLocalEditorRuntime } from '../config/devConfig.js';

function getBasePath(url) {
    const clean = String(url || '').split('?')[0].split('#')[0];
    const idx = clean.lastIndexOf('/');
    return idx >= 0 ? clean.slice(0, idx + 1) : './';
}

function isDirectUrl(raw) {
    return /^(https?:|data:|blob:)/i.test(String(raw || '').trim());
}

/**
 * Carga un modelo .glb / .gltf desde disco validando que la respuesta HTTP sea un recurso 3D real
 * (detecta páginas 404/HTML) y sin rescatar copias ocultas desde IndexedDB.
 */
export async function loadCustomGlbAsset(rawPath) {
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
        } else if (lowerPath.endsWith('.gltf')) {
            try {
                const text = new TextDecoder('utf-8').decode(buffer);
                const gltfJson = JSON.parse(text);
                if (!gltfJson || typeof gltfJson !== 'object' || !gltfJson.asset) {
                    throw new Error('Estructura glTF inválida');
                }
            } catch (_) {
                throw new Error(`El recurso descargado no es un .gltf JSON válido (${buffer.byteLength} bytes) en ${url}`);
            }
        }

        return await new Promise((resolve, reject) => {
            loader.parse(buffer, getBasePath(url), resolve, reject);
        });
    } catch (err) {
        const reason = err?.message || String(err);
        console.warn(`[CustomGlbLoader] No se pudo cargar "${cleanPath}" (${url}): ${reason}`);
        throw err;
    }
}

/* ======================================================
   MONTESERIN ACADEMY - THREE.JS CODE SANDBOX & GEMINI CLIENT
   Validador/polyfill estricto para Three.js r128 y cliente ligero
   hacia el endpoint servidor /api/generate-3d (Gemini API).
   ====================================================== */

import * as THREE from 'three';

const GEMINI_3D_ENABLED_KEY = 'monteserin_gemini_3d_enabled_v1';

export function isGeminiThreeEnabled() {
    try {
        if (typeof localStorage === 'undefined') return false;
        const raw = localStorage.getItem(GEMINI_3D_ENABLED_KEY);
        // Desactivado por defecto para priorizar catálogo local; usar ✨ Forzar Gemini o activar manualmente
        return raw === 'true';
    } catch (_) {
        return false;
    }
}

export function setGeminiThreeEnabled(enabled) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(GEMINI_3D_ENABLED_KEY, enabled ? 'true' : 'false');
        }
    } catch (_) {}
}

/**
 * Limpia markdown/imports/exports de código externo (Gemini o Chat IA) y convierte
 * primitivas modernas incompatibles (CapsuleGeometry r129+, RoundedBoxGeometry)
 * en equivalentes puros de Three.js r128 antes de compilar.
 */
export function sanitizeAndUpgradeR128ThreeCode(rawText) {
    let text = String(rawText || '').trim();
    if (!text) return '';

    const fenceMatch = text.match(/```(?:javascript|js|typescript|ts)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
        text = fenceMatch[1].trim();
    }

    // Eliminar posibles imports/exports si el modelo los incluyó
    text = text
        .replace(/^\s*import\s+.*?;\s*$/gm, '')
        .replace(/^\s*export\s+(?:default\s+)?/gm, '')
        .trim();

    // Auto-polyfill r128 si usa THREE.CapsuleGeometry (introducida en r129)
    if (/\bTHREE\.CapsuleGeometry\b/.test(text)) {
        const helper = `const __mkCapsuleGeoR128 = (r = 0.05, len = 0.2, capSegs = 6, radSegs = 16) => {
    const half = Math.max(0.001, (len || 0.2) * 0.5);
    const cSeg = Math.max(3, capSegs || 6);
    const pts = [];
    for (let i = 0; i <= cSeg; i++) {
        const a = -Math.PI / 2 + (Math.PI / 2) * (i / cSeg);
        pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * r), -half + Math.sin(a) * r));
    }
    for (let i = 0; i <= cSeg; i++) {
        const a = (Math.PI / 2) * (i / cSeg);
        pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * r), half + Math.sin(a) * r));
    }
    return new THREE.LatheGeometry(pts, Math.max(8, radSegs || 16));
};\n`;
        text = helper + text.replace(/\bnew\s+THREE\.CapsuleGeometry\s*\(/g, '__mkCapsuleGeoR128(');
    }

    // Convertir RoundedBoxGeometry a BoxGeometry r128
    if (/\bRoundedBoxGeometry\b/.test(text)) {
        text = text.replace(/\bnew\s+(?:THREE\.)?RoundedBoxGeometry\s*\(/g, 'new THREE.BoxGeometry(');
    }

    // Convertir MeshPhysicalMaterial en MeshStandardMaterial seguro r128
    if (/\bMeshPhysicalMaterial\b/.test(text)) {
        text = text.replace(/\bnew\s+THREE\.MeshPhysicalMaterial\b/g, 'new THREE.MeshStandardMaterial');
    }

    // Si el código define `const group = new THREE.Group()` sin return final
    if (!/\breturn\s+\w+\s*;?\s*$/m.test(text)) {
        const varMatch = text.match(/\b(?:const|let|var)\s+(group|root|model|obj|mesh|container|object)\s*=\s*new\s+THREE\.Group\b/);
        if (varMatch && varMatch[1]) {
            text += `\nreturn ${varMatch[1]};`;
        }
    }
    return text;
}

/**
 * Ejecuta en sandbox el código generado para asegurar que compila, devuelve un
 * THREE.Object3D real y contiene al menos una malla visible en Three.js r128.
 */
export function verifyRuntimeThreeCode(code) {
    const fn = new Function('THREE', code);
    const out = fn(THREE);
    if (!out || !out.isObject3D) {
        throw new Error('El código no devolvió un THREE.Group o THREE.Object3D.');
    }
    let meshCount = 0;
    try {
        out.traverse((n) => {
            if (n && n.isMesh) {
                meshCount++;
                if (n.geometry && typeof n.geometry.dispose === 'function') n.geometry.dispose();
                const mats = Array.isArray(n.material) ? n.material : [n.material];
                mats.forEach(m => {
                    if (!m) return;
                    if (m.map && typeof m.map.dispose === 'function') m.map.dispose();
                    if (typeof m.dispose === 'function') m.dispose();
                });
            }
        });
    } catch (_) {}
    if (meshCount === 0) {
        throw new Error('El modelo devuelto no contiene ninguna malla (THREE.Mesh).');
    }
    return true;
}

/**
 * Solicita código Three.js r128 al endpoint servidor /api/generate-3d (Gemini API)
 * y verifica que compila en runtime con 1 reintento automático de auto-reparación.
 */
export async function generateThreeCodeWithGemini(prompt, suggestedSocket = 'rightHand', options = {}) {
    const onProgress = typeof options === 'function' ? options : options?.onProgress;
    if (typeof onProgress === 'function') {
        onProgress({ status: 'loading', message: 'Consultando Gemini API...' });
    }

    const requestServerGemini = async (payload) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 90000);
        try {
            const res = await fetch('/api/generate-3d', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify(payload)
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = data?.error || `El servidor devolvió HTTP ${res.status}`;
                const err = new Error(msg);
                err.status = res.status;
                err.code = data?.code;
                throw err;
            }
            return data;
        } catch (err) {
            if (err?.name === 'AbortError') {
                throw new Error('Tiempo de espera agotado al contactar con /api/generate-3d.');
            }
            throw err;
        } finally {
            clearTimeout(timer);
        }
    };

    const firstData = await requestServerGemini({
        prompt,
        socket: suggestedSocket
    });
    let code = sanitizeAndUpgradeR128ThreeCode(firstData?.code || '');
    let finalMeta = firstData;

    try {
        if (!code || !/THREE\./.test(code)) {
            throw new Error('La respuesta de Gemini no contiene código Three.js válido.');
        }
        verifyRuntimeThreeCode(code);
    } catch (firstErr) {
        if (typeof onProgress === 'function') {
            onProgress({ status: 'loading', message: `Auto-corrigiendo código r128 (${firstErr.message})...` });
        }
        const retryData = await requestServerGemini({
            prompt,
            socket: suggestedSocket,
            repairError: firstErr.message,
            previousCode: code || firstData?.code || ''
        });
        code = sanitizeAndUpgradeR128ThreeCode(retryData?.code || '');
        if (!code || !/THREE\./.test(code)) {
            throw firstErr;
        }
        verifyRuntimeThreeCode(code);
        finalMeta = retryData;
    }

    const usedModel = finalMeta?.model || 'gemini-4-hydrogen';
    if (typeof onProgress === 'function') {
        onProgress({ status: 'ready', message: `⚡ Lista (${usedModel})` });
    }

    return {
        name: finalMeta?.name,
        icon: finalMeta?.icon,
        socket: finalMeta?.socket || suggestedSocket,
        explanation: finalMeta?.explanation,
        code,
        model: usedModel
    };
}

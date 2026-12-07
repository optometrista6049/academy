/* ======================================================
   MONTESERIN ACADEMY - THREE.JS CODE SANDBOX (r128)
   Validador y normalizador estricto para código Three.js r128
   pegado desde el chat o editado en el Estudio 3D.
   ====================================================== */

import * as THREE from 'three';

/**
 * Limpia markdown/imports/exports de código externo (p. ej. del chat) y convierte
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

    // Eliminar posibles imports/exports si el bloque los incluyó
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
 * Ejecuta en sandbox el código para asegurar que compila, devuelve un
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

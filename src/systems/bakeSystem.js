/* ======================================================
   MONTESERIN ACADEMY - BAKE SYSTEM (DEV & GIT COMPATIBILITY)
   Permite fijar las posiciones y modelos de Modo Dios directamente
   en los archivos de código fuente (.js) y manifiestos (.json) del
   repositorio para que viajen a GitHub y se reproduzcan con total
   exactitud en GitHub Pages (móvil y PC).
   ====================================================== */

import { getWorldLayout, saveWorldLayout, saveLayoutVersion } from './worldLayoutSystem.js';
import {
    getSavedWorldObjects,
    getActiveWorldObjectsSnapshot,
    isWorldObjectsLoaded,
    saveWorldObjects,
    saveSceneVersion
} from './worldObjectsManager.js';
import { getCustomItems } from './customItemStorage.js';

/**
 * Fija el estado actual del mundo (NPCs, spawn, mobiliario, modelos GLB, Three.js y procedurales)
 * directamente en los archivos de código fuente de la aplicación.
 * Lee directamente los datos vivos en memoria (evita fallos silenciosos de LocalStorage)
 * y SOLO confirma sincronización tras verificación real del conteo escrito en disco.
 *
 * @returns {Promise<{ success: boolean, message: string, npcsCount?: number, objectsCount?: number, customItemsCount?: number, localSaved?: boolean, bakedAt?: number, error?: string }>}
 */
export async function bakeCurrentWorldToCode(options = {}) {
    try {
        const layout = options?.layout && typeof options.layout === 'object'
            ? options.layout
            : getWorldLayout();
        const placedObjects = Array.isArray(options?.placedObjects)
            ? options.placedObjects
            : (isWorldObjectsLoaded() ? getActiveWorldObjectsSnapshot() : getSavedWorldObjects());
        const customItems = Array.isArray(options?.customItems)
            ? options.customItems
            : getCustomItems();

        // 1. Enviar petición secuencial única al servidor de desarrollo para actualizar archivos .js y .json en disco
        const response = await fetch('/api/bake-world-to-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                layout,
                placedObjects,
                customItems
            })
        });

        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        if (!response.ok || !contentType.includes('application/json')) {
            const errData = contentType.includes('application/json')
                ? await response.json().catch(() => ({}))
                : {};
            throw new Error(
                errData.error ||
                (response.ok
                    ? 'Estás en una vista estática/compartida sin servidor de desarrollo local.'
                    : `HTTP ${response.status}: Error al guardar en código`)
            );
        }

        const result = await response.json();
        if (!result || result.success !== true) {
            throw new Error(result?.error || 'El servidor no confirmó la escritura en disco.');
        }

        const bakedObjectsCount = Number(result.objectsCount);
        if (Number.isFinite(bakedObjectsCount) && bakedObjectsCount !== placedObjects.length) {
            throw new Error(`Discordancia al hornear: se enviaron ${placedObjects.length} objetos pero el servidor confirmó ${bakedObjectsCount}.`);
        }

        const bakedAt = Number(result.bakedAt) || Date.now();

        // 2. Solo tras confirmación real del servidor, sincronizar LocalStorage sin re-disparar POST redundante a disco
        if (layout && typeof layout === 'object') {
            saveWorldLayout({ ...layout, updatedAt: bakedAt }, bakedAt, { skipServerSync: true });
        }
        const objSaveRes = saveWorldObjects(placedObjects, bakedAt, { skipServerSync: true });
        saveLayoutVersion('Fijado en Código (Git)');
        const sceneVerRes = saveSceneVersion('Fijado en Código (Git)', { objects: placedObjects });
        if (sceneVerRes?.syncPromise) {
            await sceneVerRes.syncPromise;
        }

        return {
            success: true,
            message: 'Escenario fijado exitosamente en el código fuente (.js + .json) para Git.',
            npcsCount: Number(result.npcsCount ?? Object.keys(layout?.npcs || {}).length),
            objectsCount: Number.isFinite(bakedObjectsCount) ? bakedObjectsCount : placedObjects.length,
            customItemsCount: Number(result.customItemsCount ?? customItems.length),
            localSaved: objSaveRes?.localSaved ?? true,
            bundleStats: result.bundleStats || null,
            bakedAt
        };
    } catch (err) {
        console.error('[BakeSystem] Error fijando escenario en código:', err);
        return {
            success: false,
            message: 'No se pudo hornear en código fuente del servidor.',
            error: String(err.message || err)
        };
    }
}

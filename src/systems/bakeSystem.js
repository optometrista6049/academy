/* ======================================================
   MONTESERIN ACADEMY - BAKE SYSTEM (DEV & GIT COMPATIBILITY)
   Permite fijar las posiciones y modelos de Modo Dios directamente
   en los archivos de código fuente (.js) y manifiestos (.json) del
   repositorio para que viajen a GitHub y se reproduzcan con total
   exactitud en GitHub Pages (móvil y PC).
   ====================================================== */

import { isViteDevServerRuntime } from '../config/devConfig.js';
import { getWorldLayout, saveWorldLayout, saveLayoutVersion } from './worldLayoutSystem.js';
import {
    getSavedWorldObjects,
    getActiveWorldObjectsSnapshot,
    isWorldObjectsLoaded,
    saveWorldObjects,
    saveSceneVersion,
    syncCachedModelsToServer
} from './worldObjectsManager.js';
import { getCustomItems, getCustomItemById } from './customItemStorage.js';
import { syncPendingDocsToDevServer } from './pdfDocumentStore.js';

let autoReconcilePromise = null;

/**
 * Rehidrata la propiedad `code` de objetos personalizados colocados
 * cuando fue compactada en LocalStorage, leyendo su plantilla en customItemStorage.
 */
export function hydrateWorldObjectsCode(objectsList) {
    if (!Array.isArray(objectsList)) return [];
    return objectsList.map((obj) => {
        if (!obj || typeof obj !== 'object') return obj;
        if (obj.source === 'custom' && obj.sourceId && !obj.code) {
            const preset = getCustomItemById(obj.sourceId);
            if (preset?.code) {
                return { ...obj, code: preset.code };
            }
        }
        return obj;
    });
}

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
        if (!isViteDevServerRuntime()) {
            throw new Error(
                'Estás en la vista estática o compartida (sin servidor Vite /api/*). Abre la preview del editor en el chat de AI Studio (ais-dev) o tu servidor local para fijar cambios en los archivos .js.'
            );
        }

        const layout = options?.layout && typeof options.layout === 'object'
            ? options.layout
            : getWorldLayout();
        const rawPlacedObjects = Array.isArray(options?.placedObjects)
            ? options.placedObjects
            : (isWorldObjectsLoaded() ? getActiveWorldObjectsSnapshot() : getSavedWorldObjects());
        const placedObjects = hydrateWorldObjectsCode(rawPlacedObjects);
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

/**
 * Detecta al arrancar en el editor de desarrollo si los archivos .js de código fuente
 * han quedado por detrás de los manifiestos JSON en disco o del caché local (por ejemplo,
 * tras reiniciar o restaurar una sesión) y los reconsolida automáticamente sin pérdida de datos.
 */
export async function autoReconcileBakedCodeIfNeeded() {
    if (typeof window === 'undefined' || !isViteDevServerRuntime()) {
        return { reconciled: false, skipped: true };
    }
    if (autoReconcilePromise) return autoReconcilePromise;

    autoReconcilePromise = (async () => {
        try {
            const res = await fetch('/api/bake-status', { cache: 'no-store' });
            const ctype = (res.headers.get('content-type') || '').toLowerCase();
            if (!res.ok || !ctype.includes('application/json')) {
                return { reconciled: false, skipped: true };
            }
            const status = await res.json();
            if (!status?.success) return { reconciled: false };

            let localObjAt = 0;
            let localPreAt = 0;
            let localLayAt = 0;
            try {
                localObjAt = Number(localStorage.getItem('monteserin_world_placed_objects_updated_v1') || 0);
                localPreAt = Number(localStorage.getItem('monteserin_custom_3d_items_updated_v1') || 0);
                const rawLayout = localStorage.getItem('monteserin_world_layout');
                if (rawLayout) {
                    localLayAt = Number(JSON.parse(rawLayout)?.updatedAt || 0);
                }
            } catch (_) {}

            const bakedObjectsAt = Number(status.bakedObjectsAt || 0);
            const bakedLayoutAt = Number(status.bakedLayoutAt || 0);
            const bakedPresetsAt = Number(status.bakedPresetsAt || 0);

            const needsReconcile =
                Boolean(status.needsRebake) ||
                localObjAt > bakedObjectsAt ||
                localLayAt > bakedLayoutAt ||
                localPreAt > bakedPresetsAt;

            if (!needsReconcile) {
                return { reconciled: false, status };
            }

            const bakeRes = await bakeCurrentWorldToCode();
            if (bakeRes?.success) {
                try {
                    window.dispatchEvent(new CustomEvent('worldAutoReconciled', { detail: bakeRes }));
                    const devPanelMod = await import('../debug/devPanel.js');
                    if (typeof devPanelMod?.showDevToast === 'function') {
                        devPanelMod.showDevToast(
                            `✅ Escenario reconsolidado automáticamente en código (.js): ${bakeRes.objectsCount} objetos`,
                            4500
                        );
                    }
                } catch (_) {}
                return { reconciled: true, ...bakeRes };
            }
            return { reconciled: false, error: bakeRes?.error };
        } catch (err) {
            return { reconciled: false, error: String(err?.message || err) };
        }
    })();

    return autoReconcilePromise;
}

/**
 * Prepara de forma unificada tanto el escenario de Modo Dios (.js + .json)
 * como los recursos pendientes de F9 (PDFs/imágenes en IndexedDB y modelos GLB)
 * para que queden listos antes de exportar el código o publicar en GitHub.
 */
export async function prepareAllProjectAssetsForExport(options = {}) {
    const includeWorldBake = options?.includeWorldBake !== false;
    const includeResourceSync = options?.includeResourceSync !== false;
    const hasDevServer = isViteDevServerRuntime();

    let bakeRes = null;
    if (includeWorldBake) {
        if (hasDevServer) {
            bakeRes = await bakeCurrentWorldToCode(options);
        } else {
            const placed = hydrateWorldObjectsCode(
                isWorldObjectsLoaded() ? getActiveWorldObjectsSnapshot() : getSavedWorldObjects()
            );
            bakeRes = {
                success: false,
                staticView: true,
                objectsCount: placed.length,
                customItemsCount: getCustomItems().length,
                message: 'Vista estática: sin servidor Vite para escribir archivos .js en disco.'
            };
        }
    }

    let docsSync = { ok: true, syncedDocs: 0, syncedBindings: 0, skipped: !hasDevServer };
    if (includeResourceSync && hasDevServer) {
        docsSync = await syncPendingDocsToDevServer().catch((err) => ({
            ok: false,
            syncedDocs: 0,
            syncedBindings: 0,
            error: String(err?.message || err)
        }));
        await syncCachedModelsToServer().catch(() => {});
    }

    const overallSuccess = includeWorldBake
        ? Boolean(bakeRes?.success)
        : Boolean(docsSync?.ok !== false);

    return {
        success: overallSuccess,
        hasDevServer,
        bakeRes,
        docsSync
    };
}

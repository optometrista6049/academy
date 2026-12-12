/* ======================================================
   MONTESERIN ACADEMY - WORLD EDITOR TAB (DEV SUITE)
   Pestaña integrada en el DevPanel para la gestión del
   Modo Dios y del Escenario 3D:
   - Activación de Vuelo Libre y Edición en tiempo real
   - Resumen y gestión de objetos colocados en el mundo
   - Carga de modelos .GLB/.GLTF desde el ordenador local
   - Exportación e importación de mapas (JSON)
   ====================================================== */

import { enterGodMode, markWorldChangesSynced } from './godModeController.js';
import {
    getSavedWorldObjects,
    getActiveWorldObjectsSnapshot,
    isWorldObjectsLoaded,
    commitStagedWorldObjects,
    removePlacedObjectFromWorld,
    clearAllPlacedWorldObjects,
    getUploadedModelsCatalog,
    uploadLocalModelToServer,
    registerUploadedModel,
    deleteUploadedModel,
    exportWorldObjectsJSON,
    importWorldObjectsJSON,
    getSceneVersions,
    saveSceneVersion,
    restoreSceneVersion,
    deleteSceneVersion
} from '../systems/worldObjectsManager.js';
import { commitStagedWorldLayout } from '../systems/worldLayoutSystem.js';
import { runtimeState } from '../state/runtimeState.js';
import { showDevToast, closeDevPanel, openDevPanelTab } from './devPanel.js';
import { showDevModalDialog } from './devModalDialog.js';
import { prepareAllProjectAssetsForExport } from '../systems/bakeSystem.js';
import { getHeightAt } from '../terrain/terrainHeight.js';

export function renderWorldEditorTab(container) {
    const placedObjects = isWorldObjectsLoaded() ? getActiveWorldObjectsSnapshot() : getSavedWorldObjects();
    const uploadedModels = getUploadedModelsCatalog();
    const versions = getSceneVersions();
    const playerPos = runtimeState.player ? runtimeState.player.position : { x: 0, y: 0, z: 0 };

    container.innerHTML = `
        <div class="devWorldWrapper styledScrollbar">
            <!-- HERO LAUNCHER MODO DIOS -->
            <div class="devWorldHero">
                <div class="devWorldHeroInfo">
                    <div class="devWorldHeroTitle">
                        <span class="devWorldHeroIcon">🌍</span>
                        <div>
                            <h3>Modo Dios &bull; Vuelo Libre y Editor de Escenario</h3>
                            <p>Explora el mapa sin restricciones, vuela con flechas o WASD y planta elementos 3D ajustados al milímetro sobre el terreno.</p>
                        </div>
                    </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end;">
                    <div style="display:flex;gap:10px;align-items:center;">
                        <button id="devBakeToCodeBtn" class="devWorldActionBtn primary" style="background:#059669;border:1px solid #34d399;color:#ffffff;font-weight:700;padding:10px 16px;box-shadow:0 0 10px rgba(16,185,129,0.35);" title="Fijar permanentemente el estado actual del mapa en los archivos de código fuente (.js) para exportación manual a GitHub">
                            💾 Fijar Todo en Código (Git)
                        </button>
                        <button id="devJumpToAssetsTabBtn" class="devWorldActionBtn" style="padding:10px 12px;" title="Ir al Gestor de Recursos (F9) para exportar o publicar en GitHub">
                            📁 Gestor Recursos
                        </button>
                        <button id="devEnterGodModeBtn" class="devEnterGodBtn">
                            🚀 Entrar en Modo Dios (En Vivo)
                        </button>
                    </div>
                    <label style="display:flex;align-items:center;gap:6px;font-size:0.74rem;color:#cbd5e1;cursor:pointer;" title="Activa automáticamente la consolidación de PDFs, docs_manifest.json y modelos GLB del Gestor de Recursos F9">
                        <input type="checkbox" id="devBakeIncludeAssetsChk" checked />
                        <span>📦 Preparar también recursos F9 (PDFs, manifest y GLBs) para exportar a GitHub</span>
                    </label>
                </div>
            </div>

            <!-- METRICAS EN VIVO -->
            <div class="devWorldStats">
                <div class="devWorldStatCard">
                    <span class="devStatNum">${placedObjects.length}</span>
                    <span class="devStatLabel">Objetos en Escenario</span>
                </div>
                <div class="devWorldStatCard">
                    <span class="devStatNum">${versions.length}</span>
                    <span class="devStatLabel">Versiones Guardadas</span>
                </div>
                <div class="devWorldStatCard">
                    <span class="devStatNum">${uploadedModels.length}</span>
                    <span class="devStatLabel">Modelos .GLB Subidos</span>
                </div>
                <div class="devWorldStatCard">
                    <span class="devStatNum" style="color:#10b981;">getHeightAt</span>
                    <span class="devStatLabel">Auto-Snap al Terreno</span>
                </div>
            </div>

            <!-- SECCIÓN HISTORIAL DE VERSIONES / PUNTOS DE GUARDADO -->
            <div class="devWorldSection">
                <div class="devWorldSectionHeader">
                    <div>
                        <h4 class="devWorldSectionTitle">📚 Historial de Versiones del Escenario (${versions.length})</h4>
                        <p class="devWorldSectionDesc">Crea puntos de restauración con nombre y fecha para recuperar estados previos en cualquier momento.</p>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <input type="text" id="devNewVersionNameInput" class="devInputText" placeholder="Nombre de versión opcional..." style="width:210px;" />
                        <button id="devSaveNewVersionBtn" class="devWorldActionBtn primary" title="Crear un punto de guardado del estado actual del mapa">
                            💾 Guardar Versión Actual
                        </button>
                    </div>
                </div>

                <div class="devVersionsGrid" id="devVersionsGrid" style="display:grid;grid-template-columns:repeat(auto-fill, minmax(280px, 1fr));gap:10px;margin-top:6px;">
                    ${renderVersionsListHTML(versions)}
                </div>
            </div>

            <!-- SECCIÓN BIBLIOTECA ÚNICA 3D Y SUBIDA RÁPIDA .GLB -->
            <div class="devWorldSection">
                <div class="devWorldSectionHeader">
                    <div>
                        <h4 class="devWorldSectionTitle">📚 Biblioteca Única 3D (.GLB y Three.js)</h4>
                        <p class="devWorldSectionDesc">Todos tus modelos (.GLB del PC, modelos creados en el chat y presets Three.js) se unifican en <strong>Estudio y Biblioteca 3D</strong> y aparecen en <strong>Modo Dios</strong>.</p>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button id="devWorldOpenStudioBtn" class="devWorldActionBtn" style="background:#0f766e;border-color:#14b8a6;color:#ffffff;">
                            📚 Abrir Biblioteca Única 3D
                        </button>
                        <input type="file" id="devTabGlbFileInput" accept=".glb,.gltf" style="display:none;" />
                        <button id="devTabUploadGlbBtn" class="devWorldActionBtn primary">
                            ⬆️ + .GLB del PC
                        </button>
                    </div>
                </div>

                <div class="devUploadedGrid" id="devUploadedGrid">
                    ${renderUploadedModelsListHTML(uploadedModels)}
                </div>
            </div>

            <!-- SECCIÓN OBJETOS COLOCADOS EN EL MUNDO -->
            <div class="devWorldSection">
                <div class="devWorldSectionHeader">
                    <div>
                        <h4 class="devWorldSectionTitle">🗺️ Objetos Colocados en el Escenario (${placedObjects.length})</h4>
                        <p class="devWorldSectionDesc">Elementos que actualmente existen en el mapa del juego. Persisten automáticamente entre sesiones.</p>
                    </div>
                    <div class="devWorldHeaderActions">
                        <button id="devExportSceneBtn" class="devWorldActionBtn" title="Descargar como JSON">
                            📥 Exportar JSON
                        </button>
                        <input type="file" id="devImportSceneInput" accept=".json" style="display:none;" />
                        <button id="devImportSceneBtn" class="devWorldActionBtn" title="Restaurar mapa desde JSON">
                            📤 Importar JSON
                        </button>
                        <button id="devClearAllSceneBtn" class="devWorldActionBtn danger" title="Eliminar todos los objetos del mapa">
                            🗑️ Vaciar Mapa
                        </button>
                    </div>
                </div>

                <div class="devPlacedTableWrap">
                    ${renderPlacedObjectsTableHTML(placedObjects)}
                </div>
            </div>

            <!-- GUÍA DE CONTROLES -->
            <div class="devWorldControlsGuide">
                <div class="devGuideTitle">🎮 Controles durante el Modo Dios en Vivo:</div>
                <div class="devGuideGrid">
                    <div class="devGuideItem"><kbd>⬆️ ⬇️ ⬅️ ➡️</kbd> o <kbd>W A S D</kbd><span>Vuelo libre y strafe</span></div>
                    <div class="devGuideItem"><kbd>Espacio</kbd> / <kbd>E</kbd><span>Ascender en vertical</span></div>
                    <div class="devGuideItem"><kbd>Q</kbd><span>Descender en vertical</span></div>
                    <div class="devGuideItem"><kbd>Shift</kbd><span>Turbo (Velocidad x2.5)</span></div>
                    <div class="devGuideItem"><kbd>Clic Der + Arrastrar</kbd><span>Girar y orientar cámara</span></div>
                    <div class="devGuideItem"><kbd>Clic Izq</kbd><span>Plantar objeto en cursor (si hay uno elegido)</span></div>
                    <div class="devGuideItem"><kbd>R</kbd> / <kbd>T</kbd><span>Rotar objeto +45° / -45°</span></div>
                    <div class="devGuideItem"><kbd>+</kbd> / <kbd>-</kbd><span>Aumentar o reducir escala</span></div>
                    <div class="devGuideItem"><kbd>Ctrl+Z</kbd><span>Deshacer último objeto</span></div>
                    <div class="devGuideItem"><kbd>H</kbd><span>Ocultar / Mostrar dock inferior</span></div>
                    <div class="devGuideItem"><kbd>Esc</kbd><span>Salir y regresar al Player</span></div>
                </div>
            </div>
        </div>
    `;

    setupWorldEditorEvents(container);
}

function renderVersionsListHTML(versions) {
    if (!versions || versions.length === 0) {
        return `
            <div class="devWorldEmptyBox">
                <span>📚 Aún no has guardado versiones de escenario. Pulsa "Guardar Versión Actual" para crear tu primer punto de restauración.</span>
            </div>
        `;
    }

    return versions.map(v => `
        <div class="devVersionCard" data-id="${v.id}" style="display:flex;align-items:center;justify-content:space-between;background:rgba(20,28,22,0.85);border:1px solid rgba(212,175,55,0.25);border-radius:8px;padding:10px;gap:12px;">
            <div style="display:flex;flex-direction:column;gap:3px;overflow:hidden;">
                <strong style="color:#ffd54f;font-size:0.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(v.name)}</strong>
                <span style="color:#94a3b8;font-size:0.72rem;">📅 ${v.dateStr || ''} &bull; 📦 ${v.count || 0} objetos</span>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
                <button class="devMiniActionBtn devRestoreVersionBtn" data-id="${v.id}" title="Restaurar el mapa a este punto exacto">
                    🔄 Restaurar
                </button>
                <button class="devMiniActionBtn danger devDeleteVersionBtn" data-id="${v.id}" title="Eliminar esta versión">
                    🗑️
                </button>
            </div>
        </div>
    `).join('');
}

function renderUploadedModelsListHTML(models) {
    if (!models || models.length === 0) {
        return `
            <div class="devWorldEmptyBox">
                <span>📁 No hay modelos .GLB en la biblioteca todavía. Pulsa "⬆️ + .GLB del PC" o abre "📚 Biblioteca Única 3D".</span>
            </div>
        `;
    }

    return models.map(m => `
        <div class="devUploadedCard" data-id="${escapeHtml(m.id)}">
            <div class="devUploadedIcon">${escapeHtml(m.icon || '🧊')}</div>
            <div class="devUploadedMeta">
                <span class="devUploadedName" title="${escapeHtml(m.filename)}">${escapeHtml(m.name || m.filename)}</span>
                <span class="devUploadedUrl">${escapeHtml(m.filename || m.url || 'local')}</span>
            </div>
            <div class="devUploadedActions">
                <button class="devMiniActionBtn devPreviewUploadedStudioBtn" data-id="${escapeHtml(m.id)}" title="Previsualizar y gestionar en Estudio 3D">
                    👁️ Ver
                </button>
                <button class="devMiniActionBtn devPlantUploadedBtn" data-id="${escapeHtml(m.id)}" data-url="${escapeHtml(m.url)}" data-name="${escapeHtml(m.name || m.filename)}">
                    🌱 Colocar
                </button>
                <button class="devMiniActionBtn danger devDeleteUploadedBtn" data-id="${escapeHtml(m.id)}" title="Eliminar de la biblioteca">
                    ✕
                </button>
            </div>
        </div>
    `).join('');
}

function renderPlacedObjectsTableHTML(objects) {
    if (!objects || objects.length === 0) {
        return `
            <div class="devWorldEmptyBox">
                <span>🌱 No hay ningún objeto colocado en el escenario actualmente. ¡Entra en Modo Dios para plantar tus primeros modelos!</span>
            </div>
        `;
    }

    return `
        <table class="devPlacedTable">
            <thead>
                <tr>
                    <th>Elemento</th>
                    <th>Tipo</th>
                    <th>Coordenadas (X, Y, Z)</th>
                    <th>Escala</th>
                    <th>Rotación</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${objects.map(obj => `
                    <tr data-id="${obj.id}">
                        <td class="devPlacedColName">
                            <span class="devPlacedIcon">${obj.icon || '📦'}</span>
                            <strong>${escapeHtml(obj.name)}</strong>
                        </td>
                        <td>
                            <span class="devSourceBadge ${obj.source}">${obj.source.toUpperCase()}</span>
                        </td>
                        <td class="devCoordsCol">
                            X: ${obj.position.x.toFixed(1)}, Y: ${obj.position.y.toFixed(1)}, Z: ${obj.position.z.toFixed(1)}
                        </td>
                        <td>${(obj.scale || 1.0).toFixed(1)}x</td>
                        <td>${Math.round(THREE_radToDeg(obj.rotationY || 0))}°</td>
                        <td class="devTableActions">
                            <button class="devTableBtn devTeleportToObjBtn" data-x="${obj.position.x}" data-y="${obj.position.y}" data-z="${obj.position.z}" title="Teletransportar al jugador a este objeto">
                                📍 Ir
                            </button>
                            <button class="devTableBtn danger devDeleteObjBtn" data-id="${obj.id}" title="Eliminar objeto del escenario">
                                🗑️
                            </button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function setupWorldEditorEvents(container) {
    // 0. Fijar todo el escenario en código fuente (Git) + preparar recursos F9 opcional
    const bakeBtn = container.querySelector('#devBakeToCodeBtn');
    const includeAssetsChk = container.querySelector('#devBakeIncludeAssetsChk');
    if (bakeBtn) {
        const executeWorldAndAssetsBake = async (includeAssets) => {
            bakeBtn.disabled = true;
            bakeBtn.textContent = '⏳ Consolidando en Código...';
            showDevToast('⏳ Fijando escenario actual en código fuente (.js + .json)...', 2500);

            try {
                commitStagedWorldLayout({ skipServerSync: true });
                commitStagedWorldObjects({ skipServerSync: true });

                const prepRes = await prepareAllProjectAssetsForExport({
                    includeWorldBake: true,
                    includeResourceSync: includeAssets
                });
                const res = prepRes?.bakeRes;
                if (res?.success) {
                    markWorldChangesSynced();
                    const syncedDocsCount = (prepRes?.docsSync?.syncedDocs || 0) + (prepRes?.docsSync?.syncedBindings || 0);
                    const docsInfo = includeAssets
                        ? ` · F9 listo${syncedDocsCount > 0 ? ` (${syncedDocsCount} doc/enlace(s) consolidados)` : ''}`
                        : '';
                    showDevToast(
                        `✅ ¡Código listo para push a GitHub! (${res.npcsCount ?? 4} NPCs, ${res.objectsCount ?? 0} objetos, ${res.customItemsCount ?? 0} ítems 3D${docsInfo})`,
                        6000
                    );
                } else {
                    showDevToast(`⚠️ Error al fijar en código: ${res?.error || res?.message || 'Sin confirmación del servidor'}`, 5500);
                }
            } catch (err) {
                showDevToast(`⚠️ Error: ${err.message}`, 4500);
            } finally {
                bakeBtn.disabled = false;
                bakeBtn.textContent = '💾 Fijar Todo en Código (Git)';
                renderWorldEditorTab(container);
            }
        };

        bakeBtn.onclick = () => {
            const defaultIncludeAssets = includeAssetsChk ? Boolean(includeAssetsChk.checked) : true;
            showDevModalDialog({
                title: '💾 Consolidar Código para Exportar a GitHub',
                message: `
                    <div>Se fijará el escenario actual de <strong>Modo Dios</strong> directamente en los archivos de código fuente (<code>.js</code> y <code>.json</code>).</div>
                    <label style="display:flex;align-items:flex-start;gap:8px;margin-top:12px;padding:10px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.35);border-radius:8px;cursor:pointer;font-size:0.8rem;color:#d1fae5;">
                        <input type="checkbox" id="devModalPrepAssetsChk" ${defaultIncludeAssets ? 'checked' : ''} style="margin-top:2px;" />
                        <span><strong>Consolidar también recursos del Gestor F9</strong> (PDFs, <code>docs_manifest.json</code> y modelos <code>.GLB</code>) en el mismo código antes de tu exportación manual a GitHub.</span>
                    </label>
                `,
                confirmText: '✅ Consolidar y Dejar Listo',
                cancelText: 'Cancelar',
                onConfirm: () => {
                    const modalChk = document.getElementById('devModalPrepAssetsChk');
                    const finalInclude = modalChk ? Boolean(modalChk.checked) : defaultIncludeAssets;
                    if (includeAssetsChk) includeAssetsChk.checked = finalInclude;
                    executeWorldAndAssetsBake(finalInclude);
                }
            });
        };
    }

    // 1. Entrar en Modo Dios / Ir a Gestor de Recursos
    const jumpToAssetsBtn = container.querySelector('#devJumpToAssetsTabBtn');
    if (jumpToAssetsBtn) {
        jumpToAssetsBtn.onclick = () => openDevPanelTab('assets');
    }

    const enterGodBtn = container.querySelector('#devEnterGodModeBtn');
    if (enterGodBtn) {
        enterGodBtn.onclick = () => {
            enterGodMode();
        };
    }

    const worldOpenStudioBtn = container.querySelector('#devWorldOpenStudioBtn');
    if (worldOpenStudioBtn) {
        worldOpenStudioBtn.onclick = () => openDevPanelTab('modelGenerator');
    }

    // 2. Subida de archivo .GLB desde el PC
    const fileInput = container.querySelector('#devTabGlbFileInput');
    const uploadBtn = container.querySelector('#devTabUploadGlbBtn');
    if (uploadBtn && fileInput) {
        uploadBtn.onclick = () => fileInput.click();
        fileInput.onchange = async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            showDevToast(`⏳ Subiendo "${file.name}"...`);

            try {
                const serverRes = await uploadLocalModelToServer(file);
                if (!serverRes?.persistedToDisk || serverRes?.fromLocalCache) {
                    throw new Error(`No se confirmó el guardado en disco de "${file.name}".`);
                }
                const modelUrl = serverRes.url;

                registerUploadedModel({
                    id: `model_${serverRes.filename || file.name}`,
                    filename: serverRes.filename || file.name,
                    name: file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
                    icon: '🧊',
                    url: modelUrl,
                    uploadedAt: Date.now()
                });

                showDevToast(`✅ Modelo "${file.name}" guardado en disco y en la Biblioteca Única`);
                renderWorldEditorTab(container);
            } catch (err) {
                console.error('[WorldEditorTab] Subida cancelada al no confirmarse en disco:', err);
                showDevModalDialog({
                    title: '❌ Subida cancelada (no guardado en disco)',
                    message: `
                        <p style="margin:0 0 10px;">El modelo <strong>${escapeHtml(file.name)}</strong> no se guardó porque no pudo escribirse en <code>public/assets/models/custom/</code>.</p>
                        <p style="margin:0; font-size:0.82rem; color:#fca5a5;">${escapeHtml(err?.message || 'Error desconocido al escribir en disco.')}</p>
                    `,
                    confirmText: 'Entendido',
                    cancelText: 'Cerrar',
                    isDanger: true
                });
            } finally {
                e.target.value = '';
            }
        };
    }

    // 3. Acciones de modelos subidos (Ver en Studio / Colocar / Eliminar)
    container.querySelectorAll('.devPreviewUploadedStudioBtn').forEach(btn => {
        btn.onclick = () => {
            const id = btn.getAttribute('data-id');
            if (id) sessionStorage.setItem('monteserin_studio_preview_glb_id', id);
            openDevPanelTab('modelGenerator');
        };
    });

    container.querySelectorAll('.devPlantUploadedBtn').forEach(btn => {
        btn.onclick = () => {
            const url = btn.getAttribute('data-url');
            const name = btn.getAttribute('data-name');
            const id = btn.getAttribute('data-id');
            enterGodMode(url ? {
                source: 'glb',
                sourceId: id,
                name: name || 'Modelo GLB',
                icon: '🎨',
                url
            } : null);
        };
    });

    container.querySelectorAll('.devDeleteUploadedBtn').forEach(btn => {
        btn.onclick = () => {
            const id = btn.getAttribute('data-id');
            deleteUploadedModel(id);
            showDevToast('Modelo eliminado del catálogo');
            renderWorldEditorTab(container);
        };
    });

    // 4. Teletransportar al objeto
    container.querySelectorAll('.devTeleportToObjBtn').forEach(btn => {
        btn.onclick = () => {
            const x = parseFloat(btn.getAttribute('data-x'));
            const z = parseFloat(btn.getAttribute('data-z'));

            if (runtimeState.player && Number.isFinite(x) && Number.isFinite(z)) {
                const targetZ = z + 2.0;
                const safeY = getHeightAt(x, targetZ) + (runtimeState.playerHeightOffset || 0);
                runtimeState.player.position.set(x, safeY, targetZ);
                showDevToast(`📍 Player teletransportado junto al objeto (${x.toFixed(1)}, ${z.toFixed(1)})`);
            }
        };
    });

    // 5. Eliminar objeto individual
    container.querySelectorAll('.devDeleteObjBtn').forEach(btn => {
        btn.onclick = () => {
            const id = btn.getAttribute('data-id');
            removePlacedObjectFromWorld(id);
            showDevToast('🗑️ Objeto eliminado del escenario');
            renderWorldEditorTab(container);
        };
    });

    // 6. Vaciar todo el escenario con confirmación visual integrada
    const clearAllBtn = container.querySelector('#devClearAllSceneBtn');
    if (clearAllBtn) {
        clearAllBtn.onclick = () => {
            showDevModalDialog({
                title: '🧹 Vaciar Escenario Completo',
                message: '¿Estás seguro de que deseas eliminar <strong>TODOS</strong> los objetos colocados en el escenario?<br><br><span style="font-size:0.8rem;color:#fca5a5;">Esta acción eliminará todos los objetos colocados tanto del navegador como del archivo del servidor.</span>',
                confirmText: '🔴 Sí, Vaciar Todo',
                cancelText: 'Cancelar',
                isDanger: true,
                onConfirm: () => {
                    clearAllPlacedWorldObjects();
                    showDevToast('🧹 Todo el escenario ha sido vaciado');
                    renderWorldEditorTab(container);
                }
            });
        };
    }

    // 7. Exportar JSON
    const exportBtn = container.querySelector('#devExportSceneBtn');
    if (exportBtn) {
        exportBtn.onclick = () => {
            const jsonStr = exportWorldObjectsJSON();
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `escenario_monteserin_${Date.now()}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showDevToast('📥 Escenario exportado en archivo JSON');
        };
    }

    // 8. Importar JSON
    const importInput = container.querySelector('#devImportSceneInput');
    const importBtn = container.querySelector('#devImportSceneBtn');
    if (importBtn && importInput) {
        importBtn.onclick = () => importInput.click();
        importInput.onchange = (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async (event) => {
                const res = await importWorldObjectsJSON(event.target.result);
                if (res.success) {
                    showDevToast(`✅ Escenario restaurado: ${res.count} objetos cargados`);
                    renderWorldEditorTab(container);
                } else {
                    showDevToast(`❌ Error al importar JSON: ${res.error}`);
                }
            };
            reader.readAsText(file);
        };
    }

    // 9. Historial de versiones del escenario (Guardar / Restaurar / Eliminar)
    const saveVersionBtn = container.querySelector('#devSaveNewVersionBtn');
    const versionNameInput = container.querySelector('#devNewVersionNameInput');
    if (saveVersionBtn) {
        saveVersionBtn.onclick = () => {
            const name = versionNameInput ? versionNameInput.value : '';
            const created = saveSceneVersion(name);
            showDevToast(`📚 Versión guardada: "${created.name}" (${created.count} objetos)`);
            renderWorldEditorTab(container);
        };
    }

    container.querySelectorAll('.devRestoreVersionBtn').forEach(btn => {
        btn.onclick = () => {
            const id = btn.getAttribute('data-id');
            if (!id) return;
            showDevModalDialog({
                title: '🔄 Restaurar Versión del Escenario',
                message: '¿Deseas restaurar el escenario al estado guardado en esta versión?<br><br><span style="font-size:0.8rem;color:#cbd5e1;">Los cambios no guardados del escenario actual se reemplazarán por esta instantánea.</span>',
                confirmText: '🔄 Sí, Restaurar',
                cancelText: 'Cancelar',
                onConfirm: async () => {
                    try {
                        const restored = await restoreSceneVersion(id);
                        showDevToast(`✅ Escenario restaurado a "${restored.name}"`);
                        renderWorldEditorTab(container);
                    } catch (err) {
                        showDevToast(`❌ Error restaurando versión: ${err.message || err}`);
                    }
                }
            });
        };
    });

    container.querySelectorAll('.devDeleteVersionBtn').forEach(btn => {
        btn.onclick = () => {
            const id = btn.getAttribute('data-id');
            if (!id) return;
            showDevModalDialog({
                title: '🗑️ Eliminar Versión Guardada',
                message: '¿Deseas eliminar esta versión del historial?',
                confirmText: '🗑️ Eliminar',
                cancelText: 'Cancelar',
                isDanger: true,
                onConfirm: () => {
                    deleteSceneVersion(id);
                    showDevToast('🗑️ Versión eliminada del historial');
                    renderWorldEditorTab(container);
                }
            });
        };
    });
}

function THREE_radToDeg(rad) {
    return (rad * 180) / Math.PI;
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

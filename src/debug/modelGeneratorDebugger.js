/* ======================================================
   MONTESERIN ACADEMY - 3D STUDIO & OBJECT LIBRARY (DEV TAB)
   Pestaña dedicada para editar, pegar código del chat y compilar
   modelos Three.js r128 en vivo, exportar .GLB/.PNG/.JSON y
   gestionar la biblioteca persistente para Acople y Modo Dios.
   ====================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { 
    getCustomItems, 
    saveCustomItem, 
    deleteCustomItem, 
    buildThreeMeshFromCode,
    resetCustomLibrary,
    exportItemsJSON,
    importItemsJSON,
    updateCustomItemName
} from '../systems/customItemStorage.js';
import {
    getUploadedModelsCatalog,
    uploadLocalModelToServer,
    registerUploadedModel,
    renameUploadedModel,
    deleteUploadedModel,
    syncServerModelsCatalog,
    checkGlbAvailability,
    getGlbFromLocalCache,
    normalizeCustomModelUrl,
    getSavedWorldObjects
} from '../systems/worldObjectsManager.js';
import { resolveVersionedAssetUrl } from '../systems/repoAssetResolver.js';
import { sanitizeAndUpgradeR128ThreeCode } from '../systems/threeCodeSandbox.js';
import { showDevModalDialog, escapeHtml } from './devModalDialog.js';
import { showDevToast } from './devPanel.js';

// Estado del visor 3D del estudio
let genScene = null;
let genCamera = null;
let genRenderer = null;
let genControls = null;
let genCurrentObject = null;
let genGridHelper = null;
let genFloorRing = null;
let genLastFrameDist = 1.35;
let genAnimationId = null;
let genAutoRotate = false;
let genWireframe = false;
let genShowHumanScale = false;
let genAnimateModel = false;
let genHumanRefGroup = null;
let genCurrentFloorY = -0.15;
let genLightPreset = 'day';
let genAmbientLight = null;
let genDirLight = null;
let genBackLight = null;
let genResizeObserver = null;
let genCurrentCode = '';
let genCurrentId = null;
let genCurrentKind = 'custom'; // 'custom' | 'glb'
let genCurrentGlbItem = null;
let genSearchQuery = '';
let genFilterType = 'all'; // 'all' | 'custom' | 'glb'
let genPreviewLoadSeq = 0;
let genUploadedModelsListener = null;
let genCustomItemsListener = null;
let genMixer = null;
let genGlbClips = [];
let genMixerLastTime = null;

export function renderModelGeneratorTab(container) {
    const customItems = getCustomItems();
    const firstItem = customItems[0];
    genCurrentKind = 'custom';
    genCurrentGlbItem = null;

    container.innerHTML = `
        <div class="devGenWrapper">
            <!-- COLUMNA IZQUIERDA: AÑADIR DESDE CHAT / PC, EDITOR Y ACCIONES -->
            <div class="devGenLeft styledScrollbar">

                <!-- SECCIÓN 1: AÑADIR MODELO 3D -->
                <div class="devSectionTitle">1. Añadir Modelo 3D (Chat o .GLB del PC)</div>
                <div class="devStudioActionBox">
                    <p class="devStudioActionDesc">
                        Pega código Three.js del chat o sube cualquier modelo <strong>.GLB / .GLTF</strong> desde tu PC para previsualizarlo, guardarlo en la biblioteca única y usarlo en <strong>Modo Dios</strong> o <strong>Acople al Player</strong>.
                    </p>
                    <div class="devStudioActionRow" style="flex-wrap:wrap;">
                        <button id="devPasteExternalCodeBtn" class="devActionBtn" style="flex:1;min-width:155px;padding:8px 10px;display:flex;align-items:center;justify-content:center;gap:6px;" title="Pega código Three.js r128 generado en el chat y compílalo al instante">
                            📥 Pegar Código
                        </button>
                        <button id="devUploadGlbStudioBtn" class="devActionBtn" style="flex:1;min-width:155px;padding:8px 10px;background:#0f766e;border-color:#14b8a6;color:#ffffff;display:flex;align-items:center;justify-content:center;gap:6px;" title="Subir archivo .GLB / .GLTF desde tu ordenador a la biblioteca única">
                            📁 Subir .GLB del PC
                        </button>
                        <input type="file" id="devUploadGlbStudioInput" accept=".glb,.gltf" style="display:none;" />
                        <button id="devStudioNewBlankBtn" class="devSecondaryBtn" style="padding:8px 10px;" title="Empezar una plantilla Three.js en blanco sin sobreescribir el objeto actual">
                            ➕ En Blanco
                        </button>
                    </div>
                </div>

                <!-- SECCIÓN 2: METADATOS DEL OBJETO -->
                <div class="devSectionTitle" style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;">
                    <span>2. Propiedades del Objeto</span>
                    <span id="devCurrentModeBadge" class="devModeBadge" style="font-size:0.68rem;padding:2px 8px;"></span>
                </div>
                <div class="devPropGrid">
                    <div class="devPropField">
                        <label>Nombre:</label>
                        <input type="text" id="devItemNameInput" class="devTextInput" value="${escapeHtml(firstItem ? firstItem.name : 'Espada de Energía')}" placeholder="Nombre del objeto" />
                    </div>
                    <div class="devPropField" style="max-width:86px;">
                        <label>Icono:</label>
                        <input type="text" id="devItemIconInput" class="devTextInput" value="${escapeHtml(firstItem ? firstItem.icon : '⚔️')}" maxlength="4" style="text-align:center;font-size:1.1rem;" />
                    </div>
                    <div class="devPropField">
                        <label>Socket Sugerido:</label>
                        <select id="devItemSocketSelect" class="devSelectInput">
                            <option value="rightHand" ${firstItem && firstItem.socket === 'rightHand' ? 'selected' : ''}>✋ Mano Derecha</option>
                            <option value="leftHand" ${firstItem && firstItem.socket === 'leftHand' ? 'selected' : ''}>🤚 Mano Izquierda</option>
                            <option value="back" ${firstItem && firstItem.socket === 'back' ? 'selected' : ''}>🎒 Espalda</option>
                            <option value="head" ${firstItem && firstItem.socket === 'head' ? 'selected' : ''}>👑 Cabeza</option>
                        </select>
                    </div>
                </div>

                <!-- SECCIÓN 3A: EDITOR DE CÓDIGO THREE.JS -->
                <div id="devThreeCodeSection">
                    <div class="devSectionTitle" style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;">
                        <span>3. Código Three.js Procedural (En Vivo)</span>
                        <button id="devCompileCodeBtn" class="devSmallBtn" title="Compilar y actualizar previsualización 3D">
                            ⚡ Compilar Vista
                        </button>
                    </div>

                    <div class="devCodeEditorWrap">
                        <textarea id="devCodeEditor" class="devCodeTextarea styledScrollbar" spellcheck="false"></textarea>
                    </div>
                </div>

                <!-- SECCIÓN 3B: PROPIEDADES Y GESTIÓN DE MODELO .GLB -->
                <div id="devGlbInfoSection" class="devGlbInfoCard" style="display:none;">
                    <div class="devSectionTitle" style="margin:0 0 8px 0;">3. Archivo Binario .GLB / .GLTF</div>
                    <div id="devGlbFileMeta" class="devGlbFileMeta"></div>
                    <div class="devGlbInfoActions">
                        <button type="button" id="devGlbReplaceBtn" class="devSecondaryBtn" style="flex:1;padding:7px 10px;font-size:0.76rem;" title="Reemplazar el archivo .GLB manteniendo su nombre en biblioteca">
                            🔄 Reemplazar .GLB
                        </button>
                        <button type="button" id="devGlbDownloadFileBtn" class="devSecondaryBtn" style="padding:7px 10px;font-size:0.76rem;" title="Descargar copia del archivo .GLB">
                            ⬇️ Descargar
                        </button>
                        <button type="button" id="devGlbDeleteFileBtn" class="devSecondaryBtn" style="padding:7px 10px;font-size:0.76rem;color:#fca5a5;border-color:rgba(248,113,113,0.45);" title="Eliminar modelo de la biblioteca y disco">
                            🗑️ Eliminar
                        </button>
                    </div>
                </div>

                <!-- MÉTRICAS Y RESULTADO DE COMPILACIÓN / CARGA -->
                <div id="devCompileStatus" class="devCompileStatus">
                    <span id="devStatusIcon">✅</span>
                    <span id="devStatusMsg">Listo para compilar.</span>
                    <span id="devObjectMetrics" class="devMetricsBadge">0 mallas | 0.00 × 0.00m</span>
                </div>

                <!-- SECCIÓN 4: ACCIONES DE GUARDADO Y PRUEBA -->
                <div id="devThreeActionsBar" class="devSaveActionsBar">
                    <button id="devSaveToLibraryBtn" class="devSaveBtn">
                        💾 Guardar en Biblioteca
                    </button>
                    <button id="devSaveAsNewBtn" class="devSecondaryBtn" style="padding:8px 12px;font-size:0.78rem;" title="Crea un nuevo objeto independiente con los datos actuales">
                        📋 Guardar como Nuevo
                    </button>
                    <button id="devTestInEquipBtn" class="devActionBtn" style="background:#15803d;">
                        🎒 Probar en Acople Player
                    </button>
                </div>

                <div id="devGlbActionsBar" class="devSaveActionsBar" style="display:none;">
                    <button id="devSaveGlbMetaBtn" class="devSaveBtn">
                        💾 Guardar Nombre
                    </button>
                    <button id="devTestGlbInEquipBtn" class="devActionBtn" style="background:#15803d;">
                        🎒 Probar en Acople Player
                    </button>
                </div>

            </div>

            <!-- COLUMNA DERECHA: VIEWPORT 3D Y BIBLIOTECA ÚNICA -->
            <div class="devGenRight">
                
                <!-- 1. VIEWPORT 3D -->
                <div class="devGenViewportWrap">
                    <div class="devViewportTopBar">
                        <div class="devTopLeftTools">
                            <span class="devViewportBadge">🎨 Visor 3D Studio</span>
                            <button id="devToggleAutoRotateBtn" class="devCamBtn" title="Activar/desactivar auto-rotación">🔄 Giro: OFF</button>
                            <button id="devToggleWireframeBtn" class="devCamBtn" title="Modo alambre / Wireframe">🕸️ Malla</button>
                            <button id="devGenLightPresetBtn" class="devCamBtn" title="Alternar iluminación de estudio (Día / Noche / Neón) para revisar luces y emissive">☀️ Día</button>
                            <button id="devToggleHumanScaleBtn" class="devCamBtn" title="Mostrar silueta humana de 1.72m para comprobar proporciones reales">🧍 1.7m</button>
                            <button id="devToggleAnimateModelBtn" class="devCamBtn" title="Animar llamas, luces y orbes del modelo en vista previa">▶️ Animar</button>
                        </div>
                        <div class="devTopRightTools">
                            <button id="devExportPngBtn" class="devCamBtn" title="Guardar captura de imagen .PNG del visor 3D">📸 .PNG</button>
                            <button id="devExportGlbBtn" class="devCamBtn" title="Descargar modelo 3D actual en formato .GLB (Blender/Godot/Unity)">📦 .GLB</button>
                            <button id="devGenCamViewBtn" class="devCamBtn" title="Alternar ángulo rápido de cámara (Persp / Frontal / Perfil / Cenital)">📐 Persp</button>
                            <button id="devGenCamCenterBtn" class="devCamBtn" title="Centrar cámara">👁️ Centrar</button>
                            <button id="devGenZoomInBtn" class="devQuickZoomBtn" title="Acercar">+</button>
                            <button id="devGenZoomOutBtn" class="devQuickZoomBtn" title="Alejar">−</button>
                        </div>
                    </div>

                    <div id="devGenCanvasContainer" class="devGenCanvasContainer">
                        <canvas id="devGen3DCanvas"></canvas>
                        <div class="devViewportHint">🖱️ Arrastra para rotar 360° | Rueda para zoom</div>
                        <div id="devGenLoadingEl" class="devViewportLoading" style="display:none;">Cargando modelo 3D...</div>
                    </div>
                </div>

                <!-- 2. BANDEJA DE BIBLIOTECA ÚNICA -->
                <div class="devLibrarySection styledScrollbar">
                    <div class="devLibraryHeader" style="flex-wrap:wrap;gap:8px;">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <div class="devSectionTitle" style="margin:0;">📚 Biblioteca Única 3D <span id="devLibraryTotalCount" style="color:rgba(255,255,255,0.6);font-weight:600;"></span></div>
                            <button id="devNewItemBtn" class="devActionBtn" style="padding:4px 10px;font-size:0.74rem;background:#10b981;color:#0e1410;font-weight:700;" title="Crear un nuevo objeto Three.js desde cero">
                                ➕ Nuevo 3D
                            </button>
                            <button id="devLibQuickUploadGlbBtn" class="devActionBtn" style="padding:4px 10px;font-size:0.74rem;background:#0f766e;border-color:#14b8a6;color:#ffffff;font-weight:700;" title="Subir un archivo .GLB / .GLTF desde tu PC">
                                📁 + .GLB
                            </button>
                        </div>
                        <div class="devLibraryTools">
                            <button id="devExportJsonBtn" class="devSmallBtn" title="Exportar modelos Three.js en formato JSON">💾 Exportar</button>
                            <label class="devSmallBtn" style="cursor:pointer;" title="Importar modelos Three.js JSON">
                                📂 Importar
                                <input type="file" id="devImportJsonInput" accept=".json" style="display:none;" />
                            </label>
                            <button id="devResetLibBtn" class="devSmallBtn" style="color:#f87171;" title="Restaurar presets Three.js iniciales">🔄 Reset</button>
                        </div>
                    </div>

                    <div class="devLibrarySearchRow">
                        <div class="devLibrarySearchWrap">
                            <input type="text" id="devLibrarySearchInput" class="devLibrarySearchInput" value="${escapeHtml(genSearchQuery)}" placeholder="🔍 Buscar modelo por nombre o archivo..." autocomplete="off" />
                            <button type="button" id="devLibrarySearchClearBtn" class="devLibrarySearchClearBtn" style="display:${genSearchQuery ? 'flex' : 'none'};" title="Limpiar búsqueda">✕</button>
                        </div>
                        <div class="devLibraryFilterPills" role="group" aria-label="Filtrar tipo de modelo">
                            <button type="button" class="devLibFilterBtn ${genFilterType === 'all' ? 'active' : ''}" data-filter="all">Todos</button>
                            <button type="button" class="devLibFilterBtn ${genFilterType === 'glb' ? 'active' : ''}" data-filter="glb">GLB</button>
                            <button type="button" class="devLibFilterBtn ${genFilterType === 'custom' ? 'active' : ''}" data-filter="custom">Three.js</button>
                        </div>
                    </div>

                    <div id="devLibraryCardsGrid" class="devLibraryGrid">
                        <!-- Se puebla dinámicamente con todos los modelos unificados -->
                    </div>
                </div>

            </div>
        </div>
    `;

    // Inicializar el visor 3D
    initGenerator3DViewport();

    const pendingGlbId = sessionStorage.getItem('monteserin_studio_preview_glb_id');
    if (pendingGlbId) {
        sessionStorage.removeItem('monteserin_studio_preview_glb_id');
    }

    let loadedPendingGlb = false;
    if (pendingGlbId) {
        const initialGlbList = getUploadedModelsCatalog();
        const foundPending = initialGlbList.find(m => m.id === pendingGlbId || m.filename === pendingGlbId || `server_${m.filename}` === pendingGlbId);
        if (foundPending) {
            loadedPendingGlb = true;
            loadGlbIntoEditor(foundPending);
        }
    }

    if (!loadedPendingGlb) {
        if (firstItem) {
            loadItemIntoEditor(firstItem);
        } else {
            const firstGlb = getUploadedModelsCatalog()[0];
            if (firstGlb) {
                loadGlbIntoEditor(firstGlb);
            } else {
                compileAndPreviewCode(`
                    const group = new THREE.Group();
                    const mesh = new THREE.Mesh(
                        new THREE.BoxGeometry(0.2, 0.2, 0.2),
                        new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.2 })
                    );
                    group.add(mesh);
                    return group;
                `);
            }
        }
    }

    // Renderizar las tarjetas de la biblioteca unificada y descubrir .GLB en disco
    renderLibraryCards();
    syncServerModelsCatalog().then((syncedList) => {
        if (pendingGlbId && !loadedPendingGlb) {
            const foundAfterSync = (syncedList || []).find(m => m.id === pendingGlbId || m.filename === pendingGlbId || `server_${m.filename}` === pendingGlbId);
            if (foundAfterSync) {
                loadedPendingGlb = true;
                loadGlbIntoEditor(foundAfterSync);
                return;
            }
        }
        renderLibraryCards();
    });

    // Configurar escuchas de eventos
    setupGeneratorEvents();
}

/**
 * Inicializa la escena 3D, cámara perspectiva, luces y OrbitControls.
 */
function initGenerator3DViewport() {
    const canvas = document.getElementById('devGen3DCanvas');
    const container = document.getElementById('devGenCanvasContainer');
    if (!canvas || !container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 360;

    // 1. Escena
    genScene = new THREE.Scene();
    genScene.background = new THREE.Color(0x0e1410);

    // 2. Cámara
    genCamera = new THREE.PerspectiveCamera(45, width / height, 0.05, 50);
    genCamera.position.set(0, 0.45, 1.35);

    // 3. Renderer con sombras
    genRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
    });
    genRenderer.setSize(width, height);
    genRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    genRenderer.shadowMap.enabled = true;
    genRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 4. OrbitControls
    genControls = new OrbitControls(genCamera, canvas);
    genControls.enableDamping = true;
    genControls.dampingFactor = 0.06;
    genControls.target.set(0, 0.15, 0);
    genControls.minDistance = 0.25;
    genControls.maxDistance = 6.0;

    // 5. Luces
    genAmbientLight = new THREE.AmbientLight(0xffffff, 0.7);
    genScene.add(genAmbientLight);

    genDirLight = new THREE.DirectionalLight(0xfffaed, 1.2);
    genDirLight.position.set(2, 4, 3);
    genDirLight.castShadow = true;
    genDirLight.shadow.mapSize.width = 1024;
    genDirLight.shadow.mapSize.height = 1024;
    genScene.add(genDirLight);

    genBackLight = new THREE.DirectionalLight(0x52b788, 0.5);
    genBackLight.position.set(-2, 2, -2);
    genScene.add(genBackLight);

    applyStudioLightingPreset(genLightPreset);

    // 6. Cuadrícula de suelo de referencia estética
    genGridHelper = new THREE.GridHelper(1.8, 18, 0xd4af37, 0x1b4332);
    genGridHelper.position.y = -0.15;
    genScene.add(genGridHelper);

    // Anillo exterior decorativo
    const ringGeo = new THREE.RingGeometry(0.85, 0.88, 36);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd4af37, side: THREE.DoubleSide, transparent: true, opacity: 0.35 });
    genFloorRing = new THREE.Mesh(ringGeo, ringMat);
    genFloorRing.rotation.x = Math.PI / 2;
    genFloorRing.position.y = -0.149;
    genScene.add(genFloorRing);

    // 7. ResizeObserver
    if (genResizeObserver) genResizeObserver.disconnect();
    genResizeObserver = new ResizeObserver(() => {
        if (!container || !genRenderer || !genCamera) return;
        const newW = container.clientWidth || 500;
        const newH = container.clientHeight || 360;
        genCamera.aspect = newW / newH;
        genCamera.updateProjectionMatrix();
        genRenderer.setSize(newW, newH);
    });
    genResizeObserver.observe(container);

    // 8. Bucle de animación
    function animate() {
        genAnimationId = requestAnimationFrame(animate);

        if (genAutoRotate && genCurrentObject) {
            genCurrentObject.rotation.y += 0.015;
        }

        const nowMs = performance.now();
        if (genAnimateModel && genCurrentObject) {
            if (genMixer && genGlbClips.length > 0) {
                const dt = Math.min(0.05, Math.max(0, (nowMs - (genMixerLastTime ?? nowMs)) * 0.001));
                genMixerLastTime = nowMs;
                genMixer.update(dt);
            } else {
                applyProceduralPreviewAnimation(genCurrentObject, nowMs * 0.001);
            }
        } else {
            genMixerLastTime = null;
        }

        if (genControls) genControls.update();
        if (genRenderer && genScene && genCamera) {
            genRenderer.render(genScene, genCamera);
        }
    }
    animate();
}

function disposePreviewMixer() {
    if (genMixer) {
        try {
            genMixer.stopAllAction();
            if (genCurrentObject) genMixer.uncacheRoot(genCurrentObject);
        } catch (_) {}
        genMixer = null;
    }
    genGlbClips = [];
    genMixerLastTime = null;
}

function syncAnimateButtonUI(enabled) {
    const animateBtn = document.getElementById('devToggleAnimateModelBtn');
    if (!animateBtn) return;
    animateBtn.disabled = !enabled;
    animateBtn.style.opacity = enabled ? '1' : '0.45';
    animateBtn.classList.toggle('activeCam', Boolean(enabled && genAnimateModel));
    animateBtn.textContent = genAnimateModel && enabled ? '⏸️ Animar' : '▶️ Animar';
}

function formatGlbBytes(bytes) {
    const n = Number(bytes || 0);
    if (!n || n <= 0) return 'Tamaño desconocido';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Alterna la columna izquierda entre modo Código Three.js y modo Inspección .GLB.
 */
function switchStudioEditorMode(mode) {
    genCurrentKind = mode === 'glb' ? 'glb' : 'custom';
    const threeSec = document.getElementById('devThreeCodeSection');
    const glbSec = document.getElementById('devGlbInfoSection');
    const threeBar = document.getElementById('devThreeActionsBar');
    const glbBar = document.getElementById('devGlbActionsBar');

    if (threeSec) threeSec.style.display = genCurrentKind === 'custom' ? 'block' : 'none';
    if (glbSec) glbSec.style.display = genCurrentKind === 'glb' ? 'block' : 'none';
    if (threeBar) threeBar.style.display = genCurrentKind === 'custom' ? 'flex' : 'none';
    if (glbBar) glbBar.style.display = genCurrentKind === 'glb' ? 'flex' : 'none';

    const canAnimate = genCurrentKind === 'custom' || genGlbClips.length > 0;
    syncAnimateButtonUI(canAnimate);
}

/**
 * Carga un ítem Three.js de la biblioteca en el editor de código y en las propiedades.
 */
function loadItemIntoEditor(item) {
    if (!item) return;
    genPreviewLoadSeq++;
    const loadingEl = document.getElementById('devGenLoadingEl');
    if (loadingEl) loadingEl.style.display = 'none';

    genCurrentKind = 'custom';
    genCurrentGlbItem = null;
    genCurrentId = item.id;
    genCurrentCode = item.code || '';

    const nameInput = document.getElementById('devItemNameInput');
    const iconInput = document.getElementById('devItemIconInput');
    const socketSelect = document.getElementById('devItemSocketSelect');
    const codeEditor = document.getElementById('devCodeEditor');

    if (nameInput) nameInput.value = item.name || '';
    if (iconInput) iconInput.value = item.icon || '📦';
    if (socketSelect && item.socket) socketSelect.value = item.socket;
    if (codeEditor) codeEditor.value = item.code || '';

    switchStudioEditorMode('custom');
    compileAndPreviewCode(item.code);
    updateEditorStatusBadge();
}

/**
 * Carga y previsualiza un modelo binario .GLB / .GLTF en el Visor 3D Studio.
 */
async function loadGlbIntoEditor(glbItem) {
    if (!glbItem) return;
    const seq = ++genPreviewLoadSeq;

    genCurrentKind = 'glb';
    genCurrentGlbItem = glbItem;
    genCurrentId = glbItem.id;

    const nameInput = document.getElementById('devItemNameInput');
    const iconInput = document.getElementById('devItemIconInput');
    const socketSelect = document.getElementById('devItemSocketSelect');
    const fileMetaEl = document.getElementById('devGlbFileMeta');
    const loadingEl = document.getElementById('devGenLoadingEl');
    const statusIcon = document.getElementById('devStatusIcon');
    const statusMsg = document.getElementById('devStatusMsg');
    const metricsBadge = document.getElementById('devObjectMetrics');

    if (nameInput) nameInput.value = glbItem.name || glbItem.filename?.replace(/\.[^/.]+$/, '') || 'Modelo GLB';
    if (iconInput) iconInput.value = glbItem.icon || '🧊';
    if (socketSelect) socketSelect.value = glbItem.socket || 'rightHand';

    switchStudioEditorMode('glb');
    updateEditorStatusBadge();
    renderLibraryCards();

    const normUrl = normalizeCustomModelUrl(glbItem.url || (glbItem.filename ? `./assets/models/custom/${glbItem.filename}` : ''));
    const filename = glbItem.filename || (normUrl.split('/').pop() || '').split('?')[0] || 'modelo.glb';

    const renderMetaBlock = (statusText, statusColor) => {
        if (!fileMetaEl) return;
        fileMetaEl.innerHTML = `
            <div><strong>Archivo:</strong> <code>${escapeHtml(filename)}</code></div>
            <div><strong>Ruta repo:</strong> <code>public/assets/models/custom/${escapeHtml(filename)}</code></div>
            <div><strong>Tamaño:</strong> ${escapeHtml(formatGlbBytes(glbItem.size))} &bull; <strong>Estado:</strong> <span style="color:${statusColor};font-weight:700;">${escapeHtml(statusText)}</span></div>
        `;
    };

    renderMetaBlock('Comprobando disponibilidad...', '#94a3b8');

    if (loadingEl) {
        loadingEl.textContent = `Cargando ${filename}...`;
        loadingEl.style.display = 'flex';
    }
    if (statusIcon) statusIcon.textContent = '⏳';
    if (statusMsg) {
        statusMsg.textContent = `Cargando ${filename} en visor 3D...`;
        statusMsg.style.color = '#fbbf24';
    }

    try {
        const availability = await checkGlbAvailability(normUrl, filename);
        if (seq !== genPreviewLoadSeq || !genScene) return;

        if (availability.status === 'server') {
            renderMetaBlock('Listo en servidor / repo', '#34d399');
        } else if (availability.status === 'cache') {
            renderMetaBlock('Solo en caché local (IndexedDB)', '#fbbf24');
        } else {
            renderMetaBlock('Archivo .GLB no encontrado (usa Reemplazar .GLB)', '#f87171');
        }

        const cachedData =
            (normUrl ? await getGlbFromLocalCache(normUrl) : null) ||
            (filename ? await getGlbFromLocalCache(filename) : null);

        if (seq !== genPreviewLoadSeq || !genScene) return;

        const loader = new GLTFLoader();
        const onGltfReady = (gltf) => {
            if (seq !== genPreviewLoadSeq || !genScene) {
                if (gltf?.scene) disposeObject3D(gltf.scene);
                return;
            }
            if (loadingEl) loadingEl.style.display = 'none';

            const model = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!model) {
                if (statusIcon) statusIcon.textContent = '❌';
                if (statusMsg) {
                    statusMsg.textContent = 'El archivo .GLB no contiene ninguna escena 3D válida.';
                    statusMsg.style.color = '#f87171';
                }
                return;
            }

            disposePreviewMixer();

            if (genCurrentObject && genScene) {
                genScene.remove(genCurrentObject);
                disposeObject3D(genCurrentObject);
                genCurrentObject = null;
            }

            let meshCount = 0;
            model.traverse((node) => {
                if (node.isMesh) {
                    meshCount++;
                    node.castShadow = true;
                    node.receiveShadow = true;
                }
            });

            genCurrentObject = model;
            if (genWireframe) {
                applyWireframeMode(genCurrentObject, true);
            }

            const clips = Array.isArray(gltf.animations) ? gltf.animations.filter(Boolean) : [];
            if (clips.length > 0) {
                genGlbClips = clips;
                genMixer = new THREE.AnimationMixer(genCurrentObject);
                genGlbClips.forEach((clip) => {
                    const action = genMixer.clipAction(clip);
                    action.reset();
                    action.setLoop(THREE.LoopRepeat, Infinity);
                    action.play();
                });
                genMixer.setTime(0);
                genAnimateModel = true;
                genMixerLastTime = performance.now();
                syncAnimateButtonUI(true);
            } else {
                genAnimateModel = false;
                syncAnimateButtonUI(false);
            }

            const box = new THREE.Box3().setFromObject(genCurrentObject);
            const center = new THREE.Vector3();
            const size = new THREE.Vector3();
            if (!box.isEmpty()) {
                box.getCenter(center);
                box.getSize(size);
                genCurrentObject.position.sub(center);
            } else {
                size.set(0.5, 0.5, 0.5);
            }

            genScene.add(genCurrentObject);

            const floorY = Math.min(-0.12, -size.y * 0.5 - 0.01);
            genCurrentFloorY = floorY;
            if (genGridHelper) genGridHelper.position.y = floorY;
            if (genFloorRing) genFloorRing.position.y = floorY + 0.001;
            updateHumanScaleReference(size);

            const centeredBox = new THREE.Box3().setFromObject(genCurrentObject);
            frameCameraToBox(centeredBox);

            if (statusIcon) statusIcon.textContent = '✅';
            if (statusMsg) {
                statusMsg.textContent = clips.length > 0
                    ? `.GLB animado cargado: ${filename} (${clips.length} animación)`
                    : `.GLB cargado: ${filename}`;
                statusMsg.style.color = '#34d399';
            }
            if (metricsBadge) {
                const animInfo = clips.length > 0 ? ` | 🎬 ${clips.length} anim.` : '';
                metricsBadge.textContent = `${meshCount} malla(s) | ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)}m${animInfo}`;
            }
        };

        const onGltfError = (err) => {
            if (seq !== genPreviewLoadSeq) return;
            if (loadingEl) loadingEl.style.display = 'none';
            if (statusIcon) statusIcon.textContent = '❌';
            if (statusMsg) {
                statusMsg.textContent = `Error cargando .GLB: ${err?.message || 'Archivo inaccesible'}`;
                statusMsg.style.color = '#f87171';
            }
            if (metricsBadge) metricsBadge.textContent = '0 mallas | —';
        };

        if (availability.onServer || (!cachedData && normUrl)) {
            const versionedUrl = normUrl.startsWith('blob:') || normUrl.startsWith('data:')
                ? normUrl
                : (resolveVersionedAssetUrl(normUrl, glbItem.hash || Date.now()) || normUrl);
            loader.load(versionedUrl, onGltfReady, undefined, (err) => {
                if (cachedData && typeof cachedData === 'string') {
                    loader.load(cachedData, onGltfReady, undefined, onGltfError);
                } else if (cachedData instanceof ArrayBuffer) {
                    try {
                        loader.parse(cachedData, '', onGltfReady, onGltfError);
                    } catch (parseErr) {
                        onGltfError(parseErr);
                    }
                } else {
                    onGltfError(err);
                }
            });
        } else if (cachedData && typeof cachedData === 'string') {
            loader.load(cachedData, onGltfReady, undefined, onGltfError);
        } else if (cachedData instanceof ArrayBuffer) {
            loader.parse(cachedData, '', onGltfReady, onGltfError);
        } else {
            onGltfError(new Error('No se encontró el binario .GLB en disco ni caché local'));
        }
    } catch (err) {
        if (seq !== genPreviewLoadSeq) return;
        if (loadingEl) loadingEl.style.display = 'none';
        if (statusIcon) statusIcon.textContent = '❌';
        if (statusMsg) {
            statusMsg.textContent = `Error cargando .GLB: ${err?.message || err}`;
            statusMsg.style.color = '#f87171';
        }
    }
}

/**
 * Actualiza el badge indicador de modo (Editando vs Nuevo) y el texto del botón de guardado.
 */
function updateEditorStatusBadge() {
    const badge = document.getElementById('devCurrentModeBadge');
    const saveBtn = document.getElementById('devSaveToLibraryBtn');
    const saveAsNewBtn = document.getElementById('devSaveAsNewBtn');
    const nameInput = document.getElementById('devItemNameInput');

    if (genCurrentKind === 'glb' && genCurrentGlbItem) {
        const currentGlb = getUploadedModelsCatalog().find(m => m.id === genCurrentId) || genCurrentGlbItem;
        const name = currentGlb?.name || nameInput?.value || 'Modelo GLB';
        if (badge) {
            badge.textContent = `GLB: ${name}`;
            badge.style.background = 'rgba(20, 184, 166, 0.2)';
            badge.style.borderColor = 'rgba(20, 184, 166, 0.55)';
            badge.style.color = '#5eead4';
        }
        return;
    }

    if (genCurrentId) {
        const customItems = getCustomItems();
        const current = customItems.find(i => i.id === genCurrentId);
        const name = current ? current.name : (nameInput?.value || 'Objeto');
        if (badge) {
            badge.textContent = `Editando: ${name}`;
            badge.style.background = 'rgba(16, 185, 129, 0.2)';
            badge.style.borderColor = 'rgba(16, 185, 129, 0.5)';
            badge.style.color = '#34d399';
        }
        if (saveBtn) saveBtn.textContent = '💾 Actualizar Objeto';
        if (saveAsNewBtn) saveAsNewBtn.style.display = 'inline-flex';
    } else {
        if (badge) {
            badge.textContent = '✨ Nuevo Objeto (Sin guardar)';
            badge.style.background = 'rgba(212, 175, 55, 0.2)';
            badge.style.borderColor = 'rgba(212, 175, 55, 0.5)';
            badge.style.color = '#ffd54f';
        }
        if (saveBtn) saveBtn.textContent = '💾 Guardar en Biblioteca';
        if (saveAsNewBtn) saveAsNewBtn.style.display = 'none';
    }
}

/**
 * Limpia el editor para crear un nuevo modelo desde cero sin sobreescribir el anterior.
 */
function startNewItemClean() {
    genPreviewLoadSeq++;
    const loadingEl = document.getElementById('devGenLoadingEl');
    if (loadingEl) loadingEl.style.display = 'none';

    genCurrentKind = 'custom';
    genCurrentGlbItem = null;
    genCurrentId = null;
    genCurrentCode = `// Nuevo Objeto Three.js
const group = new THREE.Group();
group.name = "NuevoObjeto";

// Geometría base inicial de trabajo
const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.6, roughness: 0.3 })
);
group.add(mesh);

return group;`;

    const nameInput = document.getElementById('devItemNameInput');
    const iconInput = document.getElementById('devItemIconInput');
    const socketSelect = document.getElementById('devItemSocketSelect');
    const codeEditor = document.getElementById('devCodeEditor');

    if (nameInput) nameInput.value = 'Nuevo Objeto';
    if (iconInput) iconInput.value = '✨';
    if (socketSelect) socketSelect.value = 'rightHand';
    if (codeEditor) codeEditor.value = genCurrentCode;

    switchStudioEditorMode('custom');
    compileAndPreviewCode(genCurrentCode);
    renderLibraryCards();
    updateEditorStatusBadge();
    showDevToast('✨ Editor listo para crear un nuevo objeto.');
}

function disposeObject3D(root) {
    if (!root) return;
    root.traverse((node) => {
        if (node.geometry && typeof node.geometry.dispose === 'function') {
            node.geometry.dispose();
        }
        if (node.material) {
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            mats.forEach((m) => {
                if (!m) return;
                ['map', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap', 'bumpMap', 'alphaMap'].forEach((texKey) => {
                    if (m[texKey] && typeof m[texKey].dispose === 'function') {
                        m[texKey].dispose();
                    }
                });
                if (typeof m.dispose === 'function') m.dispose();
            });
        }
    });
}

function frameCameraToBox(box) {
    if (!genCamera || !genControls || !box || box.isEmpty()) return;
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    const radius = Math.max(0.14, sphere.radius);
    const fovRad = (genCamera.fov * Math.PI) / 180;
    const dist = Math.max(0.55, Math.min(5.2, (radius / Math.sin(fovRad * 0.5)) * 1.15));
    genLastFrameDist = dist;

    const dir = new THREE.Vector3(0.42, 0.34, 0.84).normalize();
    genControls.target.set(0, 0, 0);
    genCamera.position.copy(dir.multiplyScalar(dist));
    genControls.update();
}

/**
 * Compila y monta el objeto 3D en la escena del visor studio.
 */
function compileAndPreviewCode(code) {
    genCurrentCode = code;
    const statusIcon = document.getElementById('devStatusIcon');
    const statusMsg = document.getElementById('devStatusMsg');
    const metricsBadge = document.getElementById('devObjectMetrics');

    const result = buildThreeMeshFromCode(code);

    if (!result.success) {
        if (statusIcon) statusIcon.textContent = '❌';
        if (statusMsg) {
            statusMsg.textContent = result.error || 'Error de compilación.';
            statusMsg.style.color = '#f87171';
        }
        return false;
    }

    // Éxito: Retirar objeto previo y liberar GPU (geometrías, materiales, CanvasTexture)
    disposePreviewMixer();
    if (genCurrentObject && genScene) {
        genScene.remove(genCurrentObject);
        disposeObject3D(genCurrentObject);
        genCurrentObject = null;
    }

    genCurrentObject = result.object;

    if (genWireframe) {
        applyWireframeMode(genCurrentObject, true);
    }

    // Centrar en el origen relativo y ajustar suelo/cámara automáticamente
    const box = new THREE.Box3().setFromObject(genCurrentObject);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    genCurrentObject.position.sub(center);

    genScene.add(genCurrentObject);

    const floorY = Math.min(-0.12, -size.y * 0.5 - 0.01);
    genCurrentFloorY = floorY;
    if (genGridHelper) genGridHelper.position.y = floorY;
    if (genFloorRing) genFloorRing.position.y = floorY + 0.001;
    updateHumanScaleReference(size);

    const centeredBox = new THREE.Box3().setFromObject(genCurrentObject);
    frameCameraToBox(centeredBox);

    if (statusIcon) statusIcon.textContent = '✅';
    if (statusMsg) {
        statusMsg.textContent = 'Three.js compilado con éxito.';
        statusMsg.style.color = '#34d399';
    }

    if (metricsBadge && result.stats) {
        const s = result.stats.size;
        metricsBadge.textContent = `${result.stats.meshes} malla(s) | ${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)}m`;
    }

    return true;
}

/**
 * Aplica o retira modo wireframe en todos los materiales del objeto.
 */
function applyWireframeMode(root, enabled) {
    if (!root) return;
    root.traverse((node) => {
        if (node.isMesh && node.material) {
            if (Array.isArray(node.material)) {
                node.material.forEach(m => m.wireframe = enabled);
            } else {
                node.material.wireframe = enabled;
            }
        }
    });
}

/**
 * Renderiza la cuadrícula unificada de la biblioteca (Three.js + .GLB).
 * Soporta filtro por tipo, buscador en tiempo real por nombre/archivo y renombrado rápido ✏️.
 */
function renderLibraryCards() {
    const grid = document.getElementById('devLibraryCardsGrid');
    const totalCountEl = document.getElementById('devLibraryTotalCount');
    if (!grid) return;

    const customItems = getCustomItems().map((it) => ({
        kind: 'custom',
        id: it.id,
        name: it.name || 'Modelo Three.js',
        icon: it.icon || '📦',
        socket: it.socket || 'rightHand',
        subtitle: `Three.js · ${it.socket === 'leftHand' ? '🤚 Mano Izq.' : it.socket === 'back' ? '🎒 Espalda' : it.socket === 'head' ? '👑 Cabeza' : '✋ Mano Der.'}`,
        sortTs: Number(it.updatedAt || 0),
        searchStr: `${it.name || ''} ${it.category || ''} three.js`.toLowerCase(),
        raw: it
    }));

    const glbItems = getUploadedModelsCatalog().map((m) => ({
        kind: 'glb',
        id: m.id,
        name: m.name || m.filename?.replace(/\.[^/.]+$/, '').replace(/_/g, ' ') || 'Modelo GLB',
        icon: m.icon || '🧊',
        socket: m.socket || 'rightHand',
        filename: m.filename || '',
        subtitle: `GLB · ${m.filename || 'archivo.glb'}`,
        sortTs: Number(m.uploadedAt || 0),
        searchStr: `${m.name || ''} ${m.filename || ''} glb`.toLowerCase(),
        raw: m
    }));

    const allUnified = [...glbItems, ...customItems].sort((a, b) => {
        if (b.sortTs !== a.sortTs) return b.sortTs - a.sortTs;
        return a.name.localeCompare(b.name);
    });

    const query = (genSearchQuery || '').trim().toLowerCase();
    const filtered = allUnified.filter((entry) => {
        if (genFilterType !== 'all' && entry.kind !== genFilterType) return false;
        if (query && !entry.searchStr.includes(query)) return false;
        return true;
    });

    if (totalCountEl) {
        totalCountEl.textContent = (query || genFilterType !== 'all')
            ? `(${filtered.length} de ${allUnified.length})`
            : `(${allUnified.length})`;
    }

    if (allUnified.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align:center; padding:24px; color:rgba(255,255,255,0.45); font-size:0.85rem;">
                No hay modelos guardados. Pega código Three.js o sube un archivo <strong>.GLB</strong> desde tu PC.
            </div>
        `;
        return;
    }

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align:center; padding:20px; color:rgba(255,255,255,0.5); font-size:0.84rem;">
                Ningún modelo coincide con "${escapeHtml(genSearchQuery || (genFilterType === 'glb' ? 'GLB' : 'Three.js'))}".
            </div>
        `;
        return;
    }

    const nameCounts = new Map();
    allUnified.forEach(it => {
        const key = (it.name || '').trim().toLowerCase();
        nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
    });

    grid.innerHTML = filtered.map((item) => {
        const isCurrent = genCurrentId === item.id;
        const nameKey = (item.name || '').trim().toLowerCase();
        const hasDupName = (nameCounts.get(nameKey) || 0) > 1;
        const timeTag = item.sortTs
            ? new Date(item.sortTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : '';
        const dupTag = hasDupName
            ? ` <span style="font-size:0.65rem;color:#fbbf24;font-weight:600;">· ${timeTag || item.id.slice(-4)}</span>`
            : '';

        return `
            <div class="devLibCard ${isCurrent ? 'activeCard' : ''} ${item.kind === 'glb' ? 'devLibCardGlb' : ''}" data-kind="${item.kind}" data-id="${escapeHtml(item.id)}" title="${escapeHtml(item.name)} · Clic para previsualizar en Visor 3D">
                <div class="devLibCardTop">
                    <span class="devLibIcon">${escapeHtml(item.icon)}</span>
                    <div class="devLibMeta">
                        <div class="devLibNameRow">
                            <span class="devLibName" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}${dupTag}</span>
                            <button class="devRenameBtn renameCardBtn" data-kind="${item.kind}" data-id="${escapeHtml(item.id)}" title="Cambiar nombre visible">✏️</button>
                        </div>
                        <div class="devLibSocket" title="${escapeHtml(item.subtitle)}">${escapeHtml(item.subtitle)}</div>
                    </div>
                </div>
                <div class="devLibActions">
                    <button class="devSmallBtn loadCardBtn" data-kind="${item.kind}" data-id="${escapeHtml(item.id)}" title="${item.kind === 'glb' ? 'Previsualizar .GLB en el Visor 3D' : 'Cargar código en el editor y Visor 3D'}">
                        ${item.kind === 'glb' ? '👁️ Ver' : '📝 Editar'}
                    </button>
                    <button class="devSmallBtn testCardBtn" data-kind="${item.kind}" data-id="${escapeHtml(item.id)}" style="color:#34d399;" title="Probar acople en el Player en 3D">
                        🎒 Acoplar
                    </button>
                    <button class="devSmallBtn delCardBtn" data-kind="${item.kind}" data-id="${escapeHtml(item.id)}" style="color:#f87171;" title="Eliminar de la biblioteca">
                        🗑️
                    </button>
                </div>
            </div>
        `;
    }).join('');

    const openEntry = (entry) => {
        if (!entry) return;
        if (entry.kind === 'glb') {
            loadGlbIntoEditor(entry.raw);
            showDevToast(`👁️ Previsualizando .GLB: "${entry.name}"`);
        } else {
            loadItemIntoEditor(entry.raw);
            renderLibraryCards();
            showDevToast(`Cargado: "${entry.name}"`);
        }
    };

    // 1. Clic en tarjeta
    grid.querySelectorAll('.devLibCard').forEach(card => {
        card.onclick = (e) => {
            if (e.target.closest('button') || e.target.closest('input')) return;
            const id = card.getAttribute('data-id');
            const kind = card.getAttribute('data-kind');
            const target = filtered.find(i => i.id === id && i.kind === kind);
            openEntry(target);
        };
    });

    // 2. Renombrado rápido ✏️
    grid.querySelectorAll('.renameCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const kind = btn.getAttribute('data-kind');
            const target = filtered.find(i => i.id === id && i.kind === kind);
            if (!target) return;

            showDevModalDialog({
                title: '✏️ Cambiar Nombre del Modelo 3D',
                message: `Introduce el nuevo nombre visible para este modelo:`,
                input: { value: target.name, placeholder: 'Nombre del objeto 3D...' },
                confirmText: '💾 Guardar Nombre',
                cancelText: 'Cancelar',
                onConfirm: (newName) => {
                    if (newName && newName.trim() && newName.trim() !== target.name) {
                        const cleanName = newName.trim();
                        if (target.kind === 'glb') {
                            renameUploadedModel(id, cleanName);
                            if (genCurrentGlbItem && genCurrentGlbItem.id === id) {
                                genCurrentGlbItem = { ...genCurrentGlbItem, name: cleanName };
                            }
                        } else {
                            updateCustomItemName(id, cleanName);
                        }
                        if (genCurrentId === id) {
                            const nameInput = document.getElementById('devItemNameInput');
                            if (nameInput) nameInput.value = cleanName;
                            updateEditorStatusBadge();
                        }
                        renderLibraryCards();
                        showDevToast(`Nombre actualizado a: "${cleanName}"`);
                    }
                }
            });
        };
    });

    // 3. Botón Ver / Editar
    grid.querySelectorAll('.loadCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const kind = btn.getAttribute('data-kind');
            const target = filtered.find(i => i.id === id && i.kind === kind);
            openEntry(target);
        };
    });

    // 4. Botón Acoplar al Player (funciona tanto para Three.js como para .GLB)
    grid.querySelectorAll('.testCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const kind = btn.getAttribute('data-kind');
            const target = filtered.find(i => i.id === id && i.kind === kind);
            if (target) {
                switchToEquipmentTabWithItem(target.raw);
            }
        };
    });

    // 5. Botón Eliminar con comprobación de uso en el escenario
    grid.querySelectorAll('.delCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const kind = btn.getAttribute('data-kind');
            const target = filtered.find(i => i.id === id && i.kind === kind);
            if (!target) return;

            confirmAndDeleteStudioEntry(target);
        };
    });
}

function confirmAndDeleteStudioEntry(entry) {
    if (!entry) return;
    let sceneUsageWarning = '';
    if (entry.kind === 'glb') {
        const placed = getSavedWorldObjects();
        const fname = (entry.filename || '').toLowerCase();
        const normUrl = normalizeCustomModelUrl(entry.raw?.url || '');
        const count = placed.filter((o) => {
            if (!o) return false;
            if (o.sourceId === entry.id) return true;
            if (normUrl && normalizeCustomModelUrl(o.url || '') === normUrl) return true;
            if (fname && String(o.url || '').toLowerCase().endsWith('/' + fname)) return true;
            return false;
        }).length;
        if (count > 0) {
            sceneUsageWarning = `<br><br><span style="font-size:0.8rem;color:#fbbf24;">⚠️ Aviso: este .GLB está colocado ${count} vez/veces actualmente en Modo Dios.</span>`;
        }
    }

    showDevModalDialog({
        title: entry.kind === 'glb' ? '🗑️ Eliminar Modelo .GLB' : '🗑️ Eliminar Objeto 3D',
        message: `¿Estás seguro de que deseas eliminar permanentemente <strong>"${escapeHtml(entry.name)}"</strong> de tu biblioteca?${entry.kind === 'glb' ? '<br><br><span style="font-size:0.8rem;color:#fca5a5;">Se borrará de la biblioteca, caché local y de <code>public/assets/models/custom/</code>.</span>' : '<br><br><span style="font-size:0.8rem;color:#fca5a5;">Esta acción eliminará el modelo de la biblioteca y de los archivos del servidor.</span>'}${sceneUsageWarning}`,
        confirmText: '🔴 Sí, Eliminar',
        cancelText: 'Cancelar',
        isDanger: true,
        onConfirm: () => {
            const wasActive = genCurrentId === entry.id;
            if (entry.kind === 'glb') {
                deleteUploadedModel(entry.id);
            } else {
                deleteCustomItem(entry.id);
            }
            if (wasActive) {
                startNewItemClean();
            } else {
                renderLibraryCards();
            }
            showDevToast(`Modelo "${entry.name}" eliminado de la biblioteca.`);
        }
    });
}

/**
 * Guarda cambios de nombre, icono y socket de un modelo .GLB en la biblioteca.
 */
function handleSaveGlbMeta() {
    if (genCurrentKind !== 'glb' || !genCurrentGlbItem) return null;
    const nameInput = document.getElementById('devItemNameInput');
    const iconInput = document.getElementById('devItemIconInput');
    const socketSelect = document.getElementById('devItemSocketSelect');

    const cleanName = (nameInput?.value || '').trim() || genCurrentGlbItem.name || 'Modelo GLB';
    const cleanIcon = (iconInput?.value || '').trim() || '🧊';
    const cleanSocket = socketSelect?.value || 'rightHand';

    const ok = renameUploadedModel(genCurrentGlbItem.id, cleanName, {
        icon: cleanIcon,
        socket: cleanSocket
    });
    if (ok) {
        genCurrentGlbItem = {
            ...genCurrentGlbItem,
            name: cleanName,
            icon: cleanIcon,
            socket: cleanSocket
        };
        updateEditorStatusBadge();
        renderLibraryCards();
        showDevToast(`✅ Guardado "${cleanName}" en la biblioteca.`);
        return genCurrentGlbItem;
    }
    return genCurrentGlbItem;
}

/**
 * Sube un archivo .GLB / .GLTF desde el PC a disco + caché y lo abre en el Visor 3D Studio.
 */
async function uploadGlbFileToStudio(file, replaceTarget = null) {
    if (!file) return;
    const lowerName = (file.name || '').toLowerCase();
    if (!lowerName.endsWith('.glb') && !lowerName.endsWith('.gltf')) {
        showDevToast('⚠️ Selecciona un archivo válido con extensión .glb o .gltf.');
        return;
    }

    const loadingEl = document.getElementById('devGenLoadingEl');
    if (loadingEl) {
        loadingEl.textContent = `Subiendo ${file.name}...`;
        loadingEl.style.display = 'flex';
    }
    showDevToast(`⏳ Procesando "${file.name}"...`);

    const defaultPrettyName = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
    let finalModelUrl = '';
    let finalFilename = file.name;

    try {
        const res = await uploadLocalModelToServer(file);
        if (!res?.persistedToDisk || res?.fromLocalCache) {
            throw new Error(`No se confirmó el guardado físico de "${file.name}".`);
        }
        finalModelUrl = normalizeCustomModelUrl(res?.url || `./assets/models/custom/${res?.filename || file.name}`);
        finalFilename = res?.filename || file.name;
    } catch (err) {
        console.error('[Studio3D] Subida cancelada al no confirmarse en disco:', err);
        if (loadingEl) {
            loadingEl.style.display = 'none';
        }
        showDevModalDialog({
            title: '❌ Subida cancelada (no guardado en disco)',
            message: `
                <p style="margin:0 0 10px;">El modelo <strong>${escapeHtml(file.name)}</strong> no se ha registrado porque no pudo guardarse en <code>public/assets/models/custom/</code>.</p>
                <p style="margin:0; font-size:0.82rem; color:#fca5a5;">${escapeHtml(err?.message || 'Error desconocido al escribir en disco.')}</p>
            `,
            confirmText: 'Entendido',
            cancelText: 'Cerrar',
            isDanger: true
        });
        return;
    }

    const idToUse = replaceTarget?.id || `model_${finalFilename}`;
    const entryInfo = {
        id: idToUse,
        filename: finalFilename,
        name: replaceTarget?.name || defaultPrettyName,
        icon: replaceTarget?.icon || '🧊',
        socket: replaceTarget?.socket || 'rightHand',
        size: file.size || replaceTarget?.size || 0,
        url: finalModelUrl,
        uploadedAt: Date.now()
    };

    registerUploadedModel(entryInfo);
    const catalog = getUploadedModelsCatalog();
    const registered = catalog.find(m => m.id === entryInfo.id || m.filename === entryInfo.filename) || entryInfo;

    genSearchQuery = '';
    const searchInput = document.getElementById('devLibrarySearchInput');
    const clearBtn = document.getElementById('devLibrarySearchClearBtn');
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.style.display = 'none';

    if (genFilterType === 'custom') {
        genFilterType = 'all';
        document.querySelectorAll('.devLibFilterBtn').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-filter') === 'all');
        });
    }

    await loadGlbIntoEditor(registered);
    renderLibraryCards();
    showDevToast(`✅ "${registered.name}" guardado en disco y listo en la Biblioteca Única.`);
}

/**
 * Guarda o actualiza el modelo actual en la biblioteca persistente.
 */
function handleSaveCurrentItem() {
    if (genCurrentKind === 'glb') {
        return handleSaveGlbMeta();
    }
    const nameInput = document.getElementById('devItemNameInput');
    const iconInput = document.getElementById('devItemIconInput');
    const socketSelect = document.getElementById('devItemSocketSelect');
    const codeEditor = document.getElementById('devCodeEditor');

    const name = (nameInput?.value || '').trim() || 'Modelo Three.js';
    const icon = (iconInput?.value || '').trim() || '📦';
    const socket = socketSelect?.value || 'rightHand';
    const code = codeEditor?.value || genCurrentCode;

    // Verificar que compile bien antes de guardar
    const compileResult = buildThreeMeshFromCode(code);
    if (!compileResult.success) {
        showDevModalDialog({
            title: '⚠️ Error de Compilación Three.js',
            message: `No se puede guardar porque el código contiene errores:<br><br><code style="display:block;padding:8px;background:rgba(0,0,0,0.45);border-radius:6px;color:#fca5a5;">${escapeHtml(compileResult.error)}</code>`,
            confirmText: 'Entendido',
            cancelText: 'Cerrar',
            isDanger: true
        });
        return null;
    }

    const saved = saveCustomItem({
        id: genCurrentId || `item_${Date.now()}`,
        name,
        icon,
        socket,
        code,
        scale: 1.0
    });

    genCurrentId = saved.id;
    renderLibraryCards();
    updateEditorStatusBadge();
    showDevToast(`¡"${saved.name}" guardado con éxito en la biblioteca!`);
    return saved;
}

/**
 * Guarda como un nuevo objeto independiente (Copia / Duplicado).
 */
function handleSaveAsNewItem() {
    const nameInput = document.getElementById('devItemNameInput');
    const iconInput = document.getElementById('devItemIconInput');
    const socketSelect = document.getElementById('devItemSocketSelect');
    const codeEditor = document.getElementById('devCodeEditor');

    let name = (nameInput?.value || '').trim() || 'Modelo Three.js (Copia)';
    const existingNames = new Set(getCustomItems().map(i => (i.name || '').trim().toLowerCase()));
    if (existingNames.has(name.toLowerCase())) {
        let copyIdx = 1;
        let candidate = `${name} (Copia)`;
        while (existingNames.has(candidate.toLowerCase())) {
            copyIdx++;
            candidate = `${name} (Copia ${copyIdx})`;
        }
        name = candidate;
        if (nameInput) nameInput.value = name;
    }

    const icon = (iconInput?.value || '').trim() || '📦';
    const socket = socketSelect?.value || 'rightHand';
    const code = codeEditor?.value || genCurrentCode;

    const compileResult = buildThreeMeshFromCode(code);
    if (!compileResult.success) {
        showDevModalDialog({
            title: '⚠️ Error de Compilación Three.js',
            message: `No se puede guardar porque el código contiene errores:<br><br><code style="display:block;padding:8px;background:rgba(0,0,0,0.45);border-radius:6px;color:#fca5a5;">${escapeHtml(compileResult.error)}</code>`,
            confirmText: 'Entendido',
            cancelText: 'Cerrar',
            isDanger: true
        });
        return null;
    }

    const saved = saveCustomItem({
        id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        name,
        icon,
        socket,
        code,
        scale: 1.0
    });

    genCurrentId = saved.id;
    renderLibraryCards();
    updateEditorStatusBadge();
    showDevToast(`¡Copia guardada como nuevo objeto: "${saved.name}"!`);
    return saved;
}

/**
 * Salta a la pestaña de acople del player y equipa inmediatamente este ítem (Three.js o .GLB).
 */
function switchToEquipmentTabWithItem(item) {
    const saved = item || handleSaveCurrentItem();
    if (!saved) return;

    sessionStorage.setItem('monteserin_pending_equip_item_id', saved.id);

    const equipTabBtn = document.querySelector('.devTabBtn[data-tab="equipment"]');
    if (equipTabBtn) {
        equipTabBtn.click();
        showDevToast(`Acoplando "${saved.name || saved.filename}" al modelo del Player...`);
    }
}

/**
 * Configura los eventos del estudio 3D, editor de código, subida .GLB, buscador y herramientas de cámara.
 */
function setupGeneratorEvents() {
    let pendingReplaceGlbTarget = null;
    const glbFileInput = document.getElementById('devUploadGlbStudioInput');
    const uploadGlbBtn = document.getElementById('devUploadGlbStudioBtn');
    const quickUploadGlbBtn = document.getElementById('devLibQuickUploadGlbBtn');

    if (uploadGlbBtn && glbFileInput) {
        uploadGlbBtn.onclick = () => {
            pendingReplaceGlbTarget = null;
            glbFileInput.click();
        };
    }
    if (quickUploadGlbBtn && glbFileInput) {
        quickUploadGlbBtn.onclick = () => {
            pendingReplaceGlbTarget = null;
            glbFileInput.click();
        };
    }
    if (glbFileInput) {
        glbFileInput.onchange = async (e) => {
            const file = e.target.files && e.target.files[0];
            const targetToReplace = pendingReplaceGlbTarget;
            pendingReplaceGlbTarget = null;
            e.target.value = '';
            if (!file) return;
            await uploadGlbFileToStudio(file, targetToReplace);
        };
    }

    // Acciones específicas de modelo .GLB seleccionado
    const glbReplaceBtn = document.getElementById('devGlbReplaceBtn');
    if (glbReplaceBtn && glbFileInput) {
        glbReplaceBtn.onclick = () => {
            if (!genCurrentGlbItem) return;
            pendingReplaceGlbTarget = genCurrentGlbItem;
            glbFileInput.click();
        };
    }

    const glbDownloadBtn = document.getElementById('devGlbDownloadFileBtn');
    if (glbDownloadBtn) {
        glbDownloadBtn.onclick = async () => {
            if (!genCurrentGlbItem) return;
            const normUrl = normalizeCustomModelUrl(genCurrentGlbItem.url || `./assets/models/custom/${genCurrentGlbItem.filename}`);
            const filename = genCurrentGlbItem.filename || `${genCurrentGlbItem.name || 'modelo'}.glb`;
            try {
                const cached = (normUrl ? await getGlbFromLocalCache(normUrl) : null) || await getGlbFromLocalCache(filename);
                let blob;
                if (cached instanceof ArrayBuffer) {
                    blob = new Blob([cached], { type: 'model/gltf-binary' });
                } else if (typeof cached === 'string') {
                    const res = await fetch(cached);
                    blob = await res.blob();
                } else {
                    const url = resolveVersionedAssetUrl(normUrl, genCurrentGlbItem.hash || Date.now()) || normUrl;
                    const res = await fetch(url, { cache: 'no-store' });
                    if (!res.ok) throw new Error('Archivo no accesible');
                    blob = await res.blob();
                }
                const dlUrl = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = dlUrl;
                a.download = filename;
                a.click();
                setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
                showDevToast(`⬇️ Descargado ${filename}`);
            } catch (err) {
                showDevToast(`⚠️ No se pudo descargar ${filename}: ${err?.message || err}`);
            }
        };
    }

    const glbDeleteBtn = document.getElementById('devGlbDeleteFileBtn');
    if (glbDeleteBtn) {
        glbDeleteBtn.onclick = () => {
            if (!genCurrentGlbItem) return;
            confirmAndDeleteStudioEntry({
                kind: 'glb',
                id: genCurrentGlbItem.id,
                name: genCurrentGlbItem.name || genCurrentGlbItem.filename || 'Modelo GLB',
                filename: genCurrentGlbItem.filename || '',
                raw: genCurrentGlbItem
            });
        };
    }

    const saveGlbMetaBtn = document.getElementById('devSaveGlbMetaBtn');
    if (saveGlbMetaBtn) {
        saveGlbMetaBtn.onclick = () => handleSaveGlbMeta();
    }

    const testGlbInEquipBtn = document.getElementById('devTestGlbInEquipBtn');
    if (testGlbInEquipBtn) {
        testGlbInEquipBtn.onclick = () => {
            const updated = handleSaveGlbMeta();
            if (updated) switchToEquipmentTabWithItem(updated);
        };
    }

    // Buscador y filtros de la Biblioteca Única
    const searchInput = document.getElementById('devLibrarySearchInput');
    const searchClearBtn = document.getElementById('devLibrarySearchClearBtn');
    if (searchInput) {
        searchInput.oninput = () => {
            genSearchQuery = searchInput.value || '';
            if (searchClearBtn) searchClearBtn.style.display = genSearchQuery ? 'flex' : 'none';
            renderLibraryCards();
        };
    }
    if (searchClearBtn && searchInput) {
        searchClearBtn.onclick = () => {
            genSearchQuery = '';
            searchInput.value = '';
            searchClearBtn.style.display = 'none';
            renderLibraryCards();
            searchInput.focus();
        };
    }

    document.querySelectorAll('.devLibFilterBtn').forEach((btn) => {
        btn.onclick = () => {
            genFilterType = btn.getAttribute('data-filter') || 'all';
            document.querySelectorAll('.devLibFilterBtn').forEach((b) => {
                b.classList.toggle('active', b === btn);
            });
            renderLibraryCards();
        };
    });

    // Sincronización en vivo cuando otra pestaña añade o modifica modelos
    if (genUploadedModelsListener) window.removeEventListener('uploadedModelsUpdated', genUploadedModelsListener);
    if (genCustomItemsListener) window.removeEventListener('customItemsUpdated', genCustomItemsListener);
    genUploadedModelsListener = () => renderLibraryCards();
    genCustomItemsListener = () => renderLibraryCards();
    window.addEventListener('uploadedModelsUpdated', genUploadedModelsListener);
    window.addEventListener('customItemsUpdated', genCustomItemsListener);

    // 1. Pegar código Three.js r128 generado en el chat y compilar en 1 clic
    const pasteExtBtn = document.getElementById('devPasteExternalCodeBtn');
    if (pasteExtBtn) {
        const inferModelNameFromCode = (codeText) => {
            const groupNameMatch = codeText.match(/group\.name\s*=\s*['"`]([^'"`]{2,36})['"`]/);
            if (groupNameMatch && groupNameMatch[1] && groupNameMatch[1] !== 'NuevoObjeto') {
                return groupNameMatch[1].replace(/([a-z])([A-Z])/g, '$1 $2').trim();
            }
            const commentMatch = codeText.match(/^\s*\/\/\s*([^\n]{2,36})/m);
            if (commentMatch && commentMatch[1]) {
                return commentMatch[1].trim();
            }
            return 'Modelo del Chat';
        };

        const applyExternalCode = (rawText) => {
            const clean = sanitizeAndUpgradeR128ThreeCode(rawText);
            if (!clean) {
                showDevToast('⚠️ El texto pegado está vacío.');
                return;
            }
            genPreviewLoadSeq++;
            const loadingEl = document.getElementById('devGenLoadingEl');
            if (loadingEl) loadingEl.style.display = 'none';

            genCurrentKind = 'custom';
            genCurrentGlbItem = null;
            switchStudioEditorMode('custom');

            const codeEditor = document.getElementById('devCodeEditor');
            const nameInput = document.getElementById('devItemNameInput');
            if (codeEditor) codeEditor.value = clean;
            if (nameInput) {
                nameInput.value = inferModelNameFromCode(clean);
            }
            genCurrentId = null;
            const ok = compileAndPreviewCode(clean);
            renderLibraryCards();
            updateEditorStatusBadge();
            if (ok) {
                showDevToast('✅ Código del chat compilado. Pulsa "Guardar en Biblioteca" para conservarlo.');
            }
        };

        pasteExtBtn.onclick = async () => {
            try {
                if (navigator.clipboard && navigator.clipboard.readText) {
                    const clip = await navigator.clipboard.readText();
                    if (clip && clip.trim()) {
                        applyExternalCode(clip);
                        return;
                    }
                }
            } catch (_) {}

            showDevModalDialog({
                title: '📥 Pegar Código Three.js del Chat',
                message: `Pega aquí el código Three.js (r128) generado en el chat y se limpiará y compilará automáticamente:<textarea id="devModalPasteCodeArea" placeholder="const group = new THREE.Group(); ... return group;" style="width:100%;height:180px;margin-top:10px;background:#080d0a;color:#86efac;border:1px solid #10b981;border-radius:6px;padding:8px;font-family:monospace;font-size:0.74rem;resize:vertical;"></textarea>`,
                confirmText: '⚡ Compilar Código',
                cancelText: 'Cancelar',
                onConfirm: () => {
                    const ta = document.getElementById('devModalPasteCodeArea');
                    if (ta) applyExternalCode(ta.value);
                }
            });
            setTimeout(() => {
                const ta = document.getElementById('devModalPasteCodeArea');
                if (ta) ta.focus();
            }, 60);
        };
    }

    // 2. Compilar código Three.js manualmente
    const compileBtn = document.getElementById('devCompileCodeBtn');
    const codeEditor = document.getElementById('devCodeEditor');
    if (compileBtn && codeEditor) {
        compileBtn.onclick = () => {
            compileAndPreviewCode(codeEditor.value);
            showDevToast('Vista 3D actualizada.');
        };

        // Atajo Ctrl+Enter dentro del textarea para compilar
        codeEditor.onkeydown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                compileBtn.click();
            }
        };
    }

    // 3. Botones Nuevo Objeto (Limpio) en columna izquierda y cabecera de biblioteca
    const newBlankBtn = document.getElementById('devStudioNewBlankBtn');
    if (newBlankBtn) {
        newBlankBtn.onclick = () => startNewItemClean();
    }
    const newItemBtn = document.getElementById('devNewItemBtn');
    if (newItemBtn) {
        newItemBtn.onclick = () => startNewItemClean();
    }

    // 6. Guardar en biblioteca (Actualizar o Crear según genCurrentId)
    const saveBtn = document.getElementById('devSaveToLibraryBtn');
    if (saveBtn) {
        saveBtn.onclick = () => {
            handleSaveCurrentItem();
        };
    }

    // 7. Guardar como Nuevo / Duplicar
    const saveAsNewBtn = document.getElementById('devSaveAsNewBtn');
    if (saveAsNewBtn) {
        saveAsNewBtn.onclick = () => {
            handleSaveAsNewItem();
        };
    }

    // 8. Probar en acople
    const testBtn = document.getElementById('devTestInEquipBtn');
    if (testBtn) {
        testBtn.onclick = () => {
            switchToEquipmentTabWithItem();
        };
    }

    // Actualizar badge inicial
    updateEditorStatusBadge();

    // 7. Herramientas de visualización (Auto-rotate, Wireframe, Centrar, Zoom)
    const rotateBtn = document.getElementById('devToggleAutoRotateBtn');
    if (rotateBtn) {
        rotateBtn.onclick = () => {
            genAutoRotate = !genAutoRotate;
            rotateBtn.textContent = genAutoRotate ? '🔄 Giro: ON' : '🔄 Giro: OFF';
            rotateBtn.classList.toggle('activeCam', genAutoRotate);
        };
    }

    const wireframeBtn = document.getElementById('devToggleWireframeBtn');
    if (wireframeBtn) {
        wireframeBtn.onclick = () => {
            genWireframe = !genWireframe;
            wireframeBtn.classList.toggle('activeCam', genWireframe);
            if (genCurrentObject) {
                applyWireframeMode(genCurrentObject, genWireframe);
            }
        };
    }

    const lightPresetBtn = document.getElementById('devGenLightPresetBtn');
    if (lightPresetBtn) {
        applyStudioLightingPreset(genLightPreset);
        lightPresetBtn.onclick = () => {
            const order = ['day', 'night', 'neon'];
            const nextIdx = (order.indexOf(genLightPreset) + 1) % order.length;
            applyStudioLightingPreset(order[nextIdx]);
        };
    }

    const humanScaleBtn = document.getElementById('devToggleHumanScaleBtn');
    if (humanScaleBtn) {
        humanScaleBtn.classList.toggle('activeCam', genShowHumanScale);
        humanScaleBtn.onclick = () => {
            genShowHumanScale = !genShowHumanScale;
            humanScaleBtn.classList.toggle('activeCam', genShowHumanScale);
            const curSize = new THREE.Vector3(0.6, 0.8, 0.6);
            if (genCurrentObject) {
                new THREE.Box3().setFromObject(genCurrentObject).getSize(curSize);
            }
            updateHumanScaleReference(curSize);
        };
    }

    const animateBtn = document.getElementById('devToggleAnimateModelBtn');
    if (animateBtn) {
        syncAnimateButtonUI(genCurrentKind === 'custom' || genGlbClips.length > 0);
        animateBtn.onclick = () => {
            genAnimateModel = !genAnimateModel;
            genMixerLastTime = genAnimateModel ? performance.now() : null;
            syncAnimateButtonUI(genCurrentKind === 'custom' || genGlbClips.length > 0);
            if (!genAnimateModel && genCurrentObject) {
                if (genMixer) genMixer.setTime(0);
                resetProceduralPreviewAnimation(genCurrentObject);
            }
        };
    }

    const exportPngBtn = document.getElementById('devExportPngBtn');
    if (exportPngBtn) {
        exportPngBtn.onclick = () => {
            if (!genRenderer || !genScene || !genCamera || !genCurrentObject) {
                showDevToast('⚠️ Compila o carga un modelo 3D antes de capturar .PNG.');
                return;
            }
            try {
                genRenderer.render(genScene, genCamera);
                const dataUrl = genRenderer.domElement.toDataURL('image/png');
                const rawName = (document.getElementById('devItemNameInput')?.value || 'modelo_3d').trim();
                const safeName = rawName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'modelo_3d';
                const a = document.createElement('a');
                a.href = dataUrl;
                a.download = `${safeName}.png`;
                a.click();
                showDevToast(`📸 Captura exportada como ${a.download}`);
            } catch (err) {
                showDevToast(`⚠️ No se pudo capturar .PNG: ${err.message}`);
            }
        };
    }

    const exportGlbBtn = document.getElementById('devExportGlbBtn');
    if (exportGlbBtn) {
        exportGlbBtn.onclick = () => {
            if (!genCurrentObject) {
                showDevToast('⚠️ Compila o carga un modelo 3D antes de exportar a .GLB.');
                return;
            }
            const wasWireframe = genWireframe;
            try {
                if (genAnimateModel) {
                    if (genMixer) genMixer.setTime(0);
                    resetProceduralPreviewAnimation(genCurrentObject);
                }
                if (wasWireframe) applyWireframeMode(genCurrentObject, false);
                const exporter = new GLTFExporter();
                const rawName = (document.getElementById('devItemNameInput')?.value || 'modelo_3d').trim();
                const safeName = rawName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'modelo_3d';
                exporter.parse(
                    genCurrentObject,
                    (result) => {
                        if (wasWireframe && genCurrentObject) applyWireframeMode(genCurrentObject, true);
                        const isBin = result instanceof ArrayBuffer;
                        const blob = isBin
                            ? new Blob([result], { type: 'model/gltf-binary' })
                            : new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${safeName}.${isBin ? 'glb' : 'gltf'}`;
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                        showDevToast(`📦 Modelo exportado como ${a.download}`);
                    },
                    { binary: true, animations: genGlbClips.length > 0 ? genGlbClips : [] }
                );
            } catch (err) {
                if (wasWireframe && genCurrentObject) applyWireframeMode(genCurrentObject, true);
                showDevToast(`⚠️ No se pudo exportar a .GLB: ${err.message}`);
            }
        };
    }

    let camViewIdx = 0;
    const camViews = [
        { label: '📐 Persp', dir: new THREE.Vector3(0.42, 0.34, 0.84) },
        { label: '📐 Frontal', dir: new THREE.Vector3(0, 0.08, 1) },
        { label: '📐 Perfil', dir: new THREE.Vector3(1, 0.08, 0) },
        { label: '📐 Cenital', dir: new THREE.Vector3(0, 1, 0.08) }
    ];
    const camViewBtn = document.getElementById('devGenCamViewBtn');
    if (camViewBtn) {
        camViewBtn.onclick = () => {
            if (!genCamera || !genControls) return;
            camViewIdx = (camViewIdx + 1) % camViews.length;
            const v = camViews[camViewIdx];
            camViewBtn.textContent = v.label;
            const dist = genLastFrameDist || 1.35;
            genControls.target.set(0, 0, 0);
            genCamera.position.copy(v.dir.clone().normalize().multiplyScalar(dist));
            genControls.update();
        };
    }

    const centerBtn = document.getElementById('devGenCamCenterBtn');
    if (centerBtn) {
        centerBtn.onclick = () => {
            if (genCamera && genControls) {
                camViewIdx = 0;
                if (camViewBtn) camViewBtn.textContent = '📐 Persp';
                if (genCurrentObject) {
                    const box = new THREE.Box3().setFromObject(genCurrentObject);
                    frameCameraToBox(box);
                } else {
                    genControls.target.set(0, 0, 0);
                    genCamera.position.set(0, 0.45, genLastFrameDist || 1.35);
                    genControls.update();
                }
            }
        };
    }

    const zoomInBtn = document.getElementById('devGenZoomInBtn');
    if (zoomInBtn) {
        zoomInBtn.onclick = () => {
            if (genCamera && genControls) {
                const dir = new THREE.Vector3().subVectors(genControls.target, genCamera.position).normalize();
                genCamera.position.addScaledVector(dir, 0.25);
                genControls.update();
            }
        };
    }

    const zoomOutBtn = document.getElementById('devGenZoomOutBtn');
    if (zoomOutBtn) {
        zoomOutBtn.onclick = () => {
            if (genCamera && genControls) {
                const dir = new THREE.Vector3().subVectors(genCamera.position, genControls.target).normalize();
                genCamera.position.addScaledVector(dir, 0.25);
                genControls.update();
            }
        };
    }

    // 8. Utilidades de biblioteca (Exportar / Importar / Reset)
    const exportBtn = document.getElementById('devExportJsonBtn');
    if (exportBtn) {
        exportBtn.onclick = () => {
            const jsonStr = exportItemsJSON();
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `monteserin_custom_3d_items_${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            showDevToast('Biblioteca exportada como archivo JSON.');
        };
    }

    const importInput = document.getElementById('devImportJsonInput');
    if (importInput) {
        importInput.onchange = (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (evt) => {
                const res = importItemsJSON(evt.target.result);
                if (res.success) {
                    renderLibraryCards();
                    showDevToast(`¡${res.count} objetos importados exitosamente!`);
                } else {
                    showDevToast(`⚠️ Error importando: ${res.error || 'Archivo inválido'}`);
                }
            };
            reader.readAsText(file);
        };
    }

    const resetLibBtn = document.getElementById('devResetLibBtn');
    if (resetLibBtn) {
        resetLibBtn.onclick = () => {
            showDevModalDialog({
                title: '🔄 Restablecer Biblioteca de Fábrica',
                message: '¿Estás seguro de que deseas restaurar las plantillas predeterminadas de fábrica?<br><br><span style="font-size:0.8rem;color:#fca5a5;">Los modelos se restablecerán a la configuración original de fábrica.</span>',
                confirmText: '🔄 Sí, Restablecer',
                cancelText: 'Cancelar',
                isDanger: true,
                onConfirm: () => {
                    resetCustomLibrary();
                    renderLibraryCards();
                    showDevToast('Biblioteca restablecida a fábrica.');
                }
            });
        };
    }
}

/**
 * Limpieza de recursos y bucle de render cuando se cierra o cambia de pestaña.
 */
export function cleanupModelGeneratorDebugger() {
    genPreviewLoadSeq++;
    if (genUploadedModelsListener) {
        window.removeEventListener('uploadedModelsUpdated', genUploadedModelsListener);
        genUploadedModelsListener = null;
    }
    if (genCustomItemsListener) {
        window.removeEventListener('customItemsUpdated', genCustomItemsListener);
        genCustomItemsListener = null;
    }
    if (genAnimationId) {
        cancelAnimationFrame(genAnimationId);
        genAnimationId = null;
    }
    if (genResizeObserver) {
        genResizeObserver.disconnect();
        genResizeObserver = null;
    }
    disposePreviewMixer();
    if (genCurrentObject) {
        disposeObject3D(genCurrentObject);
        genCurrentObject = null;
    }
    if (genControls) {
        genControls.dispose();
        genControls = null;
    }
    if (genRenderer) {
        try {
            genRenderer.forceContextLoss();
            genRenderer.dispose();
        } catch (_) {}
        genRenderer = null;
    }
    if (genHumanRefGroup) {
        disposeObject3D(genHumanRefGroup);
        genHumanRefGroup = null;
    }
    genScene = null;
    genCamera = null;
    genGridHelper = null;
    genFloorRing = null;
    genAmbientLight = null;
    genDirLight = null;
    genBackLight = null;
}

/**
 * Crea o reposiciona una silueta humana translúcida de 1.72m para referencia de escala real.
 */
function updateHumanScaleReference(modelSize) {
    if (!genScene) return;
    if (!genShowHumanScale) {
        if (genHumanRefGroup) genHumanRefGroup.visible = false;
        return;
    }

    if (!genHumanRefGroup) {
        const hg = new THREE.Group();
        hg.name = 'ReferenciaEscalaHumana';
        const refMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.28,
            roughness: 0.4,
            metalness: 0.1,
            depthWrite: false
        });
        const addPart = (geo, x, y, z) => {
            const m = new THREE.Mesh(geo, refMat);
            m.position.set(x, y, z);
            hg.add(m);
        };
        // Altura total ~1.72m apoyada exactamente en y = 0 local
        addPart(new THREE.CylinderGeometry(0.06, 0.055, 0.78, 10), -0.09, 0.39, 0);
        addPart(new THREE.CylinderGeometry(0.06, 0.055, 0.78, 10), 0.09, 0.39, 0);
        addPart(new THREE.BoxGeometry(0.34, 0.54, 0.18), 0, 1.05, 0);
        addPart(new THREE.CylinderGeometry(0.042, 0.038, 0.54, 10), -0.23, 1.04, 0);
        addPart(new THREE.CylinderGeometry(0.042, 0.038, 0.54, 10), 0.23, 1.04, 0);
        addPart(new THREE.SphereGeometry(0.115, 16, 14), 0, 1.56, 0);
        genHumanRefGroup = hg;
        genScene.add(genHumanRefGroup);
    }

    const offsetX = -Math.max(0.72, (modelSize?.x || 0.6) * 0.62 + 0.34);
    genHumanRefGroup.position.set(offsetX, genCurrentFloorY, -0.15);
    genHumanRefGroup.visible = true;
}

/**
 * Aplica animación en vivo sutil sobre luces, llamas y cristales/orbes en vista previa.
 */
function applyProceduralPreviewAnimation(root, t) {
    let idx = 0;
    root.traverse((node) => {
        idx++;
        if (node.name === 'chestLidPivot' || node.name === 'boxLidPivot') {
            const phase = (Math.sin(t * 1.9 - Math.PI * 0.5) + 1) * 0.5;
            const eased = phase * phase * (3 - 2 * phase);
            node.rotation.x = -1.78 * eased;
            return;
        }
        if (node.isLight) {
            if (node.userData._animBaseIntensity === undefined) {
                node.userData._animBaseIntensity = node.intensity;
            }
            node.intensity = node.userData._animBaseIntensity * (0.85 + Math.sin(t * 13.5 + idx * 1.7) * 0.15);
        } else if (node.isMesh && node.material) {
            const mat = Array.isArray(node.material) ? node.material[0] : node.material;
            const hasGlow = mat?.emissive && mat.emissive.getHex() !== 0 && (mat.emissiveIntensity ?? 1) >= 0.9;
            if (!hasGlow) return;
            const geoType = node.geometry?.type;
            if (geoType === 'ConeGeometry') {
                if (!node.userData._animBaseScaleY) node.userData._animBaseScaleY = node.scale.y;
                node.scale.y = node.userData._animBaseScaleY * (0.90 + Math.sin(t * 15.0 + idx) * 0.14);
            } else if (geoType === 'OctahedronGeometry' || geoType === 'SphereGeometry') {
                if (node.userData._animBasePosY === undefined) {
                    node.userData._animBasePosY = node.position.y;
                    node.userData._animBaseRotY = node.rotation.y;
                }
                node.position.y = node.userData._animBasePosY + Math.sin(t * 3.0 + idx) * 0.022;
                node.rotation.y = node.userData._animBaseRotY + t * 0.9;
            }
        }
    });
}

function resetProceduralPreviewAnimation(root) {
    root.traverse((node) => {
        if (node.name === 'chestLidPivot' || node.name === 'boxLidPivot') {
            node.rotation.x = 0;
        }
        if (node.isLight && node.userData._animBaseIntensity !== undefined) {
            node.intensity = node.userData._animBaseIntensity;
        }
        if (node.isMesh) {
            if (node.userData._animBaseScaleY !== undefined) node.scale.y = node.userData._animBaseScaleY;
            if (node.userData._animBasePosY !== undefined) node.position.y = node.userData._animBasePosY;
            if (node.userData._animBaseRotY !== undefined) node.rotation.y = node.userData._animBaseRotY;
        }
    });
}

/**
 * Alterna la iluminación del visor 3D entre Día, Noche y Neón para inspeccionar emisivos y PointLights.
 */
function applyStudioLightingPreset(preset) {
    genLightPreset = ['day', 'night', 'neon'].includes(preset) ? preset : 'day';
    const btn = document.getElementById('devGenLightPresetBtn');

    if (genLightPreset === 'night') {
        if (genScene) genScene.background = new THREE.Color(0x04070d);
        if (genAmbientLight) {
            genAmbientLight.color.setHex(0x64748b);
            genAmbientLight.intensity = 0.22;
        }
        if (genDirLight) {
            genDirLight.color.setHex(0x93c5fd);
            genDirLight.intensity = 0.38;
        }
        if (genBackLight) {
            genBackLight.color.setHex(0x1e3a8a);
            genBackLight.intensity = 0.45;
        }
        if (genFloorRing?.material) {
            genFloorRing.material.color.setHex(0x38bdf8);
            genFloorRing.material.opacity = 0.25;
        }
        if (btn) {
            btn.textContent = '🌙 Noche';
            btn.classList.add('activeCam');
        }
    } else if (genLightPreset === 'neon') {
        if (genScene) genScene.background = new THREE.Color(0x0b0514);
        if (genAmbientLight) {
            genAmbientLight.color.setHex(0x4c1d95);
            genAmbientLight.intensity = 0.32;
        }
        if (genDirLight) {
            genDirLight.color.setHex(0x22d3ee);
            genDirLight.intensity = 0.72;
        }
        if (genBackLight) {
            genBackLight.color.setHex(0xf43f5e);
            genBackLight.intensity = 0.95;
        }
        if (genFloorRing?.material) {
            genFloorRing.material.color.setHex(0x22d3ee);
            genFloorRing.material.opacity = 0.45;
        }
        if (btn) {
            btn.textContent = '⚡ Neón';
            btn.classList.add('activeCam');
        }
    } else {
        if (genScene) genScene.background = new THREE.Color(0x0e1410);
        if (genAmbientLight) {
            genAmbientLight.color.setHex(0xffffff);
            genAmbientLight.intensity = 0.7;
        }
        if (genDirLight) {
            genDirLight.color.setHex(0xfffaed);
            genDirLight.intensity = 1.2;
        }
        if (genBackLight) {
            genBackLight.color.setHex(0x52b788);
            genBackLight.intensity = 0.5;
        }
        if (genFloorRing?.material) {
            genFloorRing.material.color.setHex(0xd4af37);
            genFloorRing.material.opacity = 0.35;
        }
        if (btn) {
            btn.textContent = '☀️ Día';
            btn.classList.remove('activeCam');
        }
    }
}

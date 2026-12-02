/* ======================================================
   MONTESERIN ACADEMY - 3D MODEL GENERATOR & STUDIO (DEV TAB)
   Pestaña dedicada para generar, editar y compilar modelos
   Three.js mediante prompts de texto, código en vivo y
   guardado persistente en la biblioteca de objetos.
   ====================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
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
import { generateThreeModelFromPrompt, buildThreeExternalChatPrompt } from '../systems/threeGeneratorEngine.js';
import {
    getAvailableConceptOptions,
    getCustomSpanishMappings,
    saveCustomSpanishMapping,
    deleteCustomSpanishMapping,
    getOnlineLearnedCacheEntries,
    deleteOnlineLearnedCacheEntry,
    clearOnlineLearnedCache,
    exportSemanticDictionaryJSON,
    importSemanticDictionaryJSON
} from '../systems/semanticLexiconResolver.js';
import {
    isLocalNeuralEnabled,
    setLocalNeuralEnabled,
    hasCachedNeuralVectors,
    warmupLocalNeuralEngine
} from '../systems/localSemanticEmbeddings.js';
import {
    isGeminiThreeEnabled,
    setGeminiThreeEnabled,
    sanitizeAndUpgradeR128ThreeCode
} from '../systems/threeCodeSandbox.js';
import { showDevModalDialog, escapeHtml } from './devModalDialog.js';
import { showDevToast } from './devPanel.js';

// Estado del visor 3D del generador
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
let genMaterialOverride = 'auto';
let genVariantIndex = 0;
let genLastPrompt = '';
let genPivotMode = 'auto';
const genPromptHistory = [];

export function renderModelGeneratorTab(container) {
    const customItems = getCustomItems();
    const firstItem = customItems[0];

    container.innerHTML = `
        <div class="devGenWrapper">
            <!-- COLUMNA IZQUIERDA: PROMPT, EDITOR Y ACCIONES -->
            <div class="devGenLeft styledScrollbar">
                
                <!-- SECCIÓN 1: PROMPT GENERADOR -->
                <div class="devSectionTitle">1. Generación Semántica 3D (Catálogo Local + IA Gemini)</div>
                <div class="devPromptWrap">
                    <textarea id="devGenPromptInput" class="devPromptTextarea" placeholder="Describe un objeto, partes o escenas compuestas... Ej: Mesa de madera con cuatro sillas alrededor, Cofre del tesoro con cristal verde dentro, Robot con dos antenas y ruedas, Aparato para alumbrar en la oscuridad..."></textarea>
                    
                    <!-- CHIPS DE INSPIRACIÓN RÁPIDA -->
                    <div class="devPromptChips">
                        <button class="devChipBtn" data-prompt="Mesa de madera con cuatro sillas alrededor" data-socket="rightHand">🪑 Mesa + 4 Sillas</button>
                        <button class="devChipBtn" data-prompt="Caja de madera con cristal verde dentro" data-socket="rightHand">💎 Caja + Cristal Dentro</button>
                        <button class="devChipBtn" data-prompt="Mesa roja con taza blanca encima" data-socket="rightHand">☕ Mesa + Taza</button>
                        <button class="devChipBtn" data-prompt="Robot con dos antenas y ruedas" data-socket="rightHand">🤖 Robot + Antenas</button>
                        <button class="devChipBtn" data-prompt="Espada enorme con punta dorada y luz verde" data-socket="rightHand">⚔️ Espada Partes</button>
                        <button class="devChipBtn" data-prompt="Coche deportivo rojo metalizado" data-socket="rightHand">🏎️ Coche 3D</button>
                        <button class="devChipBtn" data-prompt="Guitarra acústica de madera" data-socket="rightHand">🎸 Guitarra</button>
                        <button class="devChipBtn" data-prompt="Destral medieval de hierro" data-socket="rightHand">🪓 Hacha Curva</button>
                        <button class="devChipBtn" data-prompt="Escudo rúnico azul dorado" data-socket="leftHand">🛡️ Escudo</button>
                        <button class="devChipBtn" data-prompt="Aparato para alumbrar en la oscuridad" data-socket="rightHand">🔦 Descriptivo</button>
                    </div>

                    <div class="devFinishBar">
                        <span class="devFinishLabel">Acabado:</span>
                        <button type="button" class="devFinishBtn ${genMaterialOverride === 'auto' ? 'active' : ''}" data-finish="auto">Auto</button>
                        <button type="button" class="devFinishBtn ${genMaterialOverride === 'matte' ? 'active' : ''}" data-finish="matte">🪵 Mate</button>
                        <button type="button" class="devFinishBtn ${genMaterialOverride === 'metal' ? 'active' : ''}" data-finish="metal">✨ Metal</button>
                        <button type="button" class="devFinishBtn ${genMaterialOverride === 'glass' ? 'active' : ''}" data-finish="glass">💎 Cristal</button>
                        <button type="button" class="devFinishBtn ${genMaterialOverride === 'neon' ? 'active' : ''}" data-finish="neon">⚡ Neón</button>
                        <button type="button" id="devGenVariantBtn" class="devSecondaryBtn" style="margin-left:auto;padding:3px 8px;font-size:0.7rem;" title="Genera otra variante cromática / acabado para el mismo prompt">🎲 Otra Variante</button>
                        <button type="button" id="devGenPivotToggleBtn" class="devSecondaryBtn" style="padding:3px 8px;font-size:0.7rem;" title="Cambia entre Pivote Auto (centra cabeza/espalda) y Pivote Centrado para cualquier socket">🎯 Pivote: ${genPivotMode === 'center' ? 'Centro' : 'Auto'}</button>
                    </div>

                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                        <button id="devGenSubmitBtn" class="devActionBtn" style="flex:1;min-width:155px;padding:8px 12px;display:flex;align-items:center;justify-content:center;gap:6px;">
                            <span>✨ Generar Modelo 3D</span>
                        </button>
                        <button id="devTeachWordBtn" class="devSecondaryBtn" style="padding:8px 10px;" title="Abre el gestor unificado del Diccionario Español (palabras enseñadas, caché online y exportar/importar JSON)">
                            🎓 Diccionario ES
                        </button>
                        <button id="devCopyExternalPromptBtn" class="devSecondaryBtn" style="padding:8px 10px;" title="Copia un prompt listo para pegar en ChatGPT, Gemini Web, Claude o DeepSeek gratis">
                            📋 Chat IA
                        </button>
                        <button id="devPasteExternalCodeBtn" class="devSecondaryBtn" style="padding:8px 10px;" title="Pega código Three.js devuelto por un chat externo y compílalo al instante">
                            📥 Pegar
                        </button>
                        <button id="devGenClearBtn" class="devSecondaryBtn" style="padding:8px 10px;" title="Limpiar prompt">
                            🧹
                        </button>
                    </div>

                    <div class="devNeuralBar">
                        <label class="devNeuralToggleLabel" title="Activa comprensión neuronal local en navegador (Transformers.js) para frases largas sin nombrar el objeto. 1ª carga descarga ~110 MB en caché local del PC.">
                            <input type="checkbox" id="devNeuralToggle" ${isLocalNeuralEnabled() ? 'checked' : ''} />
                            <span>🧠 IA Semántica Local (Transformers.js)</span>
                        </label>
                        <span id="devNeuralStatus" class="devNeuralStatus">
                            ${hasCachedNeuralVectors() ? '⚡ Caché lista' : (isLocalNeuralEnabled() ? '⏳ Listo para cargar' : '💤 Desactivada (bajo demanda)')}
                        </span>
                    </div>

                    <div class="devGeminiBar">
                        <label class="devGeminiToggleLabel" title="Modo híbrido: el catálogo local responde sin coste y Gemini API genera modelos Three.js r128 nuevos cuando no existe plantilla exacta.">
                            <input type="checkbox" id="devGeminiToggle" ${isGeminiThreeEnabled() ? 'checked' : ''} />
                            <span>✨ IA Gemini (fuera de catálogo)</span>
                        </label>
                        <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                            <span id="devGeminiStatus" class="devGeminiStatus">
                                ${isGeminiThreeEnabled() ? '⚡ Respaldo híbrido activo' : '💤 Desactivada'}
                            </span>
                            <button type="button" id="devForceGeminiBtn" class="devSmallBtn" style="padding:2px 7px;font-size:0.68rem;" title="Genera el prompt actual directamente con Gemini API aunque exista plantilla local">✨ Forzar Gemini</button>
                        </div>
                    </div>

                    <div id="devPromptHistoryBar" class="devPromptHistoryBar" style="display:none;"></div>
                    <div id="devResolutionSourceBadge" class="devResolutionBadge" style="display:none;"></div>
                </div>

                <!-- SECCIÓN 2: METADATOS DEL OBJETO -->
                <div class="devSectionTitle" style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;">
                    <span>2. Propiedades del Objeto</span>
                    <span id="devCurrentModeBadge" class="devModeBadge" style="font-size:0.68rem;padding:2px 8px;"></span>
                </div>
                <div class="devPropGrid">
                    <div class="devPropField">
                        <label>Nombre:</label>
                        <input type="text" id="devItemNameInput" class="devTextInput" value="${escapeHtml(firstItem ? firstItem.name : 'Espada de Energía')}" placeholder="Nombre del objeto" />
                    </div>
                    <div class="devPropField" style="max-width:90px;">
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

                <!-- SECCIÓN 3: EDITOR DE CÓDIGO THREE.JS -->
                <div class="devSectionTitle" style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;">
                    <span>3. Código Three.js Procedural (En Vivo)</span>
                    <button id="devCompileCodeBtn" class="devSmallBtn" title="Compilar y actualizar previsualización 3D">
                        ⚡ Compilar Vista
                    </button>
                </div>

                <div class="devCodeEditorWrap">
                    <textarea id="devCodeEditor" class="devCodeTextarea styledScrollbar" spellcheck="false"></textarea>
                </div>

                <!-- MÉTRICAS Y RESULTADO DE COMPILACIÓN -->
                <div id="devCompileStatus" class="devCompileStatus">
                    <span id="devStatusIcon">✅</span>
                    <span id="devStatusMsg">Listo para compilar.</span>
                    <span id="devObjectMetrics" class="devMetricsBadge">0 mallas | 0.00 × 0.00m</span>
                </div>

                <!-- SECCIÓN 4: ACCIONES DE GUARDADO Y PRUEBA -->
                <div class="devSaveActionsBar">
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

            </div>

            <!-- COLUMNA DERECHA: VIEWPORT 3D Y GESTIÓN DE BIBLIOTECA -->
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
                        <div id="devGenLoadingEl" class="devViewportLoading" style="display:none;">Generando modelo...</div>
                    </div>
                </div>

                <!-- 2. BANDEJA DE BIBLIOTECA GUARDADA -->
                <div class="devLibrarySection styledScrollbar">
                    <div class="devLibraryHeader">
                        <div style="display:flex;align-items:center;gap:10px;">
                            <div class="devSectionTitle" style="margin:0;">📚 Biblioteca de Modelos Guardados</div>
                            <button id="devNewItemBtn" class="devActionBtn" style="padding:4px 10px;font-size:0.75rem;background:#10b981;color:#0e1410;font-weight:700;" title="Crear un nuevo objeto limpio desde cero">
                                ➕ Nuevo Objeto
                            </button>
                        </div>
                        <div class="devLibraryTools">
                            <button id="devExportJsonBtn" class="devSmallBtn" title="Exportar objetos en formato JSON">💾 Exportar</button>
                            <label class="devSmallBtn" style="cursor:pointer;" title="Importar objetos JSON">
                                📂 Importar
                                <input type="file" id="devImportJsonInput" accept=".json" style="display:none;" />
                            </label>
                            <button id="devResetLibBtn" class="devSmallBtn" style="color:#f87171;" title="Restaurar presets iniciales">🔄 Reset</button>
                        </div>
                    </div>

                    <div id="devLibraryCardsGrid" class="devLibraryGrid">
                        <!-- Se puebla dinámicamente -->
                    </div>
                </div>

            </div>
        </div>
    `;

    // Inicializar el visor 3D
    initGenerator3DViewport();

    // Cargar el primer modelo en el editor y visor
    if (firstItem) {
        loadItemIntoEditor(firstItem);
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

    // Renderizar las tarjetas de la biblioteca
    renderLibraryCards();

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

        if (genAnimateModel && genCurrentObject) {
            applyProceduralPreviewAnimation(genCurrentObject, performance.now() * 0.001);
        }

        if (genControls) genControls.update();
        if (genRenderer && genScene && genCamera) {
            genRenderer.render(genScene, genCamera);
        }
    }
    animate();
}

/**
 * Carga un ítem de la biblioteca en el editor de código y en las propiedades.
 */
function loadItemIntoEditor(item) {
    if (!item) return;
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

    compileAndPreviewCode(item.code);
    updateEditorStatusBadge();
}

/**
 * Actualiza el badge indicador de modo (Editando vs Nuevo) y el texto del botón de guardado.
 */
function updateEditorStatusBadge() {
    const badge = document.getElementById('devCurrentModeBadge');
    const saveBtn = document.getElementById('devSaveToLibraryBtn');
    const saveAsNewBtn = document.getElementById('devSaveAsNewBtn');
    const nameInput = document.getElementById('devItemNameInput');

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
    const promptInput = document.getElementById('devGenPromptInput');

    if (nameInput) nameInput.value = 'Nuevo Objeto';
    if (iconInput) iconInput.value = '✨';
    if (socketSelect) socketSelect.value = 'rightHand';
    if (codeEditor) codeEditor.value = genCurrentCode;
    if (promptInput) promptInput.value = '';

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
 * Renderiza la cuadrícula de tarjetas de la biblioteca guardada.
 * Ahora TODA la tarjeta es clicable, y cuenta con botón de renombrado rápido ✏️.
 */
function renderLibraryCards() {
    const grid = document.getElementById('devLibraryCardsGrid');
    if (!grid) return;

    const items = getCustomItems();
    if (items.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align:center; padding:24px; color:rgba(255,255,255,0.4); font-size:0.85rem;">
                No hay modelos guardados. ¡Genera uno nuevo arriba y haz clic en "Guardar en Biblioteca"!
            </div>
        `;
        return;
    }

    const socketLabels = {
        rightHand: '✋ Mano Derecha',
        leftHand: '🤚 Mano Izquierda',
        back: '🎒 Espalda',
        head: '👑 Cabeza'
    };

    const nameCounts = new Map();
    items.forEach(it => {
        const key = (it.name || '').trim().toLowerCase();
        nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
    });

    grid.innerHTML = items.map((item) => {
        const isCurrent = genCurrentId === item.id;
        const socketText = socketLabels[item.socket] || item.socket;
        const nameKey = (item.name || '').trim().toLowerCase();
        const hasDupName = (nameCounts.get(nameKey) || 0) > 1;
        const timeTag = item.updatedAt
            ? new Date(item.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : '';
        const dupBadge = hasDupName
            ? `<span style="font-size:0.62rem;color:#fbbf24;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.4);padding:0 4px;border-radius:4px;margin-left:4px;">${timeTag || item.id.slice(-4)}</span>`
            : '';
        return `
            <div class="devLibCard ${isCurrent ? 'activeCard' : ''}" data-id="${item.id}" title="ID: ${escapeHtml(item.id)} · Clic para cargar este objeto en el editor y visor 3D">
                <div class="devLibCardTop">
                    <span class="devLibIcon">${escapeHtml(item.icon || '📦')}</span>
                    <div class="devLibMeta">
                        <div class="devLibNameRow">
                            <span class="devLibName" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}${dupBadge}</span>
                            <button class="devRenameBtn renameCardBtn" data-id="${item.id}" title="Cambiar nombre de este objeto">✏️</button>
                        </div>
                        <div class="devLibSocket">${socketText}</div>
                    </div>
                </div>
                <div class="devLibActions">
                    <button class="devSmallBtn loadCardBtn" data-id="${item.id}" title="Cargar este modelo en el editor y visor 3D">
                        📝 Editar
                    </button>
                    <button class="devSmallBtn testCardBtn" data-id="${item.id}" style="color:#34d399;" title="Probar acople en el Player en 3D">
                        🎒 Acoplar
                    </button>
                    <button class="devSmallBtn delCardBtn" data-id="${item.id}" style="color:#f87171;" title="Eliminar de la biblioteca">
                        🗑️
                    </button>
                </div>
            </div>
        `;
    }).join('');

    // 1. Clic en CUALQUIER PARTE de la tarjeta para cargar el objeto
    grid.querySelectorAll('.devLibCard').forEach(card => {
        card.onclick = (e) => {
            if (e.target.closest('button') || e.target.closest('input')) return;
            const id = card.getAttribute('data-id');
            const target = items.find(i => i.id === id);
            if (target) {
                loadItemIntoEditor(target);
                renderLibraryCards();
                showDevToast(`Cargado: "${target.name}"`);
            }
        };
    });

    // 2. Renombrado rápido con icono de lápiz ✏️
    grid.querySelectorAll('.renameCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const target = items.find(i => i.id === id);
            if (!target) return;

            showDevModalDialog({
                title: '✏️ Cambiar Nombre del Objeto 3D',
                message: `Introduce el nuevo nombre para este modelo:`,
                input: { value: target.name, placeholder: 'Nombre del objeto 3D...' },
                confirmText: '💾 Guardar Nombre',
                cancelText: 'Cancelar',
                onConfirm: (newName) => {
                    if (newName && newName.trim() && newName.trim() !== target.name) {
                        const cleanName = newName.trim();
                        updateCustomItemName(id, cleanName);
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

    // 3. Botón explícito Editar
    grid.querySelectorAll('.loadCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const target = items.find(i => i.id === id);
            if (target) {
                loadItemIntoEditor(target);
                renderLibraryCards();
                showDevToast(`Cargado en editor: "${target.name}"`);
            }
        };
    });

    // 4. Botón Acoplar al Player
    grid.querySelectorAll('.testCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const target = items.find(i => i.id === id);
            if (target) {
                switchToEquipmentTabWithItem(target);
            }
        };
    });

    // 5. Botón Eliminar con confirmación visual garantizada
    grid.querySelectorAll('.delCardBtn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const target = items.find(i => i.id === id);
            const name = target ? target.name : 'este objeto';

            showDevModalDialog({
                title: '🗑️ Eliminar Objeto 3D',
                message: `¿Estás seguro de que deseas eliminar permanentemente <strong>"${escapeHtml(name)}"</strong> de tu biblioteca?<br><br><span style="font-size:0.8rem;color:#fca5a5;">Esta acción eliminará el modelo de la biblioteca y de los archivos del servidor.</span>`,
                confirmText: '🔴 Sí, Eliminar',
                cancelText: 'Cancelar',
                isDanger: true,
                onConfirm: () => {
                    deleteCustomItem(id);
                    if (genCurrentId === id) {
                        startNewItemClean();
                    } else {
                        renderLibraryCards();
                    }
                    showDevToast(`Objeto "${name}" eliminado de la biblioteca.`);
                }
            });
        };
    });
}

/**
 * Guarda o actualiza el modelo actual en la biblioteca persistente.
 */
function handleSaveCurrentItem() {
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
 * Salta a la pestaña de acople del player y equipa inmediatamente este ítem.
 */
function switchToEquipmentTabWithItem(item) {
    // 1. Guardar primero para asegurar persistencia
    const saved = item || handleSaveCurrentItem();
    if (!saved) return;

    // 2. Guardar selección en sesión para que Acople 3D la tome
    sessionStorage.setItem('monteserin_pending_equip_item_id', saved.id);

    // 3. Activar la pestaña de Acople 3D al Player
    const equipTabBtn = document.querySelector('.devTabBtn[data-tab="equipment"]');
    if (equipTabBtn) {
        equipTabBtn.click();
        showDevToast(`Acoplando "${saved.name}" al modelo del Player...`);
    }
}

/**
 * Configura los eventos del generador, inputs, botones y herramientas de cámara.
 */
function setupGeneratorEvents() {
    // 1. Botón de Generar con Prompt / IA
    const submitBtn = document.getElementById('devGenSubmitBtn');
    const promptInput = document.getElementById('devGenPromptInput');
    const loadingEl = document.getElementById('devGenLoadingEl');
    const socketSelect = document.getElementById('devItemSocketSelect');

    const neuralToggle = document.getElementById('devNeuralToggle');
    const neuralStatusEl = document.getElementById('devNeuralStatus');

    const handleNeuralProgress = (info) => {
        if (!neuralStatusEl || !info) return;
        if (info.status === 'downloading' && typeof info.progress === 'number') {
            neuralStatusEl.textContent = `⬇️ ${info.progress}% (${info.message || 'Descargando...'})`;
            if (loadingEl && loadingEl.style.display !== 'none') {
                loadingEl.textContent = `IA Semántica Local: ${info.progress}%...`;
            }
        } else if (info.message) {
            neuralStatusEl.textContent = info.status === 'ready' ? `⚡ ${info.message}` : `⏳ ${info.message}`;
        }
    };

    if (neuralToggle) {
        neuralToggle.onchange = async () => {
            const enabled = Boolean(neuralToggle.checked);
            setLocalNeuralEnabled(enabled);
            if (!enabled) {
                if (neuralStatusEl) neuralStatusEl.textContent = '💤 Desactivada';
                showDevToast('IA Semántica Local desactivada.');
                return;
            }
            if (neuralStatusEl) neuralStatusEl.textContent = '⏳ Inicializando modelo español...';
            try {
                await warmupLocalNeuralEngine(handleNeuralProgress);
                showDevToast('🧠 IA Semántica Local (Transformers.js) lista en caché.');
            } catch (err) {
                console.warn('[ModelGenerator] Error cargando IA local:', err);
                setLocalNeuralEnabled(false);
                neuralToggle.checked = false;
                if (neuralStatusEl) neuralStatusEl.textContent = '⚠️ Error al descargar modelo';
                showDevToast('⚠️ No se pudo inicializar Transformers.js en este momento.');
            }
        };
    }

    const geminiToggle = document.getElementById('devGeminiToggle');
    const geminiStatusEl = document.getElementById('devGeminiStatus');
    const forceGeminiBtn = document.getElementById('devForceGeminiBtn');

    const refreshGeminiStatus = () => {
        if (!geminiStatusEl) return;
        geminiStatusEl.textContent = isGeminiThreeEnabled()
            ? '⚡ Respaldo híbrido activo'
            : '💤 Desactivada';
    };

    if (geminiToggle) {
        geminiToggle.onchange = () => {
            const enabled = Boolean(geminiToggle.checked);
            setGeminiThreeEnabled(enabled);
            refreshGeminiStatus();
            showDevToast(
                enabled
                    ? '✨ Respaldo híbrido con Gemini API activado.'
                    : 'Gemini API desactivada como respaldo automático.'
            );
        };
    }

    const renderPromptHistory = () => {
        const bar = document.getElementById('devPromptHistoryBar');
        if (!bar) return;
        if (genPromptHistory.length === 0) {
            bar.style.display = 'none';
            bar.innerHTML = '';
            return;
        }
        bar.style.display = 'flex';
        bar.innerHTML = `<span class="devFinishLabel">🕘 Recientes:</span>` + genPromptHistory
            .map(p => `<button type="button" class="devHistoryChip" data-prompt="${escapeHtml(p)}" title="${escapeHtml(p)}">${escapeHtml(p.length > 26 ? p.slice(0, 24) + '…' : p)}</button>`)
            .join('');

        bar.querySelectorAll('.devHistoryChip').forEach(btn => {
            btn.onclick = () => {
                const p = btn.getAttribute('data-prompt') || '';
                if (promptInput && p) {
                    promptInput.value = p;
                    runGeneration({ keepVariant: false });
                }
            };
        });
    };

    renderPromptHistory();

    const runGeneration = async ({ keepVariant = false, forceGemini = false } = {}) => {
        const prompt = promptInput?.value.trim() || '';
        if (!prompt) {
            showDevToast('⚠️ Escribe un prompt descriptivo para generar el modelo 3D.');
            promptInput?.focus();
            return;
        }

        if (!keepVariant && prompt !== genLastPrompt) {
            genVariantIndex = 0;
        }
        genLastPrompt = prompt;

        const resBadge = document.getElementById('devResolutionSourceBadge');
        if (loadingEl) {
            loadingEl.textContent = forceGemini
                ? 'Generando modelo 3D directamente con Gemini API...'
                : 'Analizando cláusulas, léxico español y catálogo 3D...';
            loadingEl.style.display = 'flex';
        }
        submitBtn.disabled = true;
        submitBtn.textContent = forceGemini ? '✨ Consultando Gemini...' : '⏳ Resolviendo y ensamblando 3D...';
        if (forceGeminiBtn) forceGeminiBtn.disabled = true;

        try {
            const useNeural = Boolean(neuralToggle ? neuralToggle.checked : isLocalNeuralEnabled());
            const useGemini = Boolean(geminiToggle ? geminiToggle.checked : isGeminiThreeEnabled());
            const generated = await generateThreeModelFromPrompt(
                prompt,
                socketSelect?.value || 'rightHand',
                {
                    useNeural,
                    onNeuralProgress: handleNeuralProgress,
                    useGemini,
                    forceGemini,
                    onGeminiProgress: (info) => {
                        if (geminiStatusEl && info?.message) geminiStatusEl.textContent = `⏳ ${info.message}`;
                        if (loadingEl && info?.message) loadingEl.textContent = info.message;
                    },
                    materialOverride: genMaterialOverride,
                    variantIndex: genVariantIndex,
                    pivotMode: genPivotMode
                }
            );

            const nameInput = document.getElementById('devItemNameInput');
            const iconInput = document.getElementById('devItemIconInput');
            const codeEditor = document.getElementById('devCodeEditor');

            if (nameInput) nameInput.value = generated.name;
            if (iconInput) iconInput.value = generated.icon;
            if (socketSelect && generated.socket) socketSelect.value = generated.socket;
            if (codeEditor) codeEditor.value = generated.code;

            if (resBadge && generated.resolutionMeta) {
                const tierIcons = {
                    user_taught: '🎓',
                    local_template: '🧩',
                    fuzzy_local: '🪄',
                    online_semantic: '🌐',
                    neural_local: '🧠',
                    gemini_api: '✨',
                    multi_composite: '🧱',
                    attribute_composer: '⚙️',
                    external_paste: '📥'
                };
                const tierIcon = tierIcons[generated.resolutionMeta.tier] || '✨';
                resBadge.style.display = 'flex';
                resBadge.setAttribute('data-tier', generated.resolutionMeta.tier || 'local');
                resBadge.textContent = `${tierIcon} Origen: ${generated.resolutionMeta.sourceLabel}`;
            }

            genCurrentId = null;
            const prevIdx = genPromptHistory.indexOf(prompt);
            if (prevIdx !== -1) genPromptHistory.splice(prevIdx, 1);
            genPromptHistory.unshift(prompt);
            if (genPromptHistory.length > 6) genPromptHistory.length = 6;
            renderPromptHistory();

            compileAndPreviewCode(generated.code);
            renderLibraryCards();
            updateEditorStatusBadge();
            showDevToast(`✨ "${generated.name}" listo (${generated.resolutionMeta?.sourceLabel || 'Generado'})`);
        } catch (err) {
            console.error('[ModelGenerator] Error generando modelo:', err);
            if (geminiStatusEl && forceGemini) {
                geminiStatusEl.textContent = '⚠️ Error en Gemini API';
            }
            showDevModalDialog({
                title: '❌ Error al Generar Modelo 3D',
                message: `No se pudo generar el modelo:<br><br><code style="display:block;padding:8px;background:rgba(0,0,0,0.45);border-radius:6px;color:#fca5a5;">${escapeHtml(err.message || String(err))}</code>`,
                confirmText: 'Entendido',
                cancelText: 'Cerrar',
                isDanger: true
            });
        } finally {
            if (loadingEl) loadingEl.style.display = 'none';
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<span>✨ Generar Modelo 3D</span>';
            if (forceGeminiBtn) forceGeminiBtn.disabled = false;
            refreshGeminiStatus();
        }
    };

    if (submitBtn && promptInput) {
        submitBtn.onclick = () => runGeneration({ keepVariant: false, forceGemini: false });
    }
    if (forceGeminiBtn && promptInput) {
        forceGeminiBtn.onclick = () => runGeneration({ keepVariant: false, forceGemini: true });
    }

    // Controles rápidos de Acabado, Otra Variante y Pivote
    document.querySelectorAll('.devFinishBtn').forEach(btn => {
        btn.onclick = () => {
            const finish = btn.getAttribute('data-finish') || 'auto';
            genMaterialOverride = finish;
            document.querySelectorAll('.devFinishBtn').forEach(b => b.classList.toggle('active', b === btn));
            if (promptInput?.value.trim()) {
                runGeneration({ keepVariant: true });
            }
        };
    });

    const variantBtn = document.getElementById('devGenVariantBtn');
    if (variantBtn) {
        variantBtn.onclick = () => {
            if (!promptInput?.value.trim()) {
                showDevToast('⚠️ Escribe un prompt primero para generar variantes.');
                promptInput?.focus();
                return;
            }
            genVariantIndex = (genVariantIndex + 1) % 5;
            runGeneration({ keepVariant: true });
        };
    }

    const pivotToggleBtn = document.getElementById('devGenPivotToggleBtn');
    if (pivotToggleBtn) {
        pivotToggleBtn.onclick = () => {
            genPivotMode = genPivotMode === 'auto' ? 'center' : 'auto';
            pivotToggleBtn.textContent = `🎯 Pivote: ${genPivotMode === 'center' ? 'Centro' : 'Auto'}`;
            pivotToggleBtn.classList.toggle('activeCam', genPivotMode === 'center');
            if (promptInput?.value.trim()) {
                runGeneration({ keepVariant: true });
            } else {
                showDevToast(genPivotMode === 'center' ? '🎯 Pivote Centrado en (0,0,0) activo.' : '🎯 Pivote Automático según socket.');
            }
        };
    }

    // 1a. Gestor Unificado del Diccionario Español (Palabras Enseñadas + Caché Online + Export/Import)
    const teachBtn = document.getElementById('devTeachWordBtn');
    if (teachBtn) {
        const openUnifiedDictionaryModal = (initialTab = 'taught') => {
            const concepts = getAvailableConceptOptions();
            const existing = getCustomSpanishMappings();
            const onlineEntries = getOnlineLearnedCacheEntries();
            const currentPromptTerm = (promptInput?.value || '').trim().split(/\s+/).slice(0, 3).join(' ');

            const optionsHtml = concepts
                .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)} (${escapeHtml(c.id)})</option>`)
                .join('');

            const existingRows = Object.entries(existing).map(([term, entry]) => {
                const cid = typeof entry === 'string' ? entry : (entry?.conceptId || '');
                const displayTerm = (typeof entry === 'object' && entry?.original) ? entry.original : term;
                const found = concepts.find(c => c.id === cid);
                const labelText = found ? found.label : ((typeof entry === 'object' && entry?.label) || cid);
                return `<div class="devDictRow" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 8px;background:rgba(255,255,255,0.05);border-radius:6px;margin-top:4px;font-size:0.74rem;">
                    <span><strong>"${escapeHtml(displayTerm)}"</strong> → ${escapeHtml(labelText)}</span>
                    <button type="button" class="devSmallBtn devDelTaughtTermBtn" data-term="${escapeHtml(term)}" style="color:#f87171;padding:2px 6px;">✖</button>
                </div>`;
            }).join('');

            const onlineRows = onlineEntries.map(item => {
                const srcText = item.sources.length ? item.sources.join(' + ') : 'Online';
                return `<div class="devDictRow" style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.18);border-radius:6px;margin-top:4px;font-size:0.73rem;">
                    <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;"><strong>"${escapeHtml(item.term)}"</strong> → ${escapeHtml(item.conceptLabel)} <span style="opacity:0.65;">(${escapeHtml(srcText)})</span></span>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                        ${item.conceptId ? `<button type="button" class="devSmallBtn devPromoteOnlineBtn" data-term="${escapeHtml(item.term)}" data-cid="${escapeHtml(item.conceptId)}" title="Promover a palabra enseñada fija" style="color:#fde047;padding:2px 6px;">⬆️</button>` : ''}
                        <button type="button" class="devSmallBtn devDelOnlineBtn" data-term="${escapeHtml(item.term)}" title="Borrar de la caché online" style="color:#f87171;padding:2px 6px;">✖</button>
                    </div>
                </div>`;
            }).join('');

            showDevModalDialog({
                title: '🎓 Gestor Unificado de Diccionario Español',
                message: `
                    <div style="display:flex;flex-direction:column;gap:8px;font-size:0.81rem;">
                        <div style="display:flex;gap:6px;border-bottom:1px solid rgba(255,255,255,0.12);padding-bottom:6px;">
                            <button type="button" id="devDictTabTaughtBtn" class="devSmallBtn" style="flex:1;background:${initialTab === 'taught' ? 'rgba(212,175,55,0.28)' : 'transparent'};">🎓 Enseñadas (${Object.keys(existing).length})</button>
                            <button type="button" id="devDictTabOnlineBtn" class="devSmallBtn" style="flex:1;background:${initialTab === 'online' ? 'rgba(56,189,248,0.25)' : 'transparent'};">🌐 Aprendidas Online (${onlineEntries.length})</button>
                        </div>

                        <div id="devDictPaneTaught" style="display:${initialTab === 'taught' ? 'flex' : 'none'};flex-direction:column;gap:6px;">
                            <label style="font-weight:600;color:#fde68a;">Palabra o expresión en español:</label>
                            <input id="devTeachTermInput" type="text" class="devTextInput" value="${escapeHtml(currentPromptTerm)}" placeholder="Ej: birra, chela, chisme, guadaña, varita..." />
                            <label style="font-weight:600;color:#fde68a;">Modelo 3D asociado:</label>
                            <select id="devTeachConceptSelect" class="devSelectInput">${optionsHtml}</select>
                            <div style="max-height:135px;overflow-y:auto;margin-top:4px;" class="styledScrollbar">
                                ${existingRows || '<div style="opacity:0.65;font-size:0.74rem;padding:6px 0;">Aún no hay palabras enseñadas manualmente.</div>'}
                            </div>
                        </div>

                        <div id="devDictPaneOnline" style="display:${initialTab === 'online' ? 'flex' : 'none'};flex-direction:column;gap:6px;">
                            <div style="display:flex;justify-content:space-between;align-items:center;">
                                <span style="font-size:0.75rem;color:#7dd3fc;">Términos resueltos vía Wikipedia/Wikcionario/Wikidata ES:</span>
                                ${onlineEntries.length ? '<button type="button" id="devClearOnlineCacheBtn" class="devSmallBtn" style="color:#fca5a5;font-size:0.7rem;">🧹 Vaciar</button>' : ''}
                            </div>
                            <div style="max-height:190px;overflow-y:auto;" class="styledScrollbar">
                                ${onlineRows || '<div style="opacity:0.65;font-size:0.74rem;padding:6px 0;">La caché online está vacía todavía.</div>'}
                            </div>
                        </div>

                        <div style="display:flex;gap:6px;border-top:1px solid rgba(255,255,255,0.12);padding-top:6px;">
                            <button type="button" id="devDictExportBtn" class="devSecondaryBtn" style="flex:1;padding:4px 8px;font-size:0.73rem;">📤 Exportar Diccionario JSON</button>
                            <label class="devSecondaryBtn" style="flex:1;padding:4px 8px;font-size:0.73rem;text-align:center;cursor:pointer;">
                                📥 Importar JSON
                                <input id="devDictImportInput" type="file" accept=".json,application/json" style="display:none;" />
                            </label>
                        </div>
                    </div>
                `,
                confirmText: '💾 Guardar Palabra',
                cancelText: 'Cerrar',
                onConfirm: () => {
                    const termEl = document.getElementById('devTeachTermInput');
                    const selEl = document.getElementById('devTeachConceptSelect');
                    const term = termEl?.value?.trim() || '';
                    const cid = selEl?.value || '';
                    if (!term || !cid) return;
                    const saved = saveCustomSpanishMapping(term, cid);
                    if (saved) {
                        if (promptInput && !promptInput.value.trim()) promptInput.value = term;
                        showDevToast(`🎓 Aprendido: "${saved.original || saved.term}" → ${saved.label}`);
                    }
                }
            });

            setTimeout(() => {
                const tabTaught = document.getElementById('devDictTabTaughtBtn');
                const tabOnline = document.getElementById('devDictTabOnlineBtn');
                const paneTaught = document.getElementById('devDictPaneTaught');
                const paneOnline = document.getElementById('devDictPaneOnline');

                if (tabTaught && tabOnline && paneTaught && paneOnline) {
                    tabTaught.onclick = () => {
                        paneTaught.style.display = 'flex';
                        paneOnline.style.display = 'none';
                        tabTaught.style.background = 'rgba(212,175,55,0.28)';
                        tabOnline.style.background = 'transparent';
                    };
                    tabOnline.onclick = () => {
                        paneTaught.style.display = 'none';
                        paneOnline.style.display = 'flex';
                        tabTaught.style.background = 'transparent';
                        tabOnline.style.background = 'rgba(56,189,248,0.25)';
                    };
                }

                const termEl = document.getElementById('devTeachTermInput');
                if (termEl && initialTab === 'taught') termEl.focus();

                document.querySelectorAll('.devDelTaughtTermBtn').forEach(delBtn => {
                    delBtn.onclick = () => {
                        const t = delBtn.getAttribute('data-term');
                        if (t) {
                            deleteCustomSpanishMapping(t);
                            delBtn.closest('.devDictRow')?.remove();
                            showDevToast(`Palabra "${t}" eliminada.`);
                        }
                    };
                });

                document.querySelectorAll('.devPromoteOnlineBtn').forEach(pBtn => {
                    pBtn.onclick = () => {
                        const t = pBtn.getAttribute('data-term');
                        const cid = pBtn.getAttribute('data-cid');
                        if (t && cid) {
                            const saved = saveCustomSpanishMapping(t, cid);
                            if (saved) {
                                showDevToast(`🎓 Promovida "${t}" a palabra fija.`);
                                openUnifiedDictionaryModal('taught');
                            }
                        }
                    };
                });

                document.querySelectorAll('.devDelOnlineBtn').forEach(delBtn => {
                    delBtn.onclick = () => {
                        const t = delBtn.getAttribute('data-term');
                        if (t) {
                            deleteOnlineLearnedCacheEntry(t);
                            delBtn.closest('.devDictRow')?.remove();
                            showDevToast(`Entrada online "${t}" borrada.`);
                        }
                    };
                });

                const clearOnlineBtn = document.getElementById('devClearOnlineCacheBtn');
                if (clearOnlineBtn) {
                    clearOnlineBtn.onclick = () => {
                        clearOnlineLearnedCache();
                        showDevToast('🧹 Caché semántica online vaciada.');
                        openUnifiedDictionaryModal('online');
                    };
                }

                const exportDictBtn = document.getElementById('devDictExportBtn');
                if (exportDictBtn) {
                    exportDictBtn.onclick = () => {
                        const jsonStr = exportSemanticDictionaryJSON();
                        const blob = new Blob([jsonStr], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `monteserin_diccionario_es_${Date.now()}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        showDevToast('📤 Diccionario exportado en JSON.');
                    };
                }

                const importDictInput = document.getElementById('devDictImportInput');
                if (importDictInput) {
                    importDictInput.onchange = (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                            const res = importSemanticDictionaryJSON(ev.target.result);
                            if (res.success) {
                                showDevToast(`📥 Importadas ${res.customCount} fijas + ${res.onlineCount} online.`);
                                openUnifiedDictionaryModal('taught');
                            } else {
                                showDevToast(`⚠️ Error importando diccionario: ${res.error}`);
                            }
                        };
                        reader.readAsText(file);
                    };
                }
            }, 60);
        };

        teachBtn.onclick = () => openUnifiedDictionaryModal('taught');
    }

    // 1b. Opción 3: Copiar Prompt Técnico para Chat IA gratuito externo
    const copyExtBtn = document.getElementById('devCopyExternalPromptBtn');
    if (copyExtBtn && promptInput) {
        copyExtBtn.onclick = async () => {
            const rawDesc = promptInput.value.trim();
            if (!rawDesc) {
                showDevToast('⚠️ Escribe primero el objeto que quieres en el cuadro de descripción.');
                promptInput.focus();
                return;
            }
            const fullPrompt = buildThreeExternalChatPrompt(rawDesc, socketSelect?.value || 'rightHand');
            let copied = false;
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(fullPrompt);
                    copied = true;
                }
            } catch (_) {}

            if (copied) {
                showDevToast('📋 Prompt copiado. Pégalo en Gemini Web, ChatGPT o Claude y luego usa "📥 Pegar Código".', 4500);
            } else {
                showDevModalDialog({
                    title: '📋 Copiar Prompt para Chat IA Externo',
                    message: `Copia este texto y pégalo en tu chat gratuito (Gemini, ChatGPT, Claude, DeepSeek...):<textarea id="devModalCopyPromptArea" readonly style="width:100%;height:170px;margin-top:10px;background:#080d0a;color:#86efac;border:1px solid rgba(212,175,55,0.4);border-radius:6px;padding:8px;font-size:0.74rem;resize:vertical;">${escapeHtml(fullPrompt)}</textarea>`,
                    confirmText: 'Listo',
                    cancelText: 'Cerrar',
                    onConfirm: () => {}
                });
                setTimeout(() => {
                    const ta = document.getElementById('devModalCopyPromptArea');
                    if (ta) { ta.focus(); ta.select(); }
                }, 60);
            }
        };
    }

    // 1c. Opción 3: Pegar Código de Chat Externo y Compilar en 1 clic
    const pasteExtBtn = document.getElementById('devPasteExternalCodeBtn');
    if (pasteExtBtn) {
        const applyExternalCode = (rawText) => {
            const clean = sanitizeAndUpgradeR128ThreeCode(rawText);
            if (!clean) {
                showDevToast('⚠️ El texto pegado está vacío.');
                return;
            }
            const codeEditor = document.getElementById('devCodeEditor');
            const nameInput = document.getElementById('devItemNameInput');
            const resBadge = document.getElementById('devResolutionSourceBadge');
            if (codeEditor) codeEditor.value = clean;
            if (nameInput && promptInput?.value.trim()) {
                nameInput.value = promptInput.value.trim().slice(0, 28);
            }
            genCurrentId = null;
            if (resBadge) {
                resBadge.style.display = 'flex';
                resBadge.setAttribute('data-tier', 'external_paste');
                resBadge.textContent = '📥 Origen: Código Three.js pegado de chat externo';
            }
            const ok = compileAndPreviewCode(clean);
            updateEditorStatusBadge();
            if (ok) {
                showDevToast('✅ Código externo compilado y montado en el visor 3D.');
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
                title: '📥 Pegar Código Three.js Externo',
                message: `Pega aquí el código devuelto por el chat gratuito y se limpiará y compilará automáticamente:<textarea id="devModalPasteCodeArea" placeholder="const group = new THREE.Group(); ... return group;" style="width:100%;height:180px;margin-top:10px;background:#080d0a;color:#86efac;border:1px solid #10b981;border-radius:6px;padding:8px;font-family:monospace;font-size:0.74rem;resize:vertical;"></textarea>`,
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

    // 2. Chips de sugerencias
    document.querySelectorAll('.devChipBtn').forEach(btn => {
        btn.onclick = () => {
            const prompt = btn.getAttribute('data-prompt');
            const sock = btn.getAttribute('data-socket');
            if (promptInput && prompt) promptInput.value = prompt;
            if (socketSelect && sock) socketSelect.value = sock;
            if (submitBtn) submitBtn.click();
        };
    });

    // 3. Limpiar prompt
    const clearBtn = document.getElementById('devGenClearBtn');
    if (clearBtn && promptInput) {
        clearBtn.onclick = () => {
            promptInput.value = '';
            const resBadge = document.getElementById('devResolutionSourceBadge');
            if (resBadge) resBadge.style.display = 'none';
            promptInput.focus();
        };
    }

    // 4. Compilar código Three.js manualmente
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

    // 5. Botón Nuevo Objeto (Limpio)
    const newItemBtn = document.getElementById('devNewItemBtn');
    if (newItemBtn) {
        newItemBtn.onclick = () => {
            startNewItemClean();
        };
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
        animateBtn.classList.toggle('activeCam', genAnimateModel);
        animateBtn.textContent = genAnimateModel ? '⏸️ Animar' : '▶️ Animar';
        animateBtn.onclick = () => {
            genAnimateModel = !genAnimateModel;
            animateBtn.classList.toggle('activeCam', genAnimateModel);
            animateBtn.textContent = genAnimateModel ? '⏸️ Animar' : '▶️ Animar';
            if (!genAnimateModel && genCurrentObject) {
                resetProceduralPreviewAnimation(genCurrentObject);
            }
        };
    }

    const exportPngBtn = document.getElementById('devExportPngBtn');
    if (exportPngBtn) {
        exportPngBtn.onclick = () => {
            if (!genRenderer || !genScene || !genCamera || !genCurrentObject) {
                showDevToast('⚠️ Genera o carga un modelo 3D antes de capturar .PNG.');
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
                showDevToast('⚠️ Genera o carga un modelo 3D antes de exportar a .GLB.');
                return;
            }
            const wasWireframe = genWireframe;
            try {
                if (genAnimateModel) resetProceduralPreviewAnimation(genCurrentObject);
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
                    { binary: true }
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
    if (genAnimationId) {
        cancelAnimationFrame(genAnimationId);
        genAnimationId = null;
    }
    if (genResizeObserver) {
        genResizeObserver.disconnect();
        genResizeObserver = null;
    }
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

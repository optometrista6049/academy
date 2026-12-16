// ======================================================
// SUCTION PISTOL SYSTEM · MISIÓN 5
// - Mira en primera persona despejada con zoom (Q / botón con icono)
// - Disparo físico de dardo de ventosa + hilo tensado (zero-GC)
// - Retícula combinada (arcos ópticos + indicador zoom + ventosa de cierre)
// - Minijuego de Tira y Afloja tipo Pesca (Barra de Tensión Zona Verde)
// ======================================================

import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { camera } from '../core/camera.js';
import { renderer } from '../core/renderer.js';
import { runtimeState } from '../state/runtimeState.js';
import { gameState } from '../state/gameState.js';
import { getHeightAt } from '../terrain/terrainHeight.js';
import { getWaterSurfaceLevel } from '../terrain/riverPath.js';
import { getBridgeHeight } from '../environment/bridgeSystem.js';
import {
    setCameraCinematicOverride,
    clearCameraCinematicOverride,
    setCameraOrbitState
} from '../player/playerCamera.js';
import { playerEquipment } from '../player/playerEquipment.js';
import { isInputLocked } from './inputLockSystem.js';
import { resolveVersionedAssetUrl } from './repoAssetResolver.js';
import { isMobileDevice } from '../utils/deviceDetection.js';
import {
    isItemEquipped,
    addInventoryItem
} from '../ui/registry/modules/inventoryModuleV2.js';
import { showItemObtainedBanner } from '../ui/itemObtainedNotification.js';
import { completeObjective } from './missionManager.js';
import { updateDiaryContent } from '../ui/registry/modules/diaryModule.js';
import { saveGame } from './saveSystem.js';
import {
    getRecoveredPiecesCount,
    getMission5RayTargets,
    getMission5DocumentWorldPos,
    getMission5DogState,
    evaluateSuctionDartImpact,
    triggerWetEdgeDogReaction,
    setDogTugBurstActive,
    triggerDogStartleAfterTugFail,
    triggerDogFleeAfterPieceRecovered,
    showMission5Feedback
} from '../entities/animals/dogMission5System.js';

const MAX_SHOT_RANGE = 42.0;
const DART_SPEED = 42.0;
const BASE_FOV = 75;
const AIM_DEFAULT_FOV = 52;
const AIM_MIN_FOV = 25;
const AIM_MAX_FOV = 65;
const AIM_TOGGLE_ZOOM_FOV = 30;
const PLAYER_EYE_HEIGHT = 1.28;
const ZOOM_ARC_LENGTH = 56.0;

let aimActive = false;
let aimAx = 0;
let aimAy = 0.08;
let targetAimFov = AIM_DEFAULT_FOV;
let currentAimFov = BASE_FOV;
let fovOwnedByPistol = false;
let playerHiddenForAim = false;
let smoothCamPos = new THREE.Vector3();
let smoothCamLook = new THREE.Vector3();
let camInitialized = false;

let lastMouseClientX = null;
let lastMouseClientY = null;
let mobileAimTouchId = null;
let mobileLastX = null;
let mobileLastY = null;
const hudTouchIds = new Set();

// Estado del proyectil y cuerda
let dartMesh = null;
let tetherLine = null;
let cachedEquippedMesh = null;
let cachedLoadedDart = null;
let cachedMuzzleAnchor = null;
let dartState = 'idle'; // 'idle' | 'flying' | 'wet_stick' | 'tethered' | 'bouncing'
let dartPos = new THREE.Vector3();
let dartStartPos = new THREE.Vector3();
let dartTargetPos = new THREE.Vector3();
let dartVel = new THREE.Vector3();
let dartFlightProgress = 0;
let dartFlightDuration = 0.25;
let dartHitType = null;
let dartTimer = 0;

// Estado del tira y afloja (Opción Pesca A)
let tugActive = false;
let tugNeedle = 46;
let tugProgress = 0;
let tugRedTimer = 0;
let tugPullHeld = false;
let tugPhase = 'calm'; // 'calm' | 'warn' | 'yank'
let tugPhaseTimer = 1.8;

// UI DOM refs
let hudRoot = null;
let reticleEl = null;
let reticleBracketsEl = null;
let reticleCupGroupEl = null;
let reticleTicksEl = null;
let reticleDotEl = null;
let reticleZoomArcEl = null;
let reticleZoomTextEl = null;
let reticleCueEl = null;
let lastReticleState = '';

let controlsWrapEl = null;
let zoomRowEl = null;
let zoomOutBtnEl = null;
let zoomInBtnEl = null;
let zoomValEl = null;
let fireRowEl = null;
let fireLabelEl = null;
let fireBtnEl = null;
let aimRowEl = null;
let aimLabelEl = null;
let aimBtnEl = null;

let tugPanelEl = null;
let tugNeedleEl = null;
let tugProgressFillEl = null;
let tugStateLabelEl = null;
let tugPieceLabelEl = null;

let audioCtx = null;
let lastAimToggleMs = 0;

const _raycaster = new THREE.Raycaster();
const _screenCenter = new THREE.Vector2(0, 0);
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _tmpEye = new THREE.Vector3();
const _tmpDesiredCam = new THREE.Vector3();
const _tmpDesiredLook = new THREE.Vector3();
const _tmpMuzzle = new THREE.Vector3();
const _tmpDocPos = new THREE.Vector3();
const _tmpProbe = new THREE.Vector3();
const _tetherPoints = [new THREE.Vector3(), new THREE.Vector3()];

// ======================================================
// WEB AUDIO SINTÉTICO (CERO ARCHIVOS EXTERNOS)
// ======================================================
function getAudioCtx() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
        audioCtx = new Ctx();
        return audioCtx;
    } catch {
        return null;
    }
}

function playTone(freqStart, freqEnd, dur, type = 'sine', vol = 0.14) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
}

function playShootSfx() {
    playTone(320, 140, 0.12, 'triangle', 0.16);
}

function playPlopSfx() {
    playTone(460, 180, 0.14, 'sine', 0.18);
}

function playSplashSfx() {
    playTone(580, 220, 0.18, 'sawtooth', 0.09);
}

function playGrowlSfx() {
    playTone(175, 115, 0.22, 'sawtooth', 0.11);
}

function playTearSfx() {
    playTone(260, 760, 0.16, 'sawtooth', 0.14);
}

function playSuccessSfx() {
    playTone(523, 784, 0.22, 'triangle', 0.16);
}

// ======================================================
// MALLA DEL DARDO Y CUERDA TENSADA
// ======================================================
function ensureProjectileVisuals() {
    if (!dartMesh) {
        dartMesh = new THREE.Group();
        dartMesh.name = 'M05FlyingSuctionDart';

        const stemGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10);
        stemGeo.rotateX(Math.PI * 0.5);
        const stemMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const stem = new THREE.Mesh(stemGeo, stemMat);
        dartMesh.add(stem);

        const cupProfile = [
            new THREE.Vector2(0.015, 0.0),
            new THREE.Vector2(0.048, 0.015),
            new THREE.Vector2(0.068, 0.045),
            new THREE.Vector2(0.072, 0.062),
            new THREE.Vector2(0.056, 0.062),
            new THREE.Vector2(0.036, 0.032),
            new THREE.Vector2(0.001, 0.022)
        ];
        const cupGeo = new THREE.LatheGeometry(cupProfile, 16);
        cupGeo.rotateX(Math.PI * 0.5);
        const cupMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
        const cup = new THREE.Mesh(cupGeo, cupMat);
        cup.position.z = 0.065;
        dartMesh.add(cup);

        dartMesh.visible = false;
        scene.add(dartMesh);
    }

    if (!tetherLine) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints(_tetherPoints);
        const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 });
        tetherLine = new THREE.Line(lineGeo, lineMat);
        tetherLine.frustumCulled = false;
        tetherLine.visible = false;
        scene.add(tetherLine);
    }
}

function resolveEquippedPistolParts() {
    const equippedMesh = playerEquipment.equipped?.rightHand?.mesh || null;
    if (equippedMesh !== cachedEquippedMesh) {
        cachedEquippedMesh = equippedMesh;
        cachedLoadedDart = null;
        cachedMuzzleAnchor = null;
        if (equippedMesh && typeof equippedMesh.traverse === 'function') {
            equippedMesh.traverse((node) => {
                if (!cachedMuzzleAnchor && node.name === 'muzzleAnchor') {
                    cachedMuzzleAnchor = node;
                }
                if (!cachedLoadedDart && node.name === 'suctionDart') {
                    cachedLoadedDart = node;
                }
            });
        }
    }
    return { equippedMesh, muzzle: cachedMuzzleAnchor, loadedDart: cachedLoadedDart };
}

function syncLoadedDartVisibility() {
    const { loadedDart } = resolveEquippedPistolParts();
    if (loadedDart) {
        loadedDart.visible = dartState === 'idle';
    }
}

function getPistolMuzzleWorldPos(outVec) {
    // En primera persona despejada, el dardo e hilo salen con naturalidad desde abajo-derecha de la cámara
    if (aimActive && playerHiddenForAim && camera) {
        camera.getWorldDirection(_tmpForward);
        _tmpRight.crossVectors(_tmpForward, _worldUp);
        if (_tmpRight.lengthSq() < 0.0001) {
            _tmpRight.set(1, 0, 0);
        } else {
            _tmpRight.normalize();
        }
        _tmpUp.crossVectors(_tmpRight, _tmpForward).normalize();
        return outVec
            .copy(camera.position)
            .addScaledVector(_tmpRight, 0.24)
            .addScaledVector(_tmpUp, -0.22)
            .addScaledVector(_tmpForward, 0.58);
    }

    const { equippedMesh, muzzle } = resolveEquippedPistolParts();
    if (muzzle) {
        muzzle.updateMatrixWorld(true);
        return muzzle.getWorldPosition(outVec);
    }
    if (equippedMesh && typeof equippedMesh.getWorldPosition === 'function') {
        equippedMesh.updateMatrixWorld(true);
        return equippedMesh.getWorldPosition(outVec);
    }
    if (runtimeState.player) {
        outVec.copy(runtimeState.player.position);
        outVec.y += 1.15;
        return outVec;
    }
    return outVec.set(0, 1, 0);
}

function updateTetherVisual(tipPos) {
    if (!tetherLine) return;
    getPistolMuzzleWorldPos(_tmpMuzzle);
    const posAttr = tetherLine.geometry.attributes.position;
    posAttr.setXYZ(0, _tmpMuzzle.x, _tmpMuzzle.y, _tmpMuzzle.z);
    posAttr.setXYZ(1, tipPos.x, tipPos.y, tipPos.z);
    posAttr.needsUpdate = true;
}

function setPlayerVisibleSafe(visible) {
    const p = runtimeState.player;
    if (!visible) {
        if (p && p.visible) {
            p.visible = false;
            playerHiddenForAim = true;
        }
    } else if (playerHiddenForAim) {
        if (p) p.visible = true;
        playerHiddenForAim = false;
    }
}

function restoreBaseFovIfOwned() {
    if (!fovOwnedByPistol) return;
    fovOwnedByPistol = false;
    currentAimFov = BASE_FOV;
    if (camera && Math.abs(camera.fov - BASE_FOV) > 0.01) {
        camera.fov = BASE_FOV;
        camera.updateProjectionMatrix();
    }
}

function adjustAimZoomByDelta(deltaFov) {
    if (!aimActive) return;
    targetAimFov = Math.max(AIM_MIN_FOV, Math.min(AIM_MAX_FOV, targetAimFov + deltaFov));
}

function toggleQuickAimZoom() {
    if (!aimActive) return;
    const mid = (AIM_DEFAULT_FOV + AIM_TOGGLE_ZOOM_FOV) * 0.5;
    targetAimFov = targetAimFov > mid ? AIM_TOGGLE_ZOOM_FOV : AIM_DEFAULT_FOV;
}

function pickBestRayHit(hits) {
    if (!hits || hits.length === 0) return null;
    if (getMission5DogState() === 'distracted_drink') {
        const docHit = hits.find((h) => h.object?.userData?.m05TargetType === 'document');
        if (docHit) return docHit;
    }
    return hits[0];
}

// ======================================================
// HUD DE MIRA, BOTONES Y BARRA DE PESCA (OPCIÓN A)
// ======================================================
function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
    }
    return el;
}

function createSuctionIconSvg(size = 34) {
    const svg = createSvgEl('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        'aria-hidden': 'true'
    });
    svg.style.pointerEvents = 'none';
    svg.style.display = 'block';

    // Copa de ventosa vista en ligero ángulo (clara y reconocible)
    svg.appendChild(createSvgEl('path', {
        d: 'M18 7v7',
        stroke: '#f8fafc',
        'stroke-width': '3.2',
        'stroke-linecap': 'round'
    }));
    svg.appendChild(createSvgEl('circle', {
        cx: '18',
        cy: '6.5',
        r: '2.6',
        fill: '#f8fafc'
    }));
    svg.appendChild(createSvgEl('path', {
        d: 'M13.5 14.5C13.5 12.6 15.5 11.5 18 11.5C20.5 11.5 22.5 12.6 22.5 14.5L26.8 23.2C27.2 24 26.6 25 25.7 25H10.3C9.4 25 8.8 24 9.2 23.2L13.5 14.5Z',
        fill: '#ef4444',
        stroke: '#ffffff',
        'stroke-width': '2',
        'stroke-linejoin': 'round'
    }));
    svg.appendChild(createSvgEl('ellipse', {
        cx: '18',
        cy: '25.2',
        rx: '10',
        ry: '2.6',
        fill: '#dc2626',
        stroke: '#ffffff',
        'stroke-width': '2'
    }));
    // Dos pequeños arcos de vacío debajo
    svg.appendChild(createSvgEl('path', {
        d: 'M12.5 30.2C14.1 31.1 16 31.5 18 31.5C20 31.5 21.9 31.1 23.5 30.2',
        stroke: '#bae6fd',
        'stroke-width': '2',
        'stroke-linecap': 'round'
    }));
    return svg;
}

function buildReticleElement() {
    const wrap = document.createElement('div');
    wrap.id = 'm05Reticle';
    Object.assign(wrap.style, {
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        display: 'none',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        userSelect: 'none'
    });

    const stage = document.createElement('div');
    stage.style.cssText = 'position:relative;width:104px;height:104px;display:flex;align-items:center;justify-content:center;';

    const svg = createSvgEl('svg', {
        width: '104',
        height: '104',
        viewBox: '0 0 104 104',
        fill: 'none',
        'aria-hidden': 'true'
    });
    svg.style.filter = 'drop-shadow(0 1px 2px rgba(2, 6, 23, 0.85))';
    svg.style.overflow = 'visible';

    // Corchetes ópticos laterales suaves (r = 34 alrededor de 52,52)
    reticleBracketsEl = createSvgEl('g', {
        stroke: 'rgba(241, 245, 249, 0.82)',
        'stroke-width': '1.8',
        'stroke-linecap': 'round'
    });
    reticleBracketsEl.style.transition = 'opacity 0.14s ease, transform 0.16s ease';
    reticleBracketsEl.style.transformOrigin = '52px 52px';
    reticleBracketsEl.appendChild(createSvgEl('path', { d: 'M 25.5 30.5 A 34 34 0 0 0 25.5 73.5' }));
    reticleBracketsEl.appendChild(createSvgEl('path', { d: 'M 78.5 30.5 A 34 34 0 0 1 78.5 73.5' }));
    svg.appendChild(reticleBracketsEl);

    // Arco fino indicador de zoom integrado junto al corchete derecho (r = 41)
    const zoomTrack = createSvgEl('path', {
        d: 'M 83.4 78.3 A 41 41 0 0 0 83.4 25.7',
        stroke: 'rgba(241, 245, 249, 0.28)',
        'stroke-width': '2',
        'stroke-linecap': 'round'
    });
    svg.appendChild(zoomTrack);

    reticleZoomArcEl = createSvgEl('path', {
        d: 'M 83.4 78.3 A 41 41 0 0 0 83.4 25.7',
        stroke: '#38bdf8',
        'stroke-width': '2.4',
        'stroke-linecap': 'round',
        'stroke-dasharray': String(ZOOM_ARC_LENGTH),
        'stroke-dashoffset': String(ZOOM_ARC_LENGTH * 0.65)
    });
    svg.appendChild(reticleZoomArcEl);

    // 4 arcos interiores de borde de ventosa (r = 14) que se contraen al fijar el papel quieto
    reticleCupGroupEl = createSvgEl('g', {
        stroke: 'rgba(248, 250, 252, 0.94)',
        'stroke-width': '2.4',
        'stroke-linecap': 'round'
    });
    reticleCupGroupEl.style.transformOrigin = '52px 52px';
    reticleCupGroupEl.style.transition = 'transform 0.16s ease';
    reticleCupGroupEl.appendChild(createSvgEl('path', { d: 'M 45.6 39.6 A 14 14 0 0 1 58.4 39.6' }));
    reticleCupGroupEl.appendChild(createSvgEl('path', { d: 'M 64.4 45.6 A 14 14 0 0 1 64.4 58.4' }));
    reticleCupGroupEl.appendChild(createSvgEl('path', { d: 'M 58.4 64.4 A 14 14 0 0 1 45.6 64.4' }));
    reticleCupGroupEl.appendChild(createSvgEl('path', { d: 'M 39.6 58.4 A 14 14 0 0 1 39.6 45.6' }));

    // 4 pequeñas muescas de sellado al vacío visibles solo en estado listo
    reticleTicksEl = createSvgEl('g', {
        stroke: '#34d399',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        opacity: '0'
    });
    reticleTicksEl.style.transition = 'opacity 0.14s ease';
    reticleTicksEl.appendChild(createSvgEl('line', { x1: '52', y1: '40.5', x2: '52', y2: '44.5' }));
    reticleTicksEl.appendChild(createSvgEl('line', { x1: '63.5', y1: '52', x2: '59.5', y2: '52' }));
    reticleTicksEl.appendChild(createSvgEl('line', { x1: '52', y1: '63.5', x2: '52', y2: '59.5' }));
    reticleTicksEl.appendChild(createSvgEl('line', { x1: '40.5', y1: '52', x2: '44.5', y2: '52' }));
    reticleCupGroupEl.appendChild(reticleTicksEl);
    svg.appendChild(reticleCupGroupEl);

    // Punto central fijo y limpio (sin animación de pulso)
    reticleDotEl = createSvgEl('circle', {
        cx: '52',
        cy: '52',
        r: '2',
        fill: '#f8fafc'
    });
    svg.appendChild(reticleDotEl);

    stage.appendChild(svg);

    // Lectura discreta del nivel de zoom junto al arco derecho (sin caja/píldora)
    reticleZoomTextEl = document.createElement('span');
    Object.assign(reticleZoomTextEl.style, {
        position: 'absolute',
        left: '96px',
        top: '50%',
        transform: 'translateY(-50%)',
        fontSize: '12px',
        fontWeight: '700',
        fontVariantNumeric: 'tabular-nums',
        color: 'rgba(241, 245, 249, 0.92)',
        textShadow: '0 1px 4px rgba(2, 6, 23, 0.95)',
        whiteSpace: 'nowrap',
        pointerEvents: 'none'
    });
    reticleZoomTextEl.textContent = '1.4×';
    stage.appendChild(reticleZoomTextEl);

    wrap.appendChild(stage);

    // Aviso contextual breve bajo la retícula (sin píldora)
    reticleCueEl = document.createElement('span');
    Object.assign(reticleCueEl.style, {
        marginTop: '-6px',
        fontSize: '12.5px',
        fontWeight: '700',
        letterSpacing: '0.015em',
        color: '#34d399',
        textShadow: '0 1px 4px rgba(2, 6, 23, 0.96), 0 0 10px rgba(2, 6, 23, 0.8)',
        opacity: '0',
        transition: 'opacity 0.14s ease',
        whiteSpace: 'nowrap',
        pointerEvents: 'none'
    });
    wrap.appendChild(reticleCueEl);

    return wrap;
}

function updateReticleVisual(stateKey) {
    if (!reticleEl) return;

    // Actualizar arco e indicador numérico de zoom
    const zoomNorm = Math.max(0, Math.min(1, (AIM_MAX_FOV - currentAimFov) / (AIM_MAX_FOV - AIM_MIN_FOV)));
    if (reticleZoomArcEl) {
        reticleZoomArcEl.setAttribute('stroke-dashoffset', (ZOOM_ARC_LENGTH * (1 - zoomNorm)).toFixed(2));
    }
    const zoomFactor = (BASE_FOV / Math.max(AIM_MIN_FOV, currentAimFov)).toFixed(1);
    const zoomStr = `${zoomFactor}×`;
    if (reticleZoomTextEl && reticleZoomTextEl.textContent !== zoomStr) {
        reticleZoomTextEl.textContent = zoomStr;
    }
    if (zoomValEl && zoomValEl.textContent !== zoomStr) {
        zoomValEl.textContent = zoomStr;
    }

    if (stateKey === lastReticleState) return;
    lastReticleState = stateKey;

    if (stateKey === 'doc_ready') {
        reticleCupGroupEl.setAttribute('stroke', '#34d399');
        reticleCupGroupEl.style.transform = 'scale(0.72) rotate(14deg)';
        reticleBracketsEl.setAttribute('stroke', 'rgba(110, 231, 183, 0.95)');
        reticleBracketsEl.style.transform = 'scale(0.95)';
        reticleTicksEl.setAttribute('opacity', '1');
        reticleDotEl.setAttribute('fill', '#6ee7b7');
        reticleCueEl.textContent = '¡Dispara!';
        reticleCueEl.style.color = '#6ee7b7';
        reticleCueEl.style.opacity = '1';
    } else if (stateKey === 'doc_alert') {
        reticleCupGroupEl.setAttribute('stroke', '#7dd3fc');
        reticleCupGroupEl.style.transform = 'scale(1.06)';
        reticleBracketsEl.setAttribute('stroke', 'rgba(125, 211, 252, 0.85)');
        reticleBracketsEl.style.transform = 'scale(1)';
        reticleTicksEl.setAttribute('opacity', '0');
        reticleDotEl.setAttribute('fill', '#bae6fd');
        reticleCueEl.textContent = 'En movimiento';
        reticleCueEl.style.color = '#bae6fd';
        reticleCueEl.style.opacity = '1';
    } else if (stateKey === 'dog') {
        reticleCupGroupEl.setAttribute('stroke', '#fbbf24');
        reticleCupGroupEl.style.transform = 'scale(1.14)';
        reticleBracketsEl.setAttribute('stroke', 'rgba(251, 191, 36, 0.88)');
        reticleBracketsEl.style.transform = 'scale(1.03)';
        reticleTicksEl.setAttribute('opacity', '0');
        reticleDotEl.setAttribute('fill', '#fcd34d');
        reticleCueEl.textContent = 'Apunta al papel';
        reticleCueEl.style.color = '#fde68a';
        reticleCueEl.style.opacity = '1';
    } else {
        reticleCupGroupEl.setAttribute('stroke', 'rgba(248, 250, 252, 0.94)');
        reticleCupGroupEl.style.transform = 'scale(1)';
        reticleBracketsEl.setAttribute('stroke', 'rgba(241, 245, 249, 0.82)');
        reticleBracketsEl.style.transform = 'scale(1)';
        reticleTicksEl.setAttribute('opacity', '0');
        reticleDotEl.setAttribute('fill', '#f8fafc');
        reticleCueEl.style.opacity = '0';
    }
}

function makeActionLabel(id, borderColor, mobile) {
    const el = document.createElement('button');
    el.type = 'button';
    el.id = id;
    Object.assign(el.style, {
        background: 'rgba(10, 18, 28, 0.88)',
        border: `1.5px solid ${borderColor}`,
        borderRadius: '10px',
        color: '#f8fafc',
        padding: mobile ? '7px 12px' : '7px 13px',
        fontSize: mobile ? '13px' : '13.5px',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontWeight: '700',
        whiteSpace: 'nowrap',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.48)',
        cursor: 'pointer',
        outline: 'none',
        touchAction: 'manipulation',
        webkitTapHighlightColor: 'transparent',
        transition: 'border-color 0.14s ease, background-color 0.14s ease'
    });
    return el;
}

function makeRoundButton(id, ariaLabel, sizePx, borderColor, bgColor) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.setAttribute('aria-label', ariaLabel);
    Object.assign(btn.style, {
        position: 'relative',
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        borderRadius: '50%',
        border: `2px solid ${borderColor}`,
        background: bgColor,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0',
        cursor: 'pointer',
        outline: 'none',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.52)',
        webkitTapHighlightColor: 'transparent',
        touchAction: 'none',
        transition: 'border-color 0.14s ease, background-color 0.14s ease, transform 0.1s ease'
    });
    return btn;
}

function ensureHud() {
    if (hudRoot) return;

    const mobile = isMobileDevice();

    hudRoot = document.createElement('div');
    hudRoot.id = 'm05PistolHudRoot';
    hudRoot.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14600;font-family:"Plus Jakarta Sans",system-ui,sans-serif;user-select:none;-webkit-user-select:none;';

    // Retícula combinada (Opción C)
    reticleEl = buildReticleElement();
    hudRoot.appendChild(reticleEl);

    // Columna de controles en esquina inferior derecha (mismo patrón visual que herbActionUI.js)
    controlsWrapEl = document.createElement('div');
    controlsWrapEl.id = 'm05PistolControls';
    Object.assign(controlsWrapEl.style, {
        position: 'fixed',
        right: mobile ? '20px' : '22px',
        bottom: mobile ? '34px' : '24px',
        display: 'none',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '10px',
        pointerEvents: 'none',
        zIndex: '1'
    });

    // Registrar los toques que nacen sobre el HUD para que nunca arrastren la cámara de mira
    controlsWrapEl.addEventListener('touchstart', (e) => {
        for (const t of e.changedTouches) {
            hudTouchIds.add(t.identifier);
        }
        e.stopPropagation();
    }, { passive: true });
    controlsWrapEl.addEventListener('touchmove', (e) => {
        e.stopPropagation();
    }, { passive: true });
    controlsWrapEl.addEventListener('touchend', (e) => {
        for (const t of e.changedTouches) {
            hudTouchIds.delete(t.identifier);
        }
        e.stopPropagation();
    }, { passive: true });
    controlsWrapEl.addEventListener('mousedown', (e) => {
        e.stopPropagation();
    });

    // 1. Controles compactos de zoom (− | 1.4× | +), visibles solo al apuntar
    zoomRowEl = document.createElement('div');
    zoomRowEl.id = 'm05ZoomControls';
    Object.assign(zoomRowEl.style, {
        display: 'none',
        alignItems: 'center',
        background: 'rgba(10, 18, 28, 0.88)',
        border: '1.5px solid rgba(56, 189, 248, 0.55)',
        borderRadius: '10px',
        overflow: 'hidden',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
        pointerEvents: 'auto'
    });

    const zoomBtnSize = mobile ? 44 : 40;
    const makeZoomBtn = (label, aria, deltaFov) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.setAttribute('aria-label', aria);
        Object.assign(b.style, {
            width: `${zoomBtnSize}px`,
            height: `${zoomBtnSize}px`,
            border: 'none',
            background: 'transparent',
            color: '#f8fafc',
            fontSize: '20px',
            fontWeight: '700',
            lineHeight: '1',
            cursor: 'pointer',
            outline: 'none',
            touchAction: 'manipulation',
            webkitTapHighlightColor: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
        });
        b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            adjustAimZoomByDelta(deltaFov);
        });
        b.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
        });
        return b;
    };

    zoomOutBtnEl = makeZoomBtn('−', 'Alejar zoom', +7);
    zoomValEl = document.createElement('span');
    Object.assign(zoomValEl.style, {
        minWidth: '48px',
        textAlign: 'center',
        fontSize: '12.5px',
        fontWeight: '700',
        fontVariantNumeric: 'tabular-nums',
        color: '#bae6fd',
        borderLeft: '1px solid rgba(148, 163, 184, 0.28)',
        borderRight: '1px solid rgba(148, 163, 184, 0.28)',
        padding: '0 6px',
        lineHeight: `${zoomBtnSize}px`
    });
    zoomValEl.textContent = '1.4×';
    zoomInBtnEl = makeZoomBtn('+', 'Acercar zoom', -7);

    zoomRowEl.appendChild(zoomOutBtnEl);
    zoomRowEl.appendChild(zoomValEl);
    zoomRowEl.appendChild(zoomInBtnEl);
    controlsWrapEl.appendChild(zoomRowEl);

    // 2. Botón de Disparar / Tirar (separado del botón de Apuntar/Salir)
    fireRowEl = document.createElement('div');
    fireRowEl.id = 'm05FireRow';
    Object.assign(fireRowEl.style, {
        display: 'none',
        alignItems: 'center',
        gap: '10px',
        pointerEvents: 'auto'
    });
    fireLabelEl = makeActionLabel('m05FireLabel', '#38bdf8', mobile);
    fireBtnEl = makeRoundButton('m05FireBtn', 'Disparar ventosa', mobile ? 70 : 64, '#e0f2fe', '#0284c7');
    fireBtnEl.appendChild(createSuctionIconSvg(mobile ? 38 : 34));

    const onFirePress = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.currentTarget?.setPointerCapture && Number.isInteger(e.pointerId)) {
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        }
        fireBtnEl.style.transform = 'scale(0.94)';
        if (tugActive) {
            tugPullHeld = true;
        } else {
            tryFireSuctionDart();
        }
    };
    const onFireRelease = (e) => {
        if (e) e.stopPropagation();
        fireBtnEl.style.transform = 'scale(1)';
        tugPullHeld = false;
    };
    const swallowClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    [fireBtnEl, fireLabelEl].forEach((el) => {
        el.addEventListener('pointerdown', onFirePress);
        el.addEventListener('pointerup', onFireRelease);
        el.addEventListener('pointercancel', onFireRelease);
        el.addEventListener('lostpointercapture', onFireRelease);
        el.addEventListener('click', swallowClick);
    });

    fireRowEl.appendChild(fireLabelEl);
    fireRowEl.appendChild(fireBtnEl);
    controlsWrapEl.appendChild(fireRowEl);

    // 3. Botón de Apuntar / Salir con el icono SVG real de la pistola de ventosas
    aimRowEl = document.createElement('div');
    aimRowEl.id = 'm05AimRow';
    Object.assign(aimRowEl.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        pointerEvents: 'auto'
    });
    aimLabelEl = makeActionLabel('m05AimLabel', 'rgba(56, 189, 248, 0.85)', mobile);
    aimBtnEl = makeRoundButton('m05AimBtn', 'Apuntar con pistola de ventosas', mobile ? 68 : 64, 'rgba(56, 189, 248, 0.78)', 'rgba(12, 22, 34, 0.82)');

    const pistolIcon = document.createElement('img');
    pistolIcon.src = resolveVersionedAssetUrl('assets/registry/inventory/suctionPistol.svg') || './assets/registry/inventory/suctionPistol.svg';
    pistolIcon.alt = 'Pistola de ventosas';
    pistolIcon.draggable = false;
    Object.assign(pistolIcon.style, {
        width: mobile ? '46px' : '44px',
        height: mobile ? '46px' : '44px',
        pointerEvents: 'none',
        display: 'block',
        objectFit: 'contain'
    });
    aimBtnEl.appendChild(pistolIcon);

    const onAimToggle = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const now = performance.now();
        if (now - lastAimToggleMs < 180) return;
        lastAimToggleMs = now;
        toggleSuctionAimMode();
    };
    [aimBtnEl, aimLabelEl].forEach((el) => {
        el.addEventListener('pointerdown', onAimToggle);
        el.addEventListener('click', swallowClick);
    });

    aimRowEl.appendChild(aimLabelEl);
    aimRowEl.appendChild(aimBtnEl);
    controlsWrapEl.appendChild(aimRowEl);
    hudRoot.appendChild(controlsWrapEl);

    // Panel Barra de Pesca (Opción A)
    tugPanelEl = document.createElement('div');
    tugPanelEl.id = 'm05TugPanel';
    tugPanelEl.style.cssText = [
        'position:fixed',
        mobile ? 'bottom:196px' : 'bottom:128px',
        'left:50%',
        'transform:translateX(-50%)',
        'width:min(420px, 88vw)',
        'padding:14px 16px',
        'border-radius:14px',
        'background:rgba(15, 23, 42, 0.94)',
        'border:2px solid rgba(56, 189, 248, 0.55)',
        'box-shadow:0 16px 36px rgba(2, 6, 23, 0.55)',
        'display:none',
        'flex-direction:column',
        'gap:10px',
        'pointer-events:none'
    ].join(';');

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#f8fafc;';
    tugPieceLabelEl = document.createElement('span');
    tugPieceLabelEl.textContent = 'Tira y afloja · Fragmento 1/3';
    tugStateLabelEl = document.createElement('span');
    tugStateLabelEl.textContent = 'Mantén para tirar en verde';
    tugStateLabelEl.style.color = '#86efac';
    topRow.appendChild(tugPieceLabelEl);
    topRow.appendChild(tugStateLabelEl);
    tugPanelEl.appendChild(topRow);

    // Barra de tensión (0-22 rojo, 22-78 verde, 78-100 rojo)
    const trackEl = document.createElement('div');
    trackEl.style.cssText = [
        'position:relative',
        'height:24px',
        'border-radius:8px',
        'overflow:hidden',
        'background:linear-gradient(90deg, #dc2626 0%, #dc2626 22%, #16a34a 22%, #16a34a 78%, #dc2626 78%, #dc2626 100%)',
        'border:1px solid rgba(248,250,252,0.35)'
    ].join(';');

    tugNeedleEl = document.createElement('div');
    tugNeedleEl.style.cssText = [
        'position:absolute',
        'top:-2px',
        'bottom:-2px',
        'left:46%',
        'width:8px',
        'transform:translateX(-50%)',
        'background:#ffffff',
        'border:2px solid #0f172a',
        'border-radius:4px',
        'box-shadow:0 0 8px rgba(255,255,255,0.8)'
    ].join(';');
    trackEl.appendChild(tugNeedleEl);
    tugPanelEl.appendChild(trackEl);

    // Barra de progreso de recogida
    const progWrap = document.createElement('div');
    progWrap.style.cssText = 'position:relative;height:10px;border-radius:6px;background:rgba(148,163,184,0.22);overflow:hidden;';
    tugProgressFillEl = document.createElement('div');
    tugProgressFillEl.style.cssText = 'width:0%;height:100%;background:linear-gradient(90deg,#0284c7,#22d3ee);transition:width 0.06s linear;';
    progWrap.appendChild(tugProgressFillEl);
    tugPanelEl.appendChild(progWrap);

    hudRoot.appendChild(tugPanelEl);
    document.body.appendChild(hudRoot);
}

// ======================================================
// CONTROL DE MIRA Y CÁMARA SOBRE EL HOMBRO
// ======================================================
export function isSuctionAimingActive() {
    return aimActive;
}

export function toggleSuctionAimMode(force = null) {
    const equipped = isItemEquipped('suctionPistol');
    const next = force !== null ? Boolean(force) : !aimActive;

    if (next && (!equipped || runtimeState.isGodMode || isInputLocked())) {
        return false;
    }
    if (next === aimActive) return aimActive;

    aimActive = next;
    lastMouseClientX = null;
    lastMouseClientY = null;

    if (aimActive) {
        const cam = runtimeState.camera;
        aimAx = Number.isFinite(cam?.ax) ? cam.ax : 0;
        aimAy = Number.isFinite(cam?.ay) ? Math.max(-0.42, Math.min(0.68, cam.ay * 0.6)) : 0.08;
        targetAimFov = AIM_DEFAULT_FOV;
        currentAimFov = camera && Number.isFinite(camera.fov) ? camera.fov : BASE_FOV;
        fovOwnedByPistol = true;
        camInitialized = false;
        lastReticleState = '';

        setCameraCinematicOverride((delta, camObj) => {
            const p = runtimeState.player;
            if (!p) return;

            const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
            const cosAy = Math.cos(aimAy);
            _tmpForward.set(-Math.sin(aimAx) * cosAy, -Math.sin(aimAy), -Math.cos(aimAx) * cosAy).normalize();

            // Primera persona despejada a la altura de los ojos del robot (1.40 m total)
            _tmpEye.set(p.position.x, p.position.y + PLAYER_EYE_HEIGHT, p.position.z);
            _tmpDesiredCam.copy(_tmpEye);

            const gH = getHeightAt(_tmpDesiredCam.x, _tmpDesiredCam.z);
            const bH = getBridgeHeight(_tmpDesiredCam.x, _tmpDesiredCam.z, p.position.y);
            const surfaceH = bH !== null ? Math.max(gH, bH) : gH;
            const wH = getWaterSurfaceLevel(_tmpDesiredCam.x, _tmpDesiredCam.z);
            const minY = wH !== null ? Math.max(surfaceH + 0.72, wH + 0.45) : surfaceH + 0.72;
            if (_tmpDesiredCam.y < minY) _tmpDesiredCam.y = minY;

            _tmpDesiredLook.copy(_tmpDesiredCam).addScaledVector(_tmpForward, 24.0);

            if (!camInitialized) {
                smoothCamPos.copy(camObj.position);
                smoothCamLook.copy(_tmpDesiredLook);
                camInitialized = true;
            }

            const posAlpha = 1 - Math.exp(-20 * dt);
            const lookAlpha = 1 - Math.exp(-26 * dt);
            smoothCamPos.lerp(_tmpDesiredCam, posAlpha);
            smoothCamLook.lerp(_tmpDesiredLook, lookAlpha);

            // Ocultar la malla del robot en cuanto la cámara entra cerca para evitar clipping (vista despejada)
            if (!playerHiddenForAim && smoothCamPos.distanceTo(_tmpDesiredCam) < 1.35) {
                setPlayerVisibleSafe(false);
            }

            camObj.position.copy(smoothCamPos);
            camObj.lookAt(smoothCamLook);

            // Zoom progresivo suave (FOV)
            const fovAlpha = 1 - Math.exp(-14 * dt);
            currentAimFov += (targetAimFov - currentAimFov) * fovAlpha;
            if (Math.abs(camObj.fov - currentAimFov) > 0.02) {
                camObj.fov = currentAimFov;
                camObj.updateProjectionMatrix();
            }
        });
    } else {
        tugPullHeld = false;
        mobileAimTouchId = null;
        mobileLastX = null;
        mobileLastY = null;
        if (tugActive) {
            abortTugOfWar('Has salido de la mira y la ventosa se ha destensado.');
        }
        if (document.pointerLockElement === renderer?.domElement) {
            try { document.exitPointerLock(); } catch {}
        }
        setPlayerVisibleSafe(true);
        restoreBaseFovIfOwned();
        clearCameraCinematicOverride();
        setCameraOrbitState({ ax: aimAx, ay: Math.max(-0.35, Math.min(1.0, aimAy)) });
    }

    return aimActive;
}

export function tryFireSuctionDart() {
    if (!isItemEquipped('suctionPistol') || isInputLocked() || runtimeState.isGodMode) {
        return false;
    }
    if (!aimActive) {
        showMission5Feedback('Activa primero la mira para apuntar y disparar.', 'info', 2200);
        return false;
    }
    if (dartState !== 'idle' || tugActive) return false;

    ensureProjectileVisuals();
    playShootSfx();

    _raycaster.setFromCamera(_screenCenter, camera);
    _raycaster.far = MAX_SHOT_RANGE;
    const targets = getMission5RayTargets();
    const hits = targets.length > 0 ? _raycaster.intersectObjects(targets, false) : [];
    const bestHit = pickBestRayHit(hits);

    getPistolMuzzleWorldPos(dartStartPos);
    dartPos.copy(dartStartPos);

    if (bestHit) {
        dartTargetPos.copy(bestHit.point);
        dartHitType = bestHit.object?.userData?.m05TargetType || null;
    } else {
        // Muestreo rápido a lo largo del rayo para aterrizar en el terreno o alcance máximo
        let landed = false;
        const stepDist = 1.5;
        for (let d = 2.0; d <= MAX_SHOT_RANGE; d += stepDist) {
            _tmpProbe.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, d);
            const gh = getHeightAt(_tmpProbe.x, _tmpProbe.z);
            if (_tmpProbe.y <= gh + 0.05) {
                dartTargetPos.set(_tmpProbe.x, gh + 0.05, _tmpProbe.z);
                landed = true;
                break;
            }
        }
        if (!landed) {
            dartTargetPos.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, MAX_SHOT_RANGE);
            const gh = getHeightAt(dartTargetPos.x, dartTargetPos.z);
            if (dartTargetPos.y < gh + 0.05) dartTargetPos.y = gh + 0.05;
        }
        dartHitType = null;
    }

    const dist = Math.max(0.5, dartStartPos.distanceTo(dartTargetPos));
    dartFlightDuration = Math.min(0.68, Math.max(0.08, dist / DART_SPEED));
    dartFlightProgress = 0;
    dartState = 'flying';
    syncLoadedDartVisibility();

    dartMesh.position.copy(dartPos);
    dartMesh.lookAt(dartTargetPos);
    dartMesh.visible = true;
    tetherLine.visible = true;
    updateTetherVisual(dartPos);
    return true;
}

function startTugOfWar() {
    const pieces = getRecoveredPiecesCount();
    tugActive = true;
    tugNeedle = 46;
    tugProgress = 0;
    tugRedTimer = 0;
    tugPhase = 'calm';
    tugPhaseTimer = pieces >= 2 ? 1.35 : 1.75;
    setDogTugBurstActive(false);
    playPlopSfx();
    showMission5Feedback('¡Ventosa sellada! Mantén pulsado para tirar sin entrar en las zonas rojas.', 'info', 2800);
}

function abortTugOfWar(reason) {
    tugActive = false;
    tugPullHeld = false;
    dartState = 'idle';
    if (dartMesh) dartMesh.visible = false;
    if (tetherLine) tetherLine.visible = false;
    if (tugPanelEl) tugPanelEl.style.display = 'none';
    playPlopSfx();
    triggerDogStartleAfterTugFail(reason);
}

function completePieceRecovery(isTornClimax = false) {
    tugActive = false;
    tugPullHeld = false;
    dartState = 'idle';
    if (dartMesh) dartMesh.visible = false;
    if (tetherLine) tetherLine.visible = false;
    if (tugPanelEl) tugPanelEl.style.display = 'none';

    const prevPieces = getRecoveredPiecesCount();
    const nextPieces = Math.min(3, prevPieces + 1);
    const pieceIds = ['astigmatismPiece1', 'astigmatismPiece2', 'astigmatismPiece3'];
    const thumbPaths = [
        'assets/registry/inventory/docPiece1.svg',
        'assets/registry/inventory/docPiece2.svg',
        'assets/registry/inventory/docPiece3.svg'
    ];
    const itemId = pieceIds[nextPieces - 1];

    gameState.flags.m05PiecesRecovered = nextPieces;
    addInventoryItem(itemId);

    if (isTornClimax) {
        playTearSfx();
        showMission5Feedback(
            '¡CRACK! El perro dio un tirón brusco y el documento se ha rasgado... ¡pero has recuperado el Fragmento 1/3!',
            'success',
            4200
        );
    } else {
        playSuccessSfx();
        if (nextPieces < 3) {
            showMission5Feedback(`¡Fragmento ${nextPieces}/3 recuperado! Sigue al perro río arriba.`, 'success', 3600);
        } else {
            completeObjective('recoverAstigmatismPieces');
            showMission5Feedback('¡Has reunido los 3 fragmentos! Llévaselos a Telerón para que repare la lámina.', 'success', 4500);
        }
    }

    showItemObtainedBanner({
        title: `¡Fragmento ${nextPieces}/3 Recuperado!`,
        itemName: `Fragmento ${nextPieces}/3: Esquema de astigmatismo`,
        subtitle: nextPieces >= 3
            ? 'Ya tienes los 3 trozos · Llévaselos a Telerón'
            : 'Guardado en tu Inventario · Sigue al perro por la orilla',
        thumbnail: thumbPaths[nextPieces - 1]
    });

    triggerDogFleeAfterPieceRecovered(nextPieces);
    updateDiaryContent();
    saveGame();

    if (nextPieces >= 3 && aimActive) {
        toggleSuctionAimMode(false);
    }
}

function updateTugOfWar(delta) {
    if (!tugActive) return;

    const pieces = getRecoveredPiecesCount();
    const isFinalPiece = pieces >= 2;

    // Mantener dardo unido al documento en la orilla
    getMission5DocumentWorldPos(_tmpDocPos);
    if (dartMesh) {
        dartMesh.position.copy(_tmpDocPos);
        dartMesh.position.y += 0.04;
    }
    updateTetherVisual(_tmpDocPos);

    // Ciclo de tirones del perro
    tugPhaseTimer -= delta;
    if (tugPhase === 'calm' && tugPhaseTimer <= 0) {
        tugPhase = 'warn';
        tugPhaseTimer = 0.42;
        playGrowlSfx();
    } else if (tugPhase === 'warn' && tugPhaseTimer <= 0) {
        tugPhase = 'yank';
        tugPhaseTimer = isFinalPiece ? 0.92 : 0.82;
        setDogTugBurstActive(true);
    } else if (tugPhase === 'yank' && tugPhaseTimer <= 0) {
        tugPhase = 'calm';
        tugPhaseTimer = (isFinalPiece ? 1.35 : 1.75) + Math.random() * 0.55;
        setDogTugBurstActive(false);
    }

    // Física de aguja
    let needleDelta = -29.0 * delta;
    if (tugPullHeld) {
        needleDelta += 72.0 * delta;
    }
    if (tugPhase === 'yank') {
        needleDelta += (isFinalPiece ? 48.0 : 40.0) * delta;
    }
    tugNeedle = Math.max(0, Math.min(100, tugNeedle + needleDelta));

    const inGreen = tugNeedle >= 22 && tugNeedle <= 78;
    if (inGreen) {
        tugRedTimer = Math.max(0, tugRedTimer - delta * 1.4);
        tugProgress = Math.min(100, tugProgress + (tugPullHeld ? 24.5 : 8.5) * delta);
    } else {
        tugRedTimer += delta;
        if (tugRedTimer >= 0.72) {
            const msg = tugNeedle < 22
                ? '¡Se ha destensado el hilo y la ventosa perdió vacío!'
                : '¡Demasiada tensión en zona roja! La ventosa se ha soltado.';
            abortTugOfWar(msg);
            return;
        }
    }

    // Encuentro 2 (primer tira y afloja real -> rasgado garantizado al 66 % para Trozo 1/3)
    if (pieces === 0 && tugProgress >= 66) {
        completePieceRecovery(true);
        return;
    }

    if (tugProgress >= 100) {
        completePieceRecovery(false);
        return;
    }

    // Actualizar HUD de pesca
    if (tugPanelEl) {
        tugPanelEl.style.display = 'flex';
        tugPanelEl.style.borderColor = tugPhase === 'warn' || tugPhase === 'yank'
            ? '#f59e0b'
            : (inGreen ? 'rgba(56,189,248,0.65)' : '#f43f5e');
        tugPieceLabelEl.textContent = `Tira y afloja · Fragmento ${Math.min(3, pieces + 1)}/3`;
        if (tugPhase === 'warn') {
            tugStateLabelEl.textContent = '¡Cuidado, va a tirar!';
            tugStateLabelEl.style.color = '#fbbf24';
        } else if (tugPhase === 'yank') {
            tugStateLabelEl.textContent = '¡Suelta un segundo!';
            tugStateLabelEl.style.color = '#fca5a5';
        } else if (!inGreen) {
            tugStateLabelEl.textContent = tugNeedle < 22 ? '¡Tira más!' : '¡Afloja un poco!';
            tugStateLabelEl.style.color = '#fca5a5';
        } else {
            tugStateLabelEl.textContent = tugPullHeld ? '¡Recogiendo!' : 'Mantén para recoger';
            tugStateLabelEl.style.color = '#86efac';
        }
        tugNeedleEl.style.left = `${tugNeedle.toFixed(1)}%`;
        tugProgressFillEl.style.width = `${tugProgress.toFixed(1)}%`;
    }
}

// ======================================================
// INICIALIZACIÓN DE EVENTOS (PC + MÓVIL)
// ======================================================
export function initSuctionPistolSystem() {
    ensureHud();
    ensureProjectileVisuals();

    window.addEventListener('keydown', (e) => {
        if (runtimeState.isGodMode || isInputLocked()) return;
        const tag = e.target?.tagName?.toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if (e.code === 'KeyQ' && isItemEquipped('suctionPistol') && !e.repeat) {
            e.preventDefault();
            toggleSuctionAimMode();
            return;
        }
        if (!aimActive) return;

        if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '+') {
            e.preventDefault();
            adjustAimZoomByDelta(-6);
        } else if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-') {
            e.preventDefault();
            adjustAimZoomByDelta(+6);
        } else if (e.code === 'Space' && !e.repeat) {
            e.preventDefault();
            if (tugActive) {
                tugPullHeld = true;
            } else {
                tryFireSuctionDart();
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            tugPullHeld = false;
        }
    });

    window.addEventListener('wheel', (e) => {
        if (!aimActive || tugActive || runtimeState.isGodMode || isInputLocked()) return;
        if (e.target && e.target.closest?.('#m05PistolControls')) return;
        if (e.deltaY === 0) return;
        const step = Math.sign(e.deltaY) * Math.min(8, Math.max(3, Math.abs(e.deltaY) * 0.05));
        adjustAimZoomByDelta(step);
    }, { passive: true });

    window.addEventListener('mousemove', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        const locked = document.pointerLockElement === renderer?.domElement;
        if (!locked && e.target?.closest?.('#m05PistolControls')) {
            lastMouseClientX = null;
            lastMouseClientY = null;
            return;
        }
        let dx = 0;
        let dy = 0;
        if (locked) {
            dx = e.movementX || 0;
            dy = e.movementY || 0;
        } else if (lastMouseClientX !== null && lastMouseClientY !== null) {
            dx = e.clientX - lastMouseClientX;
            dy = e.clientY - lastMouseClientY;
        }
        lastMouseClientX = e.clientX;
        lastMouseClientY = e.clientY;

        const sensScale = Math.max(0.28, currentAimFov / BASE_FOV);
        aimAx -= dx * 0.0040 * sensScale;
        aimAy = Math.max(-0.55, Math.min(0.78, aimAy + dy * 0.0034 * sensScale));
    });

    window.addEventListener('mousedown', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        if (e.target?.closest?.('#m05PistolControls')) return;
        if (e.target && e.target.tagName !== 'CANVAS' && e.target !== document.body && e.target !== document.documentElement) {
            return;
        }
        if (e.button === 2) {
            e.preventDefault();
            if (!tugActive) toggleQuickAimZoom();
            return;
        }
        if (e.button !== 0) return;
        if (tugActive) {
            tugPullHeld = true;
        } else {
            tryFireSuctionDart();
        }
    });

    window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
            tugPullHeld = false;
        }
    });

    window.addEventListener('touchmove', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        const sensScale = Math.max(0.28, currentAimFov / BASE_FOV);
        for (const t of e.touches) {
            if (hudTouchIds.has(t.identifier)) continue;
            if (t.clientX > window.innerWidth * 0.28) {
                if (mobileAimTouchId === null || mobileAimTouchId === t.identifier) {
                    if (mobileAimTouchId !== null && mobileLastX !== null && mobileLastY !== null) {
                        const dx = t.clientX - mobileLastX;
                        const dy = t.clientY - mobileLastY;
                        aimAx -= dx * 0.0052 * sensScale;
                        aimAy = Math.max(-0.55, Math.min(0.78, aimAy + dy * 0.0044 * sensScale));
                    }
                    mobileAimTouchId = t.identifier;
                    mobileLastX = t.clientX;
                    mobileLastY = t.clientY;
                    break;
                }
            }
        }
    }, { passive: true });

    const clearAimTouch = (e) => {
        if (e?.changedTouches) {
            for (const t of e.changedTouches) {
                hudTouchIds.delete(t.identifier);
                if (t.identifier === mobileAimTouchId) {
                    mobileAimTouchId = null;
                    mobileLastX = null;
                    mobileLastY = null;
                }
            }
            return;
        }
        hudTouchIds.clear();
        mobileAimTouchId = null;
        mobileLastX = null;
        mobileLastY = null;
    };
    window.addEventListener('touchend', clearAimTouch, { passive: true });
    window.addEventListener('touchcancel', clearAimTouch, { passive: true });
    window.addEventListener('blur', () => {
        tugPullHeld = false;
        hudTouchIds.clear();
        lastMouseClientX = null;
        lastMouseClientY = null;
        mobileAimTouchId = null;
    });
}

// ======================================================
// UPDATE POR FRAME
// ======================================================
export function updateSuctionPistolSystem(delta) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const equipped = isItemEquipped('suctionPistol');
    const blocked = runtimeState.isGodMode || isInputLocked();

    if ((!equipped || blocked) && aimActive) {
        toggleSuctionAimMode(false);
    } else if (!aimActive) {
        setPlayerVisibleSafe(true);
        restoreBaseFovIfOwned();
    }

    syncLoadedDartVisibility();

    // Orientar el robot en dirección de mira cuando está apuntando
    if (aimActive && runtimeState.player && !blocked) {
        runtimeState.player.rotation.y = Math.atan2(-Math.sin(aimAx), -Math.cos(aimAx));
    }

    // Actualizar visibilidad de UI contextual (PC + móvil unificados)
    if (hudRoot && controlsWrapEl) {
        const showControls = equipped && !blocked;
        const mobile = isMobileDevice();
        controlsWrapEl.style.display = showControls ? 'flex' : 'none';

        if (showControls) {
            if (zoomRowEl) {
                zoomRowEl.style.display = aimActive && !tugActive ? 'flex' : 'none';
            }

            if (aimLabelEl && aimBtnEl) {
                const aimText = mobile
                    ? (aimActive ? 'Salir' : 'Apuntar')
                    : (aimActive ? '[Q] Salir' : '[Q] Apuntar');
                if (aimLabelEl.textContent !== aimText) aimLabelEl.textContent = aimText;
                aimLabelEl.style.borderColor = aimActive ? '#22d3ee' : 'rgba(56, 189, 248, 0.85)';
                aimBtnEl.style.borderColor = aimActive ? '#22d3ee' : 'rgba(56, 189, 248, 0.78)';
                aimBtnEl.style.background = aimActive ? 'rgba(8, 51, 68, 0.90)' : 'rgba(12, 22, 34, 0.82)';
            }

            if (fireRowEl && fireLabelEl && fireBtnEl) {
                const showFire = aimActive || tugActive;
                fireRowEl.style.display = showFire ? 'flex' : 'none';
                if (showFire) {
                    let label = mobile ? 'Disparar' : '[Clic] Disparar';
                    let bg = '#0284c7';
                    let border = '#38bdf8';
                    if (tugActive) {
                        if (tugPhase === 'yank') {
                            label = '¡Suelta!';
                            bg = '#dc2626';
                            border = '#fca5a5';
                        } else if (tugPhase === 'warn') {
                            label = '¡Cuidado!';
                            bg = '#d97706';
                            border = '#fde68a';
                        } else {
                            label = 'Tirar';
                            bg = '#16a34a';
                            border = '#86efac';
                        }
                    }
                    if (fireLabelEl.textContent !== label) fireLabelEl.textContent = label;
                    fireLabelEl.style.borderColor = border;
                    fireBtnEl.style.background = bg;
                    fireBtnEl.style.borderColor = border;
                }
            }
        }

        if (reticleEl) {
            if (aimActive && !blocked && !tugActive) {
                reticleEl.style.display = 'flex';
                _raycaster.setFromCamera(_screenCenter, camera);
                _raycaster.far = MAX_SHOT_RANGE;
                const hits = _raycaster.intersectObjects(getMission5RayTargets(), false);
                const best = pickBestRayHit(hits);
                const hitType = best?.object?.userData?.m05TargetType || null;
                let stateKey = 'idle';
                if (hitType === 'document') {
                    stateKey = getMission5DogState() === 'distracted_drink' ? 'doc_ready' : 'doc_alert';
                } else if (hitType === 'dog') {
                    stateKey = 'dog';
                }
                updateReticleVisual(stateKey);
            } else {
                reticleEl.style.display = 'none';
            }
        }
    }

    // Actualizar proyectil de ventosa en vuelo
    if (dartState === 'flying') {
        dartFlightProgress += dt / Math.max(0.05, dartFlightDuration);
        if (dartFlightProgress >= 1) {
            dartPos.copy(dartTargetPos);
            dartMesh.position.copy(dartPos);
            updateTetherVisual(dartPos);

            const evalRes = evaluateSuctionDartImpact(dartHitType, dartPos);
            if (evalRes.result === 'wet_edge_fail') {
                dartState = 'wet_stick';
                dartTimer = 0.42;
                playPlopSfx();
            } else if (evalRes.result === 'sealed') {
                dartState = 'tethered';
                startTugOfWar();
            } else {
                // Rebote / fallo en aire o alerta
                dartState = 'bouncing';
                dartTimer = 0.32;
                dartVel.set((Math.random() - 0.5) * 3.5, 2.8, (Math.random() - 0.5) * 3.5);
                if (evalRes.result === 'miss') {
                    playPlopSfx();
                } else {
                    playSplashSfx();
                }
            }
        } else {
            const arcLift = Math.sin(dartFlightProgress * Math.PI) * 0.28;
            dartPos.lerpVectors(dartStartPos, dartTargetPos, dartFlightProgress);
            dartPos.y += arcLift;
            dartMesh.position.copy(dartPos);
            dartMesh.lookAt(dartTargetPos);
            updateTetherVisual(dartPos);
        }
    } else if (dartState === 'wet_stick') {
        dartTimer -= dt;
        getMission5DocumentWorldPos(_tmpDocPos);
        dartMesh.position.copy(_tmpDocPos);
        dartMesh.position.y += 0.04;
        updateTetherVisual(dartMesh.position);
        if (dartTimer <= 0) {
            playSplashSfx();
            showMission5Feedback(
                '¡El papel está empapado justo al borde del agua y la ventosa patina!',
                'warn',
                3800
            );
            triggerWetEdgeDogReaction();
            dartState = 'bouncing';
            dartTimer = 0.35;
            dartVel.set((Math.random() - 0.5) * 2.5, 2.4, (Math.random() - 0.5) * 2.5);
        }
    } else if (dartState === 'bouncing') {
        dartTimer -= dt;
        dartVel.y -= 9.8 * dt;
        dartPos.addScaledVector(dartVel, dt);
        dartMesh.position.copy(dartPos);
        updateTetherVisual(dartPos);
        if (dartTimer <= 0) {
            dartState = 'idle';
            dartMesh.visible = false;
            tetherLine.visible = false;
        }
    } else if (dartState === 'tethered') {
        updateTugOfWar(dt);
    }
}

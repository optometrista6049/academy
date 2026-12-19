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
import {
    isInputLocked,
    lockInput,
    unlockInput,
    hasOtherInputLocks
} from './inputLockSystem.js';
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
    isMission5DocumentReady,
    evaluateSuctionDartImpact,
    triggerWetEdgeDogReaction,
    setDogTugBurstActive,
    setDogTugState,
    getMission5DocumentTexture,
    triggerDogStartleAfterTugFail,
    triggerDogFleeAfterPieceRecovered,
    showMission5Feedback,
    hideMission5Feedback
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
const TUG_GRACE_DURATION = 1.9;
const TUG_RED_ZONE_LIMIT = 1.0;

let aimActive = false;
let aimAx = 0;
let aimAy = 0.08;
let smoothAimAx = 0;
let smoothAimAy = 0.08;
let targetAimFov = AIM_DEFAULT_FOV;
let currentAimFov = BASE_FOV;
let fovOwnedByPistol = false;
let playerHiddenForAim = false;
let smoothCamPos = new THREE.Vector3();
let camInitialized = false;

let aimDragging = false;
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
let dartState = 'idle'; // 'idle' | 'flying' | 'wet_stick' | 'tethered' | 'reeling' | 'bouncing'
let dartPos = new THREE.Vector3();
let dartStartPos = new THREE.Vector3();
let dartTargetPos = new THREE.Vector3();
let dartVel = new THREE.Vector3();
let dartFlightProgress = 0;
let dartFlightDuration = 0.25;
let dartHitType = null;
let dartTimer = 0;

// Rebobinado visual del fragmento de documento pegado a la ventosa (3A)
const REEL_DURATION = 0.68;
const DOC_REEL_TEXTURE_URL = 'assets/docs/m05_astigmatismo.jpg';
const TEAR_SCRAP_COUNT = 6;
let reelingPieceMesh = null;
let reelingPieceBaseU = null;
let reelingPieceFallbackTex = null;
let reelingPieceFallbackLoading = false;
const tearScrapParticles = [];
let reelProgress = 0;
const reelStartPos = new THREE.Vector3();
let pendingRecoveryBanner = null;
let pendingExitAimAfterReel = false;

// Estado del tira y afloja (Opción Pesca A)
let tugActive = false;
let tugNeedle = 50;
let tugProgress = 0;
let tugRedTimer = 0;
let tugGraceTimer = 0;
let tugPullHeld = false;
let tugPhase = 'calm'; // 'calm' | 'warn' | 'yank'
let tugPhaseTimer = 1.85;

// Estado del modal de instrucciones
let helpModalOpen = false;
let helpModalRenderedMobile = null;
let fireBtnPressed = false;
let lastHudLayoutKey = '';

// UI DOM refs
let hudRoot = null;
let reticleEl = null;
let reticleBracketsWrapEl = null;
let reticleBracketsFgEl = null;
let reticleCupWrapEl = null;
let reticleCupFgEl = null;
let reticleTicksEl = null;
let reticleLockRingEl = null;
let reticleDotEl = null;
let reticleZoomArcEl = null;
let reticleZoomTextEl = null;
let reticleCueEl = null;
let lastReticleState = '';
let reticleLockFlashTimer = null;

let controlsWrapEl = null;
let helpBtnEl = null;
let helpBtnBadgeEl = null;
let helpBtnTextEl = null;
let tugExitBtnEl = null;
let zoomRowEl = null;
let zoomTagEl = null;
let zoomOutBtnEl = null;
let zoomInBtnEl = null;
let zoomValEl = null;
let fireRowEl = null;
let fireLabelEl = null;
let fireBtnEl = null;
let fireIconEl = null;
let aimRowEl = null;
let aimLabelEl = null;
let aimBtnEl = null;
let pistolIconEl = null;

let tugPanelEl = null;
let tugTopRowEl = null;
let tugTrackEl = null;
let tugNeedleEl = null;
let tugProgWrapEl = null;
let tugProgressFillEl = null;
let tugStateLabelEl = null;
let tugPieceLabelEl = null;

let helpModalEl = null;
let helpModalBodyEl = null;
let helpModalKeyHintEl = null;

let audioCtx = null;
let lastAimToggleMs = 0;

const _raycaster = new THREE.Raycaster();
const _screenCenter = new THREE.Vector2(0, 0);
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tmpForward = new THREE.Vector3();
const _tmpEntryDir = new THREE.Vector3();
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

function playReelSfx() {
    playTone(340, 880, 0.24, 'sine', 0.09);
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

    if (!reelingPieceMesh) {
        const pieceGeo = new THREE.PlaneGeometry(0.30, 0.52, 4, 4);
        const pos = pieceGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const px = pos.getX(i);
            const py = pos.getY(i);
            pos.setZ(i, Math.cos((px / 0.15) * Math.PI * 0.5) * 0.02 + Math.sin((py / 0.26) * Math.PI) * 0.014);
        }
        pieceGeo.computeVertexNormals();
        const uv = pieceGeo.attributes.uv;
        reelingPieceBaseU = new Float32Array(uv.count);
        for (let i = 0; i < uv.count; i++) {
            reelingPieceBaseU[i] = uv.getX(i);
        }
        const pieceMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.62,
            metalness: 0.02,
            emissive: 0xffffff,
            emissiveIntensity: 0.22,
            side: THREE.DoubleSide
        });
        reelingPieceMesh = new THREE.Mesh(pieceGeo, pieceMat);
        reelingPieceMesh.name = 'M05ReelingDocPiece';
        reelingPieceMesh.frustumCulled = false;
        reelingPieceMesh.visible = false;
        scene.add(reelingPieceMesh);
    }

    if (tearScrapParticles.length === 0) {
        const scrapGeo = new THREE.PlaneGeometry(0.055, 0.042);
        const scrapMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.72,
            metalness: 0.0,
            side: THREE.DoubleSide
        });
        for (let i = 0; i < TEAR_SCRAP_COUNT; i++) {
            const mesh = new THREE.Mesh(scrapGeo, scrapMat);
            mesh.visible = false;
            mesh.frustumCulled = false;
            scene.add(mesh);
            tearScrapParticles.push({
                mesh,
                vel: new THREE.Vector3(),
                rotVel: new THREE.Vector3(),
                life: 0,
                maxLife: 0.55
            });
        }
    }
}

function syncReelingPieceVisual(pieceNum) {
    if (!reelingPieceMesh) return;
    const mat = reelingPieceMesh.material;
    const sharedTex = getMission5DocumentTexture();
    if (sharedTex && mat.map !== sharedTex) {
        mat.map = sharedTex;
        mat.emissiveMap = sharedTex;
        mat.needsUpdate = true;
    } else if (!mat.map && reelingPieceFallbackTex) {
        mat.map = reelingPieceFallbackTex;
        mat.emissiveMap = reelingPieceFallbackTex;
        mat.needsUpdate = true;
    } else if (!mat.map && !reelingPieceFallbackLoading) {
        reelingPieceFallbackLoading = true;
        const url = resolveVersionedAssetUrl(DOC_REEL_TEXTURE_URL) || DOC_REEL_TEXTURE_URL;
        new THREE.TextureLoader().load(url, (tex) => {
            tex.encoding = THREE.LinearEncoding;
            tex.needsUpdate = true;
            reelingPieceFallbackTex = tex;
            if (reelingPieceMesh && !reelingPieceMesh.material.map) {
                reelingPieceMesh.material.map = tex;
                reelingPieceMesh.material.emissiveMap = tex;
                reelingPieceMesh.material.needsUpdate = true;
            }
        });
    }

    if (reelingPieceBaseU) {
        const idx = Math.max(0, Math.min(2, (pieceNum || 1) - 1));
        const uMin = idx / 3;
        const uSpan = 1 / 3;
        const uv = reelingPieceMesh.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
            uv.setX(i, uMin + reelingPieceBaseU[i] * uSpan);
        }
        uv.needsUpdate = true;
    }
}

function spawnTearScraps(origin) {
    for (let i = 0; i < tearScrapParticles.length; i++) {
        const p = tearScrapParticles[i];
        p.mesh.position.copy(origin);
        p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        p.mesh.scale.setScalar(0.75 + Math.random() * 0.6);
        p.mesh.visible = true;
        p.vel.set(
            (Math.random() - 0.5) * 3.4,
            1.3 + Math.random() * 1.7,
            (Math.random() - 0.5) * 3.4
        );
        p.rotVel.set(
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14
        );
        p.maxLife = 0.45 + Math.random() * 0.18;
        p.life = p.maxLife;
    }
}

function updateTearScraps(dt) {
    for (let i = 0; i < tearScrapParticles.length; i++) {
        const p = tearScrapParticles[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
            p.mesh.visible = false;
            continue;
        }
        p.vel.y -= 6.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
        const fade = p.life / p.maxLife;
        p.mesh.scale.setScalar(Math.max(0.15, fade));
    }
}

function flushPendingRecoveryBanner({ skipExitToggle = false } = {}) {
    if (pendingRecoveryBanner) {
        const payload = pendingRecoveryBanner;
        pendingRecoveryBanner = null;
        showItemObtainedBanner(payload);
    }
    const shouldExit = pendingExitAimAfterReel && !skipExitToggle;
    pendingExitAimAfterReel = false;
    if (shouldExit && aimActive) {
        toggleSuctionAimMode(false);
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
    if (isMission5DocumentReady()) {
        const docHit = hits.find((h) => h.object?.userData?.m05TargetType === 'document');
        if (docHit) return docHit;
    }
    return hits[0];
}

function setSafeInset(el, prop, fallbackPx, insetName) {
    if (!el) return;
    el.style[prop] = `${fallbackPx}px`;
    el.style[prop] = `max(${fallbackPx}px, env(${insetName}, 0px))`;
}

function syncBodyHudClasses() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('suction-aim-active', aimActive);
    document.body.classList.toggle('suction-tug-active', tugActive);
    document.body.classList.toggle('suction-help-open', helpModalOpen);
}

function resetPointerDragState() {
    aimDragging = false;
    lastMouseClientX = null;
    lastMouseClientY = null;
    mobileAimTouchId = null;
    mobileLastX = null;
    mobileLastY = null;
}

function registerHudTouchGuard(el) {
    if (!el) return;
    el.addEventListener('touchstart', (e) => {
        for (const t of e.changedTouches) {
            hudTouchIds.add(t.identifier);
        }
        e.stopPropagation();
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
        e.stopPropagation();
    }, { passive: true });
    el.addEventListener('touchend', (e) => {
        for (const t of e.changedTouches) {
            hudTouchIds.delete(t.identifier);
        }
        e.stopPropagation();
    }, { passive: true });
    el.addEventListener('touchcancel', (e) => {
        for (const t of e.changedTouches) {
            hudTouchIds.delete(t.identifier);
        }
        e.stopPropagation();
    }, { passive: true });
    el.addEventListener('mousedown', (e) => {
        e.stopPropagation();
    });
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
    stage.style.cssText = 'position:relative;width:112px;height:112px;display:flex;align-items:center;justify-content:center;';

    const svg = createSvgEl('svg', {
        width: '112',
        height: '112',
        viewBox: '0 0 104 104',
        fill: 'none',
        'aria-hidden': 'true'
    });
    svg.style.overflow = 'visible';

    const haloColor = 'rgba(2, 6, 23, 0.94)';

    // Corchetes ópticos laterales con halo oscuro exterior (r = 34 alrededor de 52,52)
    reticleBracketsWrapEl = createSvgEl('g', {});
    reticleBracketsWrapEl.style.transformOrigin = '52px 52px';
    reticleBracketsWrapEl.style.transition = 'transform 0.14s ease';

    const bracketsHalo = createSvgEl('g', {
        stroke: haloColor,
        'stroke-width': '6.0',
        'stroke-linecap': 'round'
    });
    bracketsHalo.appendChild(createSvgEl('path', { d: 'M 25.5 30.5 A 34 34 0 0 0 25.5 73.5' }));
    bracketsHalo.appendChild(createSvgEl('path', { d: 'M 78.5 30.5 A 34 34 0 0 1 78.5 73.5' }));

    reticleBracketsFgEl = createSvgEl('g', {
        stroke: '#ffffff',
        'stroke-width': '2.8',
        'stroke-linecap': 'round'
    });
    reticleBracketsFgEl.appendChild(createSvgEl('path', { d: 'M 25.5 30.5 A 34 34 0 0 0 25.5 73.5' }));
    reticleBracketsFgEl.appendChild(createSvgEl('path', { d: 'M 78.5 30.5 A 34 34 0 0 1 78.5 73.5' }));

    reticleBracketsWrapEl.appendChild(bracketsHalo);
    reticleBracketsWrapEl.appendChild(reticleBracketsFgEl);
    svg.appendChild(reticleBracketsWrapEl);

    // Arco indicador de zoom con halo oscuro junto al corchete derecho (r = 41)
    svg.appendChild(createSvgEl('path', {
        d: 'M 83.4 78.3 A 41 41 0 0 0 83.4 25.7',
        stroke: haloColor,
        'stroke-width': '5.6',
        'stroke-linecap': 'round'
    }));
    svg.appendChild(createSvgEl('path', {
        d: 'M 83.4 78.3 A 41 41 0 0 0 83.4 25.7',
        stroke: 'rgba(241, 245, 249, 0.32)',
        'stroke-width': '2.6',
        'stroke-linecap': 'round'
    }));

    reticleZoomArcEl = createSvgEl('path', {
        d: 'M 83.4 78.3 A 41 41 0 0 0 83.4 25.7',
        stroke: '#38bdf8',
        'stroke-width': '3.0',
        'stroke-linecap': 'round',
        'stroke-dasharray': String(ZOOM_ARC_LENGTH),
        'stroke-dashoffset': String(ZOOM_ARC_LENGTH * 0.65)
    });
    svg.appendChild(reticleZoomArcEl);

    // Aro exterior de confirmación al fijar el documento listo (magenta + halo oscuro)
    reticleLockRingEl = createSvgEl('g', { opacity: '0' });
    reticleLockRingEl.style.transformOrigin = '52px 52px';
    reticleLockRingEl.style.transform = 'scale(1.18)';
    reticleLockRingEl.style.transition = 'opacity 0.14s ease, transform 0.18s ease';
    reticleLockRingEl.appendChild(createSvgEl('circle', {
        cx: '52',
        cy: '52',
        r: '23',
        stroke: haloColor,
        'stroke-width': '5.6'
    }));
    reticleLockRingEl.appendChild(createSvgEl('circle', {
        cx: '52',
        cy: '52',
        r: '23',
        stroke: '#ff2e93',
        'stroke-width': '2.6'
    }));
    svg.appendChild(reticleLockRingEl);

    // 4 arcos interiores de borde de ventosa con halo oscuro (r = 14)
    reticleCupWrapEl = createSvgEl('g', {});
    reticleCupWrapEl.style.transformOrigin = '52px 52px';
    reticleCupWrapEl.style.transition = 'transform 0.14s ease';

    const cupHalo = createSvgEl('g', {
        stroke: haloColor,
        'stroke-width': '6.8',
        'stroke-linecap': 'round'
    });
    cupHalo.appendChild(createSvgEl('path', { d: 'M 45.6 39.6 A 14 14 0 0 1 58.4 39.6' }));
    cupHalo.appendChild(createSvgEl('path', { d: 'M 64.4 45.6 A 14 14 0 0 1 64.4 58.4' }));
    cupHalo.appendChild(createSvgEl('path', { d: 'M 58.4 64.4 A 14 14 0 0 1 45.6 64.4' }));
    cupHalo.appendChild(createSvgEl('path', { d: 'M 39.6 58.4 A 14 14 0 0 1 39.6 45.6' }));

    reticleCupFgEl = createSvgEl('g', {
        stroke: '#ffffff',
        'stroke-width': '3.4',
        'stroke-linecap': 'round'
    });
    reticleCupFgEl.appendChild(createSvgEl('path', { d: 'M 45.6 39.6 A 14 14 0 0 1 58.4 39.6' }));
    reticleCupFgEl.appendChild(createSvgEl('path', { d: 'M 64.4 45.6 A 14 14 0 0 1 64.4 58.4' }));
    reticleCupFgEl.appendChild(createSvgEl('path', { d: 'M 58.4 64.4 A 14 14 0 0 1 45.6 64.4' }));
    reticleCupFgEl.appendChild(createSvgEl('path', { d: 'M 39.6 58.4 A 14 14 0 0 1 39.6 45.6' }));

    // 4 muescas de sellado al vacío visibles solo en estado listo
    reticleTicksEl = createSvgEl('g', { opacity: '0' });
    reticleTicksEl.style.transition = 'opacity 0.12s ease';
    const ticksHalo = createSvgEl('g', {
        stroke: haloColor,
        'stroke-width': '5.2',
        'stroke-linecap': 'round'
    });
    const ticksFg = createSvgEl('g', {
        stroke: '#ff77ba',
        'stroke-width': '2.4',
        'stroke-linecap': 'round'
    });
    [
        { x1: '52', y1: '39.5', x2: '52', y2: '44.5' },
        { x1: '64.5', y1: '52', x2: '59.5', y2: '52' },
        { x1: '52', y1: '64.5', x2: '52', y2: '59.5' },
        { x1: '39.5', y1: '52', x2: '44.5', y2: '52' }
    ].forEach((coords) => {
        ticksHalo.appendChild(createSvgEl('line', coords));
        ticksFg.appendChild(createSvgEl('line', coords));
    });
    reticleTicksEl.appendChild(ticksHalo);
    reticleTicksEl.appendChild(ticksFg);

    reticleCupWrapEl.appendChild(cupHalo);
    reticleCupWrapEl.appendChild(reticleCupFgEl);
    reticleCupWrapEl.appendChild(reticleTicksEl);
    svg.appendChild(reticleCupWrapEl);

    // Punto central de alto contraste con borde oscuro
    reticleDotEl = createSvgEl('circle', {
        cx: '52',
        cy: '52',
        r: '2.9',
        fill: '#ffffff',
        stroke: haloColor,
        'stroke-width': '2.2'
    });
    svg.appendChild(reticleDotEl);

    stage.appendChild(svg);

    // Lectura legible del nivel de zoom junto al arco derecho
    reticleZoomTextEl = document.createElement('span');
    Object.assign(reticleZoomTextEl.style, {
        position: 'absolute',
        left: '104px',
        top: '50%',
        transform: 'translateY(-50%)',
        fontSize: '12px',
        fontWeight: '800',
        fontVariantNumeric: 'tabular-nums',
        color: '#ffffff',
        background: 'rgba(2, 6, 23, 0.78)',
        border: '1px solid rgba(56, 189, 248, 0.5)',
        borderRadius: '5px',
        padding: '1px 5px',
        whiteSpace: 'nowrap',
        pointerEvents: 'none'
    });
    reticleZoomTextEl.textContent = '1.4×';
    stage.appendChild(reticleZoomTextEl);

    wrap.appendChild(stage);

    // Aviso contextual con fondo oscuro sólido bajo la retícula para contraste total
    reticleCueEl = document.createElement('span');
    Object.assign(reticleCueEl.style, {
        marginTop: '-2px',
        fontSize: '12.5px',
        fontWeight: '800',
        letterSpacing: '0.03em',
        color: '#ffffff',
        background: 'rgba(2, 6, 23, 0.92)',
        border: '1.5px solid #ff2e93',
        borderRadius: '7px',
        padding: '3px 10px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.55)',
        opacity: '0',
        transition: 'opacity 0.12s ease',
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
    const prevState = lastReticleState;
    lastReticleState = stateKey;

    if (reticleLockFlashTimer) {
        clearTimeout(reticleLockFlashTimer);
        reticleLockFlashTimer = null;
    }

    if (stateKey === 'doc_ready') {
        reticleCupFgEl.setAttribute('stroke', '#ff2e93');
        reticleCupWrapEl.style.transform = 'scale(0.68) rotate(16deg)';
        reticleBracketsFgEl.setAttribute('stroke', '#ff2e93');
        reticleBracketsWrapEl.style.transform = 'scale(0.90)';
        reticleTicksEl.setAttribute('opacity', '1');
        reticleDotEl.setAttribute('fill', '#ff77ba');
        if (reticleLockRingEl) {
            reticleLockRingEl.setAttribute('opacity', '0.98');
            reticleLockRingEl.style.transform = 'scale(1.12)';
            reticleLockFlashTimer = setTimeout(() => {
                if (reticleLockRingEl && lastReticleState === 'doc_ready') {
                    reticleLockRingEl.setAttribute('opacity', '0.68');
                    reticleLockRingEl.style.transform = 'scale(0.94)';
                }
            }, 60);
        }
        reticleCueEl.textContent = '¡DISPARA!';
        reticleCueEl.style.color = '#ffffff';
        reticleCueEl.style.borderColor = '#ff2e93';
        reticleCueEl.style.background = 'rgba(131, 24, 67, 0.94)';
        reticleCueEl.style.opacity = '1';

        if (prevState !== 'doc_ready' && isMobileDevice() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try { navigator.vibrate(25); } catch {}
        }
    } else if (stateKey === 'doc_alert') {
        reticleCupFgEl.setAttribute('stroke', '#facc15');
        reticleCupWrapEl.style.transform = 'scale(1.06)';
        reticleBracketsFgEl.setAttribute('stroke', '#facc15');
        reticleBracketsWrapEl.style.transform = 'scale(1)';
        reticleTicksEl.setAttribute('opacity', '0');
        reticleDotEl.setAttribute('fill', '#fef08a');
        if (reticleLockRingEl) {
            reticleLockRingEl.setAttribute('opacity', '0');
            reticleLockRingEl.style.transform = 'scale(1.18)';
        }
        reticleCueEl.textContent = 'En movimiento';
        reticleCueEl.style.color = '#fef08a';
        reticleCueEl.style.borderColor = '#facc15';
        reticleCueEl.style.background = 'rgba(15, 23, 42, 0.92)';
        reticleCueEl.style.opacity = '1';
    } else if (stateKey === 'dog') {
        reticleCupFgEl.setAttribute('stroke', '#ef4444');
        reticleCupWrapEl.style.transform = 'scale(1.14)';
        reticleBracketsFgEl.setAttribute('stroke', '#ef4444');
        reticleBracketsWrapEl.style.transform = 'scale(1.04)';
        reticleTicksEl.setAttribute('opacity', '0');
        reticleDotEl.setAttribute('fill', '#fca5a5');
        if (reticleLockRingEl) {
            reticleLockRingEl.setAttribute('opacity', '0');
            reticleLockRingEl.style.transform = 'scale(1.18)';
        }
        reticleCueEl.textContent = '¡Perro! Apunta al papel';
        reticleCueEl.style.color = '#fecaca';
        reticleCueEl.style.borderColor = '#ef4444';
        reticleCueEl.style.background = 'rgba(15, 23, 42, 0.92)';
        reticleCueEl.style.opacity = '1';
    } else {
        reticleCupFgEl.setAttribute('stroke', '#ffffff');
        reticleCupWrapEl.style.transform = 'scale(1)';
        reticleBracketsFgEl.setAttribute('stroke', '#ffffff');
        reticleBracketsWrapEl.style.transform = 'scale(1)';
        reticleTicksEl.setAttribute('opacity', '0');
        reticleDotEl.setAttribute('fill', '#ffffff');
        if (reticleLockRingEl) {
            reticleLockRingEl.setAttribute('opacity', '0');
            reticleLockRingEl.style.transform = 'scale(1.18)';
        }
        reticleCueEl.style.opacity = '0';
    }
}

function refreshReticleRaycast(camObj) {
    if (!reticleEl || !camObj) return;
    const otherBlocked = runtimeState.isGodMode || hasOtherInputLocks('pistolHelp');
    if (!aimActive || otherBlocked || helpModalOpen || tugActive) return;

    _raycaster.setFromCamera(_screenCenter, camObj);
    _raycaster.far = MAX_SHOT_RANGE;
    const hits = _raycaster.intersectObjects(getMission5RayTargets(), false);
    const best = pickBestRayHit(hits);
    const hitType = best?.object?.userData?.m05TargetType || null;
    let stateKey = 'idle';
    if (hitType === 'document') {
        stateKey = isMission5DocumentReady() ? 'doc_ready' : 'doc_alert';
    } else if (hitType === 'dog') {
        stateKey = 'dog';
    }
    updateReticleVisual(stateKey);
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

function buildHelpModalBody(mobile) {
    if (!helpModalBodyEl || helpModalRenderedMobile === mobile) return;
    helpModalRenderedMobile = mobile;
    helpModalBodyEl.textContent = '';

    const compact = mobile;
    Object.assign(helpModalBodyEl.style, {
        display: 'grid',
        gridTemplateColumns: '1.12fr 1fr',
        gap: compact ? '10px' : '14px',
        padding: compact ? '10px 12px 8px' : '14px 18px 12px',
        alignItems: 'start'
    });

    const makeSection = (title) => {
        const box = document.createElement('div');
        Object.assign(box.style, {
            background: 'rgba(30, 41, 59, 0.72)',
            border: '1px solid rgba(148, 163, 184, 0.24)',
            borderRadius: '10px',
            padding: compact ? '7px 9px' : '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: compact ? '4px' : '6px'
        });
        const h = document.createElement('div');
        h.textContent = title;
        Object.assign(h.style, {
            fontSize: compact ? '11px' : '12.5px',
            fontWeight: '800',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: '#7dd3fc'
        });
        box.appendChild(h);
        return box;
    };

    const makeBullet = (lead, rest) => {
        const p = document.createElement('div');
        Object.assign(p.style, {
            fontSize: compact ? '11px' : '12.5px',
            lineHeight: compact ? '1.3' : '1.4',
            color: '#e2e8f0'
        });
        if (lead) {
            const strong = document.createElement('strong');
            strong.textContent = lead;
            strong.style.color = '#ffffff';
            p.appendChild(strong);
        }
        p.appendChild(document.createTextNode(rest));
        return p;
    };

    const leftCol = document.createElement('div');
    Object.assign(leftCol.style, { display: 'flex', flexDirection: 'column', gap: compact ? '8px' : '10px' });

    const controlsSec = makeSection(mobile ? 'Controles (Móvil)' : 'Controles (PC)');
    if (mobile) {
        controlsSec.appendChild(makeBullet('Apuntar / Salir: ', 'activa o cierra la vista en primera persona.'));
        controlsSec.appendChild(makeBullet('Girar la mira: ', 'desliza el dedo por la pantalla (fuera del joystick).'));
        controlsSec.appendChild(makeBullet('ZOOM − / +: ', 'acerca o aleja el enfoque del documento.'));
        controlsSec.appendChild(makeBullet('Disparar / Tirar: ', 'pulsa para lanzar y mantén pulsado en el forcejeo.'));
    } else {
        controlsSec.appendChild(makeBullet('Tecla Q: ', 'activa o cierra la vista en primera persona.'));
        controlsSec.appendChild(makeBullet('Clic izq. + arrastrar: ', 'gira la cámara con precisión (no dispara).'));
        controlsSec.appendChild(makeBullet('Rueda / + / − / clic der.: ', 'ajusta o alterna el zoom.'));
        controlsSec.appendChild(makeBullet('Espacio: ', 'dispara la ventosa y mantén pulsado para tirar.'));
    }
    leftCol.appendChild(controlsSec);

    const tipSec = makeSection('Sigilo y cuándo disparar');
    tipSec.appendChild(makeBullet('Mantén distancia: ', 'si te acercas demasiado, el perro huye.'));
    tipSec.appendChild(makeBullet('Espera al suelo: ', 'soltará el papel al beber en la orilla o, a veces, al olfatear en la pradera.'));
    tipSec.appendChild(makeBullet('Primer acierto: ', 'en el borde mojado la ventosa patina; después irá a zonas secas.'));
    leftCol.appendChild(tipSec);

    const rightCol = document.createElement('div');
    Object.assign(rightCol.style, { display: 'flex', flexDirection: 'column', gap: compact ? '8px' : '10px' });

    const colorsSec = makeSection('Colores de la mira');
    const swatches = [
        ['#ffffff', 'Blanco: ', 'libre, sin objetivo fijado.'],
        ['#ef4444', 'Rojo: ', 'apuntas al perro; apunta al papel.'],
        ['#facc15', 'Amarillo: ', 'papel en movimiento; espera.'],
        ['#ff2e93', 'Magenta: ', '¡papel listo! Dispara ahora.']
    ];
    swatches.forEach(([color, label, desc]) => {
        const row = document.createElement('div');
        Object.assign(row.style, {
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            fontSize: compact ? '11px' : '12.5px',
            lineHeight: compact ? '1.25' : '1.35',
            color: '#e2e8f0'
        });
        const dot = document.createElement('span');
        Object.assign(dot.style, {
            width: compact ? '11px' : '13px',
            height: compact ? '11px' : '13px',
            borderRadius: '50%',
            background: color,
            border: '2px solid #020617',
            boxShadow: '0 0 0 1px rgba(248,250,252,0.5)',
            flexShrink: '0'
        });
        const txt = document.createElement('span');
        const strong = document.createElement('strong');
        strong.textContent = label;
        strong.style.color = color === '#ff2e93' ? '#ff77ba' : '#ffffff';
        txt.appendChild(strong);
        txt.appendChild(document.createTextNode(desc));
        row.appendChild(dot);
        row.appendChild(txt);
        colorsSec.appendChild(row);
    });
    rightCol.appendChild(colorsSec);

    const tugSec = makeSection('Barra de tira y afloja');
    const miniBar = document.createElement('div');
    Object.assign(miniBar.style, {
        position: 'relative',
        height: compact ? '14px' : '18px',
        borderRadius: '6px',
        background: 'linear-gradient(90deg, #dc2626 0%, #dc2626 22%, #16a34a 22%, #16a34a 78%, #dc2626 78%, #dc2626 100%)',
        border: '1px solid rgba(248,250,252,0.4)',
        margin: '1px 0 2px'
    });
    const miniNeedle = document.createElement('div');
    Object.assign(miniNeedle.style, {
        position: 'absolute',
        top: '-2px',
        bottom: '-2px',
        left: '50%',
        width: '6px',
        transform: 'translateX(-50%)',
        background: '#ffffff',
        border: '1.5px solid #0f172a',
        borderRadius: '3px'
    });
    miniBar.appendChild(miniNeedle);
    tugSec.appendChild(miniBar);

    tugSec.appendChild(makeBullet('Solo visual: ', 'la barra no se pulsa; tendrás ~2 s de aviso al sellar.'));
    tugSec.appendChild(makeBullet(
        mobile ? 'Botón Tirar: ' : 'Tecla Espacio: ',
        'mantén pulsado para seguir en verde y suelta un instante cuando el perro tire.'
    ));
    rightCol.appendChild(tugSec);

    helpModalBodyEl.appendChild(leftCol);
    helpModalBodyEl.appendChild(rightCol);

    if (helpModalKeyHintEl) {
        helpModalKeyHintEl.style.display = mobile ? 'none' : 'inline';
    }
}

function setHelpModalOpen(open) {
    const next = Boolean(open);
    if (next === helpModalOpen) return;
    helpModalOpen = next;

    if (helpModalOpen) {
        resetPointerDragState();
        tugPullHeld = false;
        fireBtnPressed = false;
        lockInput('pistolHelp');
        buildHelpModalBody(isMobileDevice());
        if (helpModalEl) helpModalEl.style.display = 'flex';
    } else {
        unlockInput('pistolHelp');
        if (helpModalEl) helpModalEl.style.display = 'none';
    }
    syncBodyHudClasses();
}

function applyResponsiveHudLayout(force = false) {
    if (!controlsWrapEl || !tugPanelEl) return;
    const mobile = isMobileDevice();
    const layoutKey = `${mobile ? 'm' : 'd'}:${tugActive ? 't' : 'n'}`;
    if (!force && layoutKey === lastHudLayoutKey) return;
    lastHudLayoutKey = layoutKey;

    if (mobile) {
        setSafeInset(controlsWrapEl, 'right', 12, 'safe-area-inset-right');
        setSafeInset(controlsWrapEl, 'bottom', 10, 'safe-area-inset-bottom');
        controlsWrapEl.style.gap = '5px';

        if (helpBtnEl && helpBtnBadgeEl && helpBtnTextEl) {
            helpBtnEl.style.height = '28px';
            helpBtnEl.style.padding = '0 9px';
            helpBtnEl.style.gap = '5px';
            helpBtnEl.style.borderRadius = '8px';
            helpBtnEl.style.fontSize = '11px';
            helpBtnBadgeEl.style.display = 'inline-flex';
            helpBtnBadgeEl.style.width = '15px';
            helpBtnBadgeEl.style.height = '15px';
            helpBtnBadgeEl.style.fontSize = '10px';
            helpBtnTextEl.textContent = 'Instrucciones';
        }

        if (tugExitBtnEl) {
            setSafeInset(tugExitBtnEl, 'top', 10, 'safe-area-inset-top');
            setSafeInset(tugExitBtnEl, 'left', 12, 'safe-area-inset-left');
            tugExitBtnEl.style.height = '26px';
            tugExitBtnEl.style.padding = '0 9px';
            tugExitBtnEl.style.fontSize = '11px';
        }

        if (zoomRowEl) zoomRowEl.style.borderRadius = '8px';
        if (zoomTagEl) {
            zoomTagEl.style.height = '30px';
            zoomTagEl.style.padding = '0 6px';
            zoomTagEl.style.fontSize = '9.5px';
        }
        [zoomOutBtnEl, zoomInBtnEl].forEach((b) => {
            if (!b) return;
            b.style.width = '30px';
            b.style.height = '30px';
            b.style.fontSize = '17px';
        });
        if (zoomValEl) {
            zoomValEl.style.height = '30px';
            zoomValEl.style.minWidth = '38px';
            zoomValEl.style.padding = '0 4px';
            zoomValEl.style.fontSize = '11px';
        }

        if (aimRowEl) aimRowEl.style.gap = '6px';
        if (aimLabelEl) {
            aimLabelEl.style.padding = '4px 8px';
            aimLabelEl.style.fontSize = '11px';
            aimLabelEl.style.borderRadius = '8px';
        }
        if (aimBtnEl) {
            aimBtnEl.style.width = '44px';
            aimBtnEl.style.height = '44px';
        }
        if (pistolIconEl) {
            pistolIconEl.style.width = '28px';
            pistolIconEl.style.height = '28px';
        }

        if (fireBtnEl && fireLabelEl && fireRowEl) {
            fireBtnEl.style.pointerEvents = 'auto';
            fireBtnEl.style.cursor = 'pointer';
            fireBtnEl.tabIndex = 0;
            fireLabelEl.style.pointerEvents = 'auto';
            fireLabelEl.style.cursor = 'pointer';
            fireLabelEl.tabIndex = 0;

            if (tugActive) {
                fireRowEl.style.flexDirection = 'column';
                fireRowEl.style.alignItems = 'center';
                fireRowEl.style.gap = '4px';
                fireLabelEl.style.padding = '3px 8px';
                fireLabelEl.style.fontSize = '11px';
                fireLabelEl.style.borderRadius = '7px';
                fireBtnEl.style.width = '62px';
                fireBtnEl.style.height = '62px';
                if (fireIconEl) {
                    fireIconEl.style.width = '32px';
                    fireIconEl.style.height = '32px';
                }
            } else {
                fireRowEl.style.flexDirection = 'row';
                fireRowEl.style.alignItems = 'center';
                fireRowEl.style.gap = '6px';
                fireLabelEl.style.padding = '4px 8px';
                fireLabelEl.style.fontSize = '11px';
                fireLabelEl.style.borderRadius = '8px';
                fireBtnEl.style.width = '54px';
                fireBtnEl.style.height = '54px';
                if (fireIconEl) {
                    fireIconEl.style.width = '28px';
                    fireIconEl.style.height = '28px';
                }
            }
        }

        // 6A: centrada al ras inferior ocupando el hueco de Registro (oculto en mira/forcejeo)
        Object.assign(tugPanelEl.style, {
            left: '50%',
            right: 'auto',
            transform: 'translateX(-50%)',
            width: '300px',
            padding: '6px 11px',
            gap: '5px',
            borderRadius: '11px'
        });
        tugPanelEl.style.width = 'min(360px, calc(100vw - 210px))';
        setSafeInset(tugPanelEl, 'bottom', 8, 'safe-area-inset-bottom');
        if (tugTopRowEl) tugTopRowEl.style.fontSize = '11px';
        if (tugTrackEl) {
            tugTrackEl.style.height = '16px';
            tugTrackEl.style.borderRadius = '6px';
        }
        if (tugProgWrapEl) tugProgWrapEl.style.height = '6px';
    } else {
        controlsWrapEl.style.right = '22px';
        controlsWrapEl.style.bottom = '22px';
        controlsWrapEl.style.gap = '9px';

        if (helpBtnEl && helpBtnBadgeEl && helpBtnTextEl) {
            helpBtnEl.style.height = '32px';
            helpBtnEl.style.padding = '0 12px';
            helpBtnEl.style.gap = '0px';
            helpBtnEl.style.borderRadius = '10px';
            helpBtnEl.style.fontSize = '12.5px';
            helpBtnBadgeEl.style.display = 'none';
            helpBtnTextEl.textContent = '[I] Instrucciones';
        }

        if (zoomRowEl) zoomRowEl.style.borderRadius = '10px';
        if (zoomTagEl) {
            zoomTagEl.style.height = '40px';
            zoomTagEl.style.padding = '0 9px';
            zoomTagEl.style.fontSize = '10.5px';
        }
        [zoomOutBtnEl, zoomInBtnEl].forEach((b) => {
            if (!b) return;
            b.style.width = '40px';
            b.style.height = '40px';
            b.style.fontSize = '20px';
        });
        if (zoomValEl) {
            zoomValEl.style.height = '40px';
            zoomValEl.style.minWidth = '46px';
            zoomValEl.style.padding = '0 6px';
            zoomValEl.style.fontSize = '12.5px';
        }

        if (aimRowEl) aimRowEl.style.gap = '10px';
        if (aimLabelEl) {
            aimLabelEl.style.padding = '7px 13px';
            aimLabelEl.style.fontSize = '13.5px';
            aimLabelEl.style.borderRadius = '10px';
        }
        if (aimBtnEl) {
            aimBtnEl.style.width = '64px';
            aimBtnEl.style.height = '64px';
        }
        if (pistolIconEl) {
            pistolIconEl.style.width = '44px';
            pistolIconEl.style.height = '44px';
        }

        if (fireBtnEl && fireLabelEl && fireRowEl) {
            fireRowEl.style.flexDirection = 'row';
            fireRowEl.style.alignItems = 'center';
            fireRowEl.style.gap = '10px';
            fireLabelEl.style.padding = '7px 13px';
            fireLabelEl.style.fontSize = '13.5px';
            fireLabelEl.style.borderRadius = '10px';
            fireBtnEl.style.width = '64px';
            fireBtnEl.style.height = '64px';
            if (fireIconEl) {
                fireIconEl.style.width = '34px';
                fireIconEl.style.height = '34px';
            }
            // En PC el botón de disparo es solo indicador visual de [Espacio] para evitar clics accidentales
            fireBtnEl.style.pointerEvents = 'none';
            fireBtnEl.style.cursor = 'default';
            fireBtnEl.tabIndex = -1;
            fireLabelEl.style.pointerEvents = 'none';
            fireLabelEl.style.cursor = 'default';
            fireLabelEl.tabIndex = -1;
        }

        // 6A: centrada al ras inferior ocupando el hueco de Registro
        Object.assign(tugPanelEl.style, {
            left: '50%',
            right: 'auto',
            bottom: '10px',
            transform: 'translateX(-50%)',
            width: 'min(420px, 84vw)',
            padding: '8px 14px',
            gap: '6px',
            borderRadius: '12px'
        });
        if (tugTopRowEl) tugTopRowEl.style.fontSize = '12px';
        if (tugTrackEl) {
            tugTrackEl.style.height = '18px';
            tugTrackEl.style.borderRadius = '7px';
        }
        if (tugProgWrapEl) tugProgWrapEl.style.height = '7px';
    }

    if (helpModalOpen) {
        buildHelpModalBody(mobile);
    }
}

function ensureHud() {
    if (hudRoot) return;

    const mobile = isMobileDevice();
    const swallowClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    hudRoot = document.createElement('div');
    hudRoot.id = 'm05PistolHudRoot';
    hudRoot.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14600;font-family:"Plus Jakarta Sans",system-ui,sans-serif;user-select:none;-webkit-user-select:none;';

    // Retícula combinada de alto contraste
    reticleEl = buildReticleElement();
    hudRoot.appendChild(reticleEl);

    // Botón discreto de salida arriba a la izquierda en móvil durante el tira y afloja
    tugExitBtnEl = document.createElement('button');
    tugExitBtnEl.type = 'button';
    tugExitBtnEl.id = 'm05TugExitBtn';
    tugExitBtnEl.textContent = '✕ Salir';
    tugExitBtnEl.setAttribute('aria-label', 'Cancelar tira y afloja');
    Object.assign(tugExitBtnEl.style, {
        position: 'fixed',
        top: '10px',
        left: '12px',
        height: '26px',
        padding: '0 9px',
        display: 'none',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(15, 23, 42, 0.88)',
        border: '1.5px solid rgba(148, 163, 184, 0.55)',
        borderRadius: '8px',
        color: '#e2e8f0',
        fontSize: '11px',
        fontWeight: '700',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
        cursor: 'pointer',
        outline: 'none',
        pointerEvents: 'auto',
        touchAction: 'manipulation',
        webkitTapHighlightColor: 'transparent',
        zIndex: '2'
    });
    tugExitBtnEl.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        toggleSuctionAimMode(false);
    });
    tugExitBtnEl.addEventListener('click', swallowClick);
    registerHudTouchGuard(tugExitBtnEl);
    hudRoot.appendChild(tugExitBtnEl);

    // Columna de controles en esquina inferior derecha (compartida por PC y móvil horizontal)
    controlsWrapEl = document.createElement('div');
    controlsWrapEl.id = 'm05PistolControls';
    Object.assign(controlsWrapEl.style, {
        position: 'fixed',
        right: '22px',
        bottom: '22px',
        display: 'none',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '9px',
        pointerEvents: 'none',
        zIndex: '1'
    });
    registerHudTouchGuard(controlsWrapEl);

    // 0. Botón unificado de Instrucciones justo encima de ZOOM (PC y móvil sin ramas separadas)
    helpBtnEl = document.createElement('button');
    helpBtnEl.type = 'button';
    helpBtnEl.id = 'm05HelpBtn';
    helpBtnEl.setAttribute('aria-label', 'Abrir instrucciones de la pistola de ventosas');
    Object.assign(helpBtnEl.style, {
        display: 'none',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '5px',
        height: mobile ? '28px' : '32px',
        padding: mobile ? '0 9px' : '0 12px',
        flexShrink: '0',
        whiteSpace: 'nowrap',
        background: 'rgba(10, 18, 28, 0.92)',
        border: '1.5px solid rgba(56, 189, 248, 0.78)',
        borderRadius: mobile ? '8px' : '10px',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: mobile ? '11px' : '12.5px',
        fontWeight: '700',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.48)',
        cursor: 'pointer',
        outline: 'none',
        pointerEvents: 'auto',
        touchAction: 'manipulation',
        webkitTapHighlightColor: 'transparent'
    });
    helpBtnBadgeEl = document.createElement('span');
    helpBtnBadgeEl.textContent = '?';
    Object.assign(helpBtnBadgeEl.style, {
        width: '15px',
        height: '15px',
        borderRadius: '50%',
        background: '#0284c7',
        color: '#ffffff',
        fontSize: '10px',
        fontWeight: '800',
        display: mobile ? 'inline-flex' : 'none',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: '0',
        lineHeight: '1',
        pointerEvents: 'none'
    });
    helpBtnTextEl = document.createElement('span');
    helpBtnTextEl.textContent = mobile ? 'Instrucciones' : '[I] Instrucciones';
    helpBtnTextEl.style.whiteSpace = 'nowrap';
    helpBtnTextEl.style.pointerEvents = 'none';
    helpBtnEl.appendChild(helpBtnBadgeEl);
    helpBtnEl.appendChild(helpBtnTextEl);
    const onOpenHelp = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        setHelpModalOpen(!helpModalOpen);
    };
    helpBtnEl.addEventListener('pointerdown', onOpenHelp);
    helpBtnEl.addEventListener('click', swallowClick);
    registerHudTouchGuard(helpBtnEl);
    controlsWrapEl.appendChild(helpBtnEl);

    // 1. Controles compactos de zoom (ZOOM | − | 1.4× | +), visibles solo al apuntar
    zoomRowEl = document.createElement('div');
    zoomRowEl.id = 'm05ZoomControls';
    Object.assign(zoomRowEl.style, {
        display: 'none',
        alignItems: 'stretch',
        width: 'fit-content',
        maxWidth: 'none',
        flexShrink: '0',
        whiteSpace: 'nowrap',
        background: 'rgba(10, 18, 28, 0.92)',
        border: '1.5px solid rgba(56, 189, 248, 0.68)',
        borderRadius: mobile ? '8px' : '10px',
        overflow: 'hidden',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
        pointerEvents: 'auto'
    });

    const zoomBtnSize = mobile ? 30 : 40;
    zoomTagEl = document.createElement('span');
    zoomTagEl.id = 'm05ZoomLabel';
    zoomTagEl.textContent = 'ZOOM';
    Object.assign(zoomTagEl.style, {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: '0',
        whiteSpace: 'nowrap',
        height: `${zoomBtnSize}px`,
        padding: mobile ? '0 6px' : '0 9px',
        fontSize: mobile ? '9.5px' : '10.5px',
        fontWeight: '800',
        letterSpacing: '0.07em',
        color: '#e0f2fe',
        background: 'rgba(56, 189, 248, 0.18)',
        borderRight: '1px solid rgba(125, 211, 252, 0.35)',
        lineHeight: '1',
        pointerEvents: 'none'
    });

    const makeZoomBtn = (label, aria, deltaFov) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.setAttribute('aria-label', aria);
        Object.assign(b.style, {
            width: `${zoomBtnSize}px`,
            height: `${zoomBtnSize}px`,
            flexShrink: '0',
            padding: '0',
            border: 'none',
            background: 'transparent',
            color: '#f8fafc',
            fontSize: mobile ? '17px' : '20px',
            fontWeight: '700',
            lineHeight: '1',
            cursor: 'pointer',
            outline: 'none',
            touchAction: 'manipulation',
            webkitTapHighlightColor: 'transparent',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center'
        });
        b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            adjustAimZoomByDelta(deltaFov);
        });
        b.addEventListener('click', swallowClick);
        return b;
    };

    zoomOutBtnEl = makeZoomBtn('−', 'Alejar zoom', +7);
    zoomValEl = document.createElement('span');
    Object.assign(zoomValEl.style, {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: '0',
        whiteSpace: 'nowrap',
        height: `${zoomBtnSize}px`,
        minWidth: mobile ? '38px' : '46px',
        textAlign: 'center',
        fontSize: mobile ? '11px' : '12.5px',
        fontWeight: '700',
        fontVariantNumeric: 'tabular-nums',
        color: '#e0f2fe',
        borderLeft: '1px solid rgba(148, 163, 184, 0.28)',
        borderRight: '1px solid rgba(148, 163, 184, 0.28)',
        padding: mobile ? '0 4px' : '0 6px',
        lineHeight: '1',
        pointerEvents: 'none'
    });
    zoomValEl.textContent = '1.4×';
    zoomInBtnEl = makeZoomBtn('+', 'Acercar zoom', -7);

    zoomRowEl.appendChild(zoomTagEl);
    zoomRowEl.appendChild(zoomOutBtnEl);
    zoomRowEl.appendChild(zoomValEl);
    zoomRowEl.appendChild(zoomInBtnEl);
    controlsWrapEl.appendChild(zoomRowEl);

    // 2. Botón de Disparar / Tirar (en PC actúa solo como indicador visual de [Espacio])
    fireRowEl = document.createElement('div');
    fireRowEl.id = 'm05FireRow';
    Object.assign(fireRowEl.style, {
        display: 'none',
        alignItems: 'center',
        gap: mobile ? '6px' : '10px',
        pointerEvents: 'none'
    });
    fireLabelEl = makeActionLabel('m05FireLabel', '#38bdf8', mobile);
    fireBtnEl = makeRoundButton('m05FireBtn', 'Disparar ventosa', mobile ? 54 : 64, '#e0f2fe', '#0284c7');
    fireIconEl = createSuctionIconSvg(mobile ? 28 : 34);
    fireBtnEl.appendChild(fireIconEl);

    const onFirePress = (e) => {
        if (!isMobileDevice()) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.currentTarget?.setPointerCapture && Number.isInteger(e.pointerId)) {
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        }
        fireBtnPressed = true;
        fireBtnEl.style.transform = 'scale(0.94)';
        if (tugActive) {
            if (tugGraceTimer > 0) tugGraceTimer = 0;
            tugPullHeld = true;
        } else {
            tryFireSuctionDart();
        }
    };
    const onFireRelease = (e) => {
        if (e) e.stopPropagation();
        fireBtnPressed = false;
        fireBtnEl.style.transform = 'scale(1)';
        tugPullHeld = false;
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
    aimBtnEl = makeRoundButton('m05AimBtn', 'Apuntar con pistola de ventosas', mobile ? 44 : 64, 'rgba(56, 189, 248, 0.78)', 'rgba(12, 22, 34, 0.86)');

    pistolIconEl = document.createElement('img');
    pistolIconEl.src = resolveVersionedAssetUrl('assets/registry/inventory/suctionPistol.svg') || './assets/registry/inventory/suctionPistol.svg';
    pistolIconEl.alt = 'Pistola de ventosas';
    pistolIconEl.draggable = false;
    Object.assign(pistolIconEl.style, {
        width: mobile ? '28px' : '44px',
        height: mobile ? '28px' : '44px',
        pointerEvents: 'none',
        display: 'block',
        objectFit: 'contain'
    });
    aimBtnEl.appendChild(pistolIconEl);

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

    // Panel Barra de Pesca (estrictamente solo visual, NO pulsable)
    tugPanelEl = document.createElement('div');
    tugPanelEl.id = 'm05TugPanel';
    tugPanelEl.style.cssText = [
        'position:fixed',
        'bottom:28px',
        'left:50%',
        'transform:translateX(-50%)',
        'width:min(440px, 86vw)',
        'padding:13px 16px',
        'border-radius:14px',
        'background:rgba(15, 23, 42, 0.94)',
        'border:2px solid rgba(56, 189, 248, 0.6)',
        'box-shadow:0 14px 32px rgba(2, 6, 23, 0.58)',
        'display:none',
        'flex-direction:column',
        'gap:9px',
        'pointer-events:none',
        'user-select:none',
        '-webkit-user-select:none'
    ].join(';');

    tugTopRowEl = document.createElement('div');
    tugTopRowEl.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#f8fafc;pointer-events:none;';
    tugPieceLabelEl = document.createElement('span');
    tugPieceLabelEl.textContent = 'Fragmento 1/3';
    tugPieceLabelEl.style.whiteSpace = 'nowrap';
    tugPieceLabelEl.style.pointerEvents = 'none';
    tugStateLabelEl = document.createElement('span');
    tugStateLabelEl.textContent = 'Mantén para tirar en verde';
    tugStateLabelEl.style.color = '#86efac';
    tugStateLabelEl.style.whiteSpace = 'nowrap';
    tugStateLabelEl.style.pointerEvents = 'none';
    tugTopRowEl.appendChild(tugPieceLabelEl);
    tugTopRowEl.appendChild(tugStateLabelEl);
    tugPanelEl.appendChild(tugTopRowEl);

    // Barra de tensión (0-22 rojo, 22-78 verde, 78-100 rojo)
    tugTrackEl = document.createElement('div');
    tugTrackEl.style.cssText = [
        'position:relative',
        'height:24px',
        'border-radius:8px',
        'overflow:hidden',
        'background:linear-gradient(90deg, #dc2626 0%, #dc2626 22%, #16a34a 22%, #16a34a 78%, #dc2626 78%, #dc2626 100%)',
        'border:1px solid rgba(248,250,252,0.35)',
        'pointer-events:none'
    ].join(';');

    tugNeedleEl = document.createElement('div');
    tugNeedleEl.style.cssText = [
        'position:absolute',
        'top:-2px',
        'bottom:-2px',
        'left:50%',
        'width:8px',
        'transform:translateX(-50%)',
        'background:#ffffff',
        'border:2px solid #0f172a',
        'border-radius:4px',
        'box-shadow:0 0 8px rgba(255,255,255,0.85)',
        'pointer-events:none'
    ].join(';');
    tugTrackEl.appendChild(tugNeedleEl);
    tugPanelEl.appendChild(tugTrackEl);

    // Barra de progreso de recogida
    tugProgWrapEl = document.createElement('div');
    tugProgWrapEl.style.cssText = 'position:relative;height:7px;border-radius:6px;background:rgba(148,163,184,0.22);overflow:hidden;pointer-events:none;';
    tugProgressFillEl = document.createElement('div');
    tugProgressFillEl.style.cssText = 'width:0%;height:100%;background:linear-gradient(90deg,#0284c7,#22d3ee);transition:width 0.06s linear;pointer-events:none;';
    tugProgWrapEl.appendChild(tugProgressFillEl);
    tugPanelEl.appendChild(tugProgWrapEl);

    hudRoot.appendChild(tugPanelEl);
    document.body.appendChild(hudRoot);

    // Modal de Instrucciones (z-index > #registryButton 25000 y batería 19000, sin backdrop-filter)
    helpModalEl = document.createElement('div');
    helpModalEl.id = 'm05HelpModal';
    helpModalEl.setAttribute('role', 'dialog');
    helpModalEl.setAttribute('aria-modal', 'true');
    helpModalEl.setAttribute('aria-label', 'Instrucciones de la Pistola de Ventosas');
    Object.assign(helpModalEl.style, {
        position: 'fixed',
        inset: '0',
        height: '100dvh',
        zIndex: '26000',
        background: 'rgba(2, 6, 23, 0.78)',
        display: 'none',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left))',
        boxSizing: 'border-box',
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        userSelect: 'none',
        webkitUserSelect: 'none'
    });
    helpModalEl.addEventListener('pointerdown', (e) => {
        if (e.target === helpModalEl) {
            e.preventDefault();
            e.stopPropagation();
            setHelpModalOpen(false);
        }
    });
    registerHudTouchGuard(helpModalEl);

    const card = document.createElement('div');
    Object.assign(card.style, {
        width: 'min(700px, 100%)',
        maxHeight: '100%',
        overflowY: 'auto',
        background: '#0f172a',
        border: '1.5px solid rgba(56, 189, 248, 0.6)',
        borderRadius: '14px',
        color: '#f8fafc',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
        display: 'flex',
        flexDirection: 'column'
    });
    card.addEventListener('pointerdown', (e) => e.stopPropagation());

    const header = document.createElement('div');
    Object.assign(header.style, {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        padding: '9px 14px',
        borderBottom: '1px solid rgba(148, 163, 184, 0.22)'
    });
    const titleEl = document.createElement('div');
    titleEl.textContent = 'Pistola de Ventosas · Instrucciones';
    Object.assign(titleEl.style, {
        fontSize: '14px',
        fontWeight: '800',
        color: '#f8fafc',
        letterSpacing: '0.01em'
    });

    const headerRight = document.createElement('div');
    Object.assign(headerRight.style, { display: 'flex', alignItems: 'center', gap: '8px' });
    helpModalKeyHintEl = document.createElement('span');
    helpModalKeyHintEl.textContent = 'Esc / I';
    Object.assign(helpModalKeyHintEl.style, {
        fontSize: '11px',
        fontWeight: '700',
        color: '#94a3b8'
    });
    const closeXBtn = document.createElement('button');
    closeXBtn.type = 'button';
    closeXBtn.textContent = '✕';
    closeXBtn.setAttribute('aria-label', 'Cerrar instrucciones');
    Object.assign(closeXBtn.style, {
        width: '28px',
        height: '28px',
        borderRadius: '8px',
        border: '1px solid rgba(148, 163, 184, 0.35)',
        background: 'rgba(30, 41, 59, 0.9)',
        color: '#f8fafc',
        fontSize: '14px',
        fontWeight: '700',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        outline: 'none'
    });
    const onCloseHelp = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setHelpModalOpen(false);
    };
    closeXBtn.addEventListener('pointerdown', onCloseHelp);
    closeXBtn.addEventListener('click', swallowClick);
    headerRight.appendChild(helpModalKeyHintEl);
    headerRight.appendChild(closeXBtn);
    header.appendChild(titleEl);
    header.appendChild(headerRight);

    helpModalBodyEl = document.createElement('div');

    const footer = document.createElement('div');
    Object.assign(footer.style, {
        display: 'flex',
        justifyContent: 'flex-end',
        padding: '6px 14px 10px'
    });
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.textContent = 'Entendido';
    Object.assign(okBtn.style, {
        padding: '7px 18px',
        borderRadius: '9px',
        border: '1.5px solid #38bdf8',
        background: '#0284c7',
        color: '#ffffff',
        fontSize: '12.5px',
        fontWeight: '800',
        cursor: 'pointer',
        outline: 'none'
    });
    okBtn.addEventListener('pointerdown', onCloseHelp);
    okBtn.addEventListener('click', swallowClick);
    footer.appendChild(okBtn);

    card.appendChild(header);
    card.appendChild(helpModalBodyEl);
    card.appendChild(footer);
    helpModalEl.appendChild(card);
    document.body.appendChild(helpModalEl);

    applyResponsiveHudLayout(true);
}

// ======================================================
// CONTROL DE MIRA Y CÁMARA EN PRIMERA PERSONA
// ======================================================
export function isSuctionAimingActive() {
    return aimActive;
}

export function toggleSuctionAimMode(force = null) {
    const equipped = isItemEquipped('suctionPistol');
    const next = force !== null ? Boolean(force) : !aimActive;
    const otherBlocked = runtimeState.isGodMode || hasOtherInputLocks('pistolHelp');

    if (next && (!equipped || otherBlocked || helpModalOpen)) {
        return false;
    }
    if (next === aimActive) return aimActive;

    aimActive = next;
    resetPointerDragState();
    fireBtnPressed = false;

    if (aimActive) {
        const cam = runtimeState.camera;
        // 7A: conservar la dirección exacta real de la cámara sin salto vertical al entrar en mira
        if (camera) {
            camera.getWorldDirection(_tmpEntryDir);
            const horiz = Math.hypot(_tmpEntryDir.x, _tmpEntryDir.z);
            aimAx = horiz > 0.0001
                ? Math.atan2(-_tmpEntryDir.x, -_tmpEntryDir.z)
                : (Number.isFinite(cam?.ax) ? cam.ax : 0);
            aimAy = Math.max(-0.55, Math.min(0.78, Math.asin(Math.max(-1, Math.min(1, -_tmpEntryDir.y)))));
        } else {
            aimAx = Number.isFinite(cam?.ax) ? cam.ax : 0;
            aimAy = Number.isFinite(cam?.ay) ? Math.max(-0.55, Math.min(0.78, cam.ay)) : 0.08;
        }
        smoothAimAx = aimAx;
        smoothAimAy = aimAy;
        targetAimFov = AIM_DEFAULT_FOV;
        currentAimFov = camera && Number.isFinite(camera.fov) ? camera.fov : BASE_FOV;
        fovOwnedByPistol = true;
        camInitialized = false;
        lastReticleState = '';
        applyResponsiveHudLayout(true);
        syncBodyHudClasses();

        setCameraCinematicOverride((delta, camObj) => {
            const p = runtimeState.player;
            if (!p) return;

            const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
            if (!helpModalOpen) {
                const rotAlpha = 1 - Math.exp(-28 * dt);
                smoothAimAx += (aimAx - smoothAimAx) * rotAlpha;
                smoothAimAy += (aimAy - smoothAimAy) * rotAlpha;
            }
            const cosAy = Math.cos(smoothAimAy);
            _tmpForward.set(-Math.sin(smoothAimAx) * cosAy, -Math.sin(smoothAimAy), -Math.cos(smoothAimAx) * cosAy).normalize();

            // Primera persona despejada a la altura de los ojos del robot (1.40 m total)
            _tmpEye.set(p.position.x, p.position.y + PLAYER_EYE_HEIGHT, p.position.z);
            _tmpDesiredCam.copy(_tmpEye);

            const gH = getHeightAt(_tmpDesiredCam.x, _tmpDesiredCam.z);
            const bH = getBridgeHeight(_tmpDesiredCam.x, _tmpDesiredCam.z, p.position.y);
            const surfaceH = bH !== null ? Math.max(gH, bH) : gH;
            const wH = getWaterSurfaceLevel(_tmpDesiredCam.x, _tmpDesiredCam.z);
            const minY = wH !== null ? Math.max(surfaceH + 0.72, wH + 0.45) : surfaceH + 0.72;
            if (_tmpDesiredCam.y < minY) _tmpDesiredCam.y = minY;

            if (!camInitialized) {
                smoothCamPos.copy(camObj.position);
                camInitialized = true;
            }

            if (!helpModalOpen) {
                const posAlpha = 1 - Math.exp(-30 * dt);
                smoothCamPos.lerp(_tmpDesiredCam, posAlpha);
            }

            // Ocultar la malla del robot en cuanto la cámara entra cerca para evitar clipping
            if (!playerHiddenForAim && smoothCamPos.distanceTo(_tmpDesiredCam) < 1.35) {
                setPlayerVisibleSafe(false);
            }

            // Mirar desde la posición real suavizada evita desviaciones de paralaje al entrar o caminar
            _tmpDesiredLook.copy(smoothCamPos).addScaledVector(_tmpForward, 24.0);
            camObj.position.copy(smoothCamPos);
            camObj.lookAt(_tmpDesiredLook);

            // Zoom progresivo suave (FOV)
            if (!helpModalOpen) {
                const fovAlpha = 1 - Math.exp(-14 * dt);
                currentAimFov += (targetAimFov - currentAimFov) * fovAlpha;
                if (Math.abs(camObj.fov - currentAimFov) > 0.02) {
                    camObj.fov = currentAimFov;
                    camObj.updateProjectionMatrix();
                }
            }

            // Sincronizar raycast de la retícula en el mismo fotograma (elimina el retraso de 1 frame)
            camObj.updateMatrixWorld();
            refreshReticleRaycast(camObj);
        });
    } else {
        tugPullHeld = false;
        if (tugActive) {
            abortTugOfWar('Has salido de la mira y la ventosa se ha destensado.');
        }
        if (dartState === 'reeling') {
            dartState = 'idle';
            if (dartMesh) dartMesh.visible = false;
            if (reelingPieceMesh) reelingPieceMesh.visible = false;
            if (tetherLine) tetherLine.visible = false;
            flushPendingRecoveryBanner({ skipExitToggle: true });
        }
        if (document.pointerLockElement === renderer?.domElement) {
            try { document.exitPointerLock(); } catch {}
        }
        setPlayerVisibleSafe(true);
        restoreBaseFovIfOwned();
        clearCameraCinematicOverride();
        setCameraOrbitState({ ax: smoothAimAx, ay: Math.max(-0.35, Math.min(1.0, smoothAimAy)) });
        applyResponsiveHudLayout(true);
        syncBodyHudClasses();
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

    if (camera) camera.updateMatrixWorld();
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
    tugNeedle = 50;
    tugProgress = 0;
    tugRedTimer = 0;
    tugGraceTimer = TUG_GRACE_DURATION;
    tugPullHeld = false;
    tugPhase = 'calm';
    tugPhaseTimer = pieces >= 2 ? 1.45 : 1.85;
    setDogTugState({ phase: tugPhase, progress: 0, pulling: false, grace: true });
    hideMission5Feedback();
    playPlopSfx();
    applyResponsiveHudLayout(true);
    syncBodyHudClasses();
}

function abortTugOfWar(reason) {
    tugActive = false;
    tugGraceTimer = 0;
    tugPullHeld = false;
    fireBtnPressed = false;
    dartState = 'idle';
    if (dartMesh) dartMesh.visible = false;
    if (reelingPieceMesh) reelingPieceMesh.visible = false;
    if (tetherLine) tetherLine.visible = false;
    if (tugPanelEl) tugPanelEl.style.display = 'none';
    setDogTugState({ phase: 'calm', progress: 0, pulling: false, grace: false });
    playPlopSfx();
    applyResponsiveHudLayout(true);
    syncBodyHudClasses();
    triggerDogStartleAfterTugFail(reason);
}

function completePieceRecovery(isTornClimax = false) {
    tugActive = false;
    tugGraceTimer = 0;
    tugPullHeld = false;
    fireBtnPressed = false;
    if (tugPanelEl) tugPanelEl.style.display = 'none';
    applyResponsiveHudLayout(true);
    syncBodyHudClasses();
    hideMission5Feedback();

    // Consolidar progreso inmediatamente para no perder el fragmento si el jugador sale de la mira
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
    if (nextPieces >= 3) {
        completeObjective('recoverAstigmatismPieces');
    }

    if (isTornClimax) {
        playTearSfx();
    } else {
        playSuccessSfx();
    }
    playReelSfx();

    const bannerSubtitle = isTornClimax
        ? '¡CRACK! El papel se rasgó, pero rescataste el 1.er trozo'
        : (nextPieces >= 3
            ? 'Ya tienes los 3 trozos · Llévaselos a Telerón'
            : 'Guardado en tu Inventario · Sigue al perro por el arroyo y la pradera');

    pendingRecoveryBanner = {
        title: `¡Fragmento ${nextPieces}/3 Recuperado!`,
        itemName: `Fragmento ${nextPieces}/3: Esquema de astigmatismo`,
        subtitle: bannerSubtitle,
        thumbnail: thumbPaths[nextPieces - 1]
    };
    pendingExitAimAfterReel = nextPieces >= 3;

    // Lanzar rebobinado visual del trozo pegado a la ventosa
    ensureProjectileVisuals();
    getMission5DocumentWorldPos(_tmpDocPos);
    reelStartPos.copy(dartMesh && dartMesh.visible ? dartMesh.position : _tmpDocPos);
    dartPos.copy(reelStartPos);
    reelProgress = 0;
    dartState = 'reeling';
    syncReelingPieceVisual(nextPieces);
    if (reelingPieceMesh) {
        reelingPieceMesh.position.copy(reelStartPos);
        reelingPieceMesh.scale.setScalar(1.0);
        reelingPieceMesh.visible = true;
    }
    if (dartMesh) dartMesh.visible = true;
    if (tetherLine) {
        tetherLine.visible = true;
        updateTetherVisual(reelStartPos);
    }
    if (nextPieces < 3) {
        spawnTearScraps(reelStartPos);
    }

    triggerDogFleeAfterPieceRecovered(nextPieces);
    updateDiaryContent();
    saveGame();
}

function updateTugOfWar(delta) {
    if (!tugActive) return;

    const pieces = getRecoveredPiecesCount();
    const isFinalPiece = pieces >= 2;
    const mobile = isMobileDevice();

    // Mantener dardo unido al extremo exterior del documento
    getMission5DocumentWorldPos(_tmpDocPos);
    if (dartMesh) {
        dartMesh.position.copy(_tmpDocPos);
        dartMesh.position.y += 0.03;
        getPistolMuzzleWorldPos(_tmpMuzzle);
        _tmpProbe.copy(_tmpDocPos).sub(_tmpMuzzle);
        if (_tmpProbe.lengthSq() > 0.001) {
            _tmpProbe.normalize().add(_tmpDocPos);
            dartMesh.lookAt(_tmpProbe);
        }
    }
    updateTetherVisual(_tmpDocPos);

    // Periodo de gracia inicial (~1.9 s) para reaccionar; se salta si el jugador pulsa antes
    if (tugGraceTimer > 0) {
        if (tugPullHeld) {
            tugGraceTimer = 0;
        } else {
            tugGraceTimer = Math.max(0, tugGraceTimer - delta);
            tugNeedle = 50;
            setDogTugState({ phase: 'calm', progress: tugProgress, pulling: false, grace: true });
            if (tugPanelEl) {
                tugPanelEl.style.display = 'flex';
                tugPanelEl.style.borderColor = '#38bdf8';
                tugPieceLabelEl.textContent = mobile
                    ? `Fragmento ${Math.min(3, pieces + 1)}/3`
                    : `Tira y afloja · Fragmento ${Math.min(3, pieces + 1)}/3`;
                const count = Math.max(1, Math.ceil(tugGraceTimer));
                tugStateLabelEl.textContent = `¡Sellada! Prepárate… ${count}`;
                tugStateLabelEl.style.color = '#7dd3fc';
                tugNeedleEl.style.left = '50.0%';
                tugProgressFillEl.style.width = `${tugProgress.toFixed(1)}%`;
            }
            return;
        }
    }

    // Ciclo de tirones del perro
    tugPhaseTimer -= delta;
    if (tugPhase === 'calm' && tugPhaseTimer <= 0) {
        tugPhase = 'warn';
        tugPhaseTimer = 0.45;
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
        if (tugRedTimer >= TUG_RED_ZONE_LIMIT) {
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

    setDogTugState({ phase: tugPhase, progress: tugProgress, pulling: tugPullHeld, grace: false });

    // Actualizar HUD de pesca (solo visual)
    if (tugPanelEl) {
        tugPanelEl.style.display = 'flex';
        tugPanelEl.style.borderColor = tugPhase === 'warn' || tugPhase === 'yank'
            ? '#f59e0b'
            : (inGreen ? 'rgba(56,189,248,0.72)' : '#f43f5e');
        tugPieceLabelEl.textContent = mobile
            ? `Fragmento ${Math.min(3, pieces + 1)}/3`
            : `Tira y afloja · Fragmento ${Math.min(3, pieces + 1)}/3`;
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
        const tag = e.target?.tagName?.toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        // Permitir cerrar el modal de instrucciones incluso con el input bloqueado por él mismo
        if (helpModalOpen && !e.repeat && (e.code === 'Escape' || e.code === 'KeyI')) {
            e.preventDefault();
            e.stopPropagation();
            setHelpModalOpen(false);
            return;
        }

        const otherBlocked = runtimeState.isGodMode || hasOtherInputLocks('pistolHelp');
        if (e.code === 'KeyI' && isItemEquipped('suctionPistol') && !otherBlocked && !e.repeat) {
            e.preventDefault();
            setHelpModalOpen(true);
            return;
        }

        if (runtimeState.isGodMode || isInputLocked()) return;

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
                if (tugGraceTimer > 0) tugGraceTimer = 0;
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
        if (e.target && e.target.closest?.('#m05PistolControls, #m05HelpModal')) return;
        if (e.deltaY === 0) return;
        const step = Math.sign(e.deltaY) * Math.min(8, Math.max(3, Math.abs(e.deltaY) * 0.05));
        adjustAimZoomByDelta(step);
    }, { passive: true });

    window.addEventListener('contextmenu', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        if (e.target && (e.target.tagName === 'CANVAS' || e.target === document.body || e.target === document.documentElement)) {
            e.preventDefault();
        }
    });

    // 6A PC: girar solo con clic izquierdo mantenido + arrastrar (o pointer lock si estuviera activo)
    window.addEventListener('mousemove', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        const locked = document.pointerLockElement === renderer?.domElement;
        if (!locked && !aimDragging) return;
        if (!locked && (e.buttons & 1) === 0) {
            aimDragging = false;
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

        // Límite por evento contra latigazos bruscos
        dx = Math.max(-80, Math.min(80, dx));
        dy = Math.max(-80, Math.min(80, dy));

        // 7A PC: curva lineal respecto al FOV (misma proporción de pantalla por cada 100 px en cualquier zoom).
        // Aislada exclusivamente al modo mira/zoom en PC; cámara normal y móvil quedan intactos.
        const sensScale = Math.max(0.20, Math.max(AIM_MIN_FOV, currentAimFov) / BASE_FOV);
        aimAx -= dx * 0.0022 * sensScale;
        // Eje vertical directo para la mira en zoom: subir ratón (dy < 0) sube la mira; bajar ratón (dy > 0) la baja.
        // No afecta al eje Y normal de la cámara fuera del modo mira (playerCamera.js).
        aimAy = Math.max(-0.55, Math.min(0.78, aimAy + dy * 0.0018 * sensScale));
    });

    window.addEventListener('mousedown', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        if (e.target?.closest?.('#m05PistolControls, #m05HelpBtn, #m05TugExitBtn, #m05HelpModal, #registryButton, #robotBatteryHUD')) return;
        if (e.target && e.target.tagName !== 'CANVAS' && e.target !== document.body && e.target !== document.documentElement) {
            return;
        }
        if (e.button === 2) {
            e.preventDefault();
            if (!tugActive) toggleQuickAimZoom();
            return;
        }
        if (e.button !== 0) return;
        // En PC el clic izquierdo solo arrastra la cámara; se dispara y tira con Espacio
        aimDragging = true;
        lastMouseClientX = e.clientX;
        lastMouseClientY = e.clientY;
    });

    window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
            aimDragging = false;
            lastMouseClientX = null;
            lastMouseClientY = null;
        }
    });

    document.documentElement.addEventListener('mouseleave', () => {
        aimDragging = false;
        lastMouseClientX = null;
        lastMouseClientY = null;
    });

    // 1A Móvil: sensibilidad ágil aislada exclusivamente al modo mira/zoom de la pistola
    window.addEventListener('touchmove', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        const sensScale = Math.max(0.60, Math.sqrt(Math.max(AIM_MIN_FOV, currentAimFov) / BASE_FOV));
        const viewH = window.innerHeight || 360;
        for (const t of e.touches) {
            if (hudTouchIds.has(t.identifier)) continue;
            const targetEl = t.target;
            if (targetEl?.closest?.('#mobileJoystick, #m05PistolControls, #m05HelpBtn, #m05TugExitBtn, #m05HelpModal')) continue;
            // Respetar únicamente el cuadrante real del joystick (sin zona muerta en pantallas anchas horizontales)
            if (mobileAimTouchId === null && t.clientX < 115 && t.clientY > viewH - 125) continue;

            if (mobileAimTouchId === null || mobileAimTouchId === t.identifier) {
                if (mobileAimTouchId !== null && mobileLastX !== null && mobileLastY !== null) {
                    const dx = Math.max(-90, Math.min(90, t.clientX - mobileLastX));
                    const dy = Math.max(-90, Math.min(90, t.clientY - mobileLastY));
                    aimAx -= dx * 0.0085 * sensScale;
                    // Eje vertical directo para la mira en zoom: subir dedo (dy < 0) sube la mira; bajar dedo (dy > 0) la baja.
                    aimAy = Math.max(-0.55, Math.min(0.78, aimAy + dy * 0.0070 * sensScale));
                }
                mobileAimTouchId = t.identifier;
                mobileLastX = t.clientX;
                mobileLastY = t.clientY;
                break;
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
        fireBtnPressed = false;
        hudTouchIds.clear();
        resetPointerDragState();
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            tugPullHeld = false;
            fireBtnPressed = false;
            hudTouchIds.clear();
            resetPointerDragState();
        }
    });
    window.addEventListener('resize', () => {
        applyResponsiveHudLayout(true);
    }, { passive: true });
}

// ======================================================
// UPDATE POR FRAME
// ======================================================
export function updateSuctionPistolSystem(delta) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const equipped = isItemEquipped('suctionPistol');
    const otherBlocked = runtimeState.isGodMode || hasOtherInputLocks('pistolHelp');

    if ((!equipped || otherBlocked) && helpModalOpen) {
        setHelpModalOpen(false);
    }

    if ((!equipped || otherBlocked) && aimActive) {
        toggleSuctionAimMode(false);
    } else if (!aimActive) {
        setPlayerVisibleSafe(true);
        restoreBaseFovIfOwned();
        if ((!equipped || otherBlocked) && dartState === 'reeling') {
            dartState = 'idle';
            if (dartMesh) dartMesh.visible = false;
            if (reelingPieceMesh) reelingPieceMesh.visible = false;
            if (tetherLine) tetherLine.visible = false;
            flushPendingRecoveryBanner({ skipExitToggle: true });
        }
    }

    syncLoadedDartVisibility();

    // Orientar el robot en dirección de mira cuando está apuntando y no está en pausa de ayuda
    if (aimActive && runtimeState.player && !otherBlocked && !helpModalOpen) {
        runtimeState.player.rotation.y = Math.atan2(-Math.sin(smoothAimAx), -Math.cos(smoothAimAx));
    }

    // Actualizar visibilidad de UI contextual (PC + móvil horizontal)
    if (hudRoot && controlsWrapEl) {
        const showControls = equipped && !otherBlocked && !helpModalOpen;
        const mobile = isMobileDevice();
        applyResponsiveHudLayout(false);
        controlsWrapEl.style.display = showControls ? 'flex' : 'none';

        if (helpBtnEl) {
            helpBtnEl.style.display = (showControls && !tugActive) ? 'inline-flex' : 'none';
        }
        if (tugExitBtnEl) {
            tugExitBtnEl.style.display = (showControls && mobile && tugActive) ? 'flex' : 'none';
        }

        if (showControls) {
            if (zoomRowEl) {
                zoomRowEl.style.display = aimActive && !tugActive ? 'flex' : 'none';
            }

            if (aimRowEl && aimLabelEl && aimBtnEl) {
                // En móvil ocultamos Salir de la esquina inferior derecha durante el forcejeo para bajar Tirar al pulgar
                aimRowEl.style.display = (mobile && tugActive) ? 'none' : 'flex';
                const aimText = mobile
                    ? (aimActive ? 'Salir' : 'Apuntar')
                    : (aimActive ? '[Q] Salir' : '[Q] Apuntar');
                if (aimLabelEl.textContent !== aimText) aimLabelEl.textContent = aimText;
                aimLabelEl.style.borderColor = aimActive ? '#22d3ee' : 'rgba(56, 189, 248, 0.85)';
                aimBtnEl.style.borderColor = aimActive ? '#22d3ee' : 'rgba(56, 189, 248, 0.78)';
                aimBtnEl.style.background = aimActive ? 'rgba(8, 51, 68, 0.92)' : 'rgba(12, 22, 34, 0.86)';
            }

            if (fireRowEl && fireLabelEl && fireBtnEl) {
                const showFire = aimActive || tugActive;
                fireRowEl.style.display = showFire ? 'flex' : 'none';
                if (showFire) {
                    const lockedReady = !tugActive && lastReticleState === 'doc_ready';
                    let label = mobile ? 'Disparar' : '[Espacio] Disparar';
                    let bg = lockedReady ? '#be185d' : '#0284c7';
                    let border = lockedReady ? '#ff2e93' : '#38bdf8';
                    let shadow = lockedReady
                        ? '0 0 18px rgba(255, 46, 147, 0.68), 0 4px 14px rgba(0, 0, 0, 0.55)'
                        : '0 4px 14px rgba(0, 0, 0, 0.52)';
                    if (tugActive) {
                        if (tugGraceTimer > 0) {
                            label = mobile ? '¡Listo!' : '[Espacio] ¡Listo!';
                            bg = '#0284c7';
                            border = '#7dd3fc';
                        } else if (tugPhase === 'yank') {
                            label = mobile ? '¡SUELTA!' : '[Espacio] ¡SUELTA!';
                            bg = '#dc2626';
                            border = '#fca5a5';
                        } else if (tugPhase === 'warn') {
                            label = mobile ? '¡Cuidado!' : '[Espacio] ¡Cuidado!';
                            bg = '#d97706';
                            border = '#fde68a';
                        } else {
                            label = mobile ? 'TIRAR' : '[Espacio] Tirar';
                            bg = '#16a34a';
                            border = '#86efac';
                        }
                    } else if (lockedReady) {
                        label = mobile ? '¡DISPARA!' : '[Espacio] ¡DISPARA!';
                    }
                    if (fireLabelEl.textContent !== label) fireLabelEl.textContent = label;
                    fireLabelEl.style.borderColor = border;
                    fireLabelEl.style.background = lockedReady ? 'rgba(131, 24, 67, 0.92)' : 'rgba(10, 18, 28, 0.90)';
                    fireBtnEl.style.background = bg;
                    fireBtnEl.style.borderColor = border;
                    fireBtnEl.style.boxShadow = shadow;
                    if (!fireBtnPressed) {
                        fireBtnEl.style.transform = lockedReady ? 'scale(1.06)' : 'scale(1)';
                    }
                }
            }
        }

        if (reticleEl) {
            if (aimActive && !otherBlocked && !helpModalOpen && !tugActive && dartState !== 'reeling') {
                reticleEl.style.display = 'flex';
            } else {
                reticleEl.style.display = 'none';
                lastReticleState = '';
            }
        }
    }

    // Pausar proyectiles y barra de tira y afloja mientras está abierto el modal de instrucciones
    if (helpModalOpen) return;

    updateTearScraps(dt);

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
    } else if (dartState === 'reeling') {
        reelProgress = Math.min(1, reelProgress + dt / REEL_DURATION);
        const eased = reelProgress < 0.5
            ? 2 * reelProgress * reelProgress
            : 1 - Math.pow(-2 * reelProgress + 2, 2) / 2;
        getPistolMuzzleWorldPos(_tmpMuzzle);
        dartPos.lerpVectors(reelStartPos, _tmpMuzzle, eased);
        dartPos.y += Math.sin(reelProgress * Math.PI) * 0.45;

        if (dartMesh) {
            dartMesh.position.copy(dartPos);
            dartMesh.lookAt(reelStartPos);
            dartMesh.visible = true;
        }
        if (reelingPieceMesh) {
            reelingPieceMesh.position.copy(dartPos);
            reelingPieceMesh.position.y -= 0.02;
            reelingPieceMesh.rotation.set(
                reelProgress * 5.2 + 0.4,
                reelProgress * 7.8,
                Math.sin(reelProgress * 18.0) * 0.45
            );
            const shrink = reelProgress > 0.78
                ? Math.max(0.18, 1 - ((reelProgress - 0.78) / 0.22) * 0.82)
                : 1.0;
            reelingPieceMesh.scale.setScalar(shrink);
            reelingPieceMesh.visible = true;
        }
        updateTetherVisual(dartPos);

        if (reelProgress >= 1) {
            dartState = 'idle';
            if (dartMesh) dartMesh.visible = false;
            if (reelingPieceMesh) reelingPieceMesh.visible = false;
            if (tetherLine) tetherLine.visible = false;
            syncLoadedDartVisibility();
            flushPendingRecoveryBanner();
        }
    }
}

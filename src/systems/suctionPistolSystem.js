// ======================================================
// SUCTION PISTOL SYSTEM · MISIÓN 5
// - Mira sobre el hombro (Tecla Q en PC / Botón en Móvil)
// - Disparo físico de dardo de ventosa desde muzzleAnchor + hilo tensado
// - Minijuego de Tira y Afloja tipo Pesca (Barra de Tensión Zona Verde)
// - Rasgado guionizado en el 1.er tira y afloja (Trozo 1/3) + duelos reales 2/3 y 3/3
// ======================================================

import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { camera } from '../core/camera.js';
import { renderer } from '../core/renderer.js';
import { runtimeState } from '../state/runtimeState.js';
import { gameState } from '../state/gameState.js';
import { getHeightAt, LAKE_WATER_Y } from '../terrain/terrainHeight.js';
import { getWaterSurfaceLevel } from '../terrain/riverPath.js';
import {
    setCameraCinematicOverride,
    clearCameraCinematicOverride,
    setCameraOrbitState
} from '../player/playerCamera.js';
import { playerEquipment } from '../player/playerEquipment.js';
import { isInputLocked } from './inputLockSystem.js';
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
    evaluateSuctionDartImpact,
    triggerWetEdgeDogReaction,
    setDogTugBurstActive,
    triggerDogStartleAfterTugFail,
    triggerDogFleeAfterPieceRecovered,
    showMission5Feedback
} from '../entities/animals/dogMission5System.js';

const MAX_SHOT_RANGE = 36.0;
const DART_SPEED = 38.0;

let aimActive = false;
let aimAx = 0;
let aimAy = 0.16;
let smoothCamPos = new THREE.Vector3();
let smoothCamLook = new THREE.Vector3();
let camInitialized = false;

let lastMouseClientX = null;
let lastMouseClientY = null;
let mobileAimTouchId = null;
let mobileLastX = null;
let mobileLastY = null;

// Estado del proyectil y cuerda
let dartMesh = null;
let tetherLine = null;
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
let pcPromptEl = null;
let mobileAimBtn = null;
let mobileFireBtn = null;
let tugPanelEl = null;
let tugNeedleEl = null;
let tugProgressFillEl = null;
let tugStateLabelEl = null;
let tugPieceLabelEl = null;

let audioCtx = null;

const _raycaster = new THREE.Raycaster();
const _screenCenter = new THREE.Vector2(0, 0);
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpShoulder = new THREE.Vector3();
const _tmpDesiredCam = new THREE.Vector3();
const _tmpDesiredLook = new THREE.Vector3();
const _tmpMuzzle = new THREE.Vector3();
const _tmpDocPos = new THREE.Vector3();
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

function getPistolMuzzleWorldPos(outVec) {
    const equipped = playerEquipment.equipped?.rightHand;
    if (equipped) {
        let muzzle = null;
        equipped.traverse((node) => {
            if (!muzzle && node.name === 'muzzleAnchor') {
                muzzle = node;
            }
        });
        if (muzzle) {
            muzzle.updateMatrixWorld(true);
            return muzzle.getWorldPosition(outVec);
        }
        equipped.updateMatrixWorld(true);
        return equipped.getWorldPosition(outVec);
    }
    if (runtimeState.player) {
        return outVec.copy(runtimeState.player.position).add(new THREE.Vector3(0, 1.15, 0));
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

// ======================================================
// HUD DE MIRA, BOTONES Y BARRA DE PESCA (OPCIÓN A)
// ======================================================
function ensureHud() {
    if (hudRoot) return;

    hudRoot = document.createElement('div');
    hudRoot.id = 'm05PistolHudRoot';
    hudRoot.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:840;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';

    // Retícula central
    reticleEl = document.createElement('div');
    reticleEl.id = 'm05Reticle';
    reticleEl.style.cssText = [
        'position:fixed',
        'top:50%',
        'left:50%',
        'width:28px',
        'height:28px',
        'transform:translate(-50%,-50%)',
        'border-radius:50%',
        'border:2px solid rgba(248,250,252,0.9)',
        'box-shadow:0 0 0 1px rgba(15,23,42,0.75)',
        'display:none',
        'align-items:center',
        'justify-content:center',
        'transition:border-color 0.12s ease, transform 0.12s ease'
    ].join(';');
    const dot = document.createElement('div');
    dot.style.cssText = 'width:4px;height:4px;border-radius:50%;background:#f8fafc;box-shadow:0 0 0 1px rgba(15,23,42,0.8);';
    reticleEl.appendChild(dot);
    hudRoot.appendChild(reticleEl);

    // Indicación discreta de controles en PC (esquina inferior derecha)
    pcPromptEl = document.createElement('button');
    pcPromptEl.type = 'button';
    pcPromptEl.id = 'm05PcAimPrompt';
    pcPromptEl.style.cssText = [
        'position:fixed',
        'right:18px',
        'bottom:18px',
        'padding:10px 15px',
        'border-radius:10px',
        'background:rgba(15,23,42,0.88)',
        'border:1px solid rgba(148,163,184,0.38)',
        'color:#f8fafc',
        'font-size:13px',
        'font-weight:600',
        'cursor:pointer',
        'pointer-events:auto',
        'display:none',
        'box-shadow:0 8px 22px rgba(2,6,23,0.35)'
    ].join(';');
    pcPromptEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSuctionAimMode();
    });
    hudRoot.appendChild(pcPromptEl);

    // Botones táctiles para Móvil
    mobileAimBtn = document.createElement('button');
    mobileAimBtn.type = 'button';
    mobileAimBtn.textContent = 'Apuntar';
    mobileAimBtn.style.cssText = [
        'position:fixed',
        'right:18px',
        'bottom:84px',
        'min-width:86px',
        'min-height:44px',
        'padding:9px 14px',
        'border-radius:12px',
        'background:rgba(15,23,42,0.9)',
        'border:2px solid rgba(56,189,248,0.65)',
        'color:#f8fafc',
        'font-size:14px',
        'font-weight:700',
        'pointer-events:auto',
        'display:none',
        'touch-action:manipulation'
    ].join(';');
    mobileAimBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSuctionAimMode();
    }, { passive: false });
    hudRoot.appendChild(mobileAimBtn);

    mobileFireBtn = document.createElement('button');
    mobileFireBtn.type = 'button';
    mobileFireBtn.textContent = 'Disparar';
    mobileFireBtn.style.cssText = [
        'position:fixed',
        'right:18px',
        'bottom:24px',
        'min-width:96px',
        'min-height:50px',
        'padding:11px 16px',
        'border-radius:14px',
        'background:#1d4ed8',
        'border:2px solid #f8fafc',
        'color:#ffffff',
        'font-size:15px',
        'font-weight:800',
        'pointer-events:auto',
        'display:none',
        'touch-action:none',
        'box-shadow:0 10px 24px rgba(15,23,42,0.45)'
    ].join(';');
    mobileFireBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (tugActive) {
            tugPullHeld = true;
        } else {
            tryFireSuctionDart();
        }
    }, { passive: false });
    mobileFireBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        e.stopPropagation();
        tugPullHeld = false;
    }, { passive: false });
    mobileFireBtn.addEventListener('touchcancel', () => {
        tugPullHeld = false;
    });
    hudRoot.appendChild(mobileFireBtn);

    // Panel Barra de Pesca (Opción A)
    tugPanelEl = document.createElement('div');
    tugPanelEl.id = 'm05TugPanel';
    tugPanelEl.style.cssText = [
        'position:fixed',
        'bottom:136px',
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
        aimAy = Number.isFinite(cam?.ay) ? Math.max(-0.28, Math.min(0.65, cam.ay)) : 0.16;
        camInitialized = false;

        setCameraCinematicOverride((delta, camObj) => {
            const p = runtimeState.player;
            if (!p) return;

            const cosAy = Math.cos(aimAy);
            _tmpForward.set(-Math.sin(aimAx) * cosAy, -Math.sin(aimAy), -Math.cos(aimAx) * cosAy).normalize();
            _tmpRight.set(Math.cos(aimAx), 0, -Math.sin(aimAx)).normalize();

            _tmpShoulder.set(p.position.x, p.position.y + 1.54, p.position.z).addScaledVector(_tmpRight, 0.72);
            _tmpDesiredCam.copy(_tmpShoulder).addScaledVector(_tmpForward, -2.35);

            const gH = getHeightAt(_tmpDesiredCam.x, _tmpDesiredCam.z);
            const wH = getWaterSurfaceLevel(_tmpDesiredCam.x, _tmpDesiredCam.z);
            const minY = Math.max(gH + 0.85, (wH !== null ? wH : LAKE_WATER_Y) + 0.65);
            if (_tmpDesiredCam.y < minY) _tmpDesiredCam.y = minY;

            _tmpDesiredLook.copy(_tmpShoulder).addScaledVector(_tmpForward, 18.0);

            if (!camInitialized) {
                smoothCamPos.copy(camObj.position);
                smoothCamLook.copy(_tmpDesiredLook);
                camInitialized = true;
            }

            const alpha = 1 - Math.exp(-16 * Math.min(0.05, delta || 0.016));
            smoothCamPos.lerp(_tmpDesiredCam, alpha);
            smoothCamLook.lerp(_tmpDesiredLook, alpha);

            camObj.position.copy(smoothCamPos);
            camObj.lookAt(smoothCamLook);
        });
    } else {
        tugPullHeld = false;
        if (tugActive) {
            abortTugOfWar('Has salido de la mira y la ventosa se ha destensado.');
        }
        if (document.pointerLockElement === renderer?.domElement) {
            try { document.exitPointerLock(); } catch {}
        }
        clearCameraCinematicOverride();
        setCameraOrbitState({ ax: aimAx, ay: Math.max(-0.35, Math.min(1.0, aimAy)) });
    }

    return aimActive;
}

export function tryFireSuctionDart() {
    if (!aimActive || !isItemEquipped('suctionPistol') || isInputLocked() || runtimeState.isGodMode) {
        return false;
    }
    if (dartState !== 'idle' || tugActive) return false;

    ensureProjectileVisuals();
    playShootSfx();

    _raycaster.setFromCamera(_screenCenter, camera);
    _raycaster.far = MAX_SHOT_RANGE;
    const targets = getMission5RayTargets();
    const hits = targets.length > 0 ? _raycaster.intersectObjects(targets, false) : [];

    getPistolMuzzleWorldPos(dartStartPos);
    dartPos.copy(dartStartPos);

    if (hits.length > 0) {
        dartTargetPos.copy(hits[0].point);
        dartHitType = hits[0].object?.userData?.m05TargetType || null;
    } else {
        // Punto adelante en el suelo o al alcance máximo
        dartTargetPos.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, 18.0);
        const gh = getHeightAt(dartTargetPos.x, dartTargetPos.z);
        if (dartTargetPos.y < gh + 0.05) dartTargetPos.y = gh + 0.05;
        dartHitType = null;
    }

    const dist = Math.max(0.5, dartStartPos.distanceTo(dartTargetPos));
    dartFlightDuration = Math.min(0.65, Math.max(0.09, dist / DART_SPEED));
    dartFlightProgress = 0;
    dartState = 'flying';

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
        dartMesh.position.copy(_tmpDocPos).add(new THREE.Vector3(0, 0.04, 0));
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
        if (e.code === 'KeyQ' && isItemEquipped('suctionPistol')) {
            e.preventDefault();
            toggleSuctionAimMode();
        }
    });

    window.addEventListener('mousemove', (e) => {
        if (!aimActive || runtimeState.isGodMode || isInputLocked()) return;
        let dx = 0;
        let dy = 0;
        if (document.pointerLockElement === renderer?.domElement) {
            dx = e.movementX || 0;
            dy = e.movementY || 0;
        } else if (lastMouseClientX !== null && lastMouseClientY !== null) {
            dx = e.clientX - lastMouseClientX;
            dy = e.clientY - lastMouseClientY;
        }
        lastMouseClientX = e.clientX;
        lastMouseClientY = e.clientY;

        aimAx -= dx * 0.0042;
        aimAy = Math.max(-0.34, Math.min(0.75, aimAy - dy * 0.0036));
    });

    window.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || !aimActive || runtimeState.isGodMode || isInputLocked()) return;
        if (e.target && e.target.tagName !== 'CANVAS' && e.target !== document.body && e.target !== document.documentElement) {
            return;
        }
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
        for (const t of e.touches) {
            if (t.clientX > window.innerWidth * 0.28) {
                if (mobileAimTouchId === null || mobileAimTouchId === t.identifier) {
                    if (mobileAimTouchId !== null && mobileLastX !== null && mobileLastY !== null) {
                        const dx = t.clientX - mobileLastX;
                        const dy = t.clientY - mobileLastY;
                        aimAx -= dx * 0.0052;
                        aimAy = Math.max(-0.34, Math.min(0.75, aimAy - dy * 0.0044));
                    }
                    mobileAimTouchId = t.identifier;
                    mobileLastX = t.clientX;
                    mobileLastY = t.clientY;
                    break;
                }
            }
        }
    }, { passive: true });

    const clearAimTouch = () => {
        mobileAimTouchId = null;
        mobileLastX = null;
        mobileLastY = null;
    };
    window.addEventListener('touchend', clearAimTouch, { passive: true });
    window.addEventListener('touchcancel', clearAimTouch, { passive: true });
    window.addEventListener('blur', () => {
        tugPullHeld = false;
        lastMouseClientX = null;
        lastMouseClientY = null;
    });
}

// ======================================================
// UPDATE POR FRAME
// ======================================================
export function updateSuctionPistolSystem(delta) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const equipped = isItemEquipped('suctionPistol');
    const blocked = runtimeState.isGodMode || isInputLocked();

    if (!equipped || blocked) {
        if (aimActive && (!equipped || runtimeState.isGodMode)) {
            toggleSuctionAimMode(false);
        }
    }

    // Orientar el robot en dirección de mira cuando está apuntando
    if (aimActive && runtimeState.player && !blocked) {
        runtimeState.player.rotation.y = Math.atan2(-Math.sin(aimAx), -Math.cos(aimAx));
    }

    // Actualizar visibilidad de UI contextual
    if (hudRoot) {
        const showControls = equipped && !blocked;
        const mobile = isMobileDevice();

        if (pcPromptEl) {
            pcPromptEl.style.display = showControls && !mobile ? 'block' : 'none';
            pcPromptEl.textContent = aimActive
                ? '[Q] Salir de mira · Clic izq. disparar'
                : '[Q] Apuntar Pistola de Ventosas';
            pcPromptEl.style.borderColor = aimActive ? '#22d3ee' : 'rgba(148,163,184,0.38)';
        }

        if (mobileAimBtn && mobileFireBtn) {
            mobileAimBtn.style.display = showControls && mobile ? 'block' : 'none';
            mobileAimBtn.textContent = aimActive ? 'Salir mira' : 'Apuntar';
            mobileAimBtn.style.borderColor = aimActive ? '#22d3ee' : 'rgba(56,189,248,0.65)';
            mobileFireBtn.style.display = showControls && mobile && (aimActive || tugActive) ? 'block' : 'none';
            mobileFireBtn.textContent = tugActive ? 'Tirar' : 'Disparar';
        }

        if (reticleEl) {
            if (aimActive && !blocked && !tugActive) {
                reticleEl.style.display = 'flex';
                _raycaster.setFromCamera(_screenCenter, camera);
                _raycaster.far = MAX_SHOT_RANGE;
                const hits = _raycaster.intersectObjects(getMission5RayTargets(), false);
                const overDoc = hits.some((h) => h.object?.userData?.m05TargetType === 'document');
                reticleEl.style.borderColor = overDoc ? '#22d3ee' : 'rgba(248,250,252,0.9)';
                reticleEl.style.transform = overDoc
                    ? 'translate(-50%,-50%) scale(1.16)'
                    : 'translate(-50%,-50%) scale(1)';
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
        dartMesh.position.copy(_tmpDocPos).add(new THREE.Vector3(0, 0.04, 0));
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

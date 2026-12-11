import * as THREE from 'three';
import { camera } from '../core/camera.js';
import { scene } from '../core/scene.js';
import { runtimeState } from '../state/runtimeState.js';
import { gameState } from '../state/gameState.js';
import { getHeightAt, LAKE_WATER_Y } from '../terrain/terrainHeight.js';
import { getBridgeHeight } from '../environment/bridgeSystem.js';
import { getWaterSurfaceLevel } from '../terrain/riverPath.js';
import { lockInput, unlockInput } from '../systems/inputLockSystem.js';
import {
    setCameraCinematicOverride,
    clearCameraCinematicOverride,
    snapCameraOrbitTo
} from '../player/playerCamera.js';
import { setPlayerAnimationOverride } from '../player/playerAnimation.js';
import { playerEquipment } from '../player/playerEquipment.js';
import {
    getSheepFlockRecord,
    notifySheepShearAttempt
} from '../entities/animals/sheepFlockSystem.js';
import {
    addInventoryItem,
    getInventoryItemCount
} from '../ui/registry/modules/inventoryModuleV2.js';
import { completeObjective } from '../systems/missionManager.js';
import { updateDiaryContent } from '../ui/registry/modules/diaryModule.js';
import { hideMobileInteractionButton } from '../mobile/mobileInteractionButton.js';
import { triggerRegistryIntakeEffect } from '../ui/registry/registryUI.js';
import { showItemObtainedBanner } from '../ui/itemObtainedNotification.js';
import { saveGame } from '../systems/saveSystem.js';

let shearingActive = false;
let lastAngleIdx = -1;
let consecutiveMisses = 0;
let audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playScissorSnipSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        // Doble chasquido metálico seco de hojas de esquilar
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(2150, now);
        osc.frequency.exponentialRampToValueAtTime(740, now + 0.045);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.065);
    } catch (_) {}
}

function playWoolSuccessSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
            const t = now + idx * 0.075;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.0, t);
            gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.36);
        });
    } catch (_) {}
}

function playWoolMissSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        [330, 220].forEach((freq, idx) => {
            const t = now + idx * 0.09;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.8, t + 0.11);
            gain.gain.setValueAtTime(0.12, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.14);
        });
    } catch (_) {}
}

function getWalkableSurfaceY(wx, wz) {
    const gh = getHeightAt(wx, wz);
    const bh = getBridgeHeight(wx, wz, gh);
    return bh !== null ? Math.max(gh, bh) : gh;
}

function clampCamHeightAboveGroundAndWater(pos, extraMargin = 0.52) {
    const groundH = getWalkableSurfaceY(pos.x, pos.z);
    const waterH = getWaterSurfaceLevel(pos.x, pos.z);
    const minY = Math.max(groundH + extraMargin, (waterH !== null ? waterH : LAKE_WATER_Y) + 0.5);
    if (pos.y < minY) pos.y = minY;
    return pos;
}

function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerpShortestAngle(from, to, t) {
    let diff = (to - from) % (Math.PI * 2);
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;
    return from + diff * t;
}

function showTransientToast(text, isSuccess = false) {
    const prev = document.getElementById('shearResultToast');
    if (prev) prev.remove();

    const toast = document.createElement('div');
    toast.id = 'shearResultToast';
    toast.textContent = text;
    Object.assign(toast.style, {
        position: 'fixed',
        left: '50%',
        top: '16%',
        transform: 'translateX(-50%)',
        zIndex: '26000',
        padding: '10px 18px',
        borderRadius: '12px',
        background: isSuccess ? 'rgba(20, 42, 16, 0.92)' : 'rgba(42, 24, 14, 0.92)',
        border: isSuccess ? '1.5px solid #84cc16' : '1.5px solid #fbbf24',
        color: '#fefce8',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '0.9rem',
        fontWeight: '700',
        textAlign: 'center',
        maxWidth: '88vw',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
        pointerEvents: 'none',
        transition: 'opacity 0.3s ease'
    });
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 320);
    }, 2400);
}

function pickNextCameraAngleIndex() {
    if (lastAngleIdx < 0) {
        lastAngleIdx = Math.floor(Math.random() * 3);
        return lastAngleIdx;
    }
    const step = 1 + Math.floor(Math.random() * 2);
    lastAngleIdx = (lastAngleIdx + step) % 3;
    return lastAngleIdx;
}

export function isShearingCinematicActive() {
    return shearingActive;
}

export function startSheepShearingCinematic(sheepTarget) {
    if (shearingActive || !sheepTarget?.sheepId) return false;

    const sheepRecord = getSheepFlockRecord(sheepTarget.sheepId);
    const player = runtimeState.player;
    if (!sheepRecord || !sheepRecord.model || !player) return false;
    if (sheepRecord.state !== 'eat_bait') return false;

    shearingActive = true;
    lockInput('sheepShearing');
    hideMobileInteractionButton();
    const joystickElem = document.getElementById('mobileJoystick');
    if (joystickElem) joystickElem.style.display = 'none';

    const sheepModel = sheepRecord.model;
    const sheepPos = sheepModel.position.clone();
    const sheepYaw = sheepRecord.currentYaw || sheepModel.rotation.y || 0;
    const sheepFwd = new THREE.Vector3(Math.sin(sheepYaw), 0, Math.cos(sheepYaw));
    const sheepRight = new THREE.Vector3(Math.cos(sheepYaw), 0, -Math.sin(sheepYaw));

    // Decidir si la esquila logra mechón (~72%, garantizado tras 2 intentos fallidos)
    let succeeded = false;
    if (sheepTarget.hasWoolReady) {
        if (consecutiveMisses >= 2 || Math.random() < 0.72) {
            succeeded = true;
        }
    }

    const angleIdx = pickNextCameraAngleIndex();

    // Posicionar al robot en un flanco despejado junto a la oveja según el ángulo elegido
    const robotSideSign = angleIdx === 1 ? -1 : 1;
    const robotOffset = sheepRight.clone().multiplyScalar(0.92 * robotSideSign).addScaledVector(sheepFwd, -0.08);
    const targetPlayerPos = sheepPos.clone().add(robotOffset);
    targetPlayerPos.y = getWalkableSurfaceY(targetPlayerPos.x, targetPlayerPos.z);
    const targetPlayerYaw = Math.atan2(sheepPos.x - targetPlayerPos.x, sheepPos.z - targetPlayerPos.z);

    // Calcular 3 planos de cámara realmente distintos para evitar sensación repetitiva
    let camStartLocal;
    let camEndLocal;
    let lookTargetBase;

    if (angleIdx === 0) {
        // Plano 0: Primer plano lateral derecho clásico (destaca tijeras + lomo de la oveja)
        camStartLocal = sheepPos.clone().addScaledVector(sheepRight, -1.75).addScaledVector(sheepFwd, 1.35);
        camStartLocal.y = sheepPos.y + 1.05;
        camEndLocal = sheepPos.clone().addScaledVector(sheepRight, -1.55).addScaledVector(sheepFwd, 1.05);
        camEndLocal.y = sheepPos.y + 0.92;
        lookTargetBase = sheepPos.clone().add(new THREE.Vector3(0, 0.45, 0));
    } else if (angleIdx === 1) {
        // Plano 1: Tres cuartos frontal bajo desde delante de la oveja mirando hacia el robot y el manojo
        camStartLocal = sheepPos.clone().addScaledVector(sheepFwd, 2.05).addScaledVector(sheepRight, 0.95);
        camStartLocal.y = sheepPos.y + 0.88;
        camEndLocal = sheepPos.clone().addScaledVector(sheepFwd, 1.78).addScaledVector(sheepRight, 0.72);
        camEndLocal.y = sheepPos.y + 0.78;
        lookTargetBase = sheepPos.clone().lerp(targetPlayerPos, 0.35).add(new THREE.Vector3(0, 0.56, 0));
    } else {
        // Plano 2: Diagonal alta trasera sobre el hombro del robot enmarcando toda la acción
        camStartLocal = targetPlayerPos.clone().addScaledVector(sheepRight, 1.45 * robotSideSign).addScaledVector(sheepFwd, -1.55);
        camStartLocal.y = targetPlayerPos.y + 1.72;
        camEndLocal = targetPlayerPos.clone().addScaledVector(sheepRight, 1.25 * robotSideSign).addScaledVector(sheepFwd, -1.25);
        camEndLocal.y = targetPlayerPos.y + 1.56;
        lookTargetBase = sheepPos.clone().add(new THREE.Vector3(0, 0.42, 0));
    }

    clampCamHeightAboveGroundAndWater(camStartLocal, 0.45);
    clampCamHeightAboveGroundAndWater(camEndLocal, 0.45);

    const startPlayerPos = player.position.clone();
    const startPlayerRotY = player.rotation.y;
    const camInitPos = camera.position.clone();

    // Hojas reales de Tijeras_Esquilar.glb (ShearArm_Left / ShearArm_Right) para animar cortes
    const equippedMesh = playerEquipment.equipped?.rightHand?.mesh || null;
    const equippedOrigRot = equippedMesh ? equippedMesh.rotation.clone() : null;
    const armLeft = equippedMesh ? equippedMesh.getObjectByName('ShearArm_Left') : null;
    const armRight = equippedMesh ? equippedMesh.getObjectByName('ShearArm_Right') : null;
    const armLeftBaseZ = armLeft ? armLeft.rotation.z : 0;
    const armRightBaseZ = armRight ? armRight.rotation.z : 0;

    // Partículas 3D de mechoncitos de lana al acertar
    const puffGroup = new THREE.Group();
    const puffs = [];
    const puffGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const puffMat = new THREE.MeshStandardMaterial({
        color: 0xf7f2e4,
        roughness: 0.95,
        metalness: 0.0
    });
    scene.add(puffGroup);

    function spawnWoolPuffs() {
        for (let i = 0; i < 11; i++) {
            const m = new THREE.Mesh(puffGeo, puffMat);
            const ang = Math.random() * Math.PI * 2;
            const r = 0.08 + Math.random() * 0.24;
            m.position.set(
                sheepPos.x + Math.cos(ang) * r,
                sheepPos.y + 0.48 + Math.random() * 0.2,
                sheepPos.z + Math.sin(ang) * r
            );
            puffGroup.add(m);
            puffs.push({
                mesh: m,
                vx: (Math.random() - 0.5) * 0.85,
                vy: 0.65 + Math.random() * 0.75,
                vz: (Math.random() - 0.5) * 0.85,
                life: 0
            });
        }
    }

    const APPROACH_SEC = 0.48;
    const SNIP_SEC = 1.15;
    const OUTCOME_SEC = 0.72;
    const RETURN_SEC = 0.45;

    let phase = 'approach';
    let phaseTime = 0;
    let snipIndexTriggered = 0;
    let outcomeTriggered = false;
    let returnStartPos = null;
    let returnStartLook = null;
    let returnEndPos = null;
    let returnEndLook = null;

    function resetShearsPose() {
        if (armLeft) armLeft.rotation.z = armLeftBaseZ;
        if (armRight) armRight.rotation.z = armRightBaseZ;
        if (equippedMesh && equippedOrigRot) {
            equippedMesh.rotation.copy(equippedOrigRot);
        }
    }

    function cleanupParticles() {
        if (puffGroup.parent) scene.remove(puffGroup);
        puffGeo.dispose();
        puffMat.dispose();
    }

    function commitResultAndStartReturn() {
        if (succeeded) {
            consecutiveMisses = 0;
            notifySheepShearAttempt(sheepRecord.id, true);
            const currentWool = getInventoryItemCount('woolTuft');
            if (currentWool < 5) {
                addInventoryItem('woolTuft', 1);
            }
            const nextWool = getInventoryItemCount('woolTuft');
            if (nextWool >= 5) {
                completeObjective('collectWoolTufts');
            }
            triggerRegistryIntakeEffect();
            updateDiaryContent();
            saveGame();

            showItemObtainedBanner({
                title: '¡Esquilado Completado!',
                itemName: `Mechón de lana (${Math.min(5, nextWool)}/5)`,
                subtitle: nextWool >= 5
                    ? 'Ya tienes los 5 mechones para Telerón'
                    : 'Suelta otro manojo cuando quieras reunir más lana',
                thumbnail: 'assets/registry/inventory/woolTuft.svg'
            });
        } else {
            if (sheepTarget.hasWoolReady) {
                consecutiveMisses += 1;
            }
            notifySheepShearAttempt(sheepRecord.id, false);
            showTransientToast(
                sheepTarget.hasWoolReady
                    ? '¡La oveja se apartó antes de soltar lana!'
                    : 'A esta oveja aún le está creciendo la lana.',
                false
            );
        }

        phase = 'return';
        phaseTime = 0;
        returnStartPos = camera.position.clone();
        returnStartLook = lookTargetBase.clone();
        const p = player.position;
        returnEndLook = new THREE.Vector3(p.x, p.y + 1.45, p.z);
        const fx = Math.sin(targetPlayerYaw);
        const fz = Math.cos(targetPlayerYaw);
        returnEndPos = new THREE.Vector3(
            p.x - 4.2 * fx,
            p.y + 1.85,
            p.z - 4.2 * fz
        );
        clampCamHeightAboveGroundAndWater(returnEndPos, 1.0);
    }

    setPlayerAnimationOverride('robotarmature|robot_walking');

    setCameraCinematicOverride((delta, cam) => {
        phaseTime += delta;

        // Actualizar partículas de lana si existen
        for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i];
            p.life += delta;
            p.mesh.position.x += p.vx * delta;
            p.mesh.position.y += p.vy * delta;
            p.mesh.position.z += p.vz * delta;
            p.vy -= 1.2 * delta;
            const s = Math.max(0.01, 1.0 - p.life / 1.15);
            p.mesh.scale.setScalar(s);
            if (p.life >= 1.15) {
                puffGroup.remove(p.mesh);
                puffs.splice(i, 1);
            }
        }

        if (phase === 'approach') {
            const u = easeInOutCubic(Math.min(1, phaseTime / APPROACH_SEC));
            player.position.lerpVectors(startPlayerPos, targetPlayerPos, u);
            player.position.y = getWalkableSurfaceY(player.position.x, player.position.z);
            player.rotation.y = lerpShortestAngle(startPlayerRotY, targetPlayerYaw, u);

            cam.position.lerpVectors(camInitPos, camStartLocal, u);
            clampCamHeightAboveGroundAndWater(cam.position, 0.45);
            cam.lookAt(lookTargetBase);

            if (phaseTime >= APPROACH_SEC) {
                phase = 'snip';
                phaseTime = 0;
                player.position.copy(targetPlayerPos);
                player.rotation.y = targetPlayerYaw;
                setPlayerAnimationOverride('robotarmature|robot_yes');
            }
            return;
        }

        if (phase === 'snip') {
            player.position.copy(targetPlayerPos);
            player.rotation.y = targetPlayerYaw;

            const snipU = Math.min(1, phaseTime / SNIP_SEC);
            // 3 cortes rítmicos reales cerrando y abriendo ambas hojas de Tijeras_Esquilar.glb
            const wave = Math.max(0, Math.sin(snipU * Math.PI * 3));
            if (armLeft) armLeft.rotation.z = armLeftBaseZ - wave * 0.115;
            if (armRight) armRight.rotation.z = armRightBaseZ + wave * 0.115;
            if (equippedMesh && equippedOrigRot) {
                equippedMesh.rotation.x = equippedOrigRot.x + Math.sin(snipU * Math.PI * 3) * 0.22;
            }

            const expectedSnipCount = Math.floor(snipU * 3) + 1;
            if (expectedSnipCount > snipIndexTriggered && expectedSnipCount <= 3) {
                snipIndexTriggered = expectedSnipCount;
                playScissorSnipSFX();
            }

            cam.position.lerpVectors(camStartLocal, camEndLocal, easeInOutCubic(snipU));
            clampCamHeightAboveGroundAndWater(cam.position, 0.45);
            cam.lookAt(lookTargetBase);

            if (phaseTime >= SNIP_SEC) {
                phase = 'outcome';
                phaseTime = 0;
                resetShearsPose();
            }
            return;
        }

        if (phase === 'outcome') {
            if (!outcomeTriggered) {
                outcomeTriggered = true;
                if (succeeded) {
                    spawnWoolPuffs();
                    playWoolSuccessSFX();
                    setPlayerAnimationOverride('robotarmature|robot_thumbsup');
                } else {
                    playWoolMissSFX();
                    setPlayerAnimationOverride('robotarmature|robot_no');
                    // Hacer que la oveja dé un respingo visual en la escena desde este instante
                    sheepRecord.hopPhase = Math.PI;
                }
            }

            cam.position.copy(camEndLocal);
            cam.lookAt(lookTargetBase);

            if (phaseTime >= OUTCOME_SEC) {
                commitResultAndStartReturn();
            }
            return;
        }

        if (phase === 'return') {
            const t = Math.min(1, phaseTime / RETURN_SEC);
            const eased = easeInOutCubic(t);
            cam.position.lerpVectors(returnStartPos, returnEndPos, eased);
            clampCamHeightAboveGroundAndWater(cam.position, 0.85);
            const lookPt = new THREE.Vector3().lerpVectors(returnStartLook, returnEndLook, eased);
            cam.lookAt(lookPt);

            if (t >= 1) {
                resetShearsPose();
                cleanupParticles();
                snapCameraOrbitTo(cam.position, returnEndLook);
                setPlayerAnimationOverride(null);
                clearCameraCinematicOverride();
                if (joystickElem) joystickElem.style.display = '';
                unlockInput('sheepShearing');
                shearingActive = false;
            }
        }
    });

    return true;
}

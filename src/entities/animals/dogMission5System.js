// ======================================================
// DOG MISSION 5 SYSTEM · EL DOCUMENTO TRAVIESO
// Shiba Inu (perro.glb) en la orilla este de Río 1 con:
// - 6 puntos naturales aleatorios de parada/bebida
// - Sigilo (si te acercas < 6.5 m o disparas en alerta, huye)
// - Fallo 100 % garantizado en el 1.er acierto por humedad al borde del agua
// - Documento real (m05_astigmatismo.jpg) en el hocico o apoyado en la orilla
// ======================================================

import * as THREE from 'three';
import { scene } from '../../core/scene.js';
import { renderer } from '../../core/renderer.js';
import { WORLD_LIMIT } from '../../core/config.js';
import { loadModel } from '../../systems/modelLoader.js';
import { getHeightAt } from '../../terrain/terrainHeight.js';
import { riverSpline, isPointInRiverWater } from '../../terrain/riverPath.js';
import { isPointNearBridge } from '../../environment/bridgeSystem.js';
import { isWaterCollision } from '../collisions.js';
import { getNearbyCollidables } from '../../systems/chunkSystem.js';
import { gameState } from '../../state/gameState.js';
import { runtimeState } from '../../state/runtimeState.js';
import {
    resolveVersionedAssetUrl,
    getRepoBaselineModelsList
} from '../../systems/repoAssetResolver.js';
import { isInputLocked } from '../../systems/inputLockSystem.js';
import { saveGame } from '../../systems/saveSystem.js';
import { isLocalEditorRuntime, isViteDevServerRuntime } from '../../config/devConfig.js';

const DOC_TEXTURE_URL = 'assets/docs/m05_astigmatismo.jpg';
const DOG_DESIRED_HEIGHT = 1.10;
const STEALTH_FLEE_RADIUS = 6.5;
const MEADOW_DROP_CHANCE = 0.38;
const MEADOW_DROP_MIN_PLAYER_DIST = STEALTH_FLEE_RADIUS + 2.5;
const MEADOW_DROP_MAX_PLAYER_DIST = 36.0;
const SAFE_WORLD_MAX_X = WORLD_LIMIT - 6.0; // 227 m (margen limpio antes de montañas)
const SAFE_WORLD_MAX_Z = WORLD_LIMIT - 9.0; // 224 m

// 6 puntos naturales de parada/bebida a lo largo de la orilla este/sureste de Río 1,
// evitando el puente bridge_river1_1 ((206, 180) <-> (196, 187.84), en torno a t ≈ 0.45-0.48)
const BANK_SPOT_T_VALUES = [0.555, 0.522, 0.422, 0.396, 0.368, 0.340];

// 12 puntos de correteo en la pradera abierta al este/sureste de Río 1 (11-28 m tierra adentro)
const MEADOW_SPOT_COORDS = [
    [194.5, 157.5],
    [204.5, 159.0],
    [214.0, 158.0],
    [223.0, 162.0],
    [209.5, 168.5],
    [220.5, 171.0],
    [217.5, 178.5],
    [225.0, 180.0],
    [221.5, 187.5],
    [225.0, 193.5],
    [224.0, 200.5],
    [225.5, 206.5]
];

// Punto de rodeo suave en la pradera al este de la cabecera del puente bridge_river1_1 (206, 180)
const BRIDGE_EAST_X = 206.0;
const BRIDGE_EAST_Z = 180.0;
const BRIDGE_BYPASS_X = 217.5;
const BRIDGE_BYPASS_Z = 179.0;

let dogModel = null;
let dogGroundOffset = 0;
let dogMixer = null;
let currentAction = null;
let currentClipName = '';
const dogActions = {};
let headBone = null;
let snoutTipNode = null;
let neckBone = null;
let proceduralDogRig = null;
let dogContactShadow = null;

let docGroup = null;
let docMesh = null;
let docDropRingMesh = null;
let docTargetCollider = null;
let dogHitCollider = null;

const bankSpots = [];
const meadowSpots = [];
let spotsValidatedWithCollidables = false;
let dogState = 'hidden'; // 'hidden' | 'roam' | 'play_idle' | 'distracted_drink' | 'distracted_meadow' | 'alert_flee' | 'tug_of_war' | 'completed_away'
let currentSpotIndex = 1;
let lastMeadowIndex = -1;
let lastDropWasMeadow = false;
let activeWaypoint = null; // { type: 'bank' | 'meadow', index, pos, lookPos, spot }
let meadowHopsRemaining = 0;
let stateTimer = 0;
let drinkWaitCooldown = 1.0;
let tugActionTimer = 0;
let isDogCurrentlyTugging = false;
let stuckTimer = 0;
let lastStuckDist = Infinity;
let initialized = false;
let noticeBannerEl = null;
let noticeBannerTimer = null;

// Vectores reutilizables (Zero-GC en el bucle por frame)
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _snoutLocalOffset = new THREE.Vector3(0, 0.05, 0.31);
const _steerOut = { x: 0, z: 0 };

function normalizeAngle(rad) {
    let a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

function isDocumentDroppedState(state = dogState) {
    return state === 'distracted_drink' || state === 'distracted_meadow';
}

function isPointBlockedForDog(x, z, extraRadius = 0.72, { allowNearWater = false } = {}) {
    if (x > SAFE_WORLD_MAX_X || x < 176.0 || z > SAFE_WORLD_MAX_Z || z < 146.0) return true;
    if (isPointNearBridge(x, z, 4.6)) return true;
    if (isWaterCollision(x, z)) return true;
    if (!allowNearWater && isPointInRiverWater(x, z)) return true;

    const nearby = getNearbyCollidables(x, z);
    for (let i = 0; i < nearby.length; i++) {
        const o = nearby[i];
        if (!o || !o.position || o.visible === false) continue;

        const ox = o.position.x;
        const oz = o.position.z;
        const obb = o.userData?.obbCollision;
        if (obb && typeof obb.halfX === 'number' && typeof obb.halfZ === 'number') {
            const ry = o.rotation ? o.rotation.y : 0;
            const cosR = Math.cos(ry);
            const sinR = Math.sin(ry);
            const dx = x - ox;
            const dz = z - oz;
            const lx = dx * cosR - dz * sinR - (obb.offsetX || 0);
            const lz = dx * sinR + dz * cosR - (obb.offsetZ || 0);
            const cx = Math.max(-obb.halfX, Math.min(obb.halfX, lx));
            const cz = Math.max(-obb.halfZ, Math.min(obb.halfZ, lz));
            const ex = lx - cx;
            const ez = lz - cz;
            if (ex * ex + ez * ez < extraRadius * extraRadius) return true;
            continue;
        }

        const r = (typeof o.userData?.radius === 'number' ? o.userData.radius : 1.0) + extraRadius;
        const dx = x - ox;
        const dz = z - oz;
        if (dx * dx + dz * dz < r * r) return true;
    }

    return false;
}

function segmentCrossesBridgeApron(ax, az, bx, bz, margin = 5.4) {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1.0) return false;
    const t = Math.max(0, Math.min(1, ((BRIDGE_EAST_X - ax) * abx + (BRIDGE_EAST_Z - az) * abz) / lenSq));
    const px = ax + abx * t;
    const pz = az + abz * t;
    return Math.hypot(px - BRIDGE_EAST_X, pz - BRIDGE_EAST_Z) < margin;
}

function computeDogAvoidance(x, z, avoidDist = 1.75) {
    let steerX = 0;
    let steerZ = 0;

    // Repulsión suave de la cabecera del puente bridge_river1_1
    const bdx = x - BRIDGE_EAST_X;
    const bdz = z - BRIDGE_EAST_Z;
    const bdSq = bdx * bdx + bdz * bdz;
    const bridgeSafeR = 6.2;
    if (bdSq > 0.001 && bdSq < bridgeSafeR * bridgeSafeR) {
        const bd = Math.sqrt(bdSq);
        const w = (bridgeSafeR - bd) / bridgeSafeR;
        steerX += (bdx / bd) * w * 2.2;
        steerZ += (bdz / bd) * w * 2.2;
    }

    // Margen suave antes de los límites del mapa/montañas
    if (x > SAFE_WORLD_MAX_X - 2.2) steerX -= (x - (SAFE_WORLD_MAX_X - 2.2)) * 0.9;
    if (z > SAFE_WORLD_MAX_Z - 2.2) steerZ -= (z - (SAFE_WORLD_MAX_Z - 2.2)) * 0.9;

    // Repulsión de árboles, rocas y montañas cercanas
    const nearby = getNearbyCollidables(x, z);
    for (let i = 0; i < nearby.length; i++) {
        const o = nearby[i];
        if (!o || !o.position || o.visible === false) continue;

        const ox = o.position.x;
        const oz = o.position.z;
        const obb = o.userData?.obbCollision;
        let rad = typeof o.userData?.radius === 'number' ? o.userData.radius : 1.05;
        if (obb && typeof obb.halfX === 'number' && typeof obb.halfZ === 'number') {
            rad = Math.max(obb.halfX, obb.halfZ) + 0.35;
        }
        const safeR = rad + avoidDist;
        const dx = x - ox;
        const dz = z - oz;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < safeR * safeR) {
            const d = Math.sqrt(dSq);
            const strength = (safeR - d) / safeR;
            steerX += (dx / d) * strength * 1.65;
            steerZ += (dz / d) * strength * 1.65;
        }
    }

    _steerOut.x = steerX;
    _steerOut.z = steerZ;
    return _steerOut;
}

function buildBankAndMeadowSpots() {
    bankSpots.length = 0;
    for (let i = 0; i < BANK_SPOT_T_VALUES.length; i++) {
        const t = BANK_SPOT_T_VALUES[i];
        const center = riverSpline.getPoint(t);
        const tan = riverSpline.getTangent(t);
        let nx = -tan.z;
        let nz = tan.x;
        const nLen = Math.hypot(nx, nz) || 1;
        nx /= nLen;
        nz /= nLen;
        if (nx < 0) {
            nx = -nx;
            nz = -nz;
        }

        const wetOffset = 4.75;
        let dryOffset = 6.35;
        let wetX = Math.min(SAFE_WORLD_MAX_X - 0.5, center.x + nx * wetOffset);
        let wetZ = Math.min(SAFE_WORLD_MAX_Z - 0.5, center.z + nz * wetOffset);
        let dryX = Math.min(SAFE_WORLD_MAX_X, center.x + nx * dryOffset);
        let dryZ = Math.min(SAFE_WORLD_MAX_Z, center.z + nz * dryOffset);

        for (let tries = 0; tries < 4; tries++) {
            if (!isPointNearBridge(dryX, dryZ, 4.8) && !isWaterCollision(dryX, dryZ) && !isPointBlockedForDog(dryX, dryZ, 0.55, { allowNearWater: true })) {
                break;
            }
            dryOffset += 0.9;
            dryX = Math.min(SAFE_WORLD_MAX_X, center.x + nx * dryOffset);
            dryZ = Math.min(SAFE_WORLD_MAX_Z, center.z + nz * dryOffset);
        }
        for (let tries = 0; tries < 3; tries++) {
            if (!isPointInRiverWater(wetX, wetZ) && !isPointNearBridge(wetX, wetZ, 4.4)) {
                break;
            }
            wetX = Math.min(SAFE_WORLD_MAX_X - 0.5, wetX + nx * 0.6);
            wetZ = Math.min(SAFE_WORLD_MAX_Z - 0.5, wetZ + nz * 0.6);
        }

        if (isPointNearBridge(dryX, dryZ, 4.4) || isPointInRiverWater(dryX, dryZ)) {
            continue;
        }

        bankSpots.push({
            index: bankSpots.length,
            t,
            wetPos: new THREE.Vector3(wetX, getHeightAt(wetX, wetZ), wetZ),
            dryPos: new THREE.Vector3(dryX, getHeightAt(dryX, dryZ), dryZ),
            waterLook: new THREE.Vector3(center.x + nx * 1.4, center.y, center.z + nz * 1.4),
            shoreLook: new THREE.Vector3(center.x + nx * 9.0, center.y, center.z + nz * 9.0)
        });
    }

    meadowSpots.length = 0;
    for (let i = 0; i < MEADOW_SPOT_COORDS.length; i++) {
        const [bx, bz] = MEADOW_SPOT_COORDS[i];
        let sx = Math.min(SAFE_WORLD_MAX_X - 0.5, bx);
        let sz = Math.min(SAFE_WORLD_MAX_Z - 0.5, bz);
        if (isPointBlockedForDog(sx, sz, 0.95)) {
            // Intentar un pequeño desplazamiento en espiral si un árbol cae justo encima
            let found = false;
            for (let a = 0; a < 8 && !found; a++) {
                const ang = (a / 8) * Math.PI * 2;
                const cx = Math.min(SAFE_WORLD_MAX_X - 0.5, bx + Math.cos(ang) * 2.4);
                const cz = Math.min(SAFE_WORLD_MAX_Z - 0.5, bz + Math.sin(ang) * 2.4);
                if (!isPointBlockedForDog(cx, cz, 0.95)) {
                    sx = cx;
                    sz = cz;
                    found = true;
                }
            }
            if (!found) continue;
        }
        meadowSpots.push({
            index: meadowSpots.length,
            pos: new THREE.Vector3(sx, getHeightAt(sx, sz), sz)
        });
    }
}

function getSpotPoolForProgress() {
    const maxIdx = Math.max(0, bankSpots.length - 1);
    const clampList = (arr) => arr.filter((idx) => idx >= 0 && idx <= maxIdx);
    const pieces = getRecoveredPiecesCount();
    if (pieces <= 0) return clampList([1, 0, 2, 3]);
    if (pieces === 1) return clampList([1, 2, 3, 4]);
    return clampList([2, 3, 4, 5]);
}

function getSpotTargetPos(spot) {
    if (!spot) return null;
    return gameState.flags?.m05WetGrassFailed ? spot.dryPos : spot.wetPos;
}

function pickNextBankSpotIndex(excludeIdx = -1) {
    const pool = getSpotPoolForProgress();
    const player = runtimeState.player;
    let candidates = pool.filter((idx) => idx !== excludeIdx);
    if (player && candidates.length > 1) {
        const farEnough = candidates.filter((idx) => {
            const pt = getSpotTargetPos(bankSpots[idx]);
            return pt && Math.hypot(pt.x - player.position.x, pt.z - player.position.z) >= 7.5;
        });
        if (farEnough.length > 0) candidates = farEnough;
    }
    const list = candidates.length > 0 ? candidates : pool;
    return list[Math.floor(Math.random() * list.length)] ?? 0;
}

function pickNextMeadowWaypoint() {
    if (meadowSpots.length === 0) return null;
    const player = runtimeState.player;
    const curX = dogModel ? dogModel.position.x : 210;
    const curZ = dogModel ? dogModel.position.z : 172;

    let candidates = meadowSpots.filter((s) => {
        if (s.index === lastMeadowIndex) return false;
        const d = Math.hypot(s.pos.x - curX, s.pos.z - curZ);
        return d >= 6.5 && d <= 30.0;
    });
    if (candidates.length === 0) {
        candidates = meadowSpots.filter((s) => s.index !== lastMeadowIndex);
    }
    if (candidates.length === 0) {
        candidates = meadowSpots;
    }
    if (player && candidates.length > 1) {
        const away = candidates.filter(
            (s) => Math.hypot(s.pos.x - player.position.x, s.pos.z - player.position.z) >= 8.0
        );
        if (away.length > 0) candidates = away;
    }

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    lastMeadowIndex = chosen.index;
    return {
        type: 'meadow',
        index: chosen.index,
        pos: chosen.pos,
        lookPos: null,
        spot: null
    };
}

function findClearMeadowDropYaw(dogX, dogZ, dogY, player) {
    const baseYaw = player
        ? Math.atan2(player.position.x - dogX, player.position.z - dogZ)
        : (dogModel ? dogModel.rotation.y : 0);
    const flip = Math.random() < 0.5 ? 1 : -1;
    const offsets = [
        Math.PI * 0.5 * flip,
        -Math.PI * 0.5 * flip,
        Math.PI * 0.35 * flip,
        -Math.PI * 0.35 * flip,
        Math.PI * 0.65 * flip,
        -Math.PI * 0.65 * flip,
        Math.PI * 0.2 * flip,
        -Math.PI * 0.2 * flip
    ];
    for (let i = 0; i < offsets.length; i++) {
        const yaw = normalizeAngle(baseYaw + offsets[i]);
        const dx = dogX + Math.sin(yaw) * 0.92;
        const dz = dogZ + Math.cos(yaw) * 0.92;
        if (isPointBlockedForDog(dx, dz, 0.55) || isPointInRiverWater(dx, dz)) continue;
        if (Math.abs(getHeightAt(dx, dz) - dogY) >= 0.32) continue;
        return yaw;
    }
    return null;
}

function setBankWaypoint(spotIdx) {
    const spot = bankSpots[spotIdx] || bankSpots[0];
    if (!spot) {
        activeWaypoint = null;
        return;
    }
    activeWaypoint = {
        type: 'bank',
        index: spot.index,
        pos: getSpotTargetPos(spot),
        lookPos: spot.waterLook,
        spot
    };
    stuckTimer = 0;
    lastStuckDist = Infinity;
}

function assignNextRoamWaypoint() {
    if (meadowHopsRemaining > 0 && meadowSpots.length > 0) {
        meadowHopsRemaining -= 1;
        activeWaypoint = pickNextMeadowWaypoint();
        stuckTimer = 0;
        lastStuckDist = Infinity;
        return;
    }
    setBankWaypoint(pickNextBankSpotIndex(currentSpotIndex));
}

export function getRecoveredPiecesCount() {
    let count = Number(gameState.flags?.m05PiecesRecovered || 0);
    const inv = Array.isArray(gameState.inventory) ? gameState.inventory : [];
    const invCount = ['astigmatismPiece1', 'astigmatismPiece2', 'astigmatismPiece3']
        .filter((id) => inv.includes(id)).length;
    return Math.min(3, Math.max(count, invCount));
}

export function isMission5DogPhaseActive() {
    return Boolean(
        gameState.quests?.mission_005 === 'active' &&
        !gameState.flags?.m05DocRepaired &&
        !gameState.flags?.m05DocDeliveredToTelerin &&
        getRecoveredPiecesCount() < 3
    );
}

function findClipAction(candidateNames) {
    const keys = Object.keys(dogActions);
    for (const candidate of candidateNames) {
        const lower = candidate.toLowerCase();
        const exact = keys.find((k) => k.toLowerCase() === lower);
        if (exact) return { name: exact, action: dogActions[exact] };
    }
    for (const candidate of candidateNames) {
        const lower = candidate.toLowerCase();
        const partial = keys.find((k) => k.toLowerCase().includes(lower));
        if (partial) return { name: partial, action: dogActions[partial] };
    }
    return keys.length > 0 ? { name: keys[0], action: dogActions[keys[0]] } : null;
}

function playDogAnimation(candidateNames, { fade = 0.22, loopOnce = false, timeScale = 1.0 } = {}) {
    if (!dogMixer) return;
    const found = findClipAction(candidateNames);
    if (!found || !found.action) return;

    const { name, action } = found;
    if (currentAction === action && currentClipName === name && !loopOnce) {
        action.timeScale = timeScale;
        return;
    }

    action.reset();
    action.enabled = true;
    action.timeScale = timeScale;
    action.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    action.clampWhenFinished = loopOnce;

    if (currentAction && currentAction !== action) {
        currentAction.crossFadeTo(action, fade, true);
    }
    action.play();
    currentAction = action;
    currentClipName = name;
}

function createDogContactShadow() {
    if (dogContactShadow || typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    let tex = null;
    if (ctx) {
        const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 60);
        grad.addColorStop(0.0, 'rgba(12, 20, 14, 0.48)');
        grad.addColorStop(0.52, 'rgba(12, 20, 14, 0.24)');
        grad.addColorStop(1.0, 'rgba(12, 20, 14, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
    }

    const geo = new THREE.PlaneGeometry(1.12, 1.62);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
    });
    dogContactShadow = new THREE.Mesh(geo, mat);
    dogContactShadow.name = 'M05DogContactShadow';
    dogContactShadow.renderOrder = -1;
    dogContactShadow.visible = false;
    scene.add(dogContactShadow);
}

function createVividDocumentTexture(image) {
    if (typeof document === 'undefined' || !image) return null;
    const maxDim = 768;
    const natW = image.naturalWidth || image.width || 512;
    const natH = image.naturalHeight || image.height || 364;
    const ratio = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(64, Math.round(natW * ratio));
    const h = Math.max(64, Math.round(natH * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(image, 0, 0, w, h);

    // Realce limpio de saturación y contraste sin añadir ningún marco ni borde al papel
    try {
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const sat = 1.82;
        const contrast = 1.16;
        const bright = 10;
        for (let i = 0; i < data.length; i += 4) {
            let r = data[i];
            let g = data[i + 1];
            let b = data[i + 2];

            // Contraste y brillo suave
            r = (r - 128) * contrast + 128 + bright;
            g = (g - 128) * contrast + 128 + bright;
            b = (b - 128) * contrast + 128 + bright;

            // Saturación alrededor de la luminancia (mantiene el blanco puro del papel)
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            r = lum + (r - lum) * sat;
            g = lum + (g - lum) * sat;
            b = lum + (b - lum) * sat;

            data[i] = r < 0 ? 0 : (r > 255 ? 255 : r);
            data[i + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
            data[i + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
        }
        ctx.putImageData(imgData, 0, 0);
    } catch (_) {
        // Fallback si el origen no permite lectura de píxeles
        if ('filter' in ctx) {
            ctx.filter = 'saturate(1.75) contrast(1.16) brightness(1.06)';
            ctx.drawImage(image, 0, 0, w, h);
            ctx.filter = 'none';
        }
    }

    const canvasTex = new THREE.CanvasTexture(canvas);
    canvasTex.encoding = THREE.LinearEncoding;
    const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 1;
    canvasTex.anisotropy = Math.min(8, maxAniso);
    canvasTex.needsUpdate = true;
    return canvasTex;
}

function createDocumentDropRing() {
    if (docDropRingMesh || typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    let tex = null;
    if (ctx) {
        const grad = ctx.createRadialGradient(64, 64, 24, 64, 64, 62);
        grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.0)');
        grad.addColorStop(0.62, 'rgba(56, 189, 248, 0.12)');
        grad.addColorStop(0.76, 'rgba(186, 230, 253, 0.62)');
        grad.addColorStop(0.84, 'rgba(52, 211, 153, 0.55)');
        grad.addColorStop(0.92, 'rgba(56, 189, 248, 0.14)');
        grad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
    }

    const geo = new THREE.PlaneGeometry(1.42, 1.42);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    });
    docDropRingMesh = new THREE.Mesh(geo, mat);
    docDropRingMesh.name = 'M05DocumentDropRing';
    docDropRingMesh.renderOrder = 1;
    docDropRingMesh.visible = false;
    scene.add(docDropRingMesh);
}

function styleDogMaterialsAndCollar(model, targetNeckBone) {
    // Opción 3: Gris azulado pizarra cálido + vientre/hocico crema claro (sin llegar a negro)
    const tuneSingleMaterial = (orig) => {
        if (!orig || typeof orig.clone !== 'function') return orig;
        const mat = orig.clone();
        const key = (mat.name || '').trim().toLowerCase();
        if (key === 'main') {
            mat.color.setHex(0x4d6280);
            mat.metalness = 0.05;
            mat.roughness = 0.74;
        } else if (key === 'main_light') {
            mat.color.setHex(0xf0eadc);
            mat.metalness = 0.03;
            mat.roughness = 0.78;
        } else if (key === 'black') {
            mat.color.setHex(0x1f2633);
            mat.metalness = 0.08;
            mat.roughness = 0.44;
        } else if (key === 'eyes_white') {
            mat.color.setHex(0xf8fafc);
            mat.metalness = 0.02;
            mat.roughness = 0.25;
        } else if (key === 'eyes_pupil' || key === 'eyes_black') {
            mat.color.setHex(0x0b0f17);
            mat.metalness = 0.12;
            mat.roughness = 0.20;
        } else if ('metalness' in mat) {
            mat.metalness = Math.min(0.1, mat.metalness || 0);
            mat.roughness = Math.max(0.68, mat.roughness || 0.72);
        }
        mat.needsUpdate = true;
        return mat;
    };

    model.traverse((node) => {
        if (!node.isMesh || !node.material) return;
        node.material = Array.isArray(node.material)
            ? node.material.map(tuneSingleMaterial)
            : tuneSingleMaterial(node.material);
    });

    if (!targetNeckBone || targetNeckBone.getObjectByName('M05DogCollar')) return;

    model.updateMatrixWorld(true);
    targetNeckBone.getWorldScale(_tmpScale);
    const avgScale = Math.max(0.001, (_tmpScale.x + _tmpScale.y + _tmpScale.z) / 3);
    const invScale = 1.0 / avgScale;

    // Collar rojo coral brillante con pequeña chapa dorada en el pecho (en metros reales)
    const collarGroup = new THREE.Group();
    collarGroup.name = 'M05DogCollar';
    collarGroup.scale.setScalar(invScale);
    collarGroup.position.set(0, 0.012 * invScale, 0.011 * invScale);

    const bandMat = new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        roughness: 0.34,
        metalness: 0.06,
        emissive: 0x3b0712,
        emissiveIntensity: 0.18
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.027, 12, 24), bandMat);
    band.rotation.x = Math.PI * 0.5;
    // Sección ovalada del cuello del modelo (X ±0.13 m, Z ±0.17 m)
    band.scale.set(1.0, 1.24, 1.0);
    band.castShadow = true;
    collarGroup.add(band);

    const tagMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.28,
        metalness: 0.45,
        emissive: 0x451a03,
        emissiveIntensity: 0.16
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0045, 8, 12), tagMat);
    ring.position.set(0, -0.020, -0.198);
    ring.rotation.y = Math.PI * 0.5;
    collarGroup.add(ring);

    const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.009, 16), tagMat);
    tag.position.set(0, -0.048, -0.212);
    tag.rotation.x = Math.PI * 0.5 - 0.35;
    collarGroup.add(tag);

    targetNeckBone.add(collarGroup);
}

function createDocumentVisual() {
    docGroup = new THREE.Group();
    docGroup.name = 'M05StolenDocument';

    // Hoja de lámina óptica más visible y ligeramente curvada (sin marco ni borde añadido)
    const geo = new THREE.PlaneGeometry(0.76, 0.54, 10, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const arch = Math.cos((px / 0.38) * Math.PI * 0.5) * 0.026 + Math.sin((py / 0.27) * Math.PI) * 0.011;
        pos.setZ(i, arch);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.02,
        emissive: 0x000000,
        emissiveIntensity: 0.0,
        side: THREE.DoubleSide
    });

    const texUrl = resolveVersionedAssetUrl(DOC_TEXTURE_URL) || DOC_TEXTURE_URL;
    const texLoader = new THREE.TextureLoader();
    texLoader.load(texUrl, (tex) => {
        const vividTex = createVividDocumentTexture(tex.image);
        if (vividTex) {
            tex.dispose();
            mat.map = vividTex;
            mat.emissiveMap = vividTex;
        } else {
            tex.encoding = THREE.LinearEncoding;
            tex.needsUpdate = true;
            mat.map = tex;
            mat.emissiveMap = tex;
        }
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.22;
        mat.needsUpdate = true;
    });

    docMesh = new THREE.Mesh(geo, mat);
    docMesh.rotation.x = -Math.PI * 0.5;
    docMesh.castShadow = true;
    docMesh.receiveShadow = true;
    docGroup.add(docMesh);

    // Collider de puntería para raycast estable acorde al tamaño ampliado
    const targetGeo = new THREE.SphereGeometry(0.60, 10, 8);
    const targetMat = new THREE.MeshBasicMaterial({ visible: false });
    docTargetCollider = new THREE.Mesh(targetGeo, targetMat);
    docTargetCollider.userData = { m05TargetType: 'document' };
    docGroup.add(docTargetCollider);

    scene.add(docGroup);

    // Collider corporal del perro ajustado a DOG_DESIRED_HEIGHT = 1.10 m
    const dogColGeo = new THREE.SphereGeometry(0.72, 10, 8);
    const dogColMat = new THREE.MeshBasicMaterial({ visible: false });
    dogHitCollider = new THREE.Mesh(dogColGeo, dogColMat);
    dogHitCollider.userData = { m05TargetType: 'dog' };
    scene.add(dogHitCollider);

    createDocumentDropRing();
    createDogContactShadow();
}

function updateDocumentScaleForPieces() {
    if (!docMesh) return;
    const pieces = getRecoveredPiecesCount();
    const scaleX = pieces === 0 ? 1.0 : (pieces === 1 ? 0.80 : 0.62);
    docMesh.scale.set(scaleX, 1.0, 1.0);
}

function syncDogContactShadow() {
    if (!dogContactShadow || !dogModel) return;
    if (!dogModel.visible) {
        dogContactShadow.visible = false;
        return;
    }
    const yaw = dogModel.rotation.y;
    const sx = dogModel.position.x + Math.sin(yaw) * 0.14;
    const sz = dogModel.position.z + Math.cos(yaw) * 0.14;
    dogContactShadow.position.set(sx, getHeightAt(sx, sz) + 0.036, sz);
    dogContactShadow.rotation.y = yaw;
    dogContactShadow.visible = true;
}

function syncDocumentTransform(delta, elapsed) {
    if (!docGroup || !dogModel) return;
    updateDocumentScaleForPieces();
    syncDogContactShadow();

    if (dogHitCollider) {
        dogHitCollider.position.set(
            dogModel.position.x,
            dogModel.position.y + 0.58,
            dogModel.position.z
        );
    }

    if (isDocumentDroppedState() || dogState === 'tug_of_war') {
        const forwardX = Math.sin(dogModel.rotation.y);
        const forwardZ = Math.cos(dogModel.rotation.y);
        const offsetDist = dogState === 'tug_of_war' ? 0.96 : 0.92;
        const dx = dogModel.position.x + forwardX * offsetDist;
        const dz = dogModel.position.z + forwardZ * offsetDist;
        const groundY = getHeightAt(dx, dz);
        const dy = groundY + 0.088;

        docGroup.position.set(dx, dy, dz);
        let jitterRot = 0;
        if (dogState === 'tug_of_war' && isDogCurrentlyTugging) {
            jitterRot = Math.sin(elapsed * 32) * 0.14;
            docGroup.position.x += Math.cos(elapsed * 26) * 0.03;
            docGroup.position.z += Math.sin(elapsed * 29) * 0.03;
        }
        docGroup.rotation.set(0.16, dogModel.rotation.y + 0.28 + jitterRot, 0.04);

        if (docDropRingMesh) {
            if (isDocumentDroppedState() && dogModel.visible) {
                docDropRingMesh.visible = true;
                docDropRingMesh.position.set(dx, groundY + 0.042, dz);
                const breath = 1.0 + Math.sin(elapsed * 3.2) * 0.07;
                docDropRingMesh.scale.set(breath, 1, breath);
                docDropRingMesh.material.opacity = 0.56 + Math.sin(elapsed * 3.2) * 0.18;
            } else {
                docDropRingMesh.visible = false;
            }
        }
        return;
    }

    if (docDropRingMesh) {
        docDropRingMesh.visible = false;
    }

    // En la boca del perro mientras corretea o está alerta
    if (snoutTipNode && headBone) {
        dogModel.updateMatrixWorld(true);
        headBone.getWorldPosition(_tmpVecA);
        snoutTipNode.getWorldPosition(_tmpVecB);
        // Colocar justo entre las mandíbulas (84 % hacia la punta del hocico)
        docGroup.position.lerpVectors(_tmpVecA, _tmpVecB, 0.84);
        docGroup.position.y -= 0.038;

        // En armaduras glTF de Blender, Head +Y apunta hacia el hocico
        headBone.getWorldQuaternion(_tmpQuat);
        _tmpVecB.set(0, 1, 0).applyQuaternion(_tmpQuat).normalize();
        const snoutYaw = Math.atan2(_tmpVecB.x, _tmpVecB.z);
        const snoutPitch = -Math.asin(Math.max(-0.85, Math.min(0.85, _tmpVecB.y)));
        docGroup.rotation.set(snoutPitch * 0.7 + 0.14, snoutYaw + 0.24, 0.08);
    } else if (headBone) {
        dogModel.updateMatrixWorld(true);
        headBone.getWorldPosition(_tmpVecA);
        headBone.getWorldQuaternion(_tmpQuat);
        _tmpVecB.copy(_snoutLocalOffset).applyQuaternion(_tmpQuat);
        docGroup.position.copy(_tmpVecA).add(_tmpVecB);
        _tmpEuler.setFromQuaternion(_tmpQuat, 'YXZ');
        docGroup.rotation.set(_tmpEuler.x + 0.28, _tmpEuler.y + 0.4, _tmpEuler.z);
    } else {
        const fx = Math.sin(dogModel.rotation.y);
        const fz = Math.cos(dogModel.rotation.y);
        docGroup.position.set(
            dogModel.position.x + fx * 0.62,
            dogModel.position.y + 0.58,
            dogModel.position.z + fz * 0.62
        );
        docGroup.rotation.set(0.3, dogModel.rotation.y, 0);
    }

    void delta;
}

function enterState(nextState, duration = 2.0) {
    dogState = nextState;
    stateTimer = duration;

    if (nextState === 'roam') {
        playDogAnimation(['Walk', 'Gallop'], { fade: 0.2, timeScale: 1.1 });
    } else if (nextState === 'play_idle') {
        const animList = Math.random() < 0.45 ? ['Idle_2_HeadLow', 'Idle_2', 'Idle'] : ['Idle_2', 'Idle'];
        playDogAnimation(animList, { fade: 0.25 });
    } else if (nextState === 'distracted_drink') {
        playDogAnimation(['Eating', 'Idle_2'], { fade: 0.25, timeScale: 0.92 });
    } else if (nextState === 'distracted_meadow') {
        playDogAnimation(['Idle_2_HeadLow', 'Idle_2', 'Idle'], { fade: 0.28, timeScale: 0.95 });
    } else if (nextState === 'alert_flee') {
        playDogAnimation(['Gallop', 'Gallop_Jump', 'Walk'], { fade: 0.14, timeScale: 1.25 });
    } else if (nextState === 'tug_of_war') {
        isDogCurrentlyTugging = false;
        tugActionTimer = 0.6;
        playDogAnimation(['Idle', 'Idle_2'], { fade: 0.18 });
    }
}

export function hideMission5Feedback() {
    if (noticeBannerTimer) {
        clearTimeout(noticeBannerTimer);
        noticeBannerTimer = null;
    }
    if (noticeBannerEl) {
        noticeBannerEl.style.transition = 'none';
        noticeBannerEl.style.opacity = '0';
        noticeBannerEl.style.visibility = 'hidden';
        noticeBannerEl.style.transform = 'translateX(-50%) translateY(-6px)';
    }
}

export function showMission5Feedback(text, tone = 'info', durationMs = 3400) {
    if (!noticeBannerEl) {
        noticeBannerEl = document.createElement('div');
        noticeBannerEl.id = 'm05StatusToast';
        noticeBannerEl.style.cssText = [
            'position:fixed',
            'top:55px',
            'left:50%',
            'transform:translateX(-50%) translateY(-6px)',
            'width:max-content',
            'max-width:min(820px, calc(100vw - 32px))',
            'box-sizing:border-box',
            'padding:5px 16px',
            'border-radius:10px',
            'font-family:"Plus Jakarta Sans", system-ui, sans-serif',
            'font-size:12.5px',
            'font-weight:600',
            'line-height:1.25',
            'text-align:center',
            'color:#f8fafc',
            'background:rgba(15, 23, 42, 0.94)',
            'border:1px solid rgba(148, 163, 184, 0.35)',
            'box-shadow:0 8px 20px rgba(2, 6, 23, 0.46)',
            'pointer-events:none',
            'visibility:hidden',
            'opacity:0',
            'z-index:14500',
            'transition:opacity 0.16s ease, transform 0.16s ease'
        ].join(';');
        noticeBannerEl.addEventListener('transitionend', () => {
            if (noticeBannerEl && noticeBannerEl.style.opacity === '0') {
                noticeBannerEl.style.visibility = 'hidden';
            }
        });
        document.body.appendChild(noticeBannerEl);
    }

    const compactLandscape = typeof window !== 'undefined' && (window.innerHeight <= 500 || window.innerWidth <= 650);
    let anchoredTop = '';
    if (typeof document !== 'undefined') {
        const batteryEl = document.querySelector('.robotBatteryHUD');
        if (batteryEl) {
            const rect = batteryEl.getBoundingClientRect();
            if (rect.height > 0 && rect.bottom > 0 && window.getComputedStyle(batteryEl).display !== 'none') {
                anchoredTop = `${Math.round(rect.bottom + (compactLandscape ? 4 : 5))}px`;
            }
        }
    }
    if (anchoredTop) {
        noticeBannerEl.style.top = anchoredTop;
    } else if (compactLandscape) {
        noticeBannerEl.style.top = '10px';
        noticeBannerEl.style.top = 'max(10px, env(safe-area-inset-top, 0px))';
    } else {
        noticeBannerEl.style.top = '14px';
    }
    noticeBannerEl.style.padding = compactLandscape ? '3px 12px' : '5px 16px';
    noticeBannerEl.style.fontSize = compactLandscape ? '11px' : '12.5px';
    noticeBannerEl.style.lineHeight = compactLandscape ? '1.2' : '1.25';
    noticeBannerEl.style.borderRadius = compactLandscape ? '8px' : '10px';
    noticeBannerEl.style.maxWidth = compactLandscape
        ? 'min(780px, calc(100vw - 24px))'
        : 'min(820px, calc(100vw - 32px))';

    const borders = {
        info: 'rgba(56, 189, 248, 0.6)',
        warn: 'rgba(245, 158, 11, 0.72)',
        danger: 'rgba(244, 63, 94, 0.75)',
        success: 'rgba(16, 185, 129, 0.78)'
    };
    noticeBannerEl.style.borderColor = borders[tone] || borders.info;
    noticeBannerEl.textContent = text;
    noticeBannerEl.style.transition = 'opacity 0.16s ease, transform 0.16s ease';
    noticeBannerEl.style.visibility = 'visible';
    noticeBannerEl.style.opacity = '1';
    noticeBannerEl.style.transform = 'translateX(-50%) translateY(0)';

    if (noticeBannerTimer) clearTimeout(noticeBannerTimer);
    noticeBannerTimer = setTimeout(() => {
        if (noticeBannerEl) {
            noticeBannerEl.style.opacity = '0';
            noticeBannerEl.style.transform = 'translateX(-50%) translateY(-6px)';
        }
    }, durationMs);
}

function createProceduralShibaInu(startX, startZ) {
    const root = new THREE.Group();
    root.name = 'Mission5ShibaInuProcedural';

    const coatMat = new THREE.MeshStandardMaterial({ color: 0x4d6280, roughness: 0.74, metalness: 0.05 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.78, metalness: 0.03 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2633, roughness: 0.44, metalness: 0.08 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.34, metalness: 0.06 });

    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 0.38, 0);
    root.add(bodyGroup);

    // Torso y pecho crema
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.62), coatMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.24), creamMat);
    chest.position.set(0, -0.04, 0.22);
    chest.castShadow = true;
    bodyGroup.add(chest);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.06, 12), collarMat);
    collar.rotation.x = Math.PI * 0.35;
    collar.position.set(0, 0.08, 0.28);
    bodyGroup.add(collar);

    // Cabeza articulada (actúa como headBone)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.16, 0.34);
    bodyGroup.add(headPivot);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), coatMat);
    skull.position.set(0, 0.08, 0.06);
    skull.castShadow = true;
    headPivot.add(skull);

    const cheeks = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.11, 0.18), creamMat);
    cheeks.position.set(0, 0.03, 0.09);
    headPivot.add(cheeks);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.10, 0.16), creamMat);
    snout.position.set(0, 0.02, 0.23);
    snout.castShadow = true;
    headPivot.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), darkMat);
    nose.position.set(0, 0.05, 0.31);
    headPivot.add(nose);

    [-0.07, 0.07].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), darkMat);
        eye.position.set(ex, 0.11, 0.19);
        headPivot.add(eye);

        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 4), coatMat);
        ear.position.set(ex * 1.25, 0.24, 0.03);
        ear.rotation.z = ex > 0 ? -0.18 : 0.18;
        ear.castShadow = true;
        headPivot.add(ear);
    });

    // Cola rizada típica de Shiba Inu
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.10, -0.30);
    bodyGroup.add(tailPivot);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.24, 8), creamMat);
    tail.position.set(0, 0.10, -0.05);
    tail.rotation.x = -0.75;
    tail.castShadow = true;
    tailPivot.add(tail);

    // 4 patas articuladas
    const legSpecs = [
        { x: -0.10, z: 0.21 },
        { x: 0.10, z: 0.21 },
        { x: -0.10, z: -0.21 },
        { x: 0.10, z: -0.21 }
    ];
    const legs = legSpecs.map((spec) => {
        const pivot = new THREE.Group();
        pivot.position.set(spec.x, 0.28, spec.z);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.24, 8), coatMat);
        upper.position.y = -0.11;
        upper.castShadow = true;
        pivot.add(upper);
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), creamMat);
        paw.position.set(0, -0.24, 0.02);
        pivot.add(paw);
        root.add(pivot);
        return pivot;
    });

    root.scale.setScalar(1.30);
    root.position.set(startX, getHeightAt(startX, startZ), startZ);
    scene.add(root);

    proceduralDogRig = { bodyGroup, headPivot, tailPivot, legs };
    return { model: root, headPivot, groundOffset: 0.0 };
}

function updateProceduralDogMotion(elapsed) {
    if (!proceduralDogRig) return;
    const { bodyGroup, headPivot, tailPivot, legs } = proceduralDogRig;
    const isMoving = dogState === 'roam' || dogState === 'alert_flee' || dogState === 'completed_away';
    const speed = dogState === 'alert_flee' || dogState === 'completed_away' ? 14.0 : 8.5;
    const swing = isMoving ? 0.55 : 0.0;

    legs[0].rotation.x = Math.sin(elapsed * speed) * swing;
    legs[1].rotation.x = Math.sin(elapsed * speed + Math.PI) * swing;
    legs[2].rotation.x = Math.sin(elapsed * speed + Math.PI * 0.85) * swing;
    legs[3].rotation.x = Math.sin(elapsed * speed - Math.PI * 0.15) * swing;

    tailPivot.rotation.z = Math.sin(elapsed * (isMoving ? 10 : 5.5)) * 0.32;
    bodyGroup.position.y = 0.38 + (isMoving ? Math.abs(Math.sin(elapsed * speed)) * 0.03 : 0);

    if (dogState === 'distracted_drink') {
        headPivot.rotation.x = 0.58 + Math.sin(elapsed * 5.2) * 0.08;
    } else if (dogState === 'distracted_meadow') {
        headPivot.rotation.x = 0.50 + Math.sin(elapsed * 3.6) * 0.06;
        headPivot.rotation.y = Math.sin(elapsed * 2.1) * 0.08;
    } else if (dogState === 'tug_of_war') {
        headPivot.rotation.x = isDogCurrentlyTugging ? -0.18 : 0.14;
        headPivot.rotation.y = isDogCurrentlyTugging ? Math.sin(elapsed * 22) * 0.18 : 0;
    } else {
        headPivot.rotation.x = Math.sin(elapsed * 2.4) * 0.05;
        headPivot.rotation.y = 0;
    }
}

export async function loadDogMission5NPC() {
    buildBankAndMeadowSpots();
    const initialSpot = bankSpots[1] || bankSpots[0];
    const startX = initialSpot ? initialSpot.wetPos.x : 199.0;
    const startZ = initialSpot ? initialSpot.wetPos.z : 170.5;

    const dogFileRegex = /(?:^|\/)(?:perro|shiba|dog)\.(?:glb|gltf)$/i;
    const matchesDogEntry = (entry) =>
        dogFileRegex.test(entry?.filename || entry?.assetPath || entry?.url || entry?.path || entry?.name || '');

    let customDogEntry = getRepoBaselineModelsList().find(matchesDogEntry);
    if (!customDogEntry && isLocalEditorRuntime() && isViteDevServerRuntime()) {
        try {
            const res = await fetch(`/api/upload-custom-model?v=${Date.now()}`, { cache: 'no-store' });
            const ctype = (res.headers.get('content-type') || '').toLowerCase();
            if (res.ok && ctype.includes('application/json')) {
                const data = await res.json();
                if (Array.isArray(data?.models)) {
                    customDogEntry = data.models.find(matchesDogEntry);
                }
            }
        } catch (_) {}
    }
    const resolvedDogModelUrl = customDogEntry?.assetPath || customDogEntry?.path || customDogEntry?.url || '';

    const spawnProceduralDog = () => {
        if (initialized) return dogModel;
        const fallback = createProceduralShibaInu(startX, startZ);
        dogModel = fallback.model;
        dogGroundOffset = fallback.groundOffset;
        headBone = fallback.headPivot;
        createDocumentVisual();
        initialized = true;
        syncDogMission5VisibilityAndPhase({ resetPosition: true });
        return dogModel;
    };

    if (!resolvedDogModelUrl) {
        return spawnProceduralDog();
    }

    return loadModel(
        resolvedDogModelUrl,
        startX,
        startZ,
        DOG_DESIRED_HEIGHT,
        (model, gltf, groundOffset) => {
            dogModel = model;
            dogGroundOffset = groundOffset;
            dogModel.name = 'Mission5ShibaInu';

            let fallbackNeck = null;
            model.traverse((node) => {
                const lowerName = (node.name || '').toLowerCase();
                if (!snoutTipNode && (lowerName === 'head_end' || lowerName.includes('snout') || lowerName.includes('jaw'))) {
                    snoutTipNode = node;
                }
                if (!headBone && node.isBone && lowerName.includes('head') && !lowerName.includes('head_end')) {
                    headBone = node;
                }
                if (node.isBone && lowerName === 'neck2') {
                    neckBone = node;
                } else if (!fallbackNeck && node.isBone && (lowerName === 'neck1' || lowerName === 'neck3' || lowerName === 'neck')) {
                    fallbackNeck = node;
                }
            });
            if (!neckBone) neckBone = fallbackNeck;

            styleDogMaterialsAndCollar(model, neckBone);

            dogMixer = new THREE.AnimationMixer(model);
            if (Array.isArray(gltf?.animations)) {
                gltf.animations.forEach((clip) => {
                    dogActions[clip.name] = dogMixer.clipAction(clip);
                });
            }

            createDocumentVisual();
            initialized = true;
            syncDogMission5VisibilityAndPhase({ resetPosition: true });
        }
    ).then((loadedModel) => {
        if (!loadedModel && !initialized) {
            return spawnProceduralDog();
        }
        return loadedModel;
    });
}

export function syncDogMission5VisibilityAndPhase({ resetPosition = false } = {}) {
    if (!initialized || !dogModel) return;

    const active = isMission5DogPhaseActive();
    dogModel.visible = active;
    if (docGroup) docGroup.visible = active;
    if (docDropRingMesh && !active) docDropRingMesh.visible = false;
    if (dogContactShadow && !active) dogContactShadow.visible = false;
    if (dogHitCollider) dogHitCollider.visible = false;

    if (!active) {
        dogState = 'hidden';
        return;
    }

    if (resetPosition || dogState === 'hidden' || dogState === 'completed_away') {
        buildBankAndMeadowSpots();
        const pool = getSpotPoolForProgress();
        currentSpotIndex = pool[0] ?? 0;
        const startSpot = bankSpots[currentSpotIndex] || bankSpots[0];
        const pos = getSpotTargetPos(startSpot);
        if (pos) {
            dogModel.position.set(pos.x, getHeightAt(pos.x, pos.z) + dogGroundOffset, pos.z);
        }
        if (startSpot?.waterLook) {
            dogModel.rotation.y = Math.atan2(
                startSpot.waterLook.x - dogModel.position.x,
                startSpot.waterLook.z - dogModel.position.z
            );
        }
        // Arranca junto a la orilla listo para beber pronto y mostrar la ventana de disparo
        meadowHopsRemaining = 0;
        lastDropWasMeadow = false;
        activeWaypoint = null;
        drinkWaitCooldown = 0.8;
        stuckTimer = 0;
        lastStuckDist = Infinity;
        enterState('play_idle', 1.1);
        syncDocumentTransform(0.016, performance.now() * 0.001);
    }
}

export function getMission5RayTargets() {
    if (!initialized || !dogModel || !dogModel.visible) return [];
    const list = [];
    if (docTargetCollider) list.push(docTargetCollider);
    if (dogHitCollider) list.push(dogHitCollider);
    return list;
}

export function getMission5DocumentWorldPos(outVec = new THREE.Vector3()) {
    if (!docGroup) return outVec.set(0, 0, 0);
    return outVec.copy(docGroup.position);
}

export function getMission5DogState() {
    return dogState;
}

export function isMission5DocumentReady() {
    return isDocumentDroppedState();
}

export function setDogTugBurstActive(tugging) {
    isDogCurrentlyTugging = Boolean(tugging);
    if (dogState !== 'tug_of_war') return;
    if (isDogCurrentlyTugging) {
        playDogAnimation(['Idle_HitReact_Left', 'Idle_HitReact_Right', 'Gallop'], {
            fade: 0.1,
            timeScale: 1.35
        });
    } else {
        playDogAnimation(['Idle', 'Idle_2'], { fade: 0.2, timeScale: 1.0 });
    }
}

function startFleeToFreshBank(cooldown = 1.9, duration = 2.4) {
    meadowHopsRemaining = 0;
    setBankWaypoint(pickNextBankSpotIndex(currentSpotIndex));
    drinkWaitCooldown = cooldown;
    enterState('alert_flee', duration);
}

export function triggerDogStartleAfterTugFail(reasonText = '¡La ventosa se ha soltado!') {
    isDogCurrentlyTugging = false;
    startFleeToFreshBank(1.9, 2.4);
    showMission5Feedback(reasonText, 'warn', 3200);
}

export function triggerDogFleeAfterPieceRecovered(pieceNum) {
    isDogCurrentlyTugging = false;
    if (pieceNum >= 3) {
        dogState = 'completed_away';
        playDogAnimation(['Gallop'], { fade: 0.15, timeScale: 1.3 });
        stateTimer = 2.8;
        return;
    }

    // Tras recuperar un trozo, escapa dando un breve salto alegre por la pradera hacia otra parada
    meadowHopsRemaining = meadowSpots.length > 0 ? 1 : 0;
    assignNextRoamWaypoint();
    drinkWaitCooldown = 2.6;
    enterState('alert_flee', 2.8);
}

/**
 * Evalúa el impacto real de la ventosa sobre la escena de Misión 5.
 * Retorna: { result: 'miss' | 'hit_dog' | 'bounced_alert' | 'wet_edge_fail' | 'sealed' }
 */
export function evaluateSuctionDartImpact(hitTargetType, hitPoint) {
    if (!isMission5DogPhaseActive() || !dogModel || !dogModel.visible) {
        return { result: 'miss' };
    }

    if (!hitTargetType && hitPoint && docGroup) {
        if (hitPoint.distanceTo(docGroup.position) <= 0.78) {
            hitTargetType = 'document';
        } else if (hitPoint.distanceTo(dogModel.position) <= 1.0) {
            hitTargetType = 'dog';
        }
    }

    if (!hitTargetType) {
        return { result: 'miss' };
    }

    if (hitTargetType === 'dog' && !isDocumentDroppedState()) {
        playDogAnimation(['Idle_HitReact_Right', 'Jump_ToIdle'], { fade: 0.1, loopOnce: true });
        startFleeToFreshBank(2.0, 2.2);
        showMission5Feedback('¡Casi! Espera a que deje el documento en el suelo y apunta al papel.', 'warn');
        return { result: 'hit_dog' };
    }

    if (hitTargetType === 'dog' && isDocumentDroppedState()) {
        if (hitPoint && docGroup && hitPoint.distanceTo(docGroup.position) <= 0.82) {
            hitTargetType = 'document';
        } else {
            playDogAnimation(['Idle_HitReact_Right', 'Jump_ToIdle'], { fade: 0.1, loopOnce: true });
            startFleeToFreshBank(1.9, 2.1);
            showMission5Feedback('¡Rozaste al perro! Apunta un poco más hacia el papel en el suelo.', 'warn');
            return { result: 'hit_dog' };
        }
    }

    // Si disparó sin esperar a que esté distraído con el documento en el suelo -> 100 % rebote
    if (!isDocumentDroppedState()) {
        playDogAnimation(['Idle_HitReact_Left', 'Jump_ToIdle'], { fade: 0.1, loopOnce: true });
        startFleeToFreshBank(2.1, 2.2);
        showMission5Feedback('¡Está atento y en movimiento! Espera en sigilo a que suelte el documento en el suelo.', 'warn');
        return { result: 'bounced_alert' };
    }

    // Encuentro 1: Fallo 100 % garantizado la primera vez que acierta sobre el borde mojado de la orilla
    if (dogState === 'distracted_drink' && !gameState.flags?.m05WetGrassFailed) {
        gameState.flags.m05WetGrassFailed = true;
        saveGame();
        return { result: 'wet_edge_fail' };
    }

    // En suelo seco (orilla seca o pradera): sella y entra al tira y afloja
    enterState('tug_of_war', 999);
    return { result: 'sealed' };
}

export function triggerWetEdgeDogReaction() {
    if (!dogModel) return;
    playDogAnimation(['Jump_ToIdle', 'Idle_HitReact_Left'], { fade: 0.1, loopOnce: true });
    startFleeToFreshBank(1.8, 2.2);
}

function stepDogToward(goalX, goalZ, speed, dt, allowNearWater = false) {
    const curX = dogModel.position.x;
    const curZ = dogModel.position.z;

    let steerGoalX = goalX;
    let steerGoalZ = goalZ;
    if (segmentCrossesBridgeApron(curX, curZ, goalX, goalZ, 5.4)) {
        steerGoalX = BRIDGE_BYPASS_X;
        steerGoalZ = BRIDGE_BYPASS_Z;
    }

    const dx = steerGoalX - curX;
    const dz = steerGoalZ - curZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return false;

    const avoid = computeDogAvoidance(curX, curZ, allowNearWater ? 1.35 : 1.75);
    let dirX = (dx / dist) + avoid.x * 0.9;
    let dirZ = (dz / dist) + avoid.z * 0.9;
    const dirLen = Math.hypot(dirX, dirZ) || 1;
    dirX /= dirLen;
    dirZ /= dirLen;

    const step = Math.min(dist, speed * dt);
    const tryAngles = [0, 0.55, -0.55, 1.05, -1.05, 1.55, -1.55];
    let moved = false;
    let chosenX = dirX;
    let chosenZ = dirZ;

    for (let i = 0; i < tryAngles.length; i++) {
        const ang = tryAngles[i];
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const tx = dirX * ca - dirZ * sa;
        const tz = dirX * sa + dirZ * ca;
        const nx = Math.max(176.0, Math.min(SAFE_WORLD_MAX_X, curX + tx * step));
        const nz = Math.max(146.0, Math.min(SAFE_WORLD_MAX_Z, curZ + tz * step));

        if (!isWaterCollision(nx, nz) && !isPointNearBridge(nx, nz, 4.1) && !isPointBlockedForDog(nx, nz, 0.45, { allowNearWater })) {
            dogModel.position.x = nx;
            dogModel.position.z = nz;
            dogModel.position.y = getHeightAt(nx, nz) + dogGroundOffset;
            chosenX = tx;
            chosenZ = tz;
            moved = true;
            break;
        }
    }

    if (moved) {
        const desiredYaw = Math.atan2(chosenX, chosenZ);
        const diff = normalizeAngle(desiredYaw - dogModel.rotation.y);
        dogModel.rotation.y += diff * Math.min(1, dt * 8.5);
    }
    return moved;
}

export function updateDogMission5System(delta) {
    if (!initialized || !dogModel) return;

    if (!spotsValidatedWithCollidables && getNearbyCollidables(215, 175).length > 0) {
        spotsValidatedWithCollidables = true;
        buildBankAndMeadowSpots();
    }

    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const shouldBeActive = isMission5DogPhaseActive();

    if (!shouldBeActive && dogState !== 'completed_away') {
        if (dogModel.visible) {
            dogModel.visible = false;
            if (docGroup) docGroup.visible = false;
            if (docDropRingMesh) docDropRingMesh.visible = false;
            if (dogContactShadow) dogContactShadow.visible = false;
            dogState = 'hidden';
        }
        return;
    }

    if (shouldBeActive && dogState === 'hidden') {
        syncDogMission5VisibilityAndPhase({ resetPosition: true });
    }

    if (dogMixer) {
        dogMixer.update(dt);
    }
    const elapsed = performance.now() * 0.001;
    updateProceduralDogMotion(elapsed);

    if (dogState === 'completed_away') {
        stateTimer -= dt;
        const exitX = 224.0;
        const exitZ = 198.0;
        if (Math.hypot(exitX - dogModel.position.x, exitZ - dogModel.position.z) > 0.6) {
            stepDogToward(exitX, exitZ, 5.4, dt, false);
        }
        if (docGroup) docGroup.visible = false;
        if (docDropRingMesh) docDropRingMesh.visible = false;
        syncDogContactShadow();
        if (stateTimer <= 0) {
            dogModel.visible = false;
            if (dogContactShadow) dogContactShadow.visible = false;
            dogState = 'hidden';
        }
        return;
    }

    if (!dogModel.visible) return;

    if (isInputLocked() && dogState !== 'tug_of_war') {
        syncDocumentTransform(dt, elapsed);
        return;
    }

    const player = runtimeState.player;
    const playerDist = player
        ? Math.hypot(player.position.x - dogModel.position.x, player.position.z - dogModel.position.z)
        : 99;

    if (drinkWaitCooldown > 0) {
        drinkWaitCooldown -= dt;
    }

    // Sigilo: si el jugador se acerca demasiado antes de pegar la ventosa
    if (
        (dogState === 'roam' || dogState === 'play_idle' || isDocumentDroppedState()) &&
        playerDist < STEALTH_FLEE_RADIUS
    ) {
        startFleeToFreshBank(1.9, 2.2);
        showMission5Feedback('¡Te has acercado demasiado! Mantén algo más de distancia en sigilo.', 'warn', 2800);
    }

    stateTimer -= dt;

    if (dogState === 'roam' || dogState === 'alert_flee') {
        if (!activeWaypoint) {
            assignNextRoamWaypoint();
        }
        if (activeWaypoint) {
            const targetPos = activeWaypoint.type === 'bank'
                ? (getSpotTargetPos(activeWaypoint.spot) || activeWaypoint.pos)
                : activeWaypoint.pos;
            const dist = Math.hypot(targetPos.x - dogModel.position.x, targetPos.z - dogModel.position.z);
            const speed = dogState === 'alert_flee'
                ? 5.8
                : (activeWaypoint.type === 'meadow' ? 3.5 : 3.0);

            if (dist > 0.55) {
                const allowNearWater = activeWaypoint.type === 'bank' && dist < 2.4;
                const prevX = dogModel.position.x;
                const prevZ = dogModel.position.z;
                const moved = stepDogToward(targetPos.x, targetPos.z, speed, dt, allowNearWater);
                const movedDist = Math.hypot(dogModel.position.x - prevX, dogModel.position.z - prevZ);
                if (!moved || movedDist < speed * dt * 0.25) {
                    stuckTimer += dt;
                } else {
                    stuckTimer = Math.max(0, stuckTimer - dt * 1.5);
                }
                lastStuckDist = dist;

                if (stuckTimer > 1.8) {
                    stuckTimer = 0;
                    assignNextRoamWaypoint();
                }
            } else if (activeWaypoint.type === 'meadow') {
                // Pausa en la pradera: tras el primer fallo por humedad, a veces suelta el papel para olfatear
                activeWaypoint = null;
                const canDropInMeadow =
                    Boolean(gameState.flags?.m05WetGrassFailed) &&
                    !lastDropWasMeadow &&
                    drinkWaitCooldown <= 0 &&
                    playerDist >= MEADOW_DROP_MIN_PLAYER_DIST &&
                    playerDist <= MEADOW_DROP_MAX_PLAYER_DIST &&
                    Math.random() < MEADOW_DROP_CHANCE;
                if (canDropInMeadow) {
                    const dogY = getHeightAt(dogModel.position.x, dogModel.position.z);
                    const clearYaw = findClearMeadowDropYaw(dogModel.position.x, dogModel.position.z, dogY, player);
                    if (clearYaw !== null) {
                        dogModel.rotation.y = clearYaw;
                        lastDropWasMeadow = true;
                        drinkWaitCooldown = 6.5;
                        enterState('distracted_meadow', 5.8 + Math.random() * 0.7);
                    } else {
                        enterState('play_idle', 1.4 + Math.random() * 1.1);
                    }
                } else {
                    enterState('play_idle', 1.4 + Math.random() * 1.1);
                }
            } else {
                // Al llegar a un punto de la orilla, orienta hacia el arroyo y bebe soltando el papel
                currentSpotIndex = activeWaypoint.index;
                const lookPt = activeWaypoint.spot?.waterLook;
                if (lookPt) {
                    dogModel.rotation.y = Math.atan2(
                        lookPt.x - dogModel.position.x,
                        lookPt.z - dogModel.position.z
                    );
                }
                activeWaypoint = null;
                if (drinkWaitCooldown <= 0 || dogState === 'roam') {
                    lastDropWasMeadow = false;
                    enterState('distracted_drink', 6.0 + Math.random() * 1.3);
                    drinkWaitCooldown = 6.5;
                } else {
                    enterState('play_idle', 1.4);
                }
            }
        }
    } else if (dogState === 'play_idle') {
        if (stateTimer <= 0) {
            const curSpot = bankSpots[currentSpotIndex];
            const curBankPos = getSpotTargetPos(curSpot);
            const nearCurrentBank = curBankPos
                ? Math.hypot(curBankPos.x - dogModel.position.x, curBankPos.z - dogModel.position.z) < 2.2
                : false;

            if (nearCurrentBank && meadowHopsRemaining === 0 && drinkWaitCooldown <= 0) {
                if (curSpot?.waterLook) {
                    dogModel.rotation.y = Math.atan2(
                        curSpot.waterLook.x - dogModel.position.x,
                        curSpot.waterLook.z - dogModel.position.z
                    );
                }
                lastDropWasMeadow = false;
                enterState('distracted_drink', 6.0 + Math.random() * 1.2);
                drinkWaitCooldown = 6.5;
            } else {
                assignNextRoamWaypoint();
                enterState('roam', 6.0);
            }
        }
    } else if (dogState === 'distracted_drink') {
        if (stateTimer <= 0) {
            // Tras beber, sale a corretear 1-2 tramos por la pradera antes de volver a otra orilla
            meadowHopsRemaining = meadowSpots.length > 0 ? (1 + Math.floor(Math.random() * 2)) : 0;
            assignNextRoamWaypoint();
            drinkWaitCooldown = 2.0;
            enterState('roam', 6.0);
        }
    } else if (dogState === 'distracted_meadow') {
        if (stateTimer <= 0) {
            // Tras soltarlo en la pradera, vuelve hacia la orilla para alternar escenarios
            meadowHopsRemaining = 0;
            assignNextRoamWaypoint();
            drinkWaitCooldown = 2.0;
            enterState('roam', 6.0);
        }
    } else if (dogState === 'tug_of_war') {
        tugActionTimer += dt;
        // Mantener apoyado firme sobre la orilla
        dogModel.position.y = getHeightAt(dogModel.position.x, dogModel.position.z) + dogGroundOffset;
    }

    syncDocumentTransform(dt, elapsed);
}

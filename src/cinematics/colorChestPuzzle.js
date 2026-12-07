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
import { getActiveWorldMeshes } from '../systems/worldObjectsManager.js';
import { addInventoryItem, hasInventoryItem } from '../ui/registry/modules/inventoryModuleV2.js';
import { completeObjective } from '../systems/missionManager.js';
import { updateDiaryContent } from '../ui/registry/modules/diaryModule.js';
import { isMobileDevice } from '../utils/deviceDetection.js';
import { hideMobileInteractionButton } from '../mobile/mobileInteractionButton.js';
import { triggerRegistryIntakeEffect } from '../ui/registry/registryUI.js';
import { resolveVersionedAssetUrl } from '../systems/repoAssetResolver.js';
import { saveGame } from '../systems/saveSystem.js';

let puzzleActive = false;

let audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            audioCtx = new AudioContextClass();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playTilePlaceSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(680, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
        gain.gain.setValueAtTime(0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
    } catch (_) {}
}

function playWrongComboSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        [240, 185].forEach((freq, i) => {
            const t = now + i * 0.085;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, t);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t + 0.09);
            gain.gain.setValueAtTime(0.09, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.12);
        });
    } catch (_) {}
}

function playChestUnlockSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(1450, now);
        clickOsc.frequency.exponentialRampToValueAtTime(380, now + 0.07);
        clickGain.gain.setValueAtTime(0.24, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        clickOsc.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(now);
        clickOsc.stop(now + 0.085);

        const notes = [440, 554.37, 659.25, 880];
        notes.forEach((freq, idx) => {
            const start = now + 0.16 + idx * 0.09;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0, start);
            gain.gain.linearRampToValueAtTime(0.18, start + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === notes.length - 1 ? 0.95 : 0.45));
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 1.0);
        });
    } catch (_) {}
}

function playChestDocCollectedFanfareSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach((freq, idx) => {
            const start = now + idx * 0.08;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0, start);
            gain.gain.linearRampToValueAtTime(0.22, start + 0.02);
            const isLast = idx === notes.length - 1;
            gain.gain.exponentialRampToValueAtTime(0.001, start + (isLast ? 1.1 : 0.36));
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 1.15);
        });
    } catch (_) {}
}

function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuad(t) {
    return 1 - (1 - t) * (1 - t);
}

function getWalkableSurfaceY(wx, wz) {
    const gh = getHeightAt(wx, wz);
    const bh = getBridgeHeight(wx, wz, gh);
    return bh !== null ? Math.max(gh, bh) : gh;
}

function clampCamHeightAboveGroundAndWater(pos, extraGroundMargin = 0.65) {
    const groundH = getWalkableSurfaceY(pos.x, pos.z);
    const waterH = getWaterSurfaceLevel(pos.x, pos.z);
    const minY = Math.max(groundH + extraGroundMargin, (waterH !== null ? waterH : LAKE_WATER_Y) + 0.6);
    if (pos.y < minY) {
        pos.y = minY;
    }
    return pos;
}

function getRegistryButtonWorldPos(cam) {
    const btn = document.getElementById('registryButton');
    let screenX = 0;
    let screenY = -0.84;
    if (btn) {
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height * 0.45;
            screenX = (cx / window.innerWidth) * 2 - 1;
            screenY = -(cy / window.innerHeight) * 2 + 1;
        }
    }
    const ndcVec = new THREE.Vector3(screenX, screenY, 0.5);
    ndcVec.unproject(cam);
    const dir = ndcVec.sub(cam.position).normalize();
    return cam.position.clone().addScaledVector(dir, 0.72);
}

function isChestEntry(entry) {
    const id = entry?.id || '';
    const sourceId = entry?.data?.sourceId || '';
    const name = (entry?.data?.name || '').toLowerCase();
    return (
        id === 'world_obj_1796279290682_1m7dj' ||
        sourceId === 'item_1795556107677' ||
        name.includes('baul') ||
        name.includes('baúl')
    );
}

function resolveChestMesh(preferredEntry = null) {
    if (preferredEntry?.mesh && preferredEntry.mesh.parent) {
        return preferredEntry.mesh;
    }
    const entries = getActiveWorldMeshes();
    for (let i = 0; i < entries.length; i++) {
        if (isChestEntry(entries[i]) && entries[i]?.mesh) {
            return entries[i].mesh;
        }
    }
    return null;
}

export function isColorChestPuzzleActive() {
    return puzzleActive;
}

/**
 * Sincroniza el estado visual 3D del baúl animado (tapa abierta o cerrada)
 * según gameState.flags.openedColorChest.
 */
export function syncColorChestVisualState(targetMesh = null) {
    const isOpened = Boolean(gameState.flags?.openedColorChest);
    const meshes = targetMesh
        ? [targetMesh]
        : getActiveWorldMeshes().filter(isChestEntry).map((e) => e.mesh).filter(Boolean);

    meshes.forEach((mesh) => {
        const lidPivot = mesh.getObjectByName('chestLidPivot');
        if (lidPivot) {
            lidPivot.rotation.x = isOpened ? -1.85 : 0;
        }
        const interiorLight = mesh.getObjectByName('chestInteriorLight');
        if (interiorLight) {
            interiorLight.intensity = isOpened ? 0.55 : 0;
        }
    });
}

// Disposición inicial en triángulo (orden no resuelto) y aspecto facetado hexagonal de gema/joya
const COLOR_GEMS = [
    {
        id: 'green',
        label: 'VERDE',
        gemName: 'Esmeralda',
        cDark: '#063d2d',
        cMid: '#12895f',
        cBright: '#5bd4a4',
        cSpec: '#dffaf0',
        glow: 'rgba(16, 138, 95, 0.42)'
    },
    {
        id: 'red',
        label: 'ROJO',
        gemName: 'Rubí',
        cDark: '#5e1116',
        cMid: '#b92b27',
        cBright: '#ef766f',
        cSpec: '#fde8e8',
        glow: 'rgba(185, 43, 39, 0.42)'
    },
    {
        id: 'blue',
        label: 'AZUL',
        gemName: 'Zafiro',
        cDark: '#162b63',
        cMid: '#285db8',
        cBright: '#72a8f5',
        cSpec: '#e8f1ff',
        glow: 'rgba(40, 93, 184, 0.42)'
    }
];

const CORRECT_ORDER = ['blue', 'green', 'red'];

function getGemById(gemId) {
    return COLOR_GEMS.find((t) => t.id === gemId) || null;
}

// Geometría hexagonal compartida (viewBox="0 0 120 92") con engaste envejecido de madera tallada y hierro oscuro
function buildHexSocketSvg(labelText = '') {
    const uid = `hxs-${Math.random().toString(36).slice(2, 7)}`;
    return `
        <svg class="ccHexSocketSvg" viewBox="0 0 120 92" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <defs>
                <linearGradient id="${uid}-woodIronRim" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#5d3f23" />
                    <stop offset="48%" stop-color="#352212" />
                    <stop offset="100%" stop-color="#180e06" />
                </linearGradient>
                <radialGradient id="${uid}-cavity" cx="50%" cy="55%" r="62%">
                    <stop offset="0%" stop-color="#170f08" />
                    <stop offset="72%" stop-color="#0c0704" />
                    <stop offset="100%" stop-color="#040201" />
                </radialGradient>
            </defs>
            <!-- Cerco exterior tallado en roble oscuro y hierro pavonado -->
            <polygon points="30,4 90,4 116,46 90,88 30,88 4,46" fill="url(#${uid}-woodIronRim)" stroke="#120903" stroke-width="1.8" />
            <!-- Bisel interior rebajado -->
            <polygon points="33,9 87,9 110,46 87,83 33,83 10,46" fill="url(#${uid}-cavity)" stroke="#4c331c" stroke-opacity="0.45" stroke-width="1.1" />
            <!-- Facetas internas de profundidad -->
            <polygon points="33,9 87,9 75,24 45,24" fill="#000000" fill-opacity="0.58" />
            <polygon points="33,83 87,83 75,68 45,68" fill="#5b3e24" fill-opacity="0.18" />
            <polygon points="10,46 33,9 45,24 30,46 45,68 33,83" fill="#000000" fill-opacity="0.38" />
            <polygon points="110,46 87,9 75,24 90,46 75,68 87,83" fill="#3a2715" fill-opacity="0.16" />
            <!-- Fondo hexagonal interior -->
            <polygon points="45,24 75,24 90,46 75,68 45,68 30,46" fill="#080503" stroke="#3c2816" stroke-opacity="0.4" stroke-width="1" />
            <!-- 6 pequeños clavos de hierro forjado en los vértices -->
            <circle cx="30" cy="4" r="2.1" fill="#46372a" stroke="#140c06" stroke-width="0.9" />
            <circle cx="90" cy="4" r="2.1" fill="#46372a" stroke="#140c06" stroke-width="0.9" />
            <circle cx="116" cy="46" r="2.1" fill="#46372a" stroke="#140c06" stroke-width="0.9" />
            <circle cx="90" cy="88" r="2.1" fill="#46372a" stroke="#140c06" stroke-width="0.9" />
            <circle cx="30" cy="88" r="2.1" fill="#46372a" stroke="#140c06" stroke-width="0.9" />
            <circle cx="4" cy="46" r="2.1" fill="#46372a" stroke="#140c06" stroke-width="0.9" />
            ${labelText ? `<text x="60" y="50" text-anchor="middle" fill="#82684b" font-family="Georgia, serif" font-size="11.5" font-weight="700" letter-spacing="0.5">${labelText}</text>` : ''}
        </svg>
    `;
}

function buildHexGemSvg(gem) {
    const uid = `gem-${gem.id}-${Math.random().toString(36).slice(2, 7)}`;
    return `
        <svg class="ccGemSvg" viewBox="0 0 120 92" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <defs>
                <linearGradient id="${uid}-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#d7b16a" />
                    <stop offset="48%" stop-color="#8b6428" />
                    <stop offset="100%" stop-color="#3e2a0f" />
                </linearGradient>
                <linearGradient id="${uid}-base" x1="10%" y1="0%" x2="90%" y2="100%">
                    <stop offset="0%" stop-color="${gem.cBright}" />
                    <stop offset="52%" stop-color="${gem.cMid}" />
                    <stop offset="100%" stop-color="${gem.cDark}" />
                </linearGradient>
                <linearGradient id="${uid}-table" x1="20%" y1="0%" x2="80%" y2="100%">
                    <stop offset="0%" stop-color="${gem.cSpec}" stop-opacity="0.72" />
                    <stop offset="40%" stop-color="${gem.cBright}" stop-opacity="0.46" />
                    <stop offset="100%" stop-color="${gem.cDark}" stop-opacity="0.78" />
                </linearGradient>
            </defs>
            <!-- Engaste hexagonal de bronce/oro envejecido -->
            <polygon points="30,4 90,4 116,46 90,88 30,88 4,46" fill="url(#${uid}-gold)" stroke="#241707" stroke-width="1.5" />
            <!-- Cuerpo hexagonal de la gema tallada -->
            <polygon points="33,9 87,9 110,46 87,83 33,83 10,46" fill="url(#${uid}-base)" />
            <!-- 6 facetas trapezoidales de corona hexagonal -->
            <polygon points="33,9 87,9 75,24 45,24" fill="${gem.cSpec}" fill-opacity="0.38" />
            <polygon points="87,9 110,46 90,46 75,24" fill="${gem.cBright}" fill-opacity="0.18" />
            <polygon points="110,46 87,83 75,68 90,46" fill="${gem.cDark}" fill-opacity="0.46" />
            <polygon points="33,83 87,83 75,68 45,68" fill="${gem.cDark}" fill-opacity="0.62" />
            <polygon points="10,46 33,83 45,68 30,46" fill="${gem.cDark}" fill-opacity="0.28" />
            <polygon points="10,46 33,9 45,24 30,46" fill="${gem.cSpec}" fill-opacity="0.24" />
            <!-- Mesa central hexagonal -->
            <polygon points="45,24 75,24 90,46 75,68 45,68 30,46" fill="url(#${uid}-table)" stroke="${gem.cSpec}" stroke-opacity="0.55" stroke-width="1" />
            <!-- Destello especular sobre la talla superior izquierda -->
            <polygon points="34,14 57,14 44,32 28,32" fill="#ffffff" fill-opacity="0.24" />
            <circle cx="38" cy="20" r="2.2" fill="#ffffff" fill-opacity="0.86" />
            <!-- Garras de engaste en los 6 vértices hexagonales -->
            <circle cx="31" cy="7" r="2.6" fill="#dfbe7b" stroke="#3c280e" stroke-width="0.9" />
            <circle cx="89" cy="7" r="2.6" fill="#dfbe7b" stroke="#3c280e" stroke-width="0.9" />
            <circle cx="112" cy="46" r="2.6" fill="#dfbe7b" stroke="#3c280e" stroke-width="0.9" />
            <circle cx="89" cy="85" r="2.6" fill="#dfbe7b" stroke="#3c280e" stroke-width="0.9" />
            <circle cx="31" cy="85" r="2.6" fill="#dfbe7b" stroke="#3c280e" stroke-width="0.9" />
            <circle cx="8" cy="46" r="2.6" fill="#dfbe7b" stroke="#3c280e" stroke-width="0.9" />
        </svg>
    `;
}

export function startColorChestPuzzle(chestEntry = null) {
    if (puzzleActive) return;

    const chestMesh = resolveChestMesh(chestEntry);
    const player = runtimeState.player;
    if (!chestMesh || !player) return;

    puzzleActive = true;
    lockInput('colorChestPuzzle');
    hideMobileInteractionButton();
    const joystickElem = document.getElementById('mobileJoystick');
    if (joystickElem) joystickElem.style.display = 'none';

    player.visible = true;

    chestMesh.updateMatrixWorld(true);
    const chestWorldPos = new THREE.Vector3();
    const chestQuat = new THREE.Quaternion();
    const chestScale = new THREE.Vector3(1, 1, 1);
    chestMesh.getWorldPosition(chestWorldPos);
    chestMesh.getWorldQuaternion(chestQuat);
    chestMesh.getWorldScale(chestScale);

    const sx = Math.max(0.5, chestScale.x);
    const sy = Math.max(0.5, chestScale.y);
    const sz = Math.max(0.5, chestScale.z);
    const appScaleX = Math.max(0.9, sx);
    const appScaleZ = Math.max(0.9, sz);

    // El frente del baúl (cerradura) está en +Z local
    function localToWorld(lx, ly, lz) {
        return new THREE.Vector3(lx * sx, ly * sy, lz * sz)
            .applyQuaternion(chestQuat)
            .add(chestWorldPos);
    }

    function localApproachToWorld(lx, lz) {
        const pt = new THREE.Vector3(lx * appScaleX, 0, lz * appScaleZ)
            .applyQuaternion(chestQuat)
            .add(chestWorldPos);
        pt.y = getWalkableSurfaceY(pt.x, pt.z);
        return pt;
    }

    const invChestQuat = chestQuat.clone().invert();
    function worldToLocalOffset(worldPos) {
        const rel = worldPos.clone().sub(chestWorldPos).applyQuaternion(invChestQuat);
        return {
            x: rel.x / appScaleX,
            z: rel.z / appScaleZ
        };
    }

    const startPlayerPos = player.position.clone();
    const startPlayerRotY = player.rotation.y;

    const lockTarget = localToWorld(0, 0.34, 0.28);
    // El jugador se acerca y se sitúa frente al lateral derecho del baúl para no tapar la cerradura
    const targetPlayerPos = localApproachToWorld(0.68, 1.18);
    const targetPlayerRotY = Math.atan2(lockTarget.x - targetPlayerPos.x, lockTarget.z - targetPlayerPos.z);

    // Ruta perimetral si el jugador interactuó desde detrás o un costado del baúl
    const pathPoints = [startPlayerPos.clone()];
    const startLocal = worldToLocalOffset(startPlayerPos);
    if (startLocal.z < 0.55) {
        if (startLocal.x <= 0) {
            if (startLocal.z < -0.25) pathPoints.push(localApproachToWorld(-1.12, startLocal.z));
            pathPoints.push(localApproachToWorld(-1.16, 0.1));
            pathPoints.push(localApproachToWorld(-0.95, 1.18));
        } else {
            if (startLocal.z < -0.25) pathPoints.push(localApproachToWorld(1.12, startLocal.z));
            pathPoints.push(localApproachToWorld(1.18, 0.1));
            pathPoints.push(localApproachToWorld(1.02, 1.18));
        }
    }
    pathPoints.push(targetPlayerPos.clone());

    const segDistances = [0];
    let totalPathDist = 0;
    for (let i = 1; i < pathPoints.length; i++) {
        totalPathDist += Math.hypot(pathPoints[i].x - pathPoints[i - 1].x, pathPoints[i].z - pathPoints[i - 1].z);
        segDistances.push(totalPathDist);
    }

    const walkDuration = totalPathDist > 0.18
        ? Math.max(0.8, Math.min(2.1, totalPathDist / 2.25))
        : 0.45;
    const approachDuration = Math.max(walkDuration, 1.05);

    function lerpShortestAngle(from, to, t) {
        let diff = (to - from) % (Math.PI * 2);
        if (diff < -Math.PI) diff += Math.PI * 2;
        if (diff > Math.PI) diff -= Math.PI * 2;
        return from + diff * t;
    }

    function samplePath(u) {
        if (totalPathDist <= 0.05) {
            return {
                pos: startPlayerPos.clone().lerp(targetPlayerPos, u),
                angle: lerpShortestAngle(startPlayerRotY, targetPlayerRotY, u)
            };
        }
        const targetDist = u * totalPathDist;
        let segIdx = 1;
        while (segIdx < segDistances.length - 1 && segDistances[segIdx] < targetDist) {
            segIdx++;
        }
        const d0 = segDistances[segIdx - 1];
        const d1 = segDistances[segIdx];
        const segLen = d1 - d0;
        const tSeg = segLen > 0.0001 ? (targetDist - d0) / segLen : 0;
        const p0 = pathPoints[segIdx - 1];
        const p1 = pathPoints[segIdx];

        const x = THREE.MathUtils.lerp(p0.x, p1.x, tSeg);
        const z = THREE.MathUtils.lerp(p0.z, p1.z, tSeg);
        const y = getWalkableSurfaceY(x, z);

        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const segAngle = Math.hypot(dx, dz) > 0.001 ? Math.atan2(dx, dz) : targetPlayerRotY;

        let finalAngle = segAngle;
        if (u > 0.72) {
            finalAngle = lerpShortestAngle(segAngle, targetPlayerRotY, (u - 0.72) / 0.28);
        } else if (u < 0.24) {
            finalAngle = lerpShortestAngle(startPlayerRotY, segAngle, u / 0.24);
        }
        return { pos: new THREE.Vector3(x, y, z), angle: finalAngle };
    }

    const isMobile = isMobileDevice();
    const camStartPos = camera.position.clone();
    const camStartLook = new THREE.Vector3(startPlayerPos.x, startPlayerPos.y + 1.25, startPlayerPos.z);

    // Plano medio cercano enfocando el frontal del baúl y el lateral del jugador
    const camClosePos = clampCamHeightAboveGroundAndWater(
        localToWorld(-0.42, 1.26, isMobile ? 2.15 : 1.85),
        0.55
    );
    const camCloseLook = localToWorld(0.08, 0.38, 0.14);

    // Si la cámara inicial estaba detrás del baúl, añadir punto intermedio lateral para evitar cortes
    const camLocalStart = worldToLocalOffset(camStartPos);
    let camMidPos = null;
    if (camLocalStart.z < 0.4 || Math.abs(camLocalStart.x) > 1.8) {
        camMidPos = clampCamHeightAboveGroundAndWater(
            camLocalStart.x <= 0
                ? localToWorld(-1.85, 1.55, 0.85)
                : localToWorld(1.85, 1.55, 0.85),
            0.7
        );
    }

    const camRevealPos = clampCamHeightAboveGroundAndWater(
        localToWorld(-0.62, 1.52, isMobile ? 2.65 : 2.32),
        0.6
    );
    const camRevealLook = localToWorld(0.04, 0.52, 0.05);

    function evaluateApproachCamera(t) {
        const pos = new THREE.Vector3();
        if (camMidPos) {
            const u = 1 - t;
            pos.x = u * u * camStartPos.x + 2 * u * t * camMidPos.x + t * t * camClosePos.x;
            pos.y = u * u * camStartPos.y + 2 * u * t * camMidPos.y + t * t * camClosePos.y;
            pos.z = u * u * camStartPos.z + 2 * u * t * camMidPos.z + t * t * camClosePos.z;
        } else {
            pos.lerpVectors(camStartPos, camClosePos, t);
        }
        return clampCamHeightAboveGroundAndWater(pos, 0.55);
    }

    const lidPivot = chestMesh.getObjectByName('chestLidPivot');
    const interiorLight = chestMesh.getObjectByName('chestInteriorLight');

    let phase = 'approach'; // 'approach' | 'puzzle' | 'opening' | 'reward' | 'docFly' | 'return'
    let elapsed = 0;
    let openElapsed = 0;
    let flyElapsed = 0;
    let returnElapsed = 0;
    let returnDuration = 0.72;
    let returnStartPos = null;
    let returnStartLook = null;
    let returnEndPos = null;
    let returnEndLook = null;

    let scrollGroup = null;
    let sheetMesh = null;
    let sheetMat = null;
    let docTex = null;
    let flyStartPos = null;

    function disposeScrollObject() {
        if (scrollGroup && scrollGroup.parent) {
            scene.remove(scrollGroup);
        }
        if (sheetMesh?.geometry) sheetMesh.geometry.dispose();
        if (sheetMat) sheetMat.dispose();
        if (docTex) docTex.dispose();
        scrollGroup = null;
        sheetMesh = null;
        sheetMat = null;
        docTex = null;
    }

    function createRisingDocScroll() {
        if (scrollGroup) return;
        scrollGroup = new THREE.Group();
        scrollGroup.position.copy(chestWorldPos).add(new THREE.Vector3(0, 0.25 * sy, 0));

        const texLoader = new THREE.TextureLoader();
        const docUrl = resolveVersionedAssetUrl('assets/docs/miopia.jpg') || './assets/docs/miopia.jpg';
        docTex = texLoader.load(docUrl);
        sheetMat = new THREE.MeshStandardMaterial({
            map: docTex,
            emissive: new THREE.Color(0xffe082),
            emissiveIntensity: 0.28,
            roughness: 0.42,
            side: THREE.DoubleSide
        });
        sheetMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.31), sheetMat);
        sheetMesh.rotation.x = -0.22;
        sheetMesh.quaternion.copy(chestQuat);
        scrollGroup.add(sheetMesh);
        scrollGroup.visible = false;
        scene.add(scrollGroup);
    }

    function beginReturnToPlayer(duration = 0.7) {
        if (phase === 'return') return;
        const fromCloseView = (phase === 'approach' || phase === 'puzzle');
        phase = 'return';
        returnElapsed = 0;
        returnDuration = duration;
        returnStartPos = camera.position.clone();
        returnStartLook = fromCloseView ? camCloseLook.clone() : camRevealLook.clone();

        const p = player.position;
        returnEndLook = new THREE.Vector3(p.x, p.y + 1.45, p.z);

        const facingX = Math.sin(targetPlayerRotY);
        const facingZ = Math.cos(targetPlayerRotY);
        returnEndPos = new THREE.Vector3(
            p.x - 4.2 * facingX,
            p.y + 1.85,
            p.z - 4.2 * facingZ
        );
        clampCamHeightAboveGroundAndWater(returnEndPos, 1.1);
    }

    function finalizeAndCleanup() {
        disposeScrollObject();
        setPlayerAnimationOverride(null);
        clearCameraCinematicOverride();
        if (joystickElem) joystickElem.style.display = '';
        unlockInput('colorChestPuzzle');
        puzzleActive = false;
    }

    if (totalPathDist > 0.18) {
        setPlayerAnimationOverride('robotarmature|robot_running');
    } else {
        setPlayerAnimationOverride('robotarmature|robot_idle');
    }

    setCameraCinematicOverride((delta, cam) => {
        elapsed += delta;

        if (phase === 'approach') {
            if (elapsed < walkDuration) {
                const walkT = Math.min(1, elapsed / walkDuration);
                const sampled = samplePath(easeInOutCubic(walkT));
                player.position.copy(sampled.pos);
                player.rotation.y = sampled.angle;
            } else {
                player.position.copy(targetPlayerPos);
                player.rotation.y = targetPlayerRotY;
                setPlayerAnimationOverride('robotarmature|robot_idle');
            }

            const camT = Math.min(1, elapsed / approachDuration);
            const camEase = easeInOutCubic(camT);
            cam.position.copy(evaluateApproachCamera(camEase));
            const lookPt = new THREE.Vector3().lerpVectors(camStartLook, camCloseLook, camEase);
            cam.lookAt(lookPt);

            if (elapsed >= approachDuration) {
                phase = 'puzzle';
                player.position.copy(targetPlayerPos);
                player.rotation.y = targetPlayerRotY;
                setPlayerAnimationOverride('robotarmature|robot_idle');
                cam.position.copy(camClosePos);
                cam.lookAt(camCloseLook);

                openColorLockModal({
                    onCancel: () => {
                        beginReturnToPlayer(0.52);
                    },
                    onSolved: () => {
                        createRisingDocScroll();
                        phase = 'opening';
                        openElapsed = 0;
                    }
                });
            }
            return;
        }

        if (phase === 'puzzle') {
            player.position.copy(targetPlayerPos);
            player.rotation.y = targetPlayerRotY;
            setPlayerAnimationOverride('robotarmature|robot_idle');
            cam.position.copy(camClosePos);
            cam.lookAt(camCloseLook);
            return;
        }

        if (phase === 'opening') {
            openElapsed += delta;
            const lidT = Math.min(1, openElapsed / 0.9);
            const lidEase = 1 - Math.pow(1 - lidT, 3);

            if (lidPivot) {
                lidPivot.rotation.x = -1.85 * lidEase;
            }
            if (interiorLight) {
                interiorLight.intensity = 2.6 * lidEase;
            }

            if (scrollGroup && openElapsed > 0.24) {
                scrollGroup.visible = true;
                const docT = Math.min(1, (openElapsed - 0.24) / 0.72);
                const docEase = 1 - Math.pow(1 - docT, 3);
                scrollGroup.position.y = chestWorldPos.y + 0.26 * sy + 0.56 * docEase;
                scrollGroup.rotation.y += delta * 0.72;
            }

            const revT = Math.min(1, openElapsed / 0.85);
            const revEase = easeInOutCubic(revT);
            cam.position.lerpVectors(camClosePos, camRevealPos, revEase);
            const lookPt = new THREE.Vector3().lerpVectors(camCloseLook, camRevealLook, revEase);
            cam.lookAt(lookPt);

            if (openElapsed >= 1.15) {
                phase = 'reward';
                showChestRewardOverlay(() => {
                    if (scrollGroup) {
                        flyStartPos = scrollGroup.position.clone();
                        phase = 'docFly';
                        flyElapsed = 0;
                    } else {
                        commitChestRewardState();
                        beginReturnToPlayer(0.75);
                    }
                });
            }
            return;
        }

        if (phase === 'reward') {
            openElapsed += delta;
            if (scrollGroup) {
                scrollGroup.position.y = chestWorldPos.y + 0.26 * sy + 0.56 + Math.sin(openElapsed * 3.5) * 0.018;
                scrollGroup.rotation.y += delta * 0.65;
            }
            cam.position.copy(camRevealPos);
            cam.lookAt(camRevealLook);
            return;
        }

        if (phase === 'docFly') {
            flyElapsed += delta;
            const u = Math.min(1, flyElapsed / 0.95);
            const easedU = easeInOutCubic(u);
            const targetWorldPos = getRegistryButtonWorldPos(cam);

            if (scrollGroup && flyStartPos) {
                const invU = 1 - easedU;
                const apexY = Math.max(flyStartPos.y, targetWorldPos.y) + 0.42;
                const midX = flyStartPos.x * 0.45 + targetWorldPos.x * 0.55;
                const midZ = flyStartPos.z * 0.45 + targetWorldPos.z * 0.55;

                scrollGroup.position.x = invU * invU * flyStartPos.x + 2 * invU * easedU * midX + easedU * easedU * targetWorldPos.x;
                scrollGroup.position.y = invU * invU * flyStartPos.y + 2 * invU * easedU * apexY + easedU * easedU * targetWorldPos.y;
                scrollGroup.position.z = invU * invU * flyStartPos.z + 2 * invU * easedU * midZ + easedU * easedU * targetWorldPos.z;

                const s = THREE.MathUtils.lerp(1.0, 0.14, easedU);
                scrollGroup.scale.setScalar(s);
                scrollGroup.rotation.y += delta * 6.5;
            }

            cam.position.copy(camRevealPos);
            cam.lookAt(camRevealLook);

            if (u >= 1) {
                disposeScrollObject();
                if (interiorLight) {
                    interiorLight.intensity = 0.55;
                }
                commitChestRewardState();
                beginReturnToPlayer(0.75);
            }
            return;
        }

        if (phase === 'return') {
            returnElapsed += delta;
            const t = Math.min(1, returnElapsed / returnDuration);
            const eased = easeInOutCubic(t);

            cam.position.lerpVectors(returnStartPos, returnEndPos, eased);
            clampCamHeightAboveGroundAndWater(cam.position, 0.85);
            const lookPt = new THREE.Vector3().lerpVectors(returnStartLook, returnEndLook, eased);
            cam.lookAt(lookPt);

            if (t >= 1) {
                snapCameraOrbitTo(cam.position, returnEndLook);
                finalizeAndCleanup();
            }
        }
    });
}

function commitChestRewardState() {
    gameState.flags.openedColorChest = true;
    if (!hasInventoryItem('humanEyeSchemeDoc')) {
        addInventoryItem('humanEyeSchemeDoc');
    }
    completeObjective('openColorChest');
    triggerRegistryIntakeEffect();
    updateDiaryContent();
    saveGame();
}

function openColorLockModal({ onCancel, onSolved }) {
    const existing = document.getElementById('colorChestLockOverlay');
    if (existing) existing.remove();

    const logoSrc = resolveVersionedAssetUrl('assets/ui/monteserin_official_logo.png') || './assets/ui/monteserin_official_logo.png';
    const woodTexSrc = resolveVersionedAssetUrl('assets/textures/wood_grain.jpg') || './assets/textures/wood_grain.jpg';

    const slots = [null, null, null];
    let selectedGemId = null;
    let selectedFromSlot = null;
    let attempts = 0;
    let isLockedTransition = false;

    const overlay = document.createElement('div');
    overlay.id = 'colorChestLockOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'colorChestLockTitle');

    overlay.innerHTML = `
        <style>
            #colorChestLockOverlay {
                position: fixed;
                inset: 0;
                z-index: 99990;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 12px;
                background: rgba(5, 3, 1, 0.72);
                font-family: Georgia, "Times New Roman", serif;
                user-select: none;
                -webkit-user-select: none;
                touch-action: none;
                animation: ccLockFadeIn 0.24s ease-out forwards;
            }
            @keyframes ccLockFadeIn {
                from { opacity: 0; transform: translateY(8px); }
                to { opacity: 1; transform: translateY(0); }
            }
            @keyframes ccLockShake {
                0%, 100% { transform: translateX(0); }
                20% { transform: translateX(-8px); }
                40% { transform: translateX(8px); }
                60% { transform: translateX(-5px); }
                80% { transform: translateX(5px); }
            }
            /* Marco exterior grueso de madera tallada y envejecida (sin filo dorado tecnológico) */
            .ccWoodFrameOuter {
                position: relative;
                width: min(566px, 100%);
                max-height: 95vh;
                overflow-y: auto;
                padding: 11px;
                border-radius: 12px;
                background-color: #211207;
                background-image:
                    linear-gradient(150deg, rgba(58, 33, 15, 0.62) 0%, rgba(16, 8, 3, 0.88) 100%),
                    url("${woodTexSrc}");
                background-size: cover;
                background-position: center;
                border: 2px solid #120903;
                box-shadow:
                    0 30px 70px rgba(0, 0, 0, 0.92),
                    inset 0 2px 3px rgba(138, 92, 52, 0.24),
                    inset 0 -3px 6px rgba(0, 0, 0, 0.88);
            }
            .ccWoodFrameOuter.shake {
                animation: ccLockShake 0.36s ease-in-out;
            }
            /* Moldura interior rebajada en madera con veteado suavizado */
            .ccPanel {
                position: relative;
                border-radius: 7px;
                padding: 16px 18px 15px;
                color: #dfcba8;
                background-color: #27160b;
                background-image:
                    radial-gradient(ellipse at 50% 42%, rgba(44, 25, 12, 0.62) 0%, rgba(18, 9, 4, 0.86) 100%),
                    url("${woodTexSrc}");
                background-size: cover;
                background-position: center;
                border: 2px solid #160b04;
                box-shadow:
                    inset 0 0 0 1px rgba(108, 69, 36, 0.24),
                    inset 0 6px 28px rgba(0, 0, 0, 0.84);
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            /* Clavos de hierro forjado mate en las esquinas del marco */
            .ccRivet {
                position: absolute;
                width: 10px;
                height: 10px;
                border-radius: 50%;
                background: radial-gradient(circle at 35% 32%, #4a3a2d 0%, #241a13 62%, #0e0906 100%);
                border: 1px solid #0b0704;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(160, 128, 96, 0.16);
                pointer-events: none;
                z-index: 4;
            }
            .ccRivet.tl { top: 4px; left: 4px; }
            .ccRivet.tr { top: 4px; right: 4px; }
            .ccRivet.bl { bottom: 4px; left: 4px; }
            .ccRivet.br { bottom: 4px; right: 4px; }

            .ccHeader {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 12px;
                padding-bottom: 8px;
                border-bottom: 1.5px solid rgba(12, 6, 2, 0.72);
                box-shadow: 0 1px 0 rgba(138, 94, 52, 0.16);
            }
            .ccTitleWrap {
                min-width: 0;
            }
            .ccTitle {
                margin: 0;
                font-family: Georgia, "Times New Roman", serif;
                font-size: 1.1rem;
                font-weight: 700;
                color: #e4cca4;
                letter-spacing: 0.02em;
                text-shadow: 0 2px 3px rgba(0, 0, 0, 0.92);
            }
            .ccSubtitle {
                margin: 3px 0 0 0;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 0.79rem;
                line-height: 1.32;
                color: #c2a882;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
            }
            .ccCloseBtn {
                width: 32px;
                height: 32px;
                flex-shrink: 0;
                border-radius: 6px;
                border: 1.5px solid #160c05;
                background: linear-gradient(175deg, #432b18 0%, #24150b 100%);
                color: #d6bc93;
                font-family: Georgia, serif;
                font-size: 1rem;
                font-weight: 700;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: inset 0 1px 0 rgba(170, 120, 74, 0.18), 0 3px 6px rgba(0, 0, 0, 0.72);
                transition: filter 0.15s ease;
            }
            .ccCloseBtn:hover {
                filter: brightness(1.18);
            }

            /* Tablero radial de madera suave con taracea clara (marquetería) e incrustación verde central */
            .ccDialBoard {
                position: relative;
                width: min(504px, 100%);
                aspect-ratio: 520 / 286;
                margin: 0 auto;
                border-radius: 8px;
                background-color: #241409;
                background-image:
                    radial-gradient(circle at 50% 60%, rgba(48, 28, 14, 0.68) 0%, rgba(20, 11, 5, 0.86) 100%),
                    url("${woodTexSrc}");
                background-size: cover;
                background-position: center;
                border: 1.5px solid #120803;
                box-shadow:
                    inset 0 5px 18px rgba(0, 0, 0, 0.82),
                    inset 0 0 0 1px rgba(128, 86, 48, 0.2),
                    0 4px 12px rgba(0, 0, 0, 0.55);
                overflow: hidden;
            }
            .ccCarvedSvg {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
                z-index: 1;
            }
            /* Logo de Monteserín como incrustación de gemas verdes en el centro de la madera */
            .ccCarvedLogoWrap {
                position: absolute;
                left: 50%;
                top: 67.5%;
                width: 18.5%;
                aspect-ratio: 1 / 1;
                transform: translate(-50%, -50%);
                pointer-events: none;
                z-index: 2;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .ccGemInlayLogoSvg {
                width: 100%;
                height: 100%;
                display: block;
                filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.85));
            }

            /* Los 3 engastes hexagonales dispuestos en arco alrededor del logo */
            .ccSlotsLayer {
                position: absolute;
                inset: 0;
                z-index: 3;
                pointer-events: none;
            }
            .ccArchSlotNode {
                position: absolute;
                transform: translate(-50%, -50%);
                pointer-events: auto;
                display: flex;
                flex-direction: column;
                align-items: center;
            }
            .ccSlot {
                position: relative;
                width: clamp(72px, 18.5vw, 102px);
                aspect-ratio: 120 / 92;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: transform 0.13s ease, filter 0.15s ease;
            }
            .ccSlot:hover {
                filter: brightness(1.09);
            }
            .ccSlot.dropTarget {
                transform: scale(1.06);
                filter: drop-shadow(0 0 8px rgba(212, 168, 106, 0.65));
            }
            .ccHexSocketSvg {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
            }

            /* Repisa inferior de madera rebajada con veteado suavizado para las 3 gemas disponibles */
            .ccTrayWrap {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 5px;
            }
            .ccTrayTitle {
                font-family: Georgia, "Times New Roman", serif;
                font-size: 0.78rem;
                font-weight: 700;
                color: #c6ab83;
                text-align: center;
                letter-spacing: 0.03em;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
            }
            .ccPedestal {
                position: relative;
                width: min(504px, 100%);
                border-radius: 8px;
                background-color: #1d1007;
                background-image:
                    linear-gradient(180deg, rgba(16, 8, 3, 0.82) 0%, rgba(28, 16, 8, 0.74) 100%),
                    url("${woodTexSrc}");
                background-size: cover;
                background-position: center bottom;
                border: 1.5px solid #120803;
                box-shadow:
                    inset 0 6px 18px rgba(0, 0, 0, 0.86),
                    inset 0 0 0 1px rgba(122, 82, 46, 0.18),
                    0 3px 8px rgba(0, 0, 0, 0.52);
                padding: 10px 14px;
            }
            .ccTrayRow {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 10px;
                justify-items: center;
                align-items: center;
            }
            .ccTriCell {
                position: relative;
                width: clamp(72px, 18.5vw, 102px);
                aspect-ratio: 120 / 92;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            /* Gema hexagonal tallada */
            .ccGemTile {
                width: clamp(72px, 18.5vw, 102px);
                aspect-ratio: 120 / 92;
                padding: 0;
                border: none;
                background: transparent;
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: grab;
                touch-action: none;
                transition: transform 0.14s ease, filter 0.14s ease;
            }
            .ccGemTile:hover {
                transform: translateY(-2px) scale(1.03);
            }
            .ccGemTile.selected {
                transform: translateY(-2px) scale(1.06);
                filter: drop-shadow(0 0 8px rgba(232, 194, 132, 0.85));
            }
            .ccGemSvg {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
            }
            .ccGemText {
                position: relative;
                z-index: 2;
                background: rgba(14, 9, 5, 0.86);
                border: 1px solid rgba(154, 114, 68, 0.55);
                padding: 2px 8px;
                border-radius: 3px;
                color: #efe1ca;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-weight: 800;
                font-size: 0.72rem;
                letter-spacing: 0.08em;
                line-height: 1.2;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.95);
                pointer-events: none;
            }
            .ccDragGhost {
                position: fixed;
                z-index: 99999;
                pointer-events: none;
                transform: translate(-50%, -50%) scale(1.08);
                opacity: 0.96;
            }

            .ccFeedback {
                min-height: 18px;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 0.79rem;
                font-weight: 600;
                color: #cbb592;
                text-align: center;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
            }
            .ccFeedback.error {
                color: #e9a3a3;
            }
            .ccFeedback.success {
                color: #a9e6b8;
            }
            .ccActions {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                gap: 10px;
                flex-wrap: wrap;
                padding-top: 2px;
            }
            .ccBtnSecondary {
                padding: 8px 18px;
                min-height: 38px;
                border-radius: 6px;
                border: 1.5px solid #160c05;
                background: linear-gradient(175deg, #3c2615 0%, #22140a 100%);
                color: #ceb690;
                font-family: Georgia, "Times New Roman", serif;
                font-size: 0.85rem;
                font-weight: 700;
                cursor: pointer;
                box-shadow: inset 0 1px 0 rgba(164, 118, 72, 0.16), 0 3px 8px rgba(0, 0, 0, 0.65);
                transition: filter 0.15s ease;
            }
            .ccBtnSecondary:hover {
                filter: brightness(1.16);
            }
            .ccBtnPrimary {
                padding: 8px 22px;
                min-height: 38px;
                border-radius: 6px;
                border: 1.5px solid #1b0f06;
                background: linear-gradient(175deg, #744c26 0%, #533417 58%, #38210c 100%);
                color: #f0dec0;
                font-family: Georgia, "Times New Roman", serif;
                font-size: 0.88rem;
                font-weight: 700;
                cursor: pointer;
                box-shadow: inset 0 1px 0 rgba(212, 166, 112, 0.25), 0 4px 10px rgba(0, 0, 0, 0.72);
                transition: filter 0.15s ease, transform 0.12s ease, opacity 0.15s ease;
            }
            .ccBtnPrimary:disabled {
                opacity: 0.42;
                cursor: not-allowed;
            }
            .ccBtnPrimary:not(:disabled):hover {
                filter: brightness(1.16);
                transform: translateY(-1px);
            }
            .ccSideCol {
                display: contents;
            }
            @media (max-width: 540px) and (orientation: portrait), (max-width: 540px) and (min-height: 541px) {
                .ccWoodFrameOuter {
                    padding: 8px;
                }
                .ccPanel {
                    padding: 12px 10px;
                    gap: 8px;
                }
                .ccTitle {
                    font-size: 0.96rem;
                }
                .ccSubtitle {
                    font-size: 0.73rem;
                }
                .ccGemText {
                    font-size: 0.62rem;
                    padding: 1px 5px;
                }
                .ccActions {
                    justify-content: stretch;
                }
                .ccActions button {
                    flex: 1;
                }
            }
            /* Diseño en 2 columnas para móvil en horizontal (pantalla completa o con barras) */
            @media (max-height: 540px) and (orientation: landscape) {
                #colorChestLockOverlay {
                    padding: max(6px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
                }
                .ccWoodFrameOuter {
                    width: min(880px, 100%);
                    max-height: calc(100dvh - 12px);
                    overflow: hidden;
                    padding: 7px;
                }
                .ccPanel {
                    display: grid;
                    grid-template-columns: minmax(0, 1.38fr) minmax(220px, 0.92fr);
                    grid-template-rows: auto minmax(0, 1fr);
                    column-gap: 12px;
                    row-gap: 6px;
                    padding: 9px 12px;
                }
                .ccHeader {
                    grid-column: 1 / -1;
                    grid-row: 1;
                    align-items: center;
                    padding-bottom: 5px;
                    gap: 10px;
                }
                .ccTitle {
                    font-size: 0.95rem;
                    line-height: 1.15;
                }
                .ccSubtitle {
                    font-size: 0.71rem;
                    line-height: 1.2;
                    margin-top: 2px;
                }
                .ccCloseBtn {
                    width: 40px;
                    height: 34px;
                    font-size: 0.95rem;
                }
                .ccDialBoard {
                    grid-column: 1;
                    grid-row: 2;
                    align-self: center;
                    width: min(100%, calc((100dvh - 102px) * 520 / 286));
                    height: auto;
                    margin: 0 auto;
                }
                .ccSlot {
                    width: clamp(56px, 16.5dvh, 92px);
                }
                .ccSlot .ccGemTile {
                    width: 100%;
                    height: 100%;
                }
                .ccSideCol {
                    grid-column: 2;
                    grid-row: 2;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    align-items: stretch;
                    gap: 6px;
                    min-height: 0;
                }
                .ccTrayWrap {
                    gap: 4px;
                }
                .ccTrayTitle {
                    font-size: 0.72rem;
                }
                .ccPedestal {
                    width: 100%;
                    padding: 8px 6px;
                }
                .ccTrayRow {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: center;
                    gap: 6px;
                }
                .ccTriCell,
                .ccPedestal .ccGemTile {
                    width: clamp(54px, 15.5dvh, 84px);
                }
                .ccGemText {
                    font-size: 0.6rem;
                    padding: 1px 5px;
                    letter-spacing: 0.04em;
                }
                .ccFeedback {
                    min-height: 16px;
                    font-size: 0.72rem;
                    line-height: 1.25;
                }
                .ccActions {
                    justify-content: stretch;
                    gap: 6px;
                    padding-top: 0;
                    flex-wrap: nowrap;
                }
                .ccActions button {
                    flex: 1;
                    min-height: 40px;
                    padding: 6px 10px;
                    font-size: 0.8rem;
                    white-space: nowrap;
                }
            }
            @media (max-height: 365px) and (orientation: landscape) {
                .ccSubtitle {
                    display: none;
                }
                .ccDialBoard {
                    width: min(100%, calc((100dvh - 82px) * 520 / 286));
                }
            }
        </style>
        <div class="ccWoodFrameOuter" id="ccPanel">
            <span class="ccRivet tl" aria-hidden="true"></span>
            <span class="ccRivet tr" aria-hidden="true"></span>
            <span class="ccRivet bl" aria-hidden="true"></span>
            <span class="ccRivet br" aria-hidden="true"></span>

            <div class="ccPanel">
                <div class="ccHeader">
                    <div class="ccTitleWrap">
                        <h3 class="ccTitle" id="colorChestLockTitle">Cerradura de Temperaturas de Color</h3>
                        <p class="ccSubtitle">Encaja las tres gemas alrededor del emblema siguiendo la guía desde el copo frío hasta el sol cálido.</p>
                    </div>
                    <button type="button" class="ccCloseBtn" id="ccCloseBtn" aria-label="Cerrar cerradura" title="Cerrar (Esc)">✕</button>
                </div>

                <div class="ccDialBoard" id="ccDialBoard">
                    <!-- Guía curva e iconos de copo/sol como incrustaciones nítidas de madera clara (cero pistas de color) -->
                    <svg class="ccCarvedSvg" viewBox="0 0 520 286" preserveAspectRatio="none" aria-hidden="true">
                        <!-- Rebaje oscuro de encaje en la madera para el arco Copo -> I -> II -> III -> Sol -->
                        <path d="M 54 218 A 206 162 0 0 1 466 218"
                              fill="none"
                              stroke="rgba(10, 5, 2, 0.92)"
                              stroke-width="6.5"
                              stroke-linecap="round" />
                        <!-- Filete continuo incrustado de madera clara (marquetería) -->
                        <path d="M 54 218 A 206 162 0 0 1 466 218"
                              fill="none"
                              stroke="#cfa972"
                              stroke-opacity="0.88"
                              stroke-width="2.4"
                              stroke-linecap="round" />

                        <!-- Medallón circular de marquetería alrededor del emblema de Monteserín -->
                        <circle cx="260" cy="193" r="57" fill="rgba(12, 6, 2, 0.45)" stroke="rgba(8, 4, 1, 0.9)" stroke-width="3.2" />
                        <circle cx="260" cy="193" r="56" fill="none" stroke="#c8a16b" stroke-opacity="0.72" stroke-width="1.6" />
                        <circle cx="260" cy="193" r="50" fill="none" stroke="#cfa972" stroke-opacity="0.48" stroke-width="1.1" stroke-dasharray="5 4" />

                        <!-- Flechas direccionales en madera clara sobre el arco (Copo -> I -> II -> III -> Sol) -->
                        <g fill="none" stroke="rgba(10, 5, 2, 0.95)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M 73 160 L 82 153 L 83 164" />
                            <path d="M 181 71 L 191 71 L 185 79" />
                            <path d="M 332 71 L 341 75 L 332 80" />
                            <path d="M 437 154 L 444 162 L 433 161" />
                        </g>
                        <g fill="none" stroke="#e6ca99" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M 73 160 L 82 153 L 83 164" />
                            <path d="M 181 71 L 191 71 L 185 79" />
                            <path d="M 332 71 L 341 75 L 332 80" />
                            <path d="M 437 154 L 444 162 L 433 161" />
                        </g>

                        <!-- Copo de nieve como incrustación de madera clara (extremo Más frío, sin tintes azules) -->
                        <g transform="translate(54, 218)">
                            <circle cx="0" cy="0" r="24" fill="rgba(16, 9, 4, 0.84)" stroke="#120803" stroke-width="2.6" />
                            <circle cx="0" cy="0" r="23.5" fill="none" stroke="#cfa972" stroke-opacity="0.82" stroke-width="1.5" />
                            <!-- Junta oscura de incrustación -->
                            <g stroke="#0e0602" stroke-width="4" stroke-linecap="round">
                                <line x1="0" y1="-15" x2="0" y2="15" />
                                <line x1="-13" y1="-7.5" x2="13" y2="7.5" />
                                <line x1="-13" y1="7.5" x2="13" y2="-7.5" />
                                <path d="M -4 -11 L 0 -7 L 4 -11 M -4 11 L 0 7 L 4 11" fill="none" />
                                <path d="M -11 -2 L -6 -3.5 L -7 -8.5 M 11 2 L 6 3.5 L 7 8.5" fill="none" />
                                <path d="M -7 8.5 L -6 3.5 L -11 2 M 7 -8.5 L 6 -3.5 L 11 -2" fill="none" />
                            </g>
                            <!-- Madera clara (boj/arce) -->
                            <g stroke="#ead0a2" stroke-width="2.3" stroke-linecap="round">
                                <line x1="0" y1="-15" x2="0" y2="15" />
                                <line x1="-13" y1="-7.5" x2="13" y2="7.5" />
                                <line x1="-13" y1="7.5" x2="13" y2="-7.5" />
                                <path d="M -4 -11 L 0 -7 L 4 -11 M -4 11 L 0 7 L 4 11" fill="none" />
                                <path d="M -11 -2 L -6 -3.5 L -7 -8.5 M 11 2 L 6 3.5 L 7 8.5" fill="none" />
                                <path d="M -7 8.5 L -6 3.5 L -11 2 M 7 -8.5 L 6 -3.5 L 11 -2" fill="none" />
                            </g>
                            <text x="0" y="38" text-anchor="middle" fill="#0d0602" stroke="#0d0602" stroke-width="3" paint-order="stroke" font-family="Georgia, serif" font-size="10.8" font-weight="700" letter-spacing="0.8">MÁS FRÍO</text>
                            <text x="0" y="38" text-anchor="middle" fill="#ead0a2" font-family="Georgia, serif" font-size="10.8" font-weight="700" letter-spacing="0.8">MÁS FRÍO</text>
                        </g>

                        <!-- Sol como incrustación de madera clara (extremo Más cálido, sin tintes amarillos) -->
                        <g transform="translate(466, 218)">
                            <circle cx="0" cy="0" r="24" fill="rgba(16, 9, 4, 0.84)" stroke="#120803" stroke-width="2.6" />
                            <circle cx="0" cy="0" r="23.5" fill="none" stroke="#cfa972" stroke-opacity="0.82" stroke-width="1.5" />
                            <!-- Junta oscura de incrustación -->
                            <g stroke="#0e0602" stroke-width="4" stroke-linecap="round">
                                <circle cx="0" cy="0" r="6.8" fill="#0e0602" />
                                <line x1="0" y1="-15.5" x2="0" y2="-10.5" />
                                <line x1="0" y1="10.5" x2="0" y2="15.5" />
                                <line x1="-15.5" y1="0" x2="-10.5" y2="0" />
                                <line x1="10.5" y1="0" x2="15.5" y2="0" />
                                <line x1="-11" y1="-11" x2="-7.5" y2="-7.5" />
                                <line x1="7.5" y1="7.5" x2="11" y2="11" />
                                <line x1="-11" y1="11" x2="-7.5" y2="7.5" />
                                <line x1="7.5" y1="-7.5" x2="11" y2="-11" />
                            </g>
                            <!-- Madera clara (boj/arce) -->
                            <g stroke="#ead0a2" stroke-width="2.3" stroke-linecap="round">
                                <circle cx="0" cy="0" r="6.8" fill="#ead0a2" />
                                <line x1="0" y1="-15.5" x2="0" y2="-10.5" />
                                <line x1="0" y1="10.5" x2="0" y2="15.5" />
                                <line x1="-15.5" y1="0" x2="-10.5" y2="0" />
                                <line x1="10.5" y1="0" x2="15.5" y2="0" />
                                <line x1="-11" y1="-11" x2="-7.5" y2="-7.5" />
                                <line x1="7.5" y1="7.5" x2="11" y2="11" />
                                <line x1="-11" y1="11" x2="-7.5" y2="7.5" />
                                <line x1="7.5" y1="-7.5" x2="11" y2="-11" />
                            </g>
                            <text x="0" y="38" text-anchor="middle" fill="#0d0602" stroke="#0d0602" stroke-width="3" paint-order="stroke" font-family="Georgia, serif" font-size="10.8" font-weight="700" letter-spacing="0.8">MÁS CÁLIDO</text>
                            <text x="0" y="38" text-anchor="middle" fill="#ead0a2" font-family="Georgia, serif" font-size="10.8" font-weight="700" letter-spacing="0.8">MÁS CÁLIDO</text>
                        </g>

                        <!-- Numeración romana en incrustación de madera clara junto al arco -->
                        <text x="170" y="152" text-anchor="middle" fill="#0d0602" stroke="#0d0602" stroke-width="3" paint-order="stroke" font-family="Georgia, serif" font-size="11.5" font-weight="700">I</text>
                        <text x="170" y="152" text-anchor="middle" fill="#e4c796" font-family="Georgia, serif" font-size="11.5" font-weight="700">I</text>
                        <text x="260" y="113" text-anchor="middle" fill="#0d0602" stroke="#0d0602" stroke-width="3" paint-order="stroke" font-family="Georgia, serif" font-size="11.5" font-weight="700">II</text>
                        <text x="260" y="113" text-anchor="middle" fill="#e4c796" font-family="Georgia, serif" font-size="11.5" font-weight="700">II</text>
                        <text x="350" y="152" text-anchor="middle" fill="#0d0602" stroke="#0d0602" stroke-width="3" paint-order="stroke" font-family="Georgia, serif" font-size="11.5" font-weight="700">III</text>
                        <text x="350" y="152" text-anchor="middle" fill="#e4c796" font-family="Georgia, serif" font-size="11.5" font-weight="700">III</text>
                    </svg>

                    <!-- Emblema original de Monteserín como incrustación de gemas verde esmeralda en la madera -->
                    <div class="ccCarvedLogoWrap" aria-hidden="true">
                        <svg class="ccGemInlayLogoSvg" viewBox="25 18 181 189" xmlns="http://www.w3.org/2000/svg">
                            <defs>
                                <filter id="ccEmeraldInlayFilter" x="-15%" y="-15%" width="130%" height="130%">
                                    <!-- Rebaje oscuro en la madera siguiendo exactamente el contorno de la filigrana original -->
                                    <feMorphology in="SourceAlpha" operator="dilate" radius="2.4" result="grooveAlpha" />
                                    <feFlood flood-color="#090401" flood-opacity="0.96" result="grooveColor" />
                                    <feComposite in="grooveColor" in2="grooveAlpha" operator="in" result="woodSocket" />

                                    <!-- Realce vítreo/esmeralda sobre el relieve de la filigrana -->
                                    <feGaussianBlur in="SourceAlpha" stdDeviation="1.9" result="bumpMap" />
                                    <feSpecularLighting in="bumpMap" surfaceScale="4.4" specularConstant="1.05" specularExponent="20" lighting-color="#d8ffea" result="specRaw">
                                        <feDistantLight azimuth="225" elevation="52" />
                                    </feSpecularLighting>
                                    <feComposite in="specRaw" in2="SourceAlpha" operator="in" result="specClipped" />

                                    <!-- Enriquecimiento tonal verde esmeralda fiel al original -->
                                    <feColorMatrix in="SourceGraphic" type="matrix"
                                        values="0.92 0    0    0 0
                                                0    1.28 0    0 0.03
                                                0    0.08 0.92 0 0
                                                0    0    0    1 0"
                                        result="richEmerald" />
                                    <feBlend in="richEmerald" in2="specClipped" mode="screen" result="facetedGem" />

                                    <feMerge>
                                        <feMergeNode in="woodSocket" />
                                        <feMergeNode in="facetedGem" />
                                    </feMerge>
                                </filter>
                            </defs>
                            <image id="ccMonteserinLogoImg" href="${logoSrc}" x="0" y="0" width="225" height="225" preserveAspectRatio="xMidYMid meet" filter="url(#ccEmeraldInlayFilter)" />
                        </svg>
                    </div>

                    <!-- Huecos hexagonales posicionados sobre el arco rodeando el logo -->
                    <div class="ccSlotsLayer" id="ccSlotsGrid"></div>
                </div>

                <div class="ccSideCol">
                    <div class="ccTrayWrap">
                        <div class="ccTrayTitle">Gemas disponibles</div>
                        <div class="ccPedestal" id="ccPedestal">
                            <div class="ccTrayRow" id="ccTray"></div>
                        </div>
                    </div>

                    <div class="ccFeedback" id="ccFeedback" aria-live="polite"></div>

                    <div class="ccActions">
                        <button type="button" class="ccBtnSecondary" id="ccResetBtn">Reiniciar</button>
                        <button type="button" class="ccBtnPrimary" id="ccSubmitBtn" disabled>Abrir baúl</button>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const panelEl = overlay.querySelector('#ccPanel');
    const slotsGridEl = overlay.querySelector('#ccSlotsGrid');
    const trayEl = overlay.querySelector('#ccTray');
    const pedestalEl = overlay.querySelector('#ccPedestal');
    const feedbackEl = overlay.querySelector('#ccFeedback');
    const resetBtn = overlay.querySelector('#ccResetBtn');
    const submitBtn = overlay.querySelector('#ccSubmitBtn');
    const closeBtn = overlay.querySelector('#ccCloseBtn');

    let dragState = null;

    function clearFeedback() {
        if (!feedbackEl) return;
        feedbackEl.textContent = '';
        feedbackEl.className = 'ccFeedback';
    }

    function setFeedback(text, tone = '') {
        if (!feedbackEl) return;
        feedbackEl.textContent = text;
        feedbackEl.className = `ccFeedback ${tone}`.trim();
    }

    function findGemSlotIndex(gemId) {
        return slots.indexOf(gemId);
    }

    function placeGemInSlot(gemId, targetSlotIdx) {
        if (isLockedTransition || targetSlotIdx < 0 || targetSlotIdx > 2) return;
        const sourceSlotIdx = findGemSlotIndex(gemId);
        const displacedGemId = slots[targetSlotIdx];

        if (sourceSlotIdx === targetSlotIdx) {
            selectedGemId = null;
            selectedFromSlot = null;
            renderBoard();
            return;
        }

        if (sourceSlotIdx !== -1) {
            slots[sourceSlotIdx] = displacedGemId || null;
        }
        slots[targetSlotIdx] = gemId;

        selectedGemId = null;
        selectedFromSlot = null;
        clearFeedback();
        playTilePlaceSFX();
        renderBoard();
    }

    function returnGemToTray(gemId) {
        if (isLockedTransition) return;
        const idx = findGemSlotIndex(gemId);
        if (idx !== -1) {
            slots[idx] = null;
            selectedGemId = null;
            selectedFromSlot = null;
            clearFeedback();
            playTilePlaceSFX();
            renderBoard();
        }
    }

    function createGemElement(gem, locationSlotIdx) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'ccGemTile';
        el.setAttribute('data-tile-id', gem.id);
        el.setAttribute('aria-label', `Gema hexagonal ${gem.label}`);
        el.style.filter = `drop-shadow(0 5px 10px ${gem.glow})`;

        if (selectedGemId === gem.id) {
            el.classList.add('selected');
            el.setAttribute('aria-pressed', 'true');
        } else {
            el.setAttribute('aria-pressed', 'false');
        }

        el.innerHTML = `
            ${buildHexGemSvg(gem)}
            <span class="ccGemText">${gem.label}</span>
        `;

        el.addEventListener('pointerdown', (e) => {
            if (isLockedTransition || e.button > 0) return;
            e.preventDefault();
            e.stopPropagation();

            const rect = el.getBoundingClientRect();
            dragState = {
                gemId: gem.id,
                fromSlotIdx: locationSlotIdx,
                startX: e.clientX,
                startY: e.clientY,
                width: rect.width,
                height: rect.height,
                isDragging: false,
                ghostEl: null
            };
        });

        el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isLockedTransition) return;
            if (dragState && dragState.wasDragged) return;

            if (selectedGemId === gem.id) {
                if (locationSlotIdx !== null) {
                    returnGemToTray(gem.id);
                } else {
                    selectedGemId = null;
                    selectedFromSlot = null;
                    renderBoard();
                }
                return;
            }

            if (selectedGemId && locationSlotIdx !== null) {
                placeGemInSlot(selectedGemId, locationSlotIdx);
                return;
            }

            selectedGemId = gem.id;
            selectedFromSlot = locationSlotIdx;
            renderBoard();
        });

        return el;
    }

    const ROMAN_SLOTS = ['I', 'II', 'III'];
    // Coordenadas exactas sobre la elipse (cx=260, cy=218, rx=206, ry=162) del viewBox 520x286
    const ARCH_SLOT_POSITIONS = [
        { left: '21.9%', top: '36.4%' }, // I (114, 104)
        { left: '50%', top: '19.6%' },   // II (260, 56)
        { left: '78.1%', top: '36.4%' }  // III (406, 104)
    ];

    function renderBoard() {
        if (!slotsGridEl || !trayEl) return;

        slotsGridEl.innerHTML = '';
        for (let i = 0; i < 3; i++) {
            const node = document.createElement('div');
            node.className = 'ccArchSlotNode';
            node.style.left = ARCH_SLOT_POSITIONS[i].left;
            node.style.top = ARCH_SLOT_POSITIONS[i].top;

            const slotEl = document.createElement('div');
            slotEl.className = `ccSlot ${slots[i] ? 'occupied' : ''}`;
            slotEl.setAttribute('data-slot-idx', String(i));
            slotEl.setAttribute('role', 'button');
            slotEl.setAttribute('tabindex', '0');
            slotEl.setAttribute(
                'aria-label',
                `Engaste hexagonal ${ROMAN_SLOTS[i]}${i === 0 ? ' (extremo frío)' : i === 2 ? ' (extremo cálido)' : ''}`
            );

            if (slots[i]) {
                const gem = getGemById(slots[i]);
                if (gem) {
                    slotEl.appendChild(createGemElement(gem, i));
                }
            } else {
                slotEl.innerHTML = buildHexSocketSvg(selectedGemId ? 'Encajar' : 'Vacío');
            }

            slotEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (isLockedTransition) return;
                if (selectedGemId) {
                    placeGemInSlot(selectedGemId, i);
                }
            });

            slotEl.addEventListener('keydown', (e) => {
                if ((e.key === 'Enter' || e.key === ' ') && selectedGemId) {
                    e.preventDefault();
                    placeGemInSlot(selectedGemId, i);
                }
            });

            node.appendChild(slotEl);
            slotsGridEl.appendChild(node);
        }

        trayEl.innerHTML = '';
        COLOR_GEMS.forEach((gem) => {
            const cell = document.createElement('div');
            cell.className = 'ccTriCell';

            const placedAt = findGemSlotIndex(gem.id);
            if (placedAt === -1) {
                cell.appendChild(createGemElement(gem, null));
            } else {
                cell.innerHTML = buildHexSocketSvg(`En ${ROMAN_SLOTS[placedAt]}`);
            }
            trayEl.appendChild(cell);
        });

        const allFilled = slots.every((s) => s !== null);
        if (submitBtn) {
            submitBtn.disabled = !allFilled || isLockedTransition;
        }
    }

    function clearDropHighlights() {
        overlay.querySelectorAll('.ccSlot.dropTarget').forEach((el) => {
            el.classList.remove('dropTarget');
        });
    }

    function findSlotAtPoint(clientX, clientY) {
        const slotEls = overlay.querySelectorAll('.ccSlot');
        for (let i = 0; i < slotEls.length; i++) {
            const rect = slotEls[i].getBoundingClientRect();
            if (
                clientX >= rect.left - 8 &&
                clientX <= rect.right + 8 &&
                clientY >= rect.top - 8 &&
                clientY <= rect.bottom + 8
            ) {
                return Number(slotEls[i].getAttribute('data-slot-idx'));
            }
        }
        return -1;
    }

    function handleGlobalPointerMove(e) {
        if (!dragState || isLockedTransition) return;
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        if (!dragState.isDragging && Math.hypot(dx, dy) > 6) {
            dragState.isDragging = true;
            const gem = getGemById(dragState.gemId);
            if (gem) {
                const ghost = document.createElement('div');
                ghost.className = 'ccGemTile ccDragGhost';
                ghost.style.width = `${dragState.width}px`;
                ghost.style.height = `${dragState.height}px`;
                ghost.style.filter = `drop-shadow(0 12px 22px ${gem.glow})`;
                ghost.innerHTML = `
                    ${buildHexGemSvg(gem)}
                    <span class="ccGemText">${gem.label}</span>
                `;
                document.body.appendChild(ghost);
                dragState.ghostEl = ghost;
            }
        }

        if (dragState.isDragging && dragState.ghostEl) {
            dragState.ghostEl.style.left = `${e.clientX}px`;
            dragState.ghostEl.style.top = `${e.clientY}px`;
            clearDropHighlights();
            const hoverSlot = findSlotAtPoint(e.clientX, e.clientY);
            if (hoverSlot !== -1) {
                const slotEl = overlay.querySelector(`.ccSlot[data-slot-idx="${hoverSlot}"]`);
                if (slotEl) slotEl.classList.add('dropTarget');
            }
        }
    }

    function handleGlobalPointerUp(e) {
        if (!dragState) return;
        const currentDrag = dragState;
        clearDropHighlights();

        if (currentDrag.ghostEl && currentDrag.ghostEl.parentNode) {
            currentDrag.ghostEl.remove();
        }

        if (currentDrag.isDragging) {
            const targetSlot = findSlotAtPoint(e.clientX, e.clientY);
            if (targetSlot !== -1) {
                placeGemInSlot(currentDrag.gemId, targetSlot);
            } else if (currentDrag.fromSlotIdx !== null) {
                const pedRect = pedestalEl ? pedestalEl.getBoundingClientRect() : null;
                const droppedInTray = Boolean(
                    pedRect &&
                    e.clientX >= pedRect.left - 14 &&
                    e.clientX <= pedRect.right + 14 &&
                    e.clientY >= pedRect.top - 14 &&
                    e.clientY <= pedRect.bottom + 14
                );
                if (droppedInTray) {
                    returnGemToTray(currentDrag.gemId);
                }
            }
            dragState = { wasDragged: true };
            setTimeout(() => {
                if (dragState && dragState.wasDragged) dragState = null;
            }, 60);
        } else {
            dragState = null;
        }
    }

    function cleanupModal() {
        window.removeEventListener('pointermove', handleGlobalPointerMove);
        window.removeEventListener('pointerup', handleGlobalPointerUp);
        window.removeEventListener('pointercancel', handleGlobalPointerUp);
        window.removeEventListener('keydown', handleKeyDown, true);
        if (dragState?.ghostEl && dragState.ghostEl.parentNode) {
            dragState.ghostEl.remove();
        }
        dragState = null;
        if (overlay.parentNode) {
            overlay.remove();
        }
    }

    function handleKeyDown(e) {
        if (e.key === 'Escape' || e.key === 'Esc') {
            e.preventDefault();
            e.stopPropagation();
            if (isLockedTransition) return;
            cleanupModal();
            if (typeof onCancel === 'function') onCancel();
        }
    }

    window.addEventListener('pointermove', handleGlobalPointerMove);
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerUp);
    window.addEventListener('keydown', handleKeyDown, true);

    if (pedestalEl) {
        pedestalEl.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isLockedTransition) return;
            if (selectedGemId && selectedFromSlot !== null) {
                returnGemToTray(selectedGemId);
            }
        });
    }

    if (resetBtn) {
        resetBtn.onclick = () => {
            if (isLockedTransition) return;
            slots[0] = null;
            slots[1] = null;
            slots[2] = null;
            selectedGemId = null;
            selectedFromSlot = null;
            clearFeedback();
            playTilePlaceSFX();
            renderBoard();
        };
    }

    if (closeBtn) {
        closeBtn.onclick = () => {
            if (isLockedTransition) return;
            cleanupModal();
            if (typeof onCancel === 'function') onCancel();
        };
    }

    if (submitBtn) {
        submitBtn.onclick = () => {
            if (isLockedTransition) return;
            if (!slots.every((s) => s !== null)) return;

            const isCorrect =
                slots[0] === CORRECT_ORDER[0] &&
                slots[1] === CORRECT_ORDER[1] &&
                slots[2] === CORRECT_ORDER[2];

            if (isCorrect) {
                isLockedTransition = true;
                setFeedback('¡Mecanismo desbloqueado!', 'success');
                if (submitBtn) submitBtn.disabled = true;
                playChestUnlockSFX();
                setTimeout(() => {
                    cleanupModal();
                    if (typeof onSolved === 'function') onSolved();
                }, 420);
            } else {
                attempts++;
                playWrongComboSFX();
                if (panelEl) {
                    panelEl.classList.remove('shake');
                    void panelEl.offsetWidth;
                    panelEl.classList.add('shake');
                }
                if (attempts >= 2) {
                    setFeedback('Orden incorrecto. Pista: sigue el surco desde el copo más frío hasta el sol más cálido.', 'error');
                } else {
                    setFeedback('La cerradura no cede con ese orden. Revisa la temperatura de cada color.', 'error');
                }
            }
        };
    }

    renderBoard();
}

function showChestRewardOverlay(onCollect) {
    const existing = document.getElementById('colorChestRewardModal');
    if (existing) existing.remove();

    const isMobile = isMobileDevice();
    const continueLabel = isMobile ? 'Toca para continuar' : 'Continuar (E)';
    const thumbUrl = resolveVersionedAssetUrl('assets/docs/miopia.jpg') || './assets/docs/miopia.jpg';

    const overlay = document.createElement('div');
    overlay.id = 'colorChestRewardModal';
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'flex-end';
    overlay.style.justifyContent = 'center';
    overlay.style.paddingBottom = isMobile ? '24px' : '50px';
    overlay.style.zIndex = '99999';
    overlay.style.pointerEvents = 'auto';

    overlay.innerHTML = `
        <style>
            @keyframes ccRewardFadeIn {
                from { opacity: 0; transform: translateY(18px); }
                to { opacity: 1; transform: translateY(0); }
            }
            .ccRewardCard {
                background: linear-gradient(145deg, rgba(26, 21, 16, 0.96), rgba(16, 12, 8, 0.98));
                border: 2px solid rgba(230, 185, 95, 0.72);
                border-radius: 18px;
                padding: 20px 26px;
                max-width: 540px;
                width: 90%;
                box-shadow: 0 16px 48px rgba(0, 0, 0, 0.8), 0 0 24px rgba(212, 163, 89, 0.28);
                display: flex;
                align-items: center;
                gap: 18px;
                color: #f7ede2;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                backdrop-filter: blur(8px);
                cursor: pointer;
                user-select: none;
                -webkit-tap-highlight-color: transparent;
                animation: ccRewardFadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .ccRewardThumb {
                width: 72px;
                height: 56px;
                border-radius: 10px;
                overflow: hidden;
                border: 1px solid rgba(230, 185, 95, 0.55);
                background: #ffffff;
                flex-shrink: 0;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .ccRewardThumb img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }
            .ccRewardBody {
                flex: 1;
            }
            .ccRewardKicker {
                font-size: 11px;
                font-weight: 700;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                color: #ffca28;
                margin-bottom: 4px;
            }
            .ccRewardTitle {
                font-size: 18px;
                font-weight: 800;
                color: #ffffff;
                margin: 0 0 6px 0;
            }
            .ccRewardDesc {
                font-size: 12.5px;
                line-height: 1.4;
                color: #c7b89d;
                margin: 0;
            }
            .ccRewardBtn {
                margin-top: 10px;
                background: linear-gradient(135deg, #d4a359 0%, #a4732b 100%);
                color: #1a1205;
                font-weight: 700;
                font-size: 13px;
                padding: 8px 20px;
                border: none;
                border-radius: 8px;
                cursor: pointer;
            }
            .ccRewardBtn:hover {
                filter: brightness(1.12);
            }
            @media (max-width: 600px) {
                .ccRewardCard {
                    padding: 16px 18px;
                    gap: 14px;
                    width: 94%;
                }
                .ccRewardThumb {
                    width: 60px;
                    height: 48px;
                }
                .ccRewardTitle {
                    font-size: 16px;
                }
            }
        </style>
        <div class="ccRewardCard" id="ccRewardCard">
            <div class="ccRewardThumb">
                <img src="${thumbUrl}" alt="Comprensión del ojo miope">
            </div>
            <div class="ccRewardBody">
                <div class="ccRewardKicker">Documento Obtenido</div>
                <h3 class="ccRewardTitle">Comprensión del ojo miope</h3>
                <p class="ccRewardDesc">
                    Has desbloqueado la cerradura de temperaturas de color. Pulsa Continuar para guardarlo en tu Inventario y Registro y llevárselo a Telerín.
                </p>
                <button type="button" class="ccRewardBtn" id="ccRewardConfirmBtn">${continueLabel}</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    let closed = false;
    function confirmCollect() {
        if (closed) return;
        closed = true;
        playChestDocCollectedFanfareSFX();
        window.removeEventListener('keydown', handleKey, true);
        if (overlay.parentNode) {
            overlay.remove();
        }
        if (typeof onCollect === 'function') {
            onCollect();
        }
    }

    function handleKey(e) {
        if (e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            confirmCollect();
        }
    }

    window.addEventListener('keydown', handleKey, true);
    const btn = overlay.querySelector('#ccRewardConfirmBtn');
    const card = overlay.querySelector('#ccRewardCard');
    if (btn) {
        btn.onclick = (e) => { e.stopPropagation(); confirmCollect(); };
        btn.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); confirmCollect(); });
    }
    if (card) {
        card.onclick = confirmCollect;
        card.addEventListener('touchend', (e) => { e.preventDefault(); confirmCollect(); });
    }
    overlay.addEventListener('click', (e) => { if (e.target === overlay) confirmCollect(); });
}

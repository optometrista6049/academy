import * as THREE from 'three';
import { SkeletonUtils } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { scene } from '../../core/scene.js';
import { getHeightAt } from '../../terrain/terrainHeight.js';
import { isWaterCollision } from '../collisions.js';
import { getNearbyCollidables } from '../../systems/chunkSystem.js';
import { registerWorldObject } from '../../systems/visibilitySystem.js';
import { runtimeState } from '../../state/runtimeState.js';
import { loadCustomGlbAsset } from '../../systems/customGlbLoader.js';
import { getTeleronNPC } from '../npc/teleronNPC.js';

// ======================================================
// PRADERA OCCIDENTAL AMPLIADA (HASTA FALDA DE MONTAÑAS OESTE)
// ======================================================
export const SHEEP_PASTURE_BOUNDS = {
    xMin: -222,
    xMax: -154,
    zMin: -64,
    zMax: 2,
    centerX: -188.0,
    centerZ: -31.0,
    halfX: 34.0,
    halfZ: 33.0,
    cornerRadius: 12.0,
    fleeMargin: 4.5
};

const SHEEP_COUNT = 7;
const SHEEP_MIN_SEPARATION = 1.08;
const SHEEP_LOOKAHEAD_DIST = 3.6;

const HERB_MODEL_URL = 'assets/models/custom/Manojo_Hierbas.glb';
export const MAX_ACTIVE_HERB_BAITS = 1;
export const HERB_ATTRACT_RADIUS = 16.0;
export const HERB_EAT_RADIUS = 0.96;
export const HERB_EAT_DURATION = 9.5;
export const HERB_UNCLAIMED_EXPIRE_SEC = 20.0;
export const SHEEP_SHEAR_COOLDOWN_SEC = 50.0;

// 22 puntos ancla repartidos por toda la pradera ampliada y pie de montaña oeste
const BASE_WAYPOINT_OFFSETS = [
    [-27.5, -21.0], [-28.5, -9.0],  [-28.0, 4.5],  [-26.5, 17.5], [-23.0, 26.0],
    [-14.5, -26.5], [-14.0, -13.0], [-11.5, -0.5], [-13.5, 13.0], [-11.0, 25.5],
    [1.0, -26.0],   [2.5, -13.5],   [-0.5, 1.5],   [3.0, 14.5],   [1.5, 26.5],
    [15.5, -24.5],  [16.5, -10.5],  [14.0, 3.0],   [16.0, 16.5],
    [26.5, -16.0],  [27.5, -2.5],   [25.5, 11.5]
];

// Posiciones iniciales bien separadas incluyendo el pie de las montañas occidentales
const INITIAL_SPAWN_OFFSETS = [
    [-24.0, -14.0],
    [-22.5, 12.0],
    [-8.0, -20.0],
    [-4.5, 1.5],
    [10.5, -15.0],
    [18.0, 2.0],
    [7.0, 19.5]
];

const sheepFlock = [];
const herbBaits = [];
let nextHerbBaitSeq = 1;
let herbTemplatePromise = null;
let flockInitialized = false;
let pastureWaypoints = [];

const _tmpAxisX = new THREE.Vector3(1, 0, 0);
const _tmpAxisZ = new THREE.Vector3(0, 0, 1);
const _tmpQuat = new THREE.Quaternion();
const _tmpVec = new THREE.Vector3();

function seededRand(seedObj) {
    seedObj.value = (seedObj.value * 16807) % 2147483647;
    return (seedObj.value - 1) / 2147483646;
}

function normalizeAngle(rad) {
    let a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

function lerpAngle(current, target, alpha) {
    const diff = normalizeAngle(target - current);
    return normalizeAngle(current + diff * alpha);
}

/**
 * Distancia firmada al perímetro redondeado de la pradera (< 0 = dentro, > 0 = fuera).
 */
function getPastureSignedDistance(x, z, shrink = 0) {
    const b = SHEEP_PASTURE_BOUNDS;
    const r = Math.max(2.0, b.cornerRadius - shrink);
    const ix = Math.max(4.0, b.halfX - shrink - r);
    const iz = Math.max(4.0, b.halfZ - shrink - r);

    const dx = Math.abs(x - b.centerX) - ix;
    const dz = Math.abs(z - b.centerZ) - iz;

    const outX = Math.max(dx, 0);
    const outZ = Math.max(dz, 0);
    const outsideDist = Math.hypot(outX, outZ);
    const insideDist = Math.min(Math.max(dx, dz), 0);
    return outsideDist + insideDist - r;
}

/**
 * Comprueba si (x, z) choca con agua, límite del mapa, zona de Telerón o algún árbol/roca/NPC cercano.
 */
function isPointBlockedForSheep(x, z, extraRadius = 0.75) {
    if (x < -227.0) return true;
    if (isWaterCollision(x, z)) return true;

    const teleron = getTeleronNPC();
    if (teleron && teleron.position && teleron.visible !== false) {
        const minTeleronDist = 5.2 + extraRadius;
        const tdx = x - teleron.position.x;
        const tdz = z - teleron.position.z;
        if (tdx * tdx + tdz * tdz < minTeleronDist * minTeleronDist) {
            return true;
        }
    }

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
            if (ex * ex + ez * ez < extraRadius * extraRadius) {
                return true;
            }
            continue;
        }

        const r = (typeof o.userData?.radius === 'number' ? o.userData.radius : 1.0) + extraRadius;
        const dx = x - ox;
        const dz = z - oz;
        if (dx * dx + dz * dz < r * r) {
            return true;
        }
    }

    return false;
}

/**
 * Vector suave de repulsión contra árboles, rocas, montañas y NPCs cercanos para rodearlos sin chocar.
 */
function computeObstacleAvoidance(x, z, avoidDist = 2.0) {
    let steerX = 0;
    let steerZ = 0;

    const teleron = getTeleronNPC();
    if (teleron && teleron.position && teleron.visible !== false) {
        const safeTeleronR = 7.0;
        const tdx = x - teleron.position.x;
        const tdz = z - teleron.position.z;
        const tdSq = tdx * tdx + tdz * tdz;
        if (tdSq > 0.0001 && tdSq < safeTeleronR * safeTeleronR) {
            const td = Math.sqrt(tdSq);
            const strength = (safeTeleronR - td) / safeTeleronR;
            steerX += (tdx / td) * strength * 1.4;
            steerZ += (tdz / td) * strength * 1.4;
        }
    }

    const nearby = getNearbyCollidables(x, z);

    for (let i = 0; i < nearby.length; i++) {
        const o = nearby[i];
        if (!o || !o.position || o.visible === false) continue;

        const ox = o.position.x;
        const oz = o.position.z;
        const rad = typeof o.userData?.radius === 'number' ? o.userData.radius : 1.1;
        const safeR = rad + avoidDist;
        const dx = x - ox;
        const dz = z - oz;
        const dSq = dx * dx + dz * dz;

        if (dSq > 0.0001 && dSq < safeR * safeR) {
            const d = Math.sqrt(dSq);
            const strength = (safeR - d) / safeR;
            steerX += (dx / d) * strength;
            steerZ += (dz / d) * strength;
        }
    }

    return { x: steerX, z: steerZ };
}

/**
 * Opción 3 — Esquiva lateral anticipada (~3.6 m) + burbuja personal frente al resto del rebaño.
 * Devuelve vector de desvío suave y factor de cortesía de velocidad si hay otra oveja justo delante.
 */
function computeFlockAvoidance(sheep, fwdX, fwdZ) {
    const sx = sheep.model.position.x;
    const sz = sheep.model.position.z;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    let steerX = 0;
    let steerZ = 0;
    let speedFactor = 1.0;

    for (let j = 0; j < sheepFlock.length; j++) {
        const other = sheepFlock[j];
        if (!other || other === sheep || !other.model) continue;

        const dx = other.model.position.x - sx;
        const dz = other.model.position.z - sz;
        const dSq = dx * dx + dz * dz;
        if (dSq < 0.0001 || dSq > SHEEP_LOOKAHEAD_DIST * SHEEP_LOOKAHEAD_DIST) continue;

        const d = Math.sqrt(dSq);

        // 1. Burbuja personal radial cercana para evitar amontonamientos
        const personalR = 2.25;
        if (d < personalR) {
            const w = (personalR - d) / personalR;
            steerX -= (dx / d) * w * 0.95;
            steerZ -= (dz / d) * w * 0.95;
        }

        // 2. Esquiva lateral anticipada en cono frontal (cruces y choques frontales)
        const along = dx * fwdX + dz * fwdZ;
        if (along > -0.25) {
            const cross = fwdX * dz - fwdZ * dx;
            const absCross = Math.abs(cross);
            const corridorHalfW = 1.38;

            if (absCross < corridorHalfW) {
                const alongFactor = Math.max(0, 1.0 - Math.max(0, along) / SHEEP_LOOKAHEAD_DIST);
                const latFactor = 1.0 - (absCross / corridorHalfW);
                const urgency = alongFactor * (0.45 + 0.55 * latFactor);

                // Si vienen casi exactamente de frente (|cross| < 0.24), ambas ceden hacia su derecha (+right)
                // para pasar en sentidos opuestos sin oscilar jamás hacia el mismo lado.
                const sideSign = absCross < 0.24 ? 1.0 : (cross >= 0 ? -1.0 : 1.0);
                const boost = other.state === 'idle' || other.state === 'eat_bait' ? 1.45 : 1.25;

                steerX += rightX * sideSign * urgency * boost;
                steerZ += rightZ * sideSign * urgency * boost;

                // Cortesía de paso: frenar un poco si la otra oveja está justo delante mientras rodeamos
                if (along > 0.25 && along < 2.35 && absCross < 0.95) {
                    const slow = 0.62 + 0.38 * (along / 2.35);
                    if (slow < speedFactor) speedFactor = slow;
                }
            }
        }
    }

    return { x: steerX, z: steerZ, speedFactor };
}

/**
 * Comprueba si el paso hacia (candX, candZ) invadiría el cuerpo físico de otra oveja.
 * Solo bloquea movimientos que acercan aún más a dos ovejas ya próximas (nunca atasca para salir).
 */
function isSheepBlockedByFlock(sheep, candX, candZ, candYaw) {
    const currX = sheep.model.position.x;
    const currZ = sheep.model.position.z;
    const fx = Math.sin(candYaw);
    const fz = Math.cos(candYaw);
    const noseX = candX + fx * 0.24;
    const noseZ = candZ + fz * 0.24;
    const currFx = Math.sin(sheep.currentYaw);
    const currFz = Math.cos(sheep.currentYaw);
    const currNoseX = currX + currFx * 0.24;
    const currNoseZ = currZ + currFz * 0.24;

    for (let j = 0; j < sheepFlock.length; j++) {
        const other = sheepFlock[j];
        if (!other || other === sheep || !other.model) continue;

        const ox = other.model.position.x;
        const oz = other.model.position.z;

        const currD = Math.hypot(currX - ox, currZ - oz);
        const candD = Math.hypot(candX - ox, candZ - oz);
        if (candD < SHEEP_MIN_SEPARATION && candD < currD - 0.0004) {
            return true;
        }

        const currNoseD = Math.hypot(currNoseX - ox, currNoseZ - oz);
        const candNoseD = Math.hypot(noseX - ox, noseZ - oz);
        if (candNoseD < 0.94 && candNoseD < currNoseD - 0.0004) {
            return true;
        }
    }

    return false;
}

/**
 * Resolución posicional suave tras el paso para garantizar cero solapamiento físico oveja ↔ oveja.
 */
function resolveSheepOverlaps() {
    const n = sheepFlock.length;
    if (n < 2) return;

    for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n; i++) {
            const a = sheepFlock[i];
            if (!a || !a.model) continue;
            for (let j = i + 1; j < n; j++) {
                const b = sheepFlock[j];
                if (!b || !b.model) continue;

                const ax = a.model.position.x;
                const az = a.model.position.z;
                const bx = b.model.position.x;
                const bz = b.model.position.z;

                let dx = ax - bx;
                let dz = az - bz;
                let d = Math.hypot(dx, dz);

                if (d >= SHEEP_MIN_SEPARATION) continue;

                if (d < 0.0005) {
                    const ang = (i * 1.7 + j * 2.3) % (Math.PI * 2);
                    dx = Math.cos(ang);
                    dz = Math.sin(ang);
                    d = 1.0;
                } else {
                    dx /= d;
                    dz /= d;
                }

                const overlap = SHEEP_MIN_SEPARATION - d;
                const aStatic = (a.state === 'eat_bait' || a.state === 'idle');
                const bStatic = (b.state === 'eat_bait' || b.state === 'idle');

                let wA = 0.5;
                let wB = 0.5;
                if (a.state === 'eat_bait' && b.state !== 'eat_bait') {
                    wA = 0.0;
                    wB = 1.0;
                } else if (b.state === 'eat_bait' && a.state !== 'eat_bait') {
                    wA = 1.0;
                    wB = 0.0;
                } else if (aStatic && !bStatic) {
                    wA = 0.15;
                    wB = 0.85;
                } else if (bStatic && !aStatic) {
                    wA = 0.85;
                    wB = 0.15;
                }

                const maxBorderA = a.state === 'flee' ? -SHEEP_PASTURE_BOUNDS.fleeMargin : 0;
                const maxBorderB = b.state === 'flee' ? -SHEEP_PASTURE_BOUNDS.fleeMargin : 0;

                if (wA > 0) {
                    const nxA = ax + dx * overlap * wA;
                    const nzA = az + dz * overlap * wA;
                    if (!isPointBlockedForSheep(nxA, nzA, 0.65) && getPastureSignedDistance(nxA, nzA, maxBorderA) <= 1.0) {
                        a.model.position.x = nxA;
                        a.model.position.z = nzA;
                    }
                }
                if (wB > 0) {
                    const nxB = bx - dx * overlap * wB;
                    const nzB = bz - dz * overlap * wB;
                    if (!isPointBlockedForSheep(nxB, nzB, 0.65) && getPastureSignedDistance(nxB, nzB, maxBorderB) <= 1.0) {
                        b.model.position.x = nxB;
                        b.model.position.z = nzB;
                    }
                }
            }
        }
    }
}

function buildValidatedWaypoints() {
    const valid = [];
    for (let i = 0; i < BASE_WAYPOINT_OFFSETS.length; i++) {
        const [ox, oz] = BASE_WAYPOINT_OFFSETS[i];
        let wx = SHEEP_PASTURE_BOUNDS.centerX + ox;
        let wz = SHEEP_PASTURE_BOUNDS.centerZ + oz;

        if (!isPointBlockedForSheep(wx, wz, 1.1) && getPastureSignedDistance(wx, wz, 1.0) <= 0) {
            valid.push({ x: wx, z: wz });
            continue;
        }

        // Si un árbol procedural coincidió encima, buscar hueco libre a ~2.5 m
        for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2;
            const tx = wx + Math.cos(ang) * 2.6;
            const tz = wz + Math.sin(ang) * 2.6;
            if (!isPointBlockedForSheep(tx, tz, 1.1) && getPastureSignedDistance(tx, tz, 1.0) <= 0) {
                valid.push({ x: tx, z: tz });
                break;
            }
        }
    }

    if (valid.length === 0) {
        valid.push({ x: SHEEP_PASTURE_BOUNDS.centerX, z: SHEEP_PASTURE_BOUNDS.centerZ });
    }
    return valid;
}

function findClearSpawnPoint(targetX, targetZ) {
    if (!isPointBlockedForSheep(targetX, targetZ, 0.9) && getPastureSignedDistance(targetX, targetZ, 1.5) <= 0) {
        return { x: targetX, z: targetZ };
    }
    for (let radius = 1.5; radius <= 7.5; radius += 1.5) {
        for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2;
            const tx = targetX + Math.cos(ang) * radius;
            const tz = targetZ + Math.sin(ang) * radius;
            if (!isPointBlockedForSheep(tx, tz, 0.9) && getPastureSignedDistance(tx, tz, 1.5) <= 0) {
                return { x: tx, z: tz };
            }
        }
    }
    return { x: SHEEP_PASTURE_BOUNDS.centerX, z: SHEEP_PASTURE_BOUNDS.centerZ };
}

function pickNextWaypointForSheep(sheep, preferInterior = false) {
    const pool = pastureWaypoints.length > 0 ? pastureWaypoints : [{ x: SHEEP_PASTURE_BOUNDS.centerX, z: SHEEP_PASTURE_BOUNDS.centerZ }];
    const currX = sheep.model.position.x;
    const currZ = sheep.model.position.z;

    let bestCandidate = null;

    for (let attempt = 0; attempt < 10; attempt++) {
        const anchor = pool[Math.floor(Math.random() * pool.length)];
        const jitterR = preferInterior ? 1.5 : 2.6;
        const ang = Math.random() * Math.PI * 2;
        const jDist = Math.random() * jitterR;
        const cx = anchor.x + Math.cos(ang) * jDist;
        const cz = anchor.z + Math.sin(ang) * jDist;

        const shrink = preferInterior ? 4.5 : 1.0;
        if (getPastureSignedDistance(cx, cz, shrink) > 0) continue;
        if (isPointBlockedForSheep(cx, cz, 0.95)) continue;

        const distFromCurr = Math.hypot(cx - currX, cz - currZ);
        if (distFromCurr < 10.0 && attempt < 7) continue;

        let tooCloseToSheep = false;
        for (let s = 0; s < sheepFlock.length; s++) {
            const other = sheepFlock[s];
            if (!other || other === sheep || !other.model) continue;
            if (Math.hypot(cx - other.model.position.x, cz - other.model.position.z) < 2.0) {
                tooCloseToSheep = true;
                break;
            }
        }
        if (tooCloseToSheep && attempt < 8) continue;

        bestCandidate = { x: cx, z: cz };
        break;
    }

    if (!bestCandidate) {
        bestCandidate = {
            x: SHEEP_PASTURE_BOUNDS.centerX + (Math.random() - 0.5) * 16,
            z: SHEEP_PASTURE_BOUNDS.centerZ + (Math.random() - 0.5) * 16
        };
    }

    sheep.targetX = bestCandidate.x;
    sheep.targetZ = bestCandidate.z;
    sheep.stuckTimer = 0;
}

const SHEEP_WOOL_PALETTE = ['#d9ceb8', '#cfc2aa', '#ddd3bf', '#c8bba1'];
let sharedSheepShadowTexture = null;
let sharedSheepShadowGeometry = null;
let sharedSheepShadowMaterial = null;

function getSheepContactShadowResources() {
    if (!sharedSheepShadowMaterial) {
        let tex = null;
        if (typeof document !== 'undefined') {
            const canvas = document.createElement('canvas');
            canvas.width = 128;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
                grad.addColorStop(0.0, 'rgba(18, 28, 12, 0.42)');
                grad.addColorStop(0.55, 'rgba(18, 28, 12, 0.22)');
                grad.addColorStop(1.0, 'rgba(18, 28, 12, 0.0)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 128, 128);
                tex = new THREE.CanvasTexture(canvas);
                tex.needsUpdate = true;
            }
        }
        sharedSheepShadowTexture = tex;
        sharedSheepShadowGeometry = new THREE.PlaneGeometry(1.45, 1.85);
        sharedSheepShadowGeometry.rotateX(-Math.PI / 2);
        sharedSheepShadowMaterial = new THREE.MeshBasicMaterial({
            map: sharedSheepShadowTexture,
            color: 0xffffff,
            transparent: true,
            opacity: 0.85,
            depthWrite: false
        });
    }
    return {
        geometry: sharedSheepShadowGeometry,
        material: sharedSheepShadowMaterial
    };
}

function tuneSheepMaterials(model, sheepIndex = 0) {
    const woolHex = SHEEP_WOOL_PALETTE[sheepIndex % SHEEP_WOOL_PALETTE.length];
    model.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const mat = child.material.clone();
        const matName = String(mat.name || '').toLowerCase();

        if (matName.includes('white') || child.name === 'Sheep_1') {
            mat.color.set(woolHex); // Lana natural crema mate (sin saturar bajo sol directo)
            mat.roughness = 0.99;
            mat.metalness = 0.0;
        } else {
            mat.color.set('#181513'); // Cara, orejas y patas oscuras con mayor contraste
            mat.roughness = 0.88;
            mat.metalness = 0.02;
        }

        if (mat.emissive) mat.emissive.setHex(0x000000);
        if ('emissiveIntensity' in mat) mat.emissiveIntensity = 0;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.18;
        if ('specular' in mat && mat.specular) mat.specular.setHex(0x000000);

        if (child.isSkinnedMesh) {
            mat.skinning = true;
        }
        mat.needsUpdate = true;
        child.material = mat;
        child.castShadow = true;
        child.receiveShadow = true;
    });
}

const _invRootMat = new THREE.Matrix4();
const _footLocalPos = new THREE.Vector3();

function collectSheepBones(model) {
    const rootBone = model.getObjectByName('root') || null;
    const shoulders = model.getObjectByName('Shoulders') || null;
    const frontUpL = model.getObjectByName('FrontUpLegL') || null;
    const frontUpR = model.getObjectByName('FrontUpLegR') || null;
    const frontFootL = model.getObjectByName('FrontFootL') || null;
    const frontFootR = model.getObjectByName('FrontFootR') || null;
    const backFootL = model.getObjectByName('BackFootL') || null;
    const backFootR = model.getObjectByName('BackFootR') || null;
    return {
        rootBone,
        body: model.getObjectByName('Body') || null,
        shoulders,
        restShoulders: shoulders ? shoulders.quaternion.clone() : null,
        neck: model.getObjectByName('Neck') || null,
        head: model.getObjectByName('Head') || null,
        frontUpL,
        frontUpR,
        restFrontUpL: frontUpL ? frontUpL.quaternion.clone() : null,
        restFrontUpR: frontUpR ? frontUpR.quaternion.clone() : null,
        frontLowL: model.getObjectByName('FrontLowLegL') || null,
        frontLowR: model.getObjectByName('FrontLowLegR') || null,
        frontEndL: model.getObjectByName('FrontLowLegL_end') || null,
        frontEndR: model.getObjectByName('FrontLowLegR_end') || null,
        frontFootL,
        frontFootR,
        restFrontFootL: frontFootL ? frontFootL.quaternion.clone() : null,
        restFrontFootR: frontFootR ? frontFootR.quaternion.clone() : null,
        backUpL: model.getObjectByName('BackUpLegL') || null,
        backUpR: model.getObjectByName('BackUpLegR') || null,
        backLowL: model.getObjectByName('BackLowLegL') || null,
        backLowR: model.getObjectByName('BackLowLegR') || null,
        backEndL: model.getObjectByName('BackLowLegL_end') || null,
        backEndR: model.getObjectByName('BackLowLegR_end') || null,
        backFootL,
        backFootR,
        restBackFootL: backFootL ? backFootL.quaternion.clone() : null,
        restBackFootR: backFootR ? backFootR.quaternion.clone() : null
    };
}

function applyBonePitch(bone, angleRad) {
    if (!bone || Math.abs(angleRad) < 0.0005) return;
    _tmpQuat.setFromAxisAngle(_tmpAxisX, angleRad);
    bone.quaternion.multiply(_tmpQuat);
}

function applyBoneAxisAngle(bone, axis, angleRad) {
    if (!bone || Math.abs(angleRad) < 0.0005) return;
    _tmpQuat.setFromAxisAngle(axis, angleRad);
    bone.quaternion.multiply(_tmpQuat);
}

function syncFootBoneToEnd(footBone, endBone, restQuat, liftAmount, invRootMat) {
    if (!footBone || !endBone) return;
    endBone.getWorldPosition(_footLocalPos).applyMatrix4(invRootMat);
    footBone.position.copy(_footLocalPos);
    if (restQuat) {
        footBone.quaternion.copy(restQuat);
        if (liftAmount > 0.01) {
            // Ligera caída natural de la punta de la pezuña al levantar la pata en el aire
            applyBonePitch(footBone, liftAmount);
        }
    }
}

function applyProceduralSheepAnimation(sheep, dt) {
    const bones = sheep.bones;
    if (!bones) return;

    // Shoulders, FrontUpLegL/R y los huesos *Foot* no tienen tracks en Armature|Idle: restaurar base antes de animar
    if (bones.shoulders && bones.restShoulders) bones.shoulders.quaternion.copy(bones.restShoulders);
    if (bones.frontUpL && bones.restFrontUpL) bones.frontUpL.quaternion.copy(bones.restFrontUpL);
    if (bones.frontUpR && bones.restFrontUpR) bones.frontUpR.quaternion.copy(bones.restFrontUpR);
    if (bones.frontFootL && bones.restFrontFootL) bones.frontFootL.quaternion.copy(bones.restFrontFootL);
    if (bones.frontFootR && bones.restFrontFootR) bones.frontFootR.quaternion.copy(bones.restFrontFootR);
    if (bones.backFootL && bones.restBackFootL) bones.backFootL.quaternion.copy(bones.restBackFootL);
    if (bones.backFootR && bones.restBackFootR) bones.backFootR.quaternion.copy(bones.restBackFootR);

    const targetWalk = (sheep.state === 'wander' || sheep.state === 'approach_bait') ? 1 : 0;
    const targetFlee = sheep.state === 'flee' ? 1 : 0;
    const targetGraze = (sheep.state === 'eat_bait' || (sheep.state === 'idle' && sheep.isGrazingPause)) ? 1 : 0;

    const blendSpeed = Math.min(1, dt * 6.5);
    sheep.walkBlend += (targetWalk - sheep.walkBlend) * blendSpeed;
    sheep.trotBlend += (targetFlee - sheep.trotBlend) * blendSpeed;
    sheep.grazeBlend += (targetGraze - sheep.grazeBlend) * Math.min(1, dt * 3.2);

    const locomotion = Math.max(sheep.walkBlend, sheep.trotBlend);

    // 1. Postura de pastoreo realista (hombros + cuello + cabeza hasta el suelo) y postura alerta al huir
    const munchOsc = sheep.grazeBlend > 0.15
        ? Math.sin(sheep.animClock * 6.2 + sheep.phaseOffset) * 0.075 * sheep.grazeBlend
        : 0;
    const grazeSweep = sheep.grazeBlend > 0.15
        ? Math.sin(sheep.animClock * 1.45 + sheep.phaseOffset) * 0.09 * sheep.grazeBlend
        : 0;
    const walkNeckBob = sheep.walkBlend * (-0.05 + Math.sin(sheep.gaitPhase * 2) * 0.035);
    const fleeNeckLift = sheep.trotBlend * 0.14;

    applyBonePitch(bones.shoulders, -0.38 * sheep.grazeBlend);
    const neckPitch = (-1.18 * sheep.grazeBlend) + munchOsc + walkNeckBob + fleeNeckLift;
    applyBonePitch(bones.neck, neckPitch);
    applyBoneAxisAngle(bones.neck, _tmpAxisZ, grazeSweep);
    applyBonePitch(bones.head, (0.42 * sheep.grazeBlend) + (munchOsc * 0.85) - (sheep.trotBlend * 0.08));

    // 2. Marcha cuadrúpeda diagonal sobre los huesos reales de las patas
    // Verificado en oveja.gltf:
    // - UpLeg: ángulo negativo sobre +X local avanza la pata hacia +Z.
    // - FrontLowLeg (carpo/rodilla delantera): ángulo positivo dobla atrás al recoger la pata.
    // - BackLowLeg (corvejón trasero): ángulo negativo recoge la pata hacia delante al levantarla.
    let liftA = 0;
    let liftB = 0;
    if (locomotion > 0.01) {
        const amp = 0.22 * sheep.walkBlend + 0.36 * sheep.trotBlend;
        const frontKneeAmp = 0.22 * sheep.walkBlend + 0.40 * sheep.trotBlend;
        const backHockAmp = 0.18 * sheep.walkBlend + 0.32 * sheep.trotBlend;

        const sinP = Math.sin(sheep.gaitPhase);
        const cosP = Math.cos(sheep.gaitPhase);
        const swingA = sinP * amp;
        const swingB = -swingA;

        // Pares diagonales (FL + BR vs FR + BL)
        applyBonePitch(bones.frontUpL, -swingA);
        applyBonePitch(bones.backUpR, -swingA * 0.90);

        applyBonePitch(bones.frontUpR, -swingB);
        applyBonePitch(bones.backUpL, -swingB * 0.90);

        // Fase de elevación (máxima cuando la pata pasa por debajo avanzando de atrás hacia delante)
        liftA = Math.max(0, cosP);
        liftB = Math.max(0, -cosP);

        applyBonePitch(bones.frontLowL, liftA * frontKneeAmp);
        applyBonePitch(bones.frontLowR, liftB * frontKneeAmp);

        applyBonePitch(bones.backLowR, -liftA * backHockAmp);
        applyBonePitch(bones.backLowL, -liftB * backHockAmp);

        // Ligero vaivén vertical del torso (en espacio Armature scale 100)
        if (bones.body) {
            const bounce = Math.abs(sinP) * (0.00040 * sheep.walkBlend + 0.00085 * sheep.trotBlend);
            bones.body.position.y += bounce;
        }
    }

    // 3. Sincronizar los huesos IK de las pezuñas (FrontFoot* / BackFoot*, hijos de root)
    // con la punta real de cada caña (*LowLeg*_end) para que nunca queden ancladas ni deformen la pata
    if (bones.rootBone && sheep.model) {
        sheep.model.updateMatrixWorld(true);
        _invRootMat.copy(bones.rootBone.matrixWorld).invert();
        const footTiltAmp = 0.12 * sheep.walkBlend + 0.22 * sheep.trotBlend;

        syncFootBoneToEnd(bones.frontFootL, bones.frontEndL, bones.restFrontFootL, liftA * footTiltAmp, _invRootMat);
        syncFootBoneToEnd(bones.backFootR, bones.backEndR, bones.restBackFootR, liftA * footTiltAmp, _invRootMat);
        syncFootBoneToEnd(bones.frontFootR, bones.frontEndR, bones.restFrontFootR, liftB * footTiltAmp, _invRootMat);
        syncFootBoneToEnd(bones.backFootL, bones.backEndL, bones.restBackFootL, liftB * footTiltAmp, _invRootMat);
    }
}

export function loadSheepFlock() {
    if (flockInitialized) {
        return Promise.resolve(sheepFlock);
    }

    return loadCustomGlbAsset('assets/models/custom/oveja.gltf')
        .then((gltf) => {
            if (flockInitialized) {
                return sheepFlock;
            }
            flockInitialized = true;

            pastureWaypoints = buildValidatedWaypoints();
            const idleClip = gltf.animations.find((c) => c.name.toLowerCase().includes('idle')) || gltf.animations[0] || null;
            const rng = { value: 9173 };

            for (let i = 0; i < SHEEP_COUNT; i++) {
                    const clone = SkeletonUtils.clone(gltf.scene);
                    tuneSheepMaterials(clone, i);

                    const r1 = seededRand(rng);
                    const r2 = seededRand(rng);
                    const r3 = seededRand(rng);
                    const r4 = seededRand(rng);

                    // Escala natural ligeramente reforzada (~1.08 - 1.19 m) para buena lectura en móvil
                    const scale = 0.244 + r1 * 0.026;
                    clone.scale.setScalar(scale);
                    clone.rotation.order = 'YXZ';

                    const shadowRes = getSheepContactShadowResources();
                    const contactShadow = new THREE.Mesh(shadowRes.geometry, shadowRes.material);
                    contactShadow.name = `PastureSheepShadow_${i + 1}`;
                    contactShadow.scale.setScalar(1 / scale);
                    contactShadow.position.set(0, 0.035 / scale, 0);
                    contactShadow.renderOrder = -1;
                    clone.add(contactShadow);

                    const [offX, offZ] = INITIAL_SPAWN_OFFSETS[i % INITIAL_SPAWN_OFFSETS.length];
                    const spawnPt = findClearSpawnPoint(
                        SHEEP_PASTURE_BOUNDS.centerX + offX + (r2 - 0.5) * 3.0,
                        SHEEP_PASTURE_BOUNDS.centerZ + offZ + (r3 - 0.5) * 3.0
                    );

                    const groundOffset = 0.01 * scale;
                    const yaw = r4 * Math.PI * 2;
                    const groundY = getHeightAt(spawnPt.x, spawnPt.z);

                    clone.position.set(spawnPt.x, groundY + groundOffset, spawnPt.z);
                    clone.rotation.set(0, yaw, 0);
                    clone.name = `PastureSheep_${i + 1}`;
                    clone.userData = {
                        isSheep: true,
                        sheepIndex: i,
                        radius: 0.65
                    };

                    const mixer = new THREE.AnimationMixer(clone);
                    let idleAction = null;
                    if (idleClip) {
                        idleAction = mixer.clipAction(idleClip);
                        idleAction.setLoop(THREE.LoopRepeat);
                        idleAction.timeScale = 0.85 + r2 * 0.30;
                        idleAction.play();
                        mixer.setTime(r3 * idleClip.duration);
                    }

                    registerWorldObject(clone, 'animal');
                    scene.add(clone);

                    const startIdle = i % 2 === 0;
                    const sheepRecord = {
                        id: `sheep_${i + 1}`,
                        model: clone,
                        contactShadow,
                        mixer,
                        idleAction,
                        bones: collectSheepBones(clone),
                        scale,
                        groundOffset,
                        state: startIdle ? 'idle' : 'wander',
                        stateTimer: startIdle ? (2.5 + r1 * 4.8) : 0,
                        isGrazingPause: startIdle && r4 > 0.2,
                        fleeMinTimer: 0,
                        assignedBaitId: null,
                        eatTimer: 0,
                        shearCooldown: 0,
                        baitRetryBlockedUntil: 0,
                        baitStuckTimer: 0,
                        targetX: spawnPt.x,
                        targetZ: spawnPt.z,
                        currentYaw: yaw,
                        currentPitch: 0,
                        currentRoll: 0,
                        currentSpeed: 0,
                        walkSpeed: 1.20 + r1 * 0.36,
                        fleeSpeed: 3.15 + r2 * 0.60,
                        alertRadius: 5.0 + r3 * 1.1,
                        safeRadius: 9.2 + r3 * 1.4,
                        gaitPhase: r4 * Math.PI * 2,
                        animClock: r2 * 10,
                        phaseOffset: r1 * Math.PI * 2,
                        walkBlend: 0,
                        trotBlend: 0,
                        grazeBlend: 0,
                        hopPhase: 0,
                        stuckTimer: 0,
                        lastProgressX: spawnPt.x,
                        lastProgressZ: spawnPt.z
                    };

                    pickNextWaypointForSheep(sheepRecord);
                    sheepFlock.push(sheepRecord);
                }

            return sheepFlock;
        })
        .catch((err) => {
            console.warn('[SheepFlock] No se pudo cargar oveja.gltf:', err?.message || err);
            return [];
        });
}

function resolveMovementStep(sheep, dirX, dirZ, speed, dt) {
    const pos = sheep.model.position;
    const step = speed * dt;
    if (step <= 0.0001) return false;

    const baseAngle = Math.atan2(dirX, dirZ);
    const candX = pos.x + dirX * step;
    const candZ = pos.z + dirZ * step;
    const maxBorderDist = sheep.state === 'flee' ? -SHEEP_PASTURE_BOUNDS.fleeMargin : 0;

    // 1. Paso directo si está libre, dentro del límite y sin invadir a otra oveja
    if (
        getPastureSignedDistance(candX, candZ, maxBorderDist) <= 0 &&
        !isPointBlockedForSheep(candX, candZ, 0.72) &&
        !isSheepBlockedByFlock(sheep, candX, candZ, baseAngle)
    ) {
        pos.x = candX;
        pos.z = candZ;
        return true;
    }

    // 2. Intentar deslizar en ángulos alternativos (±30°, ±55°, ±80°) para rodear ovejas, árboles o borde
    const offsets = [0.52, -0.52, 0.95, -0.95, 1.38, -1.38];
    for (let k = 0; k < offsets.length; k++) {
        const a = baseAngle + offsets[k];
        const sx = pos.x + Math.sin(a) * step * 0.88;
        const sz = pos.z + Math.cos(a) * step * 0.88;
        if (
            getPastureSignedDistance(sx, sz, maxBorderDist) <= 0 &&
            !isPointBlockedForSheep(sx, sz, 0.72) &&
            !isSheepBlockedByFlock(sheep, sx, sz, a)
        ) {
            pos.x = sx;
            pos.z = sz;
            return true;
        }
    }

    // 3. Si quedó fuera del límite elástico al terminar una huida, permitir siempre paso hacia el centro
    const distToCenterBefore = Math.hypot(pos.x - SHEEP_PASTURE_BOUNDS.centerX, pos.z - SHEEP_PASTURE_BOUNDS.centerZ);
    const distToCenterAfter = Math.hypot(candX - SHEEP_PASTURE_BOUNDS.centerX, candZ - SHEEP_PASTURE_BOUNDS.centerZ);
    if (
        distToCenterAfter < distToCenterBefore &&
        !isPointBlockedForSheep(candX, candZ, 0.72) &&
        !isSheepBlockedByFlock(sheep, candX, candZ, baseAngle)
    ) {
        pos.x = candX;
        pos.z = candZ;
        return true;
    }

    return false;
}

// ======================================================
// SISTEMA DE MANOJOS DE HIERBAS (1 ACTIVO, OPCIÓN C + 3A)
// ======================================================

function loadHerbTemplate() {
    if (herbTemplatePromise) return herbTemplatePromise;
    herbTemplatePromise = loadCustomGlbAsset(HERB_MODEL_URL)
        .then((gltf) => gltf.scene || null)
        .catch((err) => {
            console.warn('[SheepFlock] No se pudo cargar Manojo_Hierbas.glb:', err?.message || err);
            return null;
        });
    return herbTemplatePromise;
}

function findBaitById(baitId) {
    if (!baitId) return null;
    for (let i = 0; i < herbBaits.length; i++) {
        if (herbBaits[i].id === baitId) return herbBaits[i];
    }
    return null;
}

function removeHerbBaitById(baitId) {
    const idx = herbBaits.findIndex((b) => b.id === baitId);
    if (idx === -1) return false;
    const bait = herbBaits[idx];

    for (let i = 0; i < sheepFlock.length; i++) {
        const s = sheepFlock[i];
        if (s.assignedBaitId === baitId) {
            s.assignedBaitId = null;
            if (s.state === 'approach_bait' || s.state === 'eat_bait') {
                s.state = 'wander';
                s.eatTimer = 0;
                pickNextWaypointForSheep(s);
            }
        }
    }

    if (bait.mesh && bait.mesh.parent) {
        bait.mesh.parent.remove(bait.mesh);
    }
    herbBaits.splice(idx, 1);
    return true;
}

function assignHerbBaitToBestSheep(bait) {
    if (!bait || bait.state !== 'waiting' || bait.claimedSheepId) return null;

    let bestSheep = null;
    let bestScore = Infinity;

    for (let i = 0; i < sheepFlock.length; i++) {
        const s = sheepFlock[i];
        if (!s || !s.model) continue;
        if (s.state === 'flee' || s.state === 'eat_bait' || s.state === 'approach_bait') continue;
        if (s.assignedBaitId !== null) continue;
        if (s.baitRetryBlockedUntil > 0) continue;

        const d = Math.hypot(s.model.position.x - bait.x, s.model.position.z - bait.z);
        if (d > HERB_ATTRACT_RADIUS) continue;

        // Opción C: priorizar ovejas con lana disponible antes que ovejas en enfriamiento
        const cooldownPenalty = s.shearCooldown > 0 ? 1000.0 : 0.0;
        const score = d + cooldownPenalty;
        if (score < bestScore) {
            bestScore = score;
            bestSheep = s;
        }
    }

    if (bestSheep) {
        bait.claimedSheepId = bestSheep.id;
        bestSheep.assignedBaitId = bait.id;
        bestSheep.state = 'approach_bait';
        bestSheep.isGrazingPause = false;
        bestSheep.baitStuckTimer = 0;
        bestSheep.lastProgressX = bestSheep.model.position.x;
        bestSheep.lastProgressZ = bestSheep.model.position.z;
    }

    return bestSheep;
}

function updateHerbBaits(dt) {
    for (let i = herbBaits.length - 1; i >= 0; i--) {
        const bait = herbBaits[i];
        if (!bait) continue;

        if (bait.state === 'waiting') {
            bait.idleLifetime += dt;

            // Variante 3A: si pasan ~20s sin que ninguna oveja empiece a comerlo, desaparece solo
            if (bait.idleLifetime >= HERB_UNCLAIMED_EXPIRE_SEC) {
                removeHerbBaitById(bait.id);
                continue;
            }

            // Verificar que la reserva sigue viva y tranquila
            if (bait.claimedSheepId) {
                const claimer = sheepFlock.find((s) => s.id === bait.claimedSheepId);
                if (!claimer || claimer.assignedBaitId !== bait.id || claimer.state === 'flee') {
                    bait.claimedSheepId = null;
                }
            }

            if (!bait.claimedSheepId) {
                assignHerbBaitToBestSheep(bait);
            }
        } else if (bait.state === 'being_eaten') {
            const claimer = sheepFlock.find((s) => s.id === bait.claimedSheepId);
            if (!claimer || claimer.assignedBaitId !== bait.id || claimer.state !== 'eat_bait') {
                removeHerbBaitById(bait.id);
                continue;
            }

            bait.eatElapsed += dt;
            if (bait.mesh) {
                const remaining = Math.max(0, bait.eatDuration - bait.eatElapsed);
                const shrinkT = remaining < 2.6 ? Math.max(0.45, remaining / 2.6) : 1.0;
                bait.mesh.scale.setScalar(bait.baseScale * shrinkT);
            }
        }
    }
}

export function canPlaceHerbBait() {
    if (herbBaits.length >= MAX_ACTIVE_HERB_BAITS) {
        return { ok: false, reason: 'already_active', activeBait: herbBaits[0] || null };
    }
    return { ok: true };
}

export function getActiveHerbBait() {
    return herbBaits.length > 0 ? herbBaits[0] : null;
}

export async function placeHerbBait(x, z, options = {}) {
    const check = canPlaceHerbBait();
    if (!check.ok) return check;

    const baitId = `herb_bait_${nextHerbBaitSeq++}`;
    const groundY = getHeightAt(x, z);
    const baseScale = typeof options.scale === 'number' ? options.scale : 1.0;

    const bait = {
        id: baitId,
        x,
        y: groundY,
        z,
        baseScale,
        mesh: null,
        state: 'waiting',
        claimedSheepId: null,
        idleLifetime: 0,
        eatElapsed: 0,
        eatDuration: typeof options.eatDuration === 'number' ? options.eatDuration : HERB_EAT_DURATION
    };

    herbBaits.push(bait);

    const template = await loadHerbTemplate();
    // Verificar si fue recogido o cancelado mientras cargaba el GLB
    if (!findBaitById(baitId)) {
        return { ok: false, reason: 'cancelled' };
    }

    if (template) {
        const mesh = template.clone(true);
        mesh.position.set(x, groundY + 0.01, z);
        mesh.rotation.y = typeof options.rotationY === 'number' ? options.rotationY : (Math.random() * Math.PI * 2);
        mesh.scale.setScalar(baseScale);
        mesh.name = `HerbBait_${baitId}`;
        mesh.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
        scene.add(mesh);
        bait.mesh = mesh;
    }

    assignHerbBaitToBestSheep(bait);
    return { ok: true, bait };
}

export function isPointInHerbDropZone(x, z, margin = 10.0) {
    return getPastureSignedDistance(x, z, -margin) <= 0;
}

export function getSheepFlockRecord(sheepId) {
    return sheepFlock.find((s) => s.id === sheepId) || null;
}

export function getShearableSheepNear(x, z, maxDist = 2.6) {
    let closest = null;
    let bestD = Infinity;
    for (let i = 0; i < sheepFlock.length; i++) {
        const s = sheepFlock[i];
        if (!s || !s.model || s.state !== 'eat_bait') continue;
        const d = Math.hypot(s.model.position.x - x, s.model.position.z - z);
        if (d <= maxDist && d < bestD) {
            bestD = d;
            closest = s;
        }
    }
    return closest ? {
        sheepId: closest.id,
        distance: bestD,
        hasWoolReady: closest.shearCooldown <= 0,
        shearCooldown: closest.shearCooldown,
        position: closest.model.position
    } : null;
}

export function notifySheepShearAttempt(sheepId, succeeded) {
    const sheep = sheepFlock.find((s) => s.id === sheepId);
    if (!sheep) return false;

    const baitId = sheep.assignedBaitId;
    if (baitId) {
        sheep.assignedBaitId = null;
        removeHerbBaitById(baitId);
    }

    sheep.eatTimer = 0;
    if (succeeded) {
        sheep.shearCooldown = SHEEP_SHEAR_COOLDOWN_SEC;
        sheep.state = 'wander';
        pickNextWaypointForSheep(sheep);
    } else {
        sheep.state = 'flee';
        sheep.fleeMinTimer = 2.0;
        sheep.hopPhase = Math.PI;
    }
    return true;
}

export function updateSheepFlock(delta) {
    if (!sheepFlock.length) return;

    const dt = Math.min(delta || 0.016, 0.05);
    const player = runtimeState.player;
    const playerPos = player ? player.position : null;

    updateHerbBaits(dt);

    for (let i = 0; i < sheepFlock.length; i++) {
        const sheep = sheepFlock[i];
        const model = sheep.model;
        if (!model) continue;

        sheep.animClock += dt;
        if (sheep.shearCooldown > 0) {
            sheep.shearCooldown = Math.max(0, sheep.shearCooldown - dt);
        }
        if (sheep.baitRetryBlockedUntil > 0) {
            sheep.baitRetryBlockedUntil = Math.max(0, sheep.baitRetryBlockedUntil - dt);
        }

        const sx = model.position.x;
        const sz = model.position.z;

        let distToPlayer = 9999;
        let awayFromPlayerX = 0;
        let awayFromPlayerZ = 1;

        if (playerPos) {
            const dxP = sx - playerPos.x;
            const dzP = sz - playerPos.z;
            distToPlayer = Math.hypot(dxP, dzP);
            if (distToPlayer > 0.001) {
                awayFromPlayerX = dxP / distToPlayer;
                awayFromPlayerZ = dzP / distToPlayer;
            }
        }

        // --------------------------------------------------
        // TRANSICIONES DE ESTADO (ALERTA / HUIDA / MANOJO / PAUSA / PASEO)
        // --------------------------------------------------
        // Mientras come un manojo (eat_bait) permanece mansa y no huye al acercarse el jugador
        if (sheep.state !== 'eat_bait' && distToPlayer < sheep.alertRadius) {
            if (sheep.assignedBaitId) {
                const bait = findBaitById(sheep.assignedBaitId);
                if (bait && bait.claimedSheepId === sheep.id) {
                    bait.claimedSheepId = null;
                }
                sheep.assignedBaitId = null;
            }
            if (sheep.state !== 'flee') {
                sheep.state = 'flee';
                sheep.fleeMinTimer = 1.6;
                sheep.isGrazingPause = false;
                sheep.hopPhase = Math.PI; // pequeño respingo inicial al asustarse
            } else {
                sheep.fleeMinTimer = Math.max(sheep.fleeMinTimer, 0.9);
            }
        }

        if (sheep.state === 'flee') {
            sheep.fleeMinTimer -= dt;
            if (sheep.fleeMinTimer <= 0 && distToPlayer >= sheep.safeRadius) {
                // Volver hacia el interior de la pradera antes de pasear con calma
                sheep.state = 'wander';
                const insideDist = getPastureSignedDistance(sx, sz, 2.0);
                pickNextWaypointForSheep(sheep, insideDist > 0);
            }
        } else if (sheep.state === 'eat_bait') {
            const bait = findBaitById(sheep.assignedBaitId);
            sheep.eatTimer -= dt;
            if (!bait || sheep.eatTimer <= 0) {
                if (bait) {
                    sheep.assignedBaitId = null;
                    removeHerbBaitById(bait.id);
                } else {
                    sheep.assignedBaitId = null;
                    sheep.state = 'wander';
                    pickNextWaypointForSheep(sheep);
                }
            }
        } else if (sheep.state === 'approach_bait') {
            const bait = findBaitById(sheep.assignedBaitId);
            if (!bait || bait.state !== 'waiting' || bait.claimedSheepId !== sheep.id) {
                sheep.assignedBaitId = null;
                sheep.state = 'wander';
                pickNextWaypointForSheep(sheep);
            }
        } else if (sheep.state === 'idle') {
            sheep.stateTimer -= dt;
            if (sheep.stateTimer <= 0) {
                sheep.state = 'wander';
                sheep.isGrazingPause = false;
                pickNextWaypointForSheep(sheep);
            }
        }

        // --------------------------------------------------
        // DIRECCIÓN DE MOVIMIENTO Y ESQUIVA ANTICIPADA (OPCIÓN 3)
        // --------------------------------------------------
        let desiredDirX = 0;
        let desiredDirZ = 0;
        let targetSpeed = 0;
        let forceYawToBait = null;

        const currFwdX = Math.sin(sheep.currentYaw);
        const currFwdZ = Math.cos(sheep.currentYaw);
        const flockAvoid = computeFlockAvoidance(sheep, currFwdX, currFwdZ);
        const obs = computeObstacleAvoidance(sx, sz, 2.1);

        if (sheep.state === 'flee') {
            // Si la huida toca el límite exterior de la pradera, curvar tangencialmente hacia el centro
            const borderOverflow = getPastureSignedDistance(sx, sz, -SHEEP_PASTURE_BOUNDS.fleeMargin + 1.5);
            let pullInX = 0;
            let pullInZ = 0;
            if (borderOverflow > 0) {
                const toCX = SHEEP_PASTURE_BOUNDS.centerX - sx;
                const toCZ = SHEEP_PASTURE_BOUNDS.centerZ - sz;
                const cLen = Math.hypot(toCX, toCZ) || 1;
                const pullStrength = Math.min(1.6, 0.55 + borderOverflow * 0.35);
                pullInX = (toCX / cLen) * pullStrength;
                pullInZ = (toCZ / cLen) * pullStrength;
            }

            const rawX = awayFromPlayerX + flockAvoid.x * 0.85 + obs.x * 1.15 + pullInX;
            const rawZ = awayFromPlayerZ + flockAvoid.z * 0.85 + obs.z * 1.15 + pullInZ;
            const len = Math.hypot(rawX, rawZ);
            if (len > 0.001) {
                desiredDirX = rawX / len;
                desiredDirZ = rawZ / len;
            } else {
                desiredDirX = awayFromPlayerX;
                desiredDirZ = awayFromPlayerZ;
            }
            targetSpeed = sheep.fleeSpeed;
        } else if (sheep.state === 'eat_bait') {
            const bait = findBaitById(sheep.assignedBaitId);
            if (bait) {
                const bx = bait.x - sx;
                const bz = bait.z - sz;
                if (bx * bx + bz * bz > 0.02) {
                    forceYawToBait = Math.atan2(bx, bz);
                }
            }
            targetSpeed = 0;
        } else if (sheep.state === 'approach_bait') {
            const bait = findBaitById(sheep.assignedBaitId);
            if (bait) {
                const toBX = bait.x - sx;
                const toBZ = bait.z - sz;
                const distB = Math.hypot(toBX, toBZ);

                if (distB <= HERB_EAT_RADIUS) {
                    sheep.state = 'eat_bait';
                    sheep.eatTimer = bait.eatDuration;
                    bait.state = 'being_eaten';
                    bait.eatElapsed = 0;
                    targetSpeed = 0;
                } else {
                    const rawX = (toBX / distB) + flockAvoid.x * 0.90 + obs.x * 1.1;
                    const rawZ = (toBZ / distB) + flockAvoid.z * 0.90 + obs.z * 1.1;
                    const len = Math.hypot(rawX, rawZ) || 1;
                    desiredDirX = rawX / len;
                    desiredDirZ = rawZ / len;

                    const arriveFactor = distB < 2.2 ? (0.55 + 0.45 * (distB / 2.2)) : 1.0;
                    targetSpeed = sheep.walkSpeed * 1.15 * arriveFactor * flockAvoid.speedFactor;
                }
            }
        } else if (sheep.state === 'wander') {
            const toTX = sheep.targetX - sx;
            const toTZ = sheep.targetZ - sz;
            const distToTarget = Math.hypot(toTX, toTZ);

            if (distToTarget < 1.1) {
                sheep.state = 'idle';
                sheep.isGrazingPause = Math.random() < 0.80;
                sheep.stateTimer = sheep.isGrazingPause
                    ? (4.2 + Math.random() * 4.5)
                    : (2.2 + Math.random() * 2.5);
            } else {
                const rawX = (toTX / distToTarget) + flockAvoid.x * 0.95 + obs.x * 1.1;
                const rawZ = (toTZ / distToTarget) + flockAvoid.z * 0.95 + obs.z * 1.1;
                const len = Math.hypot(rawX, rawZ) || 1;
                desiredDirX = rawX / len;
                desiredDirZ = rawZ / len;

                // Desaceleración suave al llegar al destino + cortesía al esquivar otras ovejas
                const arriveFactor = distToTarget < 2.2 ? (0.45 + 0.55 * (distToTarget / 2.2)) : 1.0;
                targetSpeed = sheep.walkSpeed * arriveFactor * flockAvoid.speedFactor;
            }
        }

        // Suavizado de velocidad real y avance
        const accelRate = sheep.state === 'flee' ? 9.0 : 4.5;
        sheep.currentSpeed += (targetSpeed - sheep.currentSpeed) * Math.min(1, dt * accelRate);

        if (forceYawToBait !== null) {
            sheep.currentYaw = lerpAngle(sheep.currentYaw, forceYawToBait, Math.min(1, dt * 4.8));
        }

        if (sheep.currentSpeed > 0.04 && (desiredDirX !== 0 || desiredDirZ !== 0)) {
            const targetYaw = Math.atan2(desiredDirX, desiredDirZ);
            const turnRate = sheep.state === 'flee' ? 7.2 : 3.4;
            sheep.currentYaw = lerpAngle(sheep.currentYaw, targetYaw, Math.min(1, dt * turnRate));

            const moveX = Math.sin(sheep.currentYaw);
            const moveZ = Math.cos(sheep.currentYaw);
            const moved = resolveMovementStep(sheep, moveX, moveZ, sheep.currentSpeed, dt);

            if (sheep.state === 'approach_bait') {
                const progB = Math.hypot(model.position.x - sheep.lastProgressX, model.position.z - sheep.lastProgressZ);
                if (progB > 0.25) {
                    sheep.baitStuckTimer = 0;
                    sheep.lastProgressX = model.position.x;
                    sheep.lastProgressZ = model.position.z;
                } else {
                    sheep.baitStuckTimer += dt;
                    if (sheep.baitStuckTimer > 4.5) {
                        const bait = findBaitById(sheep.assignedBaitId);
                        if (bait && bait.claimedSheepId === sheep.id) bait.claimedSheepId = null;
                        sheep.assignedBaitId = null;
                        sheep.baitRetryBlockedUntil = 5.0;
                        sheep.state = 'wander';
                        pickNextWaypointForSheep(sheep, true);
                    }
                }
            } else if (!moved && sheep.state === 'wander') {
                sheep.stuckTimer += dt;
                if (sheep.stuckTimer > 1.4) {
                    pickNextWaypointForSheep(sheep, true);
                }
            } else if (sheep.state === 'wander') {
                const prog = Math.hypot(model.position.x - sheep.lastProgressX, model.position.z - sheep.lastProgressZ);
                if (prog > 0.35) {
                    sheep.stuckTimer = 0;
                    sheep.lastProgressX = model.position.x;
                    sheep.lastProgressZ = model.position.z;
                } else {
                    sheep.stuckTimer += dt;
                    if (sheep.stuckTimer > 2.4) {
                        pickNextWaypointForSheep(sheep, true);
                    }
                }
            }

            const gaitFreq = sheep.state === 'flee' ? 4.1 : 4.8;
            sheep.gaitPhase += sheep.currentSpeed * gaitFreq * dt;
        }
    }

    // Resolución posicional anti-solapamiento tras el movimiento de todo el rebaño
    resolveSheepOverlaps();

    for (let i = 0; i < sheepFlock.length; i++) {
        const sheep = sheepFlock[i];
        const model = sheep.model;
        if (!model) continue;

        let distToPlayer = 9999;
        if (playerPos) {
            distToPlayer = Math.hypot(model.position.x - playerPos.x, model.position.z - playerPos.z);
        }

        // --------------------------------------------------
        // COLISIÓN SUAVE JUGADOR <-> OVEJA (SIN FANTASMAS EN CHUNKS)
        // --------------------------------------------------
        if (playerPos && distToPlayer < 1.18 && distToPlayer > 0.0001) {
            const push = 1.18 - distToPlayer;
            const nx = (playerPos.x - model.position.x) / distToPlayer;
            const nz = (playerPos.z - model.position.z) / distToPlayer;
            playerPos.x += nx * push;
            playerPos.z += nz * push;
        }

        // --------------------------------------------------
        // ASENTAMIENTO EN PENDIENTE DEL TERRENO Y ANIMACIÓN VISUAL
        // --------------------------------------------------
        const fx = Math.sin(sheep.currentYaw);
        const fz = Math.cos(sheep.currentYaw);
        const rx = fz;
        const rz = -fx;

        const hC = getHeightAt(model.position.x, model.position.z);
        const hF = getHeightAt(model.position.x + fx * 0.48, model.position.z + fz * 0.48);
        const hB = getHeightAt(model.position.x - fx * 0.48, model.position.z - fz * 0.48);
        const hR = getHeightAt(model.position.x + rx * 0.32, model.position.z + rz * 0.32);
        const hL = getHeightAt(model.position.x - rx * 0.32, model.position.z - rz * 0.32);

        const targetPitch = Math.max(-0.24, Math.min(0.24, -Math.atan2(hF - hB, 0.96)));
        const targetRoll = Math.max(-0.18, Math.min(0.18, Math.atan2(hR - hL, 0.64)));
        sheep.currentPitch += (targetPitch - sheep.currentPitch) * Math.min(1, dt * 8.0);
        sheep.currentRoll += (targetRoll - sheep.currentRoll) * Math.min(1, dt * 8.0);

        let hopY = 0;
        if (sheep.hopPhase > 0) {
            sheep.hopPhase = Math.max(0, sheep.hopPhase - dt * 10.5);
            hopY = Math.sin(sheep.hopPhase) * 0.24;
        }

        model.position.y = hC + sheep.groundOffset + hopY;
        model.rotation.set(sheep.currentPitch, sheep.currentYaw, sheep.currentRoll);

        if (sheep.contactShadow) {
            sheep.contactShadow.position.y = Math.max(0.015, 0.035 - hopY) / sheep.scale;
        }

        if (model.visible) {
            if (sheep.mixer) {
                sheep.mixer.update(dt);
            }
            applyProceduralSheepAnimation(sheep, dt);
        }
    }
}

export function getSheepFlock() {
    return sheepFlock;
}

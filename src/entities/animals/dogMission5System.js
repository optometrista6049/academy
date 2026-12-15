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
import { loadModel } from '../../systems/modelLoader.js';
import { getHeightAt } from '../../terrain/terrainHeight.js';
import { riverSpline, isPointInRiverWater } from '../../terrain/riverPath.js';
import { isPointNearBridge } from '../../environment/bridgeSystem.js';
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
const DOG_DESIRED_HEIGHT = 0.84;
const STEALTH_FLEE_RADIUS = 6.5;
const SPOT_T_VALUES = [0.438, 0.415, 0.392, 0.368, 0.344, 0.320];

let dogModel = null;
let dogGroundOffset = 0;
let dogMixer = null;
let currentAction = null;
let currentClipName = '';
const dogActions = {};
let headBone = null;
let snoutTipNode = null;
let proceduralDogRig = null;

let docGroup = null;
let docMesh = null;
let docTargetCollider = null;
let dogHitCollider = null;

const bankSpots = [];
let dogState = 'hidden'; // 'hidden' | 'roam' | 'play_idle' | 'distracted_drink' | 'alert_flee' | 'tug_of_war' | 'completed_away'
let currentSpotIndex = 0;
let targetSpotIndex = 1;
let stateTimer = 0;
let drinkWaitCooldown = 1.5;
let tugActionTimer = 0;
let isDogCurrentlyTugging = false;
let initialized = false;
let noticeBannerEl = null;
let noticeBannerTimer = null;

// Vectores reutilizables (Zero-GC en el bucle por frame)
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _snoutLocalOffset = new THREE.Vector3(0, 0.04, 0.24);

function buildBankSpots() {
    bankSpots.length = 0;
    for (let i = 0; i < SPOT_T_VALUES.length; i++) {
        const t = SPOT_T_VALUES[i];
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

        const wetOffset = 4.65;
        let dryOffset = 6.25;
        let wetX = Math.min(229.0, center.x + nx * wetOffset);
        let wetZ = Math.min(222.0, center.z + nz * wetOffset);
        let dryX = Math.min(229.5, center.x + nx * dryOffset);
        let dryZ = Math.min(222.5, center.z + nz * dryOffset);

        if (isPointNearBridge(dryX, dryZ, 3.6) || isPointInRiverWater(dryX, dryZ)) {
            dryOffset += 1.0;
            dryX = Math.min(229.5, center.x + nx * dryOffset);
            dryZ = Math.min(222.5, center.z + nz * dryOffset);
        }
        if (isPointInRiverWater(wetX, wetZ)) {
            wetX = Math.min(229.0, center.x + nx * (wetOffset + 0.55));
            wetZ = Math.min(222.0, center.z + nz * (wetOffset + 0.55));
        }

        bankSpots.push({
            index: i,
            t,
            wetPos: new THREE.Vector3(wetX, getHeightAt(wetX, wetZ), wetZ),
            dryPos: new THREE.Vector3(dryX, getHeightAt(dryX, dryZ), dryZ),
            waterLook: new THREE.Vector3(center.x + nx * 1.4, center.y, center.z + nz * 1.4),
            shoreLook: new THREE.Vector3(center.x + nx * 8.0, center.y, center.z + nz * 8.0)
        });
    }
}

function getSpotPoolForProgress() {
    const pieces = getRecoveredPiecesCount();
    if (pieces <= 0) return [0, 1, 2, 3];
    if (pieces === 1) return [2, 3, 4, 5];
    return [3, 4, 5];
}

function pickNextRandomSpotIndex(excludeIdx = -1) {
    const pool = getSpotPoolForProgress();
    const candidates = pool.filter((idx) => idx !== excludeIdx);
    const list = candidates.length > 0 ? candidates : pool;
    return list[Math.floor(Math.random() * list.length)] ?? 0;
}

function getSpotTargetPos(spot) {
    if (!spot) return null;
    return gameState.flags?.m05WetGrassFailed ? spot.dryPos : spot.wetPos;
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

function createDocumentVisual() {
    docGroup = new THREE.Group();
    docGroup.name = 'M05StolenDocument';

    // Hoja ligeramente curvada para que destaque natural en la hierba y el hocico
    const geo = new THREE.PlaneGeometry(0.48, 0.34, 8, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const arch = Math.cos((px / 0.24) * Math.PI * 0.5) * 0.018 + Math.sin((py / 0.17) * Math.PI) * 0.008;
        pos.setZ(i, arch);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
        color: 0xfefcf5,
        roughness: 0.72,
        metalness: 0.04,
        side: THREE.DoubleSide
    });

    const texUrl = resolveVersionedAssetUrl(DOC_TEXTURE_URL) || DOC_TEXTURE_URL;
    const texLoader = new THREE.TextureLoader();
    texLoader.load(texUrl, (tex) => {
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        mat.map = tex;
        mat.needsUpdate = true;
    });

    docMesh = new THREE.Mesh(geo, mat);
    docMesh.rotation.x = -Math.PI * 0.5;
    docMesh.castShadow = true;
    docMesh.receiveShadow = true;
    docGroup.add(docMesh);

    // Collider de puntería para raycast estable
    const targetGeo = new THREE.SphereGeometry(0.42, 10, 8);
    const targetMat = new THREE.MeshBasicMaterial({ visible: false });
    docTargetCollider = new THREE.Mesh(targetGeo, targetMat);
    docTargetCollider.userData = { m05TargetType: 'document' };
    docGroup.add(docTargetCollider);

    scene.add(docGroup);

    // Collider corporal del perro para distinguir si el tiro dio al perro y no al documento
    const dogColGeo = new THREE.SphereGeometry(0.56, 10, 8);
    const dogColMat = new THREE.MeshBasicMaterial({ visible: false });
    dogHitCollider = new THREE.Mesh(dogColGeo, dogColMat);
    dogHitCollider.userData = { m05TargetType: 'dog' };
    scene.add(dogHitCollider);
}

function updateDocumentScaleForPieces() {
    if (!docMesh) return;
    const pieces = getRecoveredPiecesCount();
    const scaleX = pieces === 0 ? 1.0 : (pieces === 1 ? 0.72 : 0.44);
    docMesh.scale.set(scaleX, 1.0, 1.0);
}

function syncDocumentTransform(delta, elapsed) {
    if (!docGroup || !dogModel) return;
    updateDocumentScaleForPieces();

    if (dogHitCollider) {
        dogHitCollider.position.set(
            dogModel.position.x,
            dogModel.position.y + 0.46,
            dogModel.position.z
        );
    }

    if (dogState === 'distracted_drink' || dogState === 'tug_of_war') {
        const forwardX = Math.sin(dogModel.rotation.y);
        const forwardZ = Math.cos(dogModel.rotation.y);
        const offsetDist = dogState === 'tug_of_war' ? 0.74 : 0.72;
        const dx = dogModel.position.x + forwardX * offsetDist;
        const dz = dogModel.position.z + forwardZ * offsetDist;
        const dy = getHeightAt(dx, dz) + 0.032;

        docGroup.position.set(dx, dy, dz);
        let jitterRot = 0;
        if (dogState === 'tug_of_war' && isDogCurrentlyTugging) {
            jitterRot = Math.sin(elapsed * 32) * 0.14;
            docGroup.position.x += Math.cos(elapsed * 26) * 0.03;
            docGroup.position.z += Math.sin(elapsed * 29) * 0.03;
        }
        docGroup.rotation.set(0, dogModel.rotation.y + 0.25 + jitterRot, 0);
        return;
    }

    // En la boca del perro mientras corretea o está alerta
    if (snoutTipNode && headBone) {
        dogModel.updateMatrixWorld(true);
        headBone.getWorldPosition(_tmpVecA);
        snoutTipNode.getWorldPosition(_tmpVecB);
        // Colocar justo entre las mandíbulas (82 % hacia la punta del hocico)
        docGroup.position.lerpVectors(_tmpVecA, _tmpVecB, 0.82);
        docGroup.position.y -= 0.03;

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
            dogModel.position.x + fx * 0.48,
            dogModel.position.y + 0.45,
            dogModel.position.z + fz * 0.48
        );
        docGroup.rotation.set(0.3, dogModel.rotation.y, 0);
    }

    void delta;
}

function enterState(nextState, duration = 2.0) {
    dogState = nextState;
    stateTimer = duration;

    if (nextState === 'roam') {
        playDogAnimation(['Walk', 'Gallop'], { fade: 0.2, timeScale: 1.05 });
    } else if (nextState === 'play_idle') {
        playDogAnimation(['Idle_2', 'Idle'], { fade: 0.25 });
    } else if (nextState === 'distracted_drink') {
        playDogAnimation(['Eating', 'Idle_2'], { fade: 0.25, timeScale: 0.92 });
    } else if (nextState === 'alert_flee') {
        playDogAnimation(['Gallop', 'Gallop_Jump', 'Walk'], { fade: 0.14, timeScale: 1.25 });
    } else if (nextState === 'tug_of_war') {
        isDogCurrentlyTugging = false;
        tugActionTimer = 0.6;
        playDogAnimation(['Idle', 'Idle_2'], { fade: 0.18 });
    }
}

export function showMission5Feedback(text, tone = 'info', durationMs = 3400) {
    if (!noticeBannerEl) {
        noticeBannerEl = document.createElement('div');
        noticeBannerEl.id = 'm05StatusToast';
        noticeBannerEl.style.cssText = [
            'position:fixed',
            'top:78px',
            'left:50%',
            'transform:translateX(-50%) translateY(-8px)',
            'max-width:min(560px, 90vw)',
            'padding:11px 18px',
            'border-radius:12px',
            'font-family:"Plus Jakarta Sans", system-ui, sans-serif',
            'font-size:14px',
            'font-weight:600',
            'line-height:1.35',
            'text-align:center',
            'color:#f8fafc',
            'background:rgba(15, 23, 42, 0.92)',
            'border:1px solid rgba(148, 163, 184, 0.35)',
            'box-shadow:0 12px 28px rgba(2, 6, 23, 0.42)',
            'pointer-events:none',
            'opacity:0',
            'z-index:920',
            'transition:opacity 0.22s ease, transform 0.22s ease'
        ].join(';');
        document.body.appendChild(noticeBannerEl);
    }

    const borders = {
        info: 'rgba(56, 189, 248, 0.6)',
        warn: 'rgba(245, 158, 11, 0.72)',
        danger: 'rgba(244, 63, 94, 0.75)',
        success: 'rgba(16, 185, 129, 0.78)'
    };
    noticeBannerEl.style.borderColor = borders[tone] || borders.info;
    noticeBannerEl.textContent = text;
    noticeBannerEl.style.opacity = '1';
    noticeBannerEl.style.transform = 'translateX(-50%) translateY(0)';

    if (noticeBannerTimer) clearTimeout(noticeBannerTimer);
    noticeBannerTimer = setTimeout(() => {
        if (noticeBannerEl) {
            noticeBannerEl.style.opacity = '0';
            noticeBannerEl.style.transform = 'translateX(-50%) translateY(-8px)';
        }
    }, durationMs);
}

function createProceduralShibaInu(startX, startZ) {
    const root = new THREE.Group();
    root.name = 'Mission5ShibaInuProcedural';

    const coatMat = new THREE.MeshStandardMaterial({ color: 0xd97724, roughness: 0.72 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfdf3dc, roughness: 0.76 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });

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
    } else if (dogState === 'tug_of_war') {
        headPivot.rotation.x = isDogCurrentlyTugging ? -0.18 : 0.14;
        headPivot.rotation.y = isDogCurrentlyTugging ? Math.sin(elapsed * 22) * 0.18 : 0;
    } else {
        headPivot.rotation.x = Math.sin(elapsed * 2.4) * 0.05;
        headPivot.rotation.y = 0;
    }
}

export async function loadDogMission5NPC() {
    buildBankSpots();
    const initialSpot = bankSpots[0];
    const startX = initialSpot ? initialSpot.wetPos.x : 213.0;
    const startZ = initialSpot ? initialSpot.wetPos.z : 186.5;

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

            model.traverse((node) => {
                const lowerName = (node.name || '').toLowerCase();
                if (!snoutTipNode && (lowerName === 'head_end' || lowerName.includes('snout') || lowerName.includes('jaw'))) {
                    snoutTipNode = node;
                }
                if (!headBone && node.isBone && lowerName.includes('head') && !lowerName.includes('head_end')) {
                    headBone = node;
                }
            });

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
    if (dogHitCollider) dogHitCollider.visible = false;

    if (!active) {
        dogState = 'hidden';
        return;
    }

    if (resetPosition || dogState === 'hidden' || dogState === 'completed_away') {
        const pool = getSpotPoolForProgress();
        currentSpotIndex = pool[0] ?? 0;
        targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
        const startSpot = bankSpots[currentSpotIndex];
        const pos = getSpotTargetPos(startSpot);
        if (pos) {
            dogModel.position.set(pos.x, getHeightAt(pos.x, pos.z) + dogGroundOffset, pos.z);
        }
        drinkWaitCooldown = 1.2;
        enterState('play_idle', 1.4);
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

export function triggerDogStartleAfterTugFail(reasonText = '¡La ventosa se ha soltado!') {
    isDogCurrentlyTugging = false;
    targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
    drinkWaitCooldown = 3.2;
    enterState('alert_flee', 2.4);
    showMission5Feedback(reasonText, 'warn', 3200);
}

export function triggerDogFleeAfterPieceRecovered(pieceNum) {
    isDogCurrentlyTugging = false;
    if (pieceNum >= 3) {
        dogState = 'completed_away';
        targetSpotIndex = bankSpots.length - 1;
        playDogAnimation(['Gallop'], { fade: 0.15, timeScale: 1.3 });
        stateTimer = 2.6;
        return;
    }

    targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
    drinkWaitCooldown = 3.6;
    enterState('alert_flee', 2.6);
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
        if (hitPoint.distanceTo(docGroup.position) <= 0.65) {
            hitTargetType = 'document';
        } else if (hitPoint.distanceTo(dogModel.position) <= 0.85) {
            hitTargetType = 'dog';
        }
    }

    if (!hitTargetType) {
        return { result: 'miss' };
    }

    if (hitTargetType === 'dog' && dogState !== 'distracted_drink') {
        playDogAnimation(['Idle_HitReact_Right', 'Jump_ToIdle'], { fade: 0.1, loopOnce: true });
        targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
        enterState('alert_flee', 2.0);
        showMission5Feedback('¡Casi! Espera a que deje el documento en la orilla y apunta al papel.', 'warn');
        return { result: 'hit_dog' };
    }

    // Si disparó sin esperar a que esté distraído con el documento en la orilla -> 100 % rebote
    if (dogState !== 'distracted_drink') {
        playDogAnimation(['Idle_HitReact_Left', 'Jump_ToIdle'], { fade: 0.1, loopOnce: true });
        targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
        drinkWaitCooldown = 2.8;
        enterState('alert_flee', 2.1);
        showMission5Feedback('¡Está atento y en movimiento! Espera en sigilo a que suelte el documento en la orilla.', 'warn');
        return { result: 'bounced_alert' };
    }

    // Encuentro 1: Fallo 100 % garantizado la primera vez que acierta sobre el borde mojado
    if (!gameState.flags?.m05WetGrassFailed) {
        gameState.flags.m05WetGrassFailed = true;
        saveGame();
        return { result: 'wet_edge_fail' };
    }

    // En la orilla seca: sella y entra al tira y afloja
    enterState('tug_of_war', 999);
    return { result: 'sealed' };
}

export function triggerWetEdgeDogReaction() {
    if (!dogModel) return;
    playDogAnimation(['Jump_ToIdle', 'Idle_HitReact_Left'], { fade: 0.1, loopOnce: true });
    targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
    drinkWaitCooldown = 3.0;
    enterState('alert_flee', 2.2);
}

export function updateDogMission5System(delta) {
    if (!initialized || !dogModel) return;

    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const shouldBeActive = isMission5DogPhaseActive();

    if (!shouldBeActive && dogState !== 'completed_away') {
        if (dogModel.visible) {
            dogModel.visible = false;
            if (docGroup) docGroup.visible = false;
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
        const exitSpot = bankSpots[bankSpots.length - 1];
        if (exitSpot) {
            const tx = exitSpot.dryPos.x + 2.5;
            const tz = exitSpot.dryPos.z + 2.5;
            const dx = tx - dogModel.position.x;
            const dz = tz - dogModel.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.3) {
                const step = Math.min(d, 5.2 * dt);
                dogModel.position.x += (dx / d) * step;
                dogModel.position.z += (dz / d) * step;
                dogModel.position.y = getHeightAt(dogModel.position.x, dogModel.position.z) + dogGroundOffset;
                dogModel.rotation.y = Math.atan2(dx, dz);
            }
        }
        if (docGroup) docGroup.visible = false;
        if (stateTimer <= 0) {
            dogModel.visible = false;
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
        (dogState === 'roam' || dogState === 'play_idle' || dogState === 'distracted_drink') &&
        playerDist < STEALTH_FLEE_RADIUS
    ) {
        targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
        drinkWaitCooldown = 3.0;
        enterState('alert_flee', 2.2);
        showMission5Feedback('¡Te has acercado demasiado! Mantén algo más de distancia en sigilo.', 'warn', 2800);
    }

    stateTimer -= dt;

    if (dogState === 'roam' || dogState === 'alert_flee') {
        const spot = bankSpots[targetSpotIndex] || bankSpots[0];
        const targetPos = getSpotTargetPos(spot);
        if (targetPos) {
            const dx = targetPos.x - dogModel.position.x;
            const dz = targetPos.z - dogModel.position.z;
            const dist = Math.hypot(dx, dz);
            const speed = dogState === 'alert_flee' ? 5.6 : 2.9;

            if (dist > 0.35) {
                const step = Math.min(dist, speed * dt);
                dogModel.position.x += (dx / dist) * step;
                dogModel.position.z += (dz / dist) * step;
                dogModel.position.y = getHeightAt(dogModel.position.x, dogModel.position.z) + dogGroundOffset;
                const desiredYaw = Math.atan2(dx, dz);
                let diff = desiredYaw - dogModel.rotation.y;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                dogModel.rotation.y += diff * Math.min(1, dt * 8.5);
            } else {
                currentSpotIndex = targetSpotIndex;
                // Al llegar a un punto de la orilla, orienta hacia el arroyo y decide beber si toca
                const lookPt = spot.waterLook;
                dogModel.rotation.y = Math.atan2(
                    lookPt.x - dogModel.position.x,
                    lookPt.z - dogModel.position.z
                );
                if (drinkWaitCooldown <= 0 || dogState === 'roam') {
                    enterState('distracted_drink', 5.8 + Math.random() * 1.4);
                    drinkWaitCooldown = 6.5;
                } else {
                    enterState('play_idle', 1.6);
                }
            }
        }
    } else if (dogState === 'play_idle') {
        if (stateTimer <= 0) {
            if (drinkWaitCooldown <= 0 && Math.random() < 0.72) {
                const spot = bankSpots[currentSpotIndex] || bankSpots[0];
                if (spot) {
                    dogModel.rotation.y = Math.atan2(
                        spot.waterLook.x - dogModel.position.x,
                        spot.waterLook.z - dogModel.position.z
                    );
                }
                enterState('distracted_drink', 5.8 + Math.random() * 1.2);
                drinkWaitCooldown = 6.5;
            } else {
                targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
                enterState('roam', 4.5);
            }
        }
    } else if (dogState === 'distracted_drink') {
        if (stateTimer <= 0) {
            targetSpotIndex = pickNextRandomSpotIndex(currentSpotIndex);
            drinkWaitCooldown = 2.6;
            enterState('roam', 4.5);
        }
    } else if (dogState === 'tug_of_war') {
        tugActionTimer += dt;
        // Mantener apoyado firme sobre la orilla
        dogModel.position.y = getHeightAt(dogModel.position.x, dogModel.position.z) + dogGroundOffset;
    }

    syncDocumentTransform(dt, elapsed);
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { loadModel }
from '../../systems/modelLoader.js';

import { addCollidable }
from '../collisions.js';

import { getHeightAt } from '../../terrain/terrainHeight.js';

import {
    registerWorldObject
}
from '../../systems/visibilitySystem.js';

let TeleronNPC;

let mixer;

let currentAction;

const actions = {};

import { getEntityTransform } from '../../systems/worldLayoutSystem.js';
import { resolveVersionedAssetUrl } from '../../systems/repoAssetResolver.js';

export function loadTeleronNPC(){

    console.log('LOAD TELERON NPC');
    const transform = getEntityTransform('npcs', 'Telerón', { x: 0, z: 5, rotationY: 0, scale: 1.8 });

    return loadModel(

        'assets/models/npc/TeleronNPC.glb',

        transform.x,
        transform.z,

        transform.scale || 1.8,

        (model,gltf)=>{

            console.log('TELERON MODEL LOADED');

            const initDesiredScale = transform.scale || 1.8;
            const rawHeightFactor = (model.scale.x || initDesiredScale) / initDesiredScale;

            TeleronNPC = model;
            TeleronNPC.userData = { isNPC: true, npcName: 'Telerón', type: 'npc', rawHeightFactor };

            if (transform.scaleXYZ && typeof transform.scaleXYZ === 'object') {
                const sx = Number(transform.scaleXYZ.x) || initDesiredScale;
                const sy = Number(transform.scaleXYZ.y) || initDesiredScale;
                const sz = Number(transform.scaleXYZ.z) || initDesiredScale;
                TeleronNPC.scale.set(sx * rawHeightFactor, sy * rawHeightFactor, sz * rawHeightFactor);
                const b = new THREE.Box3().setFromObject(TeleronNPC);
                if (!b.isEmpty()) {
                    const gOff = TeleronNPC.position.y - b.min.y;
                    TeleronNPC.position.y = getHeightAt(transform.x, transform.z) + gOff;
                    TeleronNPC.userData.relativeGroundOffset = gOff;
                }
            }
            if (typeof transform.relativeGroundOffset === 'number') {
                TeleronNPC.userData.relativeGroundOffset = transform.relativeGroundOffset;
                TeleronNPC.position.y = getHeightAt(transform.x, transform.z) + transform.relativeGroundOffset;
            }

            // Personalizar color de pelo: Pelirrojo (#d05e26)
            TeleronNPC.traverse((child)=>{
                if(child.isMesh && child.name === 'Hair'){
                    const hairMat = child.material.clone();
                    hairMat.map = null;
                    hairMat.color.set('#d05e26');
                    hairMat.roughness = 0.8;
                    hairMat.metalness = 0.1;
                    hairMat.skinning = true;
                    hairMat.needsUpdate = true;
                    child.material = hairMat;
                }
            });

			registerWorldObject(

            TeleronNPC,

            'npc'

            );

            if (typeof transform.rotationY === 'number' && (transform.rotationY !== 0 || transform.explicitRotation === true)) {
                TeleronNPC.rotation.y = transform.rotationY;
            } else {
                TeleronNPC.lookAt(

                    0,

                    TeleronNPC.position.y,

                    0

                );
            }

            TeleronNPC.userData.radius = 0.9;
            TeleronNPC.userData.hiddenByLayout = Boolean(transform.hidden);
            TeleronNPC.visible = !TeleronNPC.userData.hiddenByLayout;

            if (!TeleronNPC.userData.hiddenByLayout) {
                addCollidable(TeleronNPC);
            }

            mixer =
                new THREE.AnimationMixer(
                    TeleronNPC
                );

            gltf.animations.forEach((clip)=>{

                const isPanLoop = clip.name.toLowerCase().includes('pan_loop');
                const finalClip = isPanLoop ? tunePanLoopForPainting(clip, TeleronNPC, mixer) : clip;

                actions[clip.name] =

                    mixer.clipAction(finalClip);

            });

            if (findAnimation('pan_loop')) {
                playAnimationByKeyword('pan_loop');
            } else {
                playAnimationByKeyword('idle');
            }

            attachPaintbrushToLeftHand(TeleronNPC, transform);

        }

    );

}

function findBoneByCanonical(root, canonicalLower) {
    if (!root) return null;
    let found = null;
    root.traverse((obj) => {
        if (found) return;
        const clean = String(obj.name || '').toLowerCase().replace(/[._\s]/g, '');
        if (clean === canonicalLower) {
            found = obj;
        }
    });
    return found;
}

/**
 * Ajusta el clip Pan_Loop para que Telerón mantenga el brazo izquierdo elevado
 * a la altura del lienzo del caballete realizando pinceladas suaves en diagonal/vertical.
 */
function tunePanLoopForPainting(clip, modelRoot, animMixer) {
    const tunedClip = clip.clone();
    const matchTrack = (targetCanonical) => tunedClip.tracks.find((tr) => {
        const parts = String(tr.name || '').split('.');
        const prop = (parts.pop() || '').toLowerCase();
        const bone = parts.join('.').toLowerCase().replace(/[._\s]/g, '');
        return prop === 'quaternion' && bone === targetCanonical;
    });

    const upperTrack = matchTrack('upperarml');
    const lowerTrack = matchTrack('lowerarml');
    const shoulderTrack = matchTrack('shoulderl');
    if (!upperTrack || !upperTrack.times || upperTrack.times.length < 2) {
        return tunedClip;
    }

    const frameCount = upperTrack.times.length;
    const peakIdx = Math.min(frameCount - 1, Math.round((frameCount - 1) * 0.75));
    const tPeak = upperTrack.times[peakIdx];

    const upperBone = findBoneByCanonical(modelRoot, 'upperarml');
    const parentWorldQuat = new THREE.Quaternion();
    const peakUpperQuat = new THREE.Quaternion().fromArray(upperTrack.values, peakIdx * 4);

    if (upperBone && upperBone.parent) {
        const tempAction = animMixer.clipAction(tunedClip);
        const savedModelQuat = modelRoot.quaternion.clone();
        modelRoot.quaternion.identity();
        tempAction.reset();
        tempAction.setLoop(THREE.LoopRepeat);
        tempAction.play();
        animMixer.setTime(tPeak);
        modelRoot.updateMatrixWorld(true);
        upperBone.parent.getWorldQuaternion(parentWorldQuat);
        tempAction.stop();
        animMixer.setTime(0);
        modelRoot.quaternion.copy(savedModelQuat);
        modelRoot.updateMatrixWorld(true);
    }

    const invParentQuat = parentWorldQuat.clone().invert();
    const pitchAxis = new THREE.Vector3(1, 0, 0);
    const yawAxis = new THREE.Vector3(0, 1, 0);
    const worldPitchQuat = new THREE.Quaternion();
    const worldYawQuat = new THREE.Quaternion();
    const strokeQuat = new THREE.Quaternion();
    const frameQuat = new THREE.Quaternion();

    // Mantener hombro y antebrazo en postura firme de pintor frente al lienzo
    [shoulderTrack, lowerTrack].forEach((tr) => {
        if (!tr || !tr.times || tr.times.length === 0) return;
        const pIdx = Math.min(tr.times.length - 1, Math.round((tr.times.length - 1) * 0.75));
        const qPeak = new THREE.Quaternion().fromArray(tr.values, pIdx * 4);
        for (let i = 0; i < tr.times.length; i++) {
            qPeak.toArray(tr.values, i * 4);
        }
    });

    // Pincelada fluida: brazo ligeramente elevado + barrido vertical/diagonal suave
    const dur = Math.max(0.001, tunedClip.duration || upperTrack.times[frameCount - 1] || 0.67);
    for (let i = 0; i < frameCount; i++) {
        const u = upperTrack.times[i] / dur;
        const phase = u * Math.PI * 2;
        const pitchRad = (-16 + 11 * Math.sin(phase)) * (Math.PI / 180);
        const yawRad = (4 + 6 * Math.sin(phase * 2 + 0.8)) * (Math.PI / 180);

        worldPitchQuat.setFromAxisAngle(pitchAxis, pitchRad);
        worldYawQuat.setFromAxisAngle(yawAxis, yawRad);
        strokeQuat.copy(worldYawQuat).multiply(worldPitchQuat);

        frameQuat
            .copy(invParentQuat)
            .multiply(strokeQuat)
            .multiply(parentWorldQuat)
            .multiply(peakUpperQuat);
        frameQuat.toArray(upperTrack.values, i * 4);
    }

    return tunedClip;
}

/**
 * Acopla el modelo Pincel_Pintor.glb a la mano izquierda de Telerón,
 * compensando la escala 100x del armature y calibrando su tamaño y ángulo de agarre.
 */
function attachPaintbrushToLeftHand(modelRoot, transform) {
    if (!modelRoot) return;
    const attachBone = findBoneByCanonical(modelRoot, 'lowerarml') || findBoneByCanonical(modelRoot, 'index1l');
    if (!attachBone) return;

    const existing = attachBone.getObjectByName('teleronBrushSocket');
    if (existing) return;

    const brushSocket = new THREE.Group();
    brushSocket.name = 'teleronBrushSocket';
    // Posición exacta en el hueco de los dedos (entre Pulgar e Índice/Corazón en LowerArmL)
    if (attachBone.name.toLowerCase().includes('lowerarm')) {
        brushSocket.position.set(-0.0008, 0.0074, 0.0001);
    } else {
        brushSocket.position.set(0, 0.0024, 0);
    }
    attachBone.add(brushSocket);

    // Compensar escala acumulada del hueso/armature para trabajar en metros reales
    modelRoot.updateMatrixWorld(true);
    const boneWorldScale = new THREE.Vector3();
    attachBone.getWorldScale(boneWorldScale);
    if (boneWorldScale.x > 0.0001 && boneWorldScale.y > 0.0001 && boneWorldScale.z > 0.0001) {
        brushSocket.scale.set(
            1 / boneWorldScale.x,
            1 / boneWorldScale.y,
            1 / boneWorldScale.z
        );
    }

    const baseHeight = Number(transform?.scaleXYZ?.y || transform?.scale || 1.8);
    const heightRatio = Math.max(0.4, baseHeight / 1.8);
    // Longitud del pincel ~30.8cm para un personaje de 1.80m (proporción realista de taller)
    const brushScale = 0.72 * heightRatio;

    const brushHolder = new THREE.Group();
    brushHolder.name = 'teleronBrushHolder';
    brushHolder.scale.setScalar(brushScale);
    brushHolder.rotation.set(0.10, 0, -0.24);
    brushSocket.add(brushHolder);

    const brushUrl = resolveVersionedAssetUrl('assets/models/custom/Pincel_Pintor.glb') || 'assets/models/custom/Pincel_Pintor.glb';
    const loader = new GLTFLoader();
    loader.load(
        brushUrl,
        (gltf) => {
            const brushMesh = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!brushMesh) return;
            brushMesh.name = 'TeleronPincelPintor';
            // Centrar zona de agarre del mango dentro de la palma (cola atrás, cerdas al frente)
            brushMesh.position.set(0, -0.155, 0);
            brushMesh.traverse((node) => {
                if (node.isMesh) {
                    node.castShadow = true;
                    node.receiveShadow = true;
                }
            });
            brushHolder.add(brushMesh);
        },
        undefined,
        (err) => {
            console.warn('[TeleronNPC] No se pudo cargar Pincel_Pintor.glb para la mano de Telerón:', err);
        }
    );
}

function findAnimation(keyword){

    keyword = keyword.toLowerCase();

    if (keyword === 'pan' || keyword === 'pan_loop') {
        const loopMatch = Object.keys(actions).find(n => n.toLowerCase().includes('pan_loop'));
        if (loopMatch) return actions[loopMatch];
    }

    for(const name in actions){

        if(
            name
            .toLowerCase()
            .includes(keyword)
        ){

            return actions[name];

        }

    }

    return null;

}

export function playAnimationByKeyword(keyword){

    const action =
        findAnimation(keyword);

    if(!action) return;

    if(currentAction){

        currentAction.fadeOut(0.3);

    }

    currentAction = action;

    currentAction.reset();

    currentAction.fadeIn(0.3);

    currentAction.timeScale = String(keyword || '').toLowerCase().includes('pan') ? 0.56 : 1;

    currentAction.setLoop(
        THREE.LoopRepeat
    );

    currentAction.play();

}

export function updateTeleronNPC(delta){

    if(

        !TeleronNPC ||

        !TeleronNPC.visible

    ) return;

    if(mixer){

        mixer.update(delta);

    }

}

export function getTeleronNPC(){

    return TeleronNPC;

}
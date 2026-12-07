import * as THREE from 'three';

import { loadModel }

from '../../systems/modelLoader.js';

import { addCollidable }

from '../collisions.js';

import { getHeightAt } from '../../terrain/terrainHeight.js';

import {

    registerWorldObject

}
from '../../systems/visibilitySystem.js';

let TelerinNPC;

let mixer;

let currentAction;

const actions = {};

import { getEntityTransform } from '../../systems/worldLayoutSystem.js';
import { resolveVersionedAssetUrl } from '../../systems/repoAssetResolver.js';

export function loadTelerinNPC(){

    console.log('LOAD TELERIN NPC');
    const transform = getEntityTransform('npcs', 'Telerín', { x: -4, z: 2, rotationY: 0, scale: 1.8 });
    const modelUrl = resolveVersionedAssetUrl('assets/models/npc/TelerinNPC.glb') || 'assets/models/npc/TelerinNPC.glb';

    return loadModel(

        modelUrl,

        transform.x,
        transform.z,

        transform.scale || 1.8,

        (model,gltf)=>{

            console.log('TELERIN MODEL LOADED');

            const initDesiredScale = transform.scale || 1.8;
            const rawHeightFactor = (model.scale.x || initDesiredScale) / initDesiredScale;

            TelerinNPC = model;
            TelerinNPC.userData = { isNPC: true, npcName: 'Telerín', type: 'npc', rawHeightFactor };

            if (transform.scaleXYZ && typeof transform.scaleXYZ === 'object') {
                const sx = Number(transform.scaleXYZ.x) || initDesiredScale;
                const sy = Number(transform.scaleXYZ.y) || initDesiredScale;
                const sz = Number(transform.scaleXYZ.z) || initDesiredScale;
                TelerinNPC.scale.set(sx * rawHeightFactor, sy * rawHeightFactor, sz * rawHeightFactor);
                const b = new THREE.Box3().setFromObject(TelerinNPC);
                if (!b.isEmpty()) {
                    const gOff = TelerinNPC.position.y - b.min.y;
                    TelerinNPC.position.y = getHeightAt(transform.x, transform.z) + gOff;
                    TelerinNPC.userData.relativeGroundOffset = gOff;
                }
            }
            if (typeof transform.relativeGroundOffset === 'number') {
                TelerinNPC.userData.relativeGroundOffset = transform.relativeGroundOffset;
                TelerinNPC.position.y = getHeightAt(transform.x, transform.z) + transform.relativeGroundOffset;
            }

            // Personalizar color de pelo: Castaño (#5a3825)
            TelerinNPC.traverse((child)=>{
                if(child.isMesh && child.name === 'Hair'){
                    const hairMat = child.material.clone();
                    hairMat.map = null;
                    hairMat.color.set('#5a3825');
                    hairMat.roughness = 0.8;
                    hairMat.metalness = 0.1;
                    hairMat.skinning = true;
                    hairMat.needsUpdate = true;
                    child.material = hairMat;
                }
            });
			
			registerWorldObject(

            TelerinNPC,

            'npc'

             );

            if (typeof transform.rotationY === 'number' && (transform.rotationY !== 0 || transform.explicitRotation === true)) {
                TelerinNPC.rotation.y = transform.rotationY;
            } else {
                TelerinNPC.lookAt(

                    0,

                    TelerinNPC.position.y,

                    0

                );
            }

            TelerinNPC.userData.radius = 0.9;
            TelerinNPC.userData.hiddenByLayout = Boolean(transform.hidden);
            TelerinNPC.visible = !TelerinNPC.userData.hiddenByLayout;

            if (!TelerinNPC.userData.hiddenByLayout) {
                addCollidable(TelerinNPC);
            }

            mixer =
                new THREE.AnimationMixer(
                    TelerinNPC
                );

            gltf.animations.forEach((clip)=>{

                const isPanLoop = clip.name.toLowerCase().includes('pan_loop');
                const finalClip = isPanLoop ? tunePanLoopHorizontalHigh(clip, TelerinNPC, mixer) : clip;

                actions[clip.name] =

                    mixer.clipAction(finalClip);

            });

            if (!findAnimation('pan_loop')) {
                playAnimationByKeyword('idle');
            } else {
                playAnimationByKeyword('pan_loop');
            }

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
 * Ajusta el clip Pan_Loop para que el brazo izquierdo de Telerín no baje:
 * mantiene la altura máxima de la animación y realiza un barrido horizontal
 * suave sobre los papeles de la mesa.
 */
function tunePanLoopHorizontalHigh(clip, modelRoot, animMixer) {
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

    // En Pan_Loop la parte más elevada del brazo está en ~75% del ciclo
    const frameCount = upperTrack.times.length;
    const peakIdx = Math.min(frameCount - 1, Math.round((frameCount - 1) * 0.75));
    const tPeak = upperTrack.times[peakIdx];

    // Muestrear la orientación real de Shoulder.L en espacio local del modelo en tPeak
    const shoulderBone = findBoneByCanonical(modelRoot, 'shoulderl');
    const upperBone = findBoneByCanonical(modelRoot, 'upperarml');
    const parentWorldQuat = new THREE.Quaternion();
    const peakUpperQuat = new THREE.Quaternion().fromArray(upperTrack.values, peakIdx * 4);

    if (shoulderBone && upperBone && upperBone.parent) {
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
    const upAxis = new THREE.Vector3(0, 1, 0);
    const worldYawQuat = new THREE.Quaternion();
    const frameQuat = new THREE.Quaternion();

    // Fijar hombro y antebrazo izquierdo en la postura alta para evitar cualquier caída vertical
    [shoulderTrack, lowerTrack].forEach((tr) => {
        if (!tr || !tr.times || tr.times.length === 0) return;
        const pIdx = Math.min(tr.times.length - 1, Math.round((tr.times.length - 1) * 0.75));
        const qPeak = new THREE.Quaternion().fromArray(tr.values, pIdx * 4);
        for (let i = 0; i < tr.times.length; i++) {
            qPeak.toArray(tr.values, i * 4);
        }
    });

    // Barrido horizontal puro alrededor del eje vertical Y a la altura máxima
    const dur = Math.max(0.001, tunedClip.duration || upperTrack.times[frameCount - 1] || 0.67);
    for (let i = 0; i < frameCount; i++) {
        const u = upperTrack.times[i] / dur;
        const angleRad = (-8 + 12 * Math.sin(u * Math.PI * 2)) * (Math.PI / 180);
        worldYawQuat.setFromAxisAngle(upAxis, angleRad);
        frameQuat
            .copy(invParentQuat)
            .multiply(worldYawQuat)
            .multiply(parentWorldQuat)
            .multiply(peakUpperQuat);
        frameQuat.toArray(upperTrack.values, i * 4);
    }

    return tunedClip;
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

    currentAction.timeScale = String(keyword || '').toLowerCase().includes('pan') ? 0.58 : 1;

    currentAction.setLoop(
        THREE.LoopRepeat
    );

    currentAction.play();

}

export function updateTelerinNPC(delta){

    if(

        !TelerinNPC ||

        !TelerinNPC.visible

    ) return;

    if(mixer){

        mixer.update(delta);

    }

}

export function getTelerinNPC(){

    return TelerinNPC;

}
import * as THREE from 'three';

import { camera }
from '../core/camera.js';

import { runtimeState }
from '../state/runtimeState.js';

import { getHeightAt }
from '../terrain/terrainHeight.js';

import { getBridgeHeight }
from '../environment/bridgeSystem.js';

import { collide }
from '../systems/collisionSystem.js';

import { applyWorldBounds }
from '../systems/worldBounds.js';

import {

    getJoystickInput

} from '../mobile/mobileJoystick.js';

import {
    isInputLocked
} from '../systems/inputLockSystem.js';

import {
    isSuctionAimingActive
} from '../systems/suctionPistolSystem.js';

// Vectores reutilizables para cálculo de movimiento (Zero-Allocation por frame)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _move = new THREE.Vector3();
const _stepMove = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _nextPosX = new THREE.Vector3();
const _nextPosZ = new THREE.Vector3();

export function updateMovement(delta){

    const player = runtimeState.player;

if(!player) return false;

if(runtimeState.isGodMode) return false;

if(isInputLocked()){

    return false;

}

    // =========================
    // DIRECCIONES CAMARA
    // =========================

    camera.getWorldDirection(_forward);
    _forward.y = 0;
    if (_forward.lengthSq() < 0.0001 || !Number.isFinite(_forward.x) || !Number.isFinite(_forward.z)) {
        _forward.set(0, 0, 1);
    } else {
        _forward.normalize();
    }

    _right.crossVectors(_forward, _up);
    if (_right.lengthSq() < 0.0001 || !Number.isFinite(_right.x) || !Number.isFinite(_right.z)) {
        _right.set(1, 0, 0);
    } else {
        _right.normalize();
    }

    // =========================
    // INPUT
    // =========================

    _move.set(0, 0, 0);

    const keys = runtimeState.keys;
    let fwdInput = 0;
    let rightInput = 0;

    // teclado
    if (keys.w) fwdInput += 1;
    if (keys.s) fwdInput -= 1;
    if (keys.a) rightInput -= 1;
    if (keys.d) rightInput += 1;

    // joystick móvil
    const joy = getJoystickInput();

    if (joy.active) {
        fwdInput += joy.y;
        rightInput += joy.x;
    }

    // =========================
    // SIN MOVIMIENTO
    // =========================

    const inputLenSq = fwdInput * fwdInput + rightInput * rightInput;
    if (inputLenSq <= 0.000001) {
        return false;
    }

    // =========================
    // VELOCIDAD
    // =========================

    const invLen = 1 / Math.sqrt(inputLenSq);
    const normFwd = fwdInput * invLen;
    const normRight = rightInput * invLen;

    let totalDistance = 0;
    if (isSuctionAimingActive()) {
        // En modo apuntar: 4.6 m/s adelante/atrás y 3.8 m/s lateral (elipse suave en diagonal)
        const vz = normFwd * 4.6;
        const vx = normRight * 3.8;
        totalDistance = Math.hypot(vx, vz) * delta;
        _move.addScaledVector(_forward, vz * delta);
        _move.addScaledVector(_right, vx * delta);
    } else {
        const moveSpeed = 6;
        totalDistance = moveSpeed * delta;
        _move.addScaledVector(_forward, normFwd * totalDistance);
        _move.addScaledVector(_right, normRight * totalDistance);
    }

    // =========================
    // ROTACION
    // =========================

    const angle =
        Math.atan2(_move.x, _move.z);

    player.rotation.y = angle;

    // =========================
    // SUB-STEPPING FÍSICO DE SEGURIDAD
    // =========================
    // Si la distancia supera 15 cm por frame, se divide en micro-pasos
    // para evitar tunelación a través de obstáculos o pilares.

    const MAX_SUBSTEP = 0.15;
    const steps = Math.max(1, Math.ceil(totalDistance / MAX_SUBSTEP));
    _stepMove.copy(_move).multiplyScalar(1 / steps);

    for (let s = 0; s < steps; s++) {
        _nextPos.copy(player.position).add(_stepMove);
        applyWorldBounds(_nextPos);

        if (!collide(_nextPos, player.position)) {
            player.position.copy(_nextPos);
        } else {
            // Deslizamiento sobre superficies (componente X y Z independientes)
            _nextPosX.copy(player.position);
            _nextPosX.x += _stepMove.x;
            applyWorldBounds(_nextPosX);
            if (Math.abs(_stepMove.x) > 0.001 && !collide(_nextPosX, player.position)) {
                player.position.copy(_nextPosX);
            } else {
                _nextPosZ.copy(player.position);
                _nextPosZ.z += _stepMove.z;
                applyWorldBounds(_nextPosZ);
                if (Math.abs(_stepMove.z) > 0.001 && !collide(_nextPosZ, player.position)) {
                    player.position.copy(_nextPosZ);
                }
            }
        }
    }

    // =========================
    // ALTURA TERRENO / PUENTE
    // =========================

    const bridgeHeight = getBridgeHeight(
        player.position.x,
        player.position.z,
        player.position.y
    );

    const groundHeight = getHeightAt(
        player.position.x,
        player.position.z
    );

    const surfaceHeight = (bridgeHeight !== null) ? bridgeHeight : groundHeight;

    player.position.y = surfaceHeight + runtimeState.playerHeightOffset;

    return true;

}
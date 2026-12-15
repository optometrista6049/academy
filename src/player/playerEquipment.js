/* ======================================================
   MONTESERIN ACADEMY - PLAYER EQUIPMENT SYSTEM
   Sistema de acoplamiento de objetos 3D al Player
   Soporte para Three.js procedural y modelos GLB
   Puntos de anclaje (Sockets): rightHand, leftHand, back, head
   Normalización matemática de escala 1:1 independiente de armatures
   ====================================================== */

import * as THREE from 'three';
import { loadCustomGlbAsset } from '../systems/customGlbLoader.js';
import { getCustomItemById, buildThreeMeshFromCode } from '../systems/customItemStorage.js';
import { deepDisposeObject } from '../systems/worldObjectsManager.js';

export const playerEquipment = {
    initialized: false,
    playerModel: null,
    bones: {
        rightHand: null,
        leftHand: null,
        back: null,
        head: null
    },
    sockets: {
        rightHand: null,
        leftHand: null,
        back: null,
        head: null
    },
    equipped: {
        rightHand: null,
        leftHand: null,
        back: null,
        head: null
    }
};

export const SUCTION_PISTOL_EQUIP_TRANSFORM = {
    socket: 'rightHand',
    position: { x: -0.09, y: 0.4, z: 0.08 },
    rotation: { x: -45, y: 0, z: 180 },
    scale: 1
};

/**
 * Busca de forma flexible y robusta un hueso en la jerarquía del modelo GLTF.
 */
function findModelBone(model, candidateNames) {
    let found = null;
    model.traverse((node) => {
        if (found || !node.isBone) return;
        const name = (node.name || '').toLowerCase();
        for (const candidate of candidateNames) {
            if (typeof candidate === 'string') {
                if (name === candidate.toLowerCase() || name.includes(candidate.toLowerCase())) {
                    found = node;
                    return;
                }
            } else if (Array.isArray(candidate)) {
                if (candidate.every((kw) => name.includes(kw.toLowerCase()))) {
                    found = node;
                    return;
                }
            }
        }
    });
    return found;
}

/**
 * Inicializa los puntos de anclaje (sockets) en el modelo del jugador.
 * Normaliza las escalas mundiales para evitar desproporciones causadas por armatures Blender.
 */
export function initPlayerEquipment(playerModel) {
    if (!playerModel) return;

    playerEquipment.playerModel = playerModel;
    playerEquipment.bones = { rightHand: null, leftHand: null, back: null, head: null };
    playerEquipment.sockets = { rightHand: null, leftHand: null, back: null, head: null };

    // Buscar huesos exactos en RobotAnimado.glb o variantes
    playerEquipment.bones.rightHand = findModelBone(playerModel, [
        'Palm2R', 'Palm1R', 'Palm3R', ['palm', 'r'], ['hand', 'r'], 'LowerArmR'
    ]);

    playerEquipment.bones.leftHand = findModelBone(playerModel, [
        'Palm2L', 'Palm1L', 'Palm3L', ['palm', 'l'], ['hand', 'l'], 'LowerArmL'
    ]);

    playerEquipment.bones.back = findModelBone(playerModel, [
        'Torso_1', 'Torso', 'Chest', 'Spine2', 'Spine', 'Abdomen', 'Body'
    ]);

    playerEquipment.bones.head = findModelBone(playerModel, [
        'Head', 'Neck'
    ]);

    // Crear grupos socket y anclarlos con normalización métrica
    setupSocket('rightHand', playerEquipment.bones.rightHand, new THREE.Vector3(0.35, 0.75, 0.25));
    setupSocket('leftHand', playerEquipment.bones.leftHand, new THREE.Vector3(-0.35, 0.75, 0.25));
    setupSocket('back', playerEquipment.bones.back, new THREE.Vector3(0.0, 0.95, -0.25));
    setupSocket('head', playerEquipment.bones.head, new THREE.Vector3(0.0, 1.45, 0.05));

    playerEquipment.initialized = true;
    console.log('[PlayerEquipment] Sistema inicializado en sockets:', Object.keys(playerEquipment.sockets));
}

function setupSocket(socketName, bone, fallbackPos) {
    const socketGroup = new THREE.Group();
    socketGroup.name = `socket_${socketName}`;

    if (bone) {
        bone.add(socketGroup);
        // Contrarrestar la escala acumulada del armature para que los ítems mantengan escala métrica 1.0
        playerEquipment.playerModel?.updateMatrixWorld(true);
        const boneWorldScale = new THREE.Vector3();
        bone.getWorldScale(boneWorldScale);
        if (boneWorldScale.x !== 0 && boneWorldScale.y !== 0 && boneWorldScale.z !== 0) {
            socketGroup.scale.set(
                1 / boneWorldScale.x,
                1 / boneWorldScale.y,
                1 / boneWorldScale.z
            );
        }
    } else if (playerEquipment.playerModel) {
        socketGroup.position.copy(fallbackPos);
        playerEquipment.playerModel.add(socketGroup);
        const modelScale = new THREE.Vector3();
        playerEquipment.playerModel.getWorldScale(modelScale);
        if (modelScale.x !== 0 && modelScale.y !== 0 && modelScale.z !== 0) {
            socketGroup.scale.set(
                1 / modelScale.x,
                1 / modelScale.y,
                1 / modelScale.z
            );
        }
    }

    playerEquipment.sockets[socketName] = socketGroup;
}

/**
 * Acopla un objeto 3D en un socket con posición, rotación y escala ajustables.
 */
export function equipItem(socketName, item3D, transform = {}) {
    const socket = playerEquipment.sockets[socketName];
    if (!socket) {
        console.warn(`[PlayerEquipment] Socket no encontrado: ${socketName}`);
        return false;
    }

    // Retirar objeto previo si existe
    unequipItem(socketName);

    // Ajustar transformaciones
    const pos = transform.position || { x: 0, y: 0, z: 0 };
    const rot = transform.rotation || { x: 0, y: 0, z: 0 };
    
    let scaleX = 1.0, scaleY = 1.0, scaleZ = 1.0;
    if (typeof transform.scale === 'number') {
        scaleX = scaleY = scaleZ = transform.scale;
    } else if (typeof transform.scale === 'object' && transform.scale !== null) {
        scaleX = transform.scale.x ?? 1.0;
        scaleY = transform.scale.y ?? 1.0;
        scaleZ = transform.scale.z ?? 1.0;
    }

    item3D.position.set(pos.x, pos.y, pos.z);
    item3D.rotation.set(
        THREE.MathUtils.degToRad(rot.x),
        THREE.MathUtils.degToRad(rot.y),
        THREE.MathUtils.degToRad(rot.z)
    );
    item3D.scale.set(scaleX, scaleY, scaleZ);

    // Opción A: Asegurar que los detectores no emitan luces dinámicas que alteren el sombreado del robot o proyecten halos en el suelo
    if (item3D && (item3D.name === "DetectorDeMetales" || item3D.name?.toLowerCase().includes("detector"))) {
        const lightsToRemove = [];
        item3D.traverse((child) => {
            if (child.isLight) lightsToRemove.push(child);
        });
        lightsToRemove.forEach((light) => {
            if (light.parent) light.parent.remove(light);
        });
    }

    socket.add(item3D);
    playerEquipment.equipped[socketName] = {
        mesh: item3D,
        transform: { 
            position: { ...pos }, 
            rotation: { ...rot }, 
            scale: typeof transform.scale === 'number' ? transform.scale : { x: scaleX, y: scaleY, z: scaleZ } 
        }
    };

    return true;
}

/**
 * Retira el objeto del socket especificado.
 */
export function unequipItem(socketName) {
    const socket = playerEquipment.sockets[socketName];
    if (!socket) return;

    while (socket.children.length > 0) {
        const child = socket.children[0];
        socket.remove(child);
        deepDisposeObject(child);
    }
    playerEquipment.equipped[socketName] = null;
}

/**
 * Ajusta en tiempo real la transformación del objeto actualmente equipado.
 */
export function updateEquippedTransform(socketName, { position, rotation, scale }) {
    const data = playerEquipment.equipped[socketName];
    if (!data || !data.mesh) return;

    if (position) {
        if (position.x !== undefined) data.mesh.position.x = position.x;
        if (position.y !== undefined) data.mesh.position.y = position.y;
        if (position.z !== undefined) data.mesh.position.z = position.z;
        data.transform.position = { ...data.mesh.position };
    }

    if (rotation) {
        if (rotation.x !== undefined) data.mesh.rotation.x = THREE.MathUtils.degToRad(rotation.x);
        if (rotation.y !== undefined) data.mesh.rotation.y = THREE.MathUtils.degToRad(rotation.y);
        if (rotation.z !== undefined) data.mesh.rotation.z = THREE.MathUtils.degToRad(rotation.z);
        data.transform.rotation = { ...rotation };
    }

    if (scale !== undefined) {
        if (typeof scale === 'number') {
            data.mesh.scale.set(scale, scale, scale);
            data.transform.scale = scale;
        } else if (typeof scale === 'object' && scale !== null) {
            const sx = scale.x ?? data.mesh.scale.x;
            const sy = scale.y ?? data.mesh.scale.y;
            const sz = scale.z ?? data.mesh.scale.z;
            data.mesh.scale.set(sx, sy, sz);
            data.transform.scale = { x: sx, y: sy, z: sz };
        }
    }
}

/**
 * Generador procedural de objetos 3D con Three.js a escala real (métrica natural).
 */
export function createProceduralItem(type) {
    const root = new THREE.Group();
    root.name = `item_${type}`;

    switch (type) {
        case 'flashlight': {
            // Linterna táctica robusta con proporciones naturales para la mano del robot
            // Empuñadura ergonómica
            const gripGeo = new THREE.CylinderGeometry(0.045, 0.048, 0.28, 16);
            const gripMat = new THREE.MeshStandardMaterial({ 
                color: 0x1f2937, 
                metalness: 0.85, 
                roughness: 0.35 
            });
            const grip = new THREE.Mesh(gripGeo, gripMat);
            grip.rotation.x = Math.PI / 2;
            root.add(grip);

            // Anillos tácticos de agarre antideslizante
            const ringGeo = new THREE.TorusGeometry(0.049, 0.007, 8, 20);
            const ringMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });
            [-0.06, 0.0, 0.06].forEach((zPos) => {
                const ring = new THREE.Mesh(ringGeo, ringMat);
                ring.position.z = zPos;
                root.add(ring);
            });

            // Cabezal reflector cónico metálico
            const headGeo = new THREE.CylinderGeometry(0.088, 0.052, 0.14, 18);
            const headMat = new THREE.MeshStandardMaterial({ 
                color: 0x9ca3af, 
                metalness: 0.95, 
                roughness: 0.2 
            });
            const head = new THREE.Mesh(headGeo, headMat);
            head.rotation.x = Math.PI / 2;
            head.position.z = 0.21;
            root.add(head);

            // Bisel dorado del reflector
            const bezelGeo = new THREE.TorusGeometry(0.088, 0.008, 8, 24);
            const bezel = new THREE.Mesh(bezelGeo, ringMat);
            bezel.position.z = 0.28;
            root.add(bezel);

            // Lente de cristal emisor de luz blanca/dorada
            const lensGeo = new THREE.CircleGeometry(0.082, 18);
            const lensMat = new THREE.MeshStandardMaterial({ 
                color: 0xffffff, 
                emissive: 0xfff9db, 
                emissiveIntensity: 1.2,
                roughness: 0.05 
            });
            const lens = new THREE.Mesh(lensGeo, lensMat);
            lens.position.z = 0.281;
            root.add(lens);

            // Luz suave integrada
            const light = new THREE.PointLight(0xfff3b0, 1.2, 5.0);
            light.position.set(0, 0, 0.40);
            root.add(light);
            break;
        }

        case 'key': {
            // Llave maestra dorada de Monteserín Academy
            const ringGeo = new THREE.TorusGeometry(0.09, 0.024, 12, 24);
            const keyMat = new THREE.MeshStandardMaterial({ 
                color: 0xd4af37, 
                metalness: 0.95, 
                roughness: 0.22 
            });
            const ring = new THREE.Mesh(ringGeo, keyMat);
            root.add(ring);

            const shaftGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.36, 14);
            const shaft = new THREE.Mesh(shaftGeo, keyMat);
            shaft.position.y = -0.20;
            root.add(shaft);

            const toothGeo = new THREE.BoxGeometry(0.08, 0.045, 0.025);
            const tooth1 = new THREE.Mesh(toothGeo, keyMat);
            tooth1.position.set(0.04, -0.32, 0);
            root.add(tooth1);

            const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.025), keyMat);
            tooth2.position.set(0.03, -0.25, 0);
            root.add(tooth2);
            break;
        }

        case 'notebook': {
            // Libreta / Diario de Campo Monteserín Academy
            const coverGeo = new THREE.BoxGeometry(0.28, 0.38, 0.045);
            const coverMat = new THREE.MeshStandardMaterial({ 
                color: 0x1b4332, 
                roughness: 0.45,
                metalness: 0.1 
            });
            const book = new THREE.Mesh(coverGeo, coverMat);
            root.add(book);

            // Bloque de páginas interiores
            const pagesGeo = new THREE.BoxGeometry(0.26, 0.36, 0.04);
            const pagesMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.85 });
            const pages = new THREE.Mesh(pagesGeo, pagesMat);
            pages.position.x = 0.01;
            root.add(pages);

            // Cinta elástica dorada de cierre
            const strapGeo = new THREE.BoxGeometry(0.02, 0.382, 0.048);
            const strapMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.3 });
            const strap = new THREE.Mesh(strapGeo, strapMat);
            strap.position.x = 0.08;
            root.add(strap);
            break;
        }

        case 'wrench': {
            // Llave inglesa mecánica de taller
            const shaftGeo = new THREE.BoxGeometry(0.055, 0.42, 0.03);
            const toolMat = new THREE.MeshStandardMaterial({ 
                color: 0x94a3b8, 
                metalness: 0.92, 
                roughness: 0.28 
            });
            const shaft = new THREE.Mesh(shaftGeo, toolMat);
            root.add(shaft);

            // Cabezal curvo de llave
            const headGeo = new THREE.TorusGeometry(0.085, 0.032, 10, 18, Math.PI * 1.5);
            const head = new THREE.Mesh(headGeo, toolMat);
            head.position.y = 0.22;
            root.add(head);

            // Anillo inferior
            const bottomGeo = new THREE.TorusGeometry(0.045, 0.018, 8, 16);
            const bottomRing = new THREE.Mesh(bottomGeo, toolMat);
            bottomRing.position.y = -0.22;
            root.add(bottomRing);
            break;
        }

        case 'card': {
            // Carnet oficial de aspirante físico sostenido en mano
            const cardGeo = new THREE.BoxGeometry(0.28, 0.40, 0.012);
            const cardMat = new THREE.MeshStandardMaterial({ 
                color: 0x2d6a4f, 
                roughness: 0.3, 
                metalness: 0.15 
            });
            const card = new THREE.Mesh(cardGeo, cardMat);
            root.add(card);

            // Marco dorado perimetral
            const borderGeo = new THREE.BoxGeometry(0.284, 0.404, 0.01);
            const borderMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.2 });
            const border = new THREE.Mesh(borderGeo, borderMat);
            root.add(border);
            break;
        }

        case 'suctionPistol': {
            // Pistola de juguete tipo lanzadora de agua con piezas voluminosas, colores vivos y ventosa frontal
            // Helper compatible con Three.js r128 (CapsuleGeometry no existe en r128)
            const createR128CapsuleGeometry = (radius = 0.04, length = 0.12, capSegs = 8, radialSegs = 16) => {
                const half = Math.max(0.001, length * 0.5);
                const cSeg = Math.max(3, capSegs);
                const pts = [];
                for (let i = 0; i <= cSeg; i++) {
                    const a = -Math.PI / 2 + (Math.PI / 2) * (i / cSeg);
                    pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * radius), -half + Math.sin(a) * radius));
                }
                for (let i = 0; i <= cSeg; i++) {
                    const a = (Math.PI / 2) * (i / cSeg);
                    pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * radius), half + Math.sin(a) * radius));
                }
                return new THREE.LatheGeometry(pts, Math.max(8, radialSegs));
            };

            const bodyMat = new THREE.MeshStandardMaterial({
                color: 0x1d4ed8, // Azul cobalto intenso (complementario del dorado)
                roughness: 0.24,
                metalness: 0.08
            });
            const blueMat = new THREE.MeshStandardMaterial({
                color: 0x0f172a, // Grafito oscuro para empuñadura y bomba (máximo contraste en mano dorada)
                roughness: 0.38,
                metalness: 0.10
            });
            const yellowMat = new THREE.MeshStandardMaterial({
                color: 0xf8fafc, // Blanco ártico para paneles, boquilla y ribetes
                roughness: 0.20,
                metalness: 0.05
            });
            const greenMat = new THREE.MeshStandardMaterial({
                color: 0xe11d48, // Rojo coral / fucsia vivo para remates y gatillo
                roughness: 0.26,
                metalness: 0.06
            });
            const tankMat = new THREE.MeshStandardMaterial({
                color: 0xbae6fd,
                transparent: true,
                opacity: 0.52,
                roughness: 0.08,
                metalness: 0.08
            });
            const waterCoreMat = new THREE.MeshStandardMaterial({
                color: 0x06b6d4,
                emissive: 0x0891b2,
                emissiveIntensity: 0.45,
                roughness: 0.12,
                metalness: 0.05
            });
            const suctionMat = new THREE.MeshStandardMaterial({
                color: 0xdc2626,
                roughness: 0.40,
                metalness: 0.02
            });
            const stemMat = new THREE.MeshStandardMaterial({
                color: 0xf8fafc,
                roughness: 0.35,
                metalness: 0.05
            });

            // 1. Empuñadura ergonómica inclinada + pomo redondeado inferior
            const grip = new THREE.Mesh(
                createR128CapsuleGeometry(0.036, 0.11, 8, 16),
                blueMat
            );
            grip.position.set(0, -0.025, -0.045);
            grip.rotation.x = 0.24;
            root.add(grip);

            const gripPommel = new THREE.Mesh(
                new THREE.CylinderGeometry(0.042, 0.044, 0.026, 16),
                yellowMat
            );
            gripPommel.position.set(0, -0.10, -0.062);
            gripPommel.rotation.x = 0.24;
            root.add(gripPommel);

            // Guardamonte voluminoso y gatillo coral vivo
            const triggerGuard = new THREE.Mesh(
                new THREE.TorusGeometry(0.040, 0.011, 10, 20, Math.PI * 1.15),
                blueMat
            );
            triggerGuard.position.set(0, 0.022, 0.032);
            triggerGuard.rotation.y = Math.PI / 2;
            triggerGuard.rotation.z = Math.PI * 0.92;
            root.add(triggerGuard);

            const trigger = new THREE.Mesh(
                createR128CapsuleGeometry(0.010, 0.032, 6, 10),
                greenMat
            );
            trigger.position.set(0, 0.024, 0.034);
            trigger.rotation.x = -0.35;
            root.add(trigger);

            // 2. Cuerpo central grueso (carcasa azul cobalto) + paneles blancos de alto contraste
            const mainBody = new THREE.Mesh(
                createR128CapsuleGeometry(0.058, 0.16, 10, 18),
                bodyMat
            );
            mainBody.rotation.x = Math.PI / 2;
            mainBody.scale.set(0.92, 1.0, 1.12);
            mainBody.position.set(0, 0.095, 0.035);
            root.add(mainBody);

            // Tapa trasera redondeada coral vivo
            const rearCap = new THREE.Mesh(
                new THREE.SphereGeometry(0.052, 16, 14),
                greenMat
            );
            rearCap.scale.set(0.95, 1.05, 0.72);
            rearCap.position.set(0, 0.095, -0.068);
            root.add(rearCap);

            // Placas laterales blancas voluminosas con diales oscuros
            [-0.052, 0.052].forEach((sideX) => {
                const sidePod = new THREE.Mesh(
                    createR128CapsuleGeometry(0.024, 0.10, 8, 12),
                    yellowMat
                );
                sidePod.rotation.x = Math.PI / 2;
                sidePod.position.set(sideX, 0.095, 0.03);
                root.add(sidePod);

                const sideDial = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.022, 0.022, 0.018, 14),
                    blueMat
                );
                sideDial.rotation.z = Math.PI / 2;
                sideDial.position.set(sideX + (sideX > 0 ? 0.008 : -0.008), 0.105, -0.015);
                root.add(sideDial);
            });

            // 3. Depósito superior abombado de agua translúcido con núcleo cian brillante
            const tankNeck = new THREE.Mesh(
                new THREE.CylinderGeometry(0.024, 0.030, 0.042, 14),
                yellowMat
            );
            tankNeck.position.set(0, 0.155, 0.015);
            root.add(tankNeck);

            const tankShell = new THREE.Mesh(
                createR128CapsuleGeometry(0.050, 0.11, 10, 18),
                tankMat
            );
            tankShell.rotation.x = Math.PI / 2;
            tankShell.position.set(0, 0.212, 0.005);
            root.add(tankShell);

            const waterCore = new THREE.Mesh(
                createR128CapsuleGeometry(0.039, 0.088, 8, 14),
                waterCoreMat
            );
            waterCore.rotation.x = Math.PI / 2;
            waterCore.position.set(0, 0.205, 0.005);
            root.add(waterCore);

            // Tapón superior coral del depósito + collar blanco
            const tankCapBase = new THREE.Mesh(
                new THREE.CylinderGeometry(0.024, 0.026, 0.016, 14),
                yellowMat
            );
            tankCapBase.position.set(0, 0.262, -0.015);
            root.add(tankCapBase);

            const tankCapTop = new THREE.Mesh(
                new THREE.CylinderGeometry(0.028, 0.024, 0.022, 12),
                greenMat
            );
            tankCapTop.position.set(0, 0.278, -0.015);
            root.add(tankCapTop);

            // 4. Cañón frontal ancho + bomba inferior deslizante (pump-action)
            const barrel = new THREE.Mesh(
                new THREE.CylinderGeometry(0.036, 0.042, 0.15, 18),
                bodyMat
            );
            barrel.rotation.x = Math.PI / 2;
            barrel.position.set(0, 0.098, 0.175);
            root.add(barrel);

            // Collar refuerzo blanco a mitad del cañón
            const barrelBand = new THREE.Mesh(
                new THREE.TorusGeometry(0.040, 0.009, 10, 20),
                yellowMat
            );
            barrelBand.position.set(0, 0.098, 0.145);
            root.add(barrelBand);

            // Bomba de aire inferior oscura con anillos de agarre blancos
            const pumpRod = new THREE.Mesh(
                new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12),
                stemMat
            );
            pumpRod.rotation.x = Math.PI / 2;
            pumpRod.position.set(0, 0.038, 0.145);
            root.add(pumpRod);

            const pumpHandle = new THREE.Mesh(
                createR128CapsuleGeometry(0.028, 0.075, 8, 16),
                blueMat
            );
            pumpHandle.rotation.x = Math.PI / 2;
            pumpHandle.position.set(0, 0.036, 0.175);
            root.add(pumpHandle);

            [-0.024, 0, 0.024].forEach((pz) => {
                const pumpRib = new THREE.Mesh(
                    new THREE.TorusGeometry(0.028, 0.006, 8, 18),
                    yellowMat
                );
                pumpRib.position.set(0, 0.036, 0.175 + pz);
                root.add(pumpRib);
            });

            // Boquilla acampanada blanca + aro coral en la punta
            const nozzleCone = new THREE.Mesh(
                new THREE.CylinderGeometry(0.048, 0.036, 0.038, 20),
                yellowMat
            );
            nozzleCone.rotation.x = Math.PI / 2;
            nozzleCone.position.set(0, 0.098, 0.258);
            root.add(nozzleCone);

            const nozzleRing = new THREE.Mesh(
                new THREE.TorusGeometry(0.048, 0.009, 10, 22),
                greenMat
            );
            nozzleRing.position.set(0, 0.098, 0.274);
            root.add(nozzleRing);

            // Punto de anclaje de boca para disparos/hilo de ventosa
            const muzzleAnchor = new THREE.Group();
            muzzleAnchor.name = 'muzzleAnchor';
            muzzleAnchor.position.set(0, 0.098, 0.278);
            root.add(muzzleAnchor);

            // 5. Ventosa cargada en la punta (se puede ocultar al disparar)
            const suctionDart = new THREE.Group();
            suctionDart.name = 'suctionDart';
            suctionDart.position.set(0, 0.098, 0.278);

            const dartStem = new THREE.Mesh(
                new THREE.CylinderGeometry(0.011, 0.011, 0.042, 12),
                stemMat
            );
            dartStem.rotation.x = Math.PI / 2;
            dartStem.position.set(0, 0, 0.018);
            suctionDart.add(dartStem);

            const dartCup = new THREE.Mesh(
                new THREE.CylinderGeometry(0.056, 0.018, 0.036, 22, 1, true),
                suctionMat
            );
            dartCup.material.side = THREE.DoubleSide;
            dartCup.rotation.x = Math.PI / 2;
            dartCup.position.set(0, 0, 0.050);
            suctionDart.add(dartCup);

            const dartRim = new THREE.Mesh(
                new THREE.TorusGeometry(0.056, 0.0085, 10, 24),
                suctionMat
            );
            dartRim.position.set(0, 0, 0.067);
            suctionDart.add(dartRim);

            const dartCenterPlug = new THREE.Mesh(
                new THREE.SphereGeometry(0.019, 12, 10),
                suctionMat
            );
            dartCenterPlug.position.set(0, 0, 0.034);
            suctionDart.add(dartCenterPlug);

            root.add(suctionDart);
            break;
        }

        default: {
            const custom = getCustomItemById(type);
            if (custom && custom.code) {
                const built = buildThreeMeshFromCode(custom.code);
                if (built.success && built.object) {
                    return built.object;
                }
            }
            const cubeGeo = new THREE.BoxGeometry(0.20, 0.20, 0.20);
            const cubeMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.6 });
            const cube = new THREE.Mesh(cubeGeo, cubeMat);
            root.add(cube);
            break;
        }
    }

    return root;
}

/**
 * Carga un modelo externo .glb y auto-normaliza sus dimensiones para evitar
 * modelos gigantes o microscópicos.
 */
export function loadGLBEquipment(url, onSuccess, onError) {
    loadCustomGlbAsset(url)
        .then((gltf) => {
            const model = gltf.scene || gltf.scenes[0];

            // Auto-normalizar tamaño inicial a dimensión estándar de mano (~0.35m)
            const box = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            box.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z);
            if (maxDim > 0 && (maxDim > 1.2 || maxDim < 0.1)) {
                const targetDim = 0.35;
                const factor = targetDim / maxDim;
                model.scale.multiplyScalar(factor);
            }

            if (onSuccess) onSuccess(model);
        })
        .catch((err) => {
            console.error('[PlayerEquipment] Error cargando modelo GLB:', err?.message || err);
            if (onError) onError(err);
        });
}

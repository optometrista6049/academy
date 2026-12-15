/* ======================================================
   MONTESERIN ACADEMY - CUSTOM 3D ITEM LIBRARY & STORAGE
   Gestión persistente de biblioteca de objetos 3D Three.js
   Soporta creación procedural, prompts IA, almacenamiento
   en LocalStorage y compilación dinámica de Three.js.
   ====================================================== */

import * as THREE from 'three';
import { DEV_CONFIG, isLocalEditorRuntime } from '../config/devConfig.js';

const STORAGE_KEY = 'monteserin_custom_3d_items_v1';
const STORAGE_UPDATED_KEY = 'monteserin_custom_3d_items_updated_v1';
let staticOfficialCustomItems = null;

/**
 * Plantillas predeterminadas de alta calidad en Three.js
 * listas para usarse o editarse (sincronizadas al hornear en Modo Dios).
 */
// BAKE_DEFAULT_3D_PRESETS_START
export const DEFAULT_3D_PRESETS_UPDATED_AT = 1797300002000;

export const DEFAULT_3D_PRESETS = [
    {
        "id": "preset_suction_pistol",
        "name": "Pistola Ventosa",
        "icon": "🔫",
        "socket": "rightHand",
        "category": "Armas",
        "scale": 1,
        "transform": {
            "position": { "x": -0.09, "y": 0.4, "z": 0.08 },
            "rotation": { "x": -45, "y": 0, "z": 180 },
            "scale": 1
        },
        "prompt": "Pistola de juguete tipo lanzadora de agua con piezas voluminosas en azul cobalto, blanco ártico, rojo coral y depósito cian de alto contraste",
        "code": "// Pistola de Agua con Ventosa (Three.js r128)\nconst root = new THREE.Group();\nroot.name = \"PistolaVentosa\";\n\nconst createR128CapsuleGeometry = (radius = 0.04, length = 0.12, capSegs = 8, radialSegs = 16) => {\n    const half = Math.max(0.001, length * 0.5);\n    const cSeg = Math.max(3, capSegs);\n    const pts = [];\n    for (let i = 0; i <= cSeg; i++) {\n        const a = -Math.PI / 2 + (Math.PI / 2) * (i / cSeg);\n        pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * radius), -half + Math.sin(a) * radius));\n    }\n    for (let i = 0; i <= cSeg; i++) {\n        const a = (Math.PI / 2) * (i / cSeg);\n        pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * radius), half + Math.sin(a) * radius));\n    }\n    return new THREE.LatheGeometry(pts, Math.max(8, radialSegs));\n};\n\nconst bodyMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.24, metalness: 0.08 });\nconst blueMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.10 });\nconst yellowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.20, metalness: 0.05 });\nconst greenMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.26, metalness: 0.06 });\nconst tankMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.52, roughness: 0.08, metalness: 0.08 });\nconst waterCoreMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.05 });\nconst suctionMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.40, metalness: 0.02 });\nconst stemMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });\n\nconst grip = new THREE.Mesh(createR128CapsuleGeometry(0.036, 0.11, 8, 16), blueMat);\ngrip.position.set(0, -0.025, -0.045);\ngrip.rotation.x = 0.24;\nroot.add(grip);\n\nconst gripPommel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.026, 16), yellowMat);\ngripPommel.position.set(0, -0.10, -0.062);\ngripPommel.rotation.x = 0.24;\nroot.add(gripPommel);\n\nconst triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.011, 10, 20, Math.PI * 1.15), blueMat);\ntriggerGuard.position.set(0, 0.022, 0.032);\ntriggerGuard.rotation.y = Math.PI / 2;\ntriggerGuard.rotation.z = Math.PI * 0.92;\nroot.add(triggerGuard);\n\nconst trigger = new THREE.Mesh(createR128CapsuleGeometry(0.010, 0.032, 6, 10), greenMat);\ntrigger.position.set(0, 0.024, 0.034);\ntrigger.rotation.x = -0.35;\nroot.add(trigger);\n\nconst mainBody = new THREE.Mesh(createR128CapsuleGeometry(0.058, 0.16, 10, 18), bodyMat);\nmainBody.rotation.x = Math.PI / 2;\nmainBody.scale.set(0.92, 1.0, 1.12);\nmainBody.position.set(0, 0.095, 0.035);\nroot.add(mainBody);\n\nconst rearCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 14), greenMat);\nrearCap.scale.set(0.95, 1.05, 0.72);\nrearCap.position.set(0, 0.095, -0.068);\nroot.add(rearCap);\n\n[-0.052, 0.052].forEach((sideX) => {\n    const sidePod = new THREE.Mesh(createR128CapsuleGeometry(0.024, 0.10, 8, 12), yellowMat);\n    sidePod.rotation.x = Math.PI / 2;\n    sidePod.position.set(sideX, 0.095, 0.03);\n    root.add(sidePod);\n    const sideDial = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 14), blueMat);\n    sideDial.rotation.z = Math.PI / 2;\n    sideDial.position.set(sideX + (sideX > 0 ? 0.008 : -0.008), 0.105, -0.015);\n    root.add(sideDial);\n});\n\nconst tankNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.030, 0.042, 14), yellowMat);\ntankNeck.position.set(0, 0.155, 0.015);\nroot.add(tankNeck);\n\nconst tankShell = new THREE.Mesh(createR128CapsuleGeometry(0.050, 0.11, 10, 18), tankMat);\ntankShell.rotation.x = Math.PI / 2;\ntankShell.position.set(0, 0.212, 0.005);\nroot.add(tankShell);\n\nconst waterCore = new THREE.Mesh(createR128CapsuleGeometry(0.039, 0.088, 8, 14), waterCoreMat);\nwaterCore.rotation.x = Math.PI / 2;\nwaterCore.position.set(0, 0.205, 0.005);\nroot.add(waterCore);\n\nconst tankCapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.016, 14), yellowMat);\ntankCapBase.position.set(0, 0.262, -0.015);\nroot.add(tankCapBase);\n\nconst tankCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.022, 12), greenMat);\ntankCapTop.position.set(0, 0.278, -0.015);\nroot.add(tankCapTop);\n\nconst barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.15, 18), bodyMat);\nbarrel.rotation.x = Math.PI / 2;\nbarrel.position.set(0, 0.098, 0.175);\nroot.add(barrel);\n\nconst barrelBand = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.009, 10, 20), yellowMat);\nbarrelBand.position.set(0, 0.098, 0.145);\nroot.add(barrelBand);\n\nconst pumpRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12), stemMat);\npumpRod.rotation.x = Math.PI / 2;\npumpRod.position.set(0, 0.038, 0.145);\nroot.add(pumpRod);\n\nconst pumpHandle = new THREE.Mesh(createR128CapsuleGeometry(0.028, 0.075, 8, 16), blueMat);\npumpHandle.rotation.x = Math.PI / 2;\npumpHandle.position.set(0, 0.036, 0.175);\nroot.add(pumpHandle);\n\n[-0.024, 0, 0.024].forEach((pz) => {\n    const pumpRib = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 18), yellowMat);\n    pumpRib.position.set(0, 0.036, 0.175 + pz);\n    root.add(pumpRib);\n});\n\nconst nozzleCone = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.038, 20), yellowMat);\nnozzleCone.rotation.x = Math.PI / 2;\nnozzleCone.position.set(0, 0.098, 0.258);\nroot.add(nozzleCone);\n\nconst nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 10, 22), greenMat);\nnozzleRing.position.set(0, 0.098, 0.274);\nroot.add(nozzleRing);\n\nconst muzzleAnchor = new THREE.Group();\nmuzzleAnchor.name = \"muzzleAnchor\";\nmuzzleAnchor.position.set(0, 0.098, 0.278);\nroot.add(muzzleAnchor);\n\nconst suctionDart = new THREE.Group();\nsuctionDart.name = \"suctionDart\";\nsuctionDart.position.set(0, 0.098, 0.278);\n\nconst dartStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.042, 12), stemMat);\ndartStem.rotation.x = Math.PI / 2;\ndartStem.position.set(0, 0, 0.018);\nsuctionDart.add(dartStem);\n\nconst dartCup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.018, 0.036, 22, 1, true), suctionMat);\ndartCup.material.side = THREE.DoubleSide;\ndartCup.rotation.x = Math.PI / 2;\ndartCup.position.set(0, 0, 0.050);\nsuctionDart.add(dartCup);\n\nconst dartRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0085, 10, 24), suctionMat);\ndartRim.position.set(0, 0, 0.067);\nsuctionDart.add(dartRim);\n\nconst dartCenterPlug = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), suctionMat);\ndartCenterPlug.position.set(0, 0, 0.034);\nsuctionDart.add(dartCenterPlug);\n\nroot.add(suctionDart);\nreturn root;",
        "updatedAt": 1797300002000
    },
    {
        "id": "item_1796279506804",
        "name": "MESA DE MADERA CON PAPELES",
        "icon": "📜",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "const group = new THREE.Group(); const woodMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.8, metalness: 0.05 }); const paperMat = new THREE.MeshStandardMaterial({ color: 0xFFFDD0, roughness: 0.9, metalness: 0.0 }); const legGeom = new THREE.BoxGeometry(0.1, 0.7, 0.1); const leg1 = new THREE.Mesh(legGeom, woodMat); leg1.position.set(-0.5, 0.35, -0.3); group.add(leg1); const leg2 = new THREE.Mesh(legGeom, woodMat); leg2.position.set(0.5, 0.35, -0.3); group.add(leg2); const leg3 = new THREE.Mesh(legGeom, woodMat); leg3.position.set(-0.5, 0.35, 0.3); group.add(leg3); const leg4 = new THREE.Mesh(legGeom, woodMat); leg4.position.set(0.5, 0.35, 0.3); group.add(leg4); const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.8), woodMat); tableTop.position.set(0, 0.74, 0); group.add(tableTop); const paper1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.01, 0.4), paperMat); paper1.position.set(-0.1, 0.79, 0.05); paper1.rotation.y = 0.2; group.add(paper1); const paper2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.01, 0.35), paperMat); paper2.position.set(0.2, 0.80, -0.1); paper2.rotation.y = -0.1; group.add(paper2); const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.7, roughness: 0.3 })); inkwell.position.set(0.3, 0.82, 0.2); group.add(inkwell); return group;",
        "updatedAt": 1796279530217
    },
    {
        "id": "item_1796278436687",
        "name": "Poste De Madera",
        "icon": "🪚",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "// Poste De Madera (madera)\nconst root = (() => {\n// Poste De Madera\nconst group = new THREE.Group();\ngroup.name = \"Sierra\";\nconst steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.18 });\nconst handleMat = new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.65 });\n\nconst blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.005), steelMat);\nblade.position.set(0, 0.22, 0);\ngroup.add(blade);\n\nconst handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.028), handleMat);\nhandle.position.set(-0.01, -0.02, 0);\ngroup.add(handle);\n\nreturn group;\n})();\n// Material textual: madera (madera)\nroot.traverse((obj) => {\n    if (obj.isLight) { obj.intensity = 0; return; }\n    if (!obj.isMesh || !obj.material) return;\n    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];\n    mats.forEach((m) => {\n        if (!false) {\n            if (m.emissive) m.emissive.setHex(0x000000);\n            m.emissiveIntensity = 0;\n        }\n        if (m.color && !m.map) m.color.setHex(0x7c4a2d);\n        m.metalness = 0.06;\n        m.roughness = 0.80;\n        m.needsUpdate = true;\n    });\n});\nreturn root;",
        "updatedAt": 1796278436688
    },
    {
        "id": "item_1796278345319",
        "name": "Caballete",
        "icon": "🖼️",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "// Poste De Madera Beteada Cilindrico\nconst group = new THREE.Group();\ngroup.name = \"Caballete\";\nconst woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.76, metalness: 0.04 });\nconst darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.82 });\nconst metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.30 });\n\nconst addBeam = (p1, p2, w, d, mat) => {\n    const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);\n    const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);\n    const dir = new THREE.Vector3().subVectors(v2, v1);\n    const len = dir.length();\n    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), mat);\n    beam.position.copy(v1).add(v2).multiplyScalar(0.5);\n    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());\n    group.add(beam);\n};\n\n// Tacos de apoyo en el suelo (minY = 0)\n[[-0.27, 0.165], [0.27, 0.165], [0, -0.35]].forEach(([fx, fz]) => {\n    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.056), darkWoodMat);\n    foot.position.set(fx, 0.011, fz);\n    group.add(foot);\n});\n\n// Dos patas frontales en A y pata trasera inclinada\naddBeam([-0.27, 0.018, 0.165], [-0.055, 1.12, -0.022], 0.038, 0.036, woodMat);\naddBeam([0.27, 0.018, 0.165], [0.055, 1.12, -0.022], 0.038, 0.036, woodMat);\naddBeam([0, 0.018, -0.35], [0, 1.07, -0.045], 0.036, 0.034, woodMat);\n\n// Travesaño superior, refuerzo medio y tirante trasero\nconst topBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.048, 0.052), darkWoodMat);\ntopBar.position.set(0, 1.09, -0.015);\ngroup.add(topBar);\nconst midBrace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.036, 0.034), woodMat);\nmidBrace.position.set(0, 0.40, 0.095);\nmidBrace.rotation.x = -0.16;\ngroup.add(midBrace);\naddBeam([0, 0.39, 0.085], [0, 0.34, -0.23], 0.024, 0.024, darkWoodMat);\n\n// Repisa frontal con labio para apoyar el tablón o lienzo\nconst shelf = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.036, 0.095), woodMat);\nshelf.position.set(0, 0.42, 0.125);\nshelf.rotation.x = -0.16;\ngroup.add(shelf);\nconst shelfLip = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.042, 0.018), darkWoodMat);\nshelfLip.position.set(0, 0.436, 0.168);\nshelfLip.rotation.x = -0.16;\ngroup.add(shelfLip);\n\n// Bisagra metálica superior\nconst hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 10), metalMat);\nhinge.rotation.z = Math.PI * 0.5;\nhinge.position.set(0, 1.06, -0.035);\ngroup.add(hinge);\n\nreturn group;",
        "updatedAt": 1796278354946
    },
    {
        "id": "item_1796193582305",
        "name": "Cabaña Hecha Con Listones De Madera",
        "icon": "🏠",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "// Cabaña de Listones de Madera con Texturas, Relieve y Ventanas Laterales\nconst group = new THREE.Group();\ngroup.name = \"CabanaListonesMadera\";\n\n// Generador determinista simple para texturas procedurales reproducibles\nconst makeRng = (seed) => {\n    let s = seed >>> 0;\n    return () => {\n        s = (s * 1664525 + 1013904223) >>> 0;\n        return s / 4294967296;\n    };\n};\n\nconst mkTex = (w, h, drawFn, repX = 1, repY = 1) => {\n    if (typeof document === \"undefined\") return null;\n    const c = document.createElement(\"canvas\");\n    c.width = w;\n    c.height = h;\n    const ctx = c.getContext(\"2d\");\n    if (!ctx) return null;\n    drawFn(ctx, w, h);\n    const tex = new THREE.CanvasTexture(c);\n    tex.wrapS = THREE.RepeatWrapping;\n    tex.wrapT = THREE.RepeatWrapping;\n    tex.repeat.set(repX, repY);\n    tex.anisotropy = 4;\n    tex.needsUpdate = true;\n    return tex;\n};\n\n// 1. Texturas lógicas de madera para listones (color + relieve)\nconst woodTex = mkTex(256, 256, (ctx, w, h) => {\n    const rng = makeRng(101);\n    ctx.fillStyle = \"#9c6234\";\n    ctx.fillRect(0, 0, w, h);\n    for (let y = 0; y < h; y += 2) {\n        const wave = Math.sin(y * 0.22) * 10 + (rng() - 0.5) * 14;\n        const r = Math.min(255, Math.max(0, Math.round(154 + wave)));\n        const g = Math.min(255, Math.max(0, Math.round(96 + wave * 0.65)));\n        const b = Math.min(255, Math.max(0, Math.round(52 + wave * 0.4)));\n        ctx.fillStyle = `rgb(${r},${g},${b})`;\n        ctx.fillRect(0, y, w, 2);\n    }\n    // Vetas y nudos sutiles\n    for (let i = 0; i < 42; i++) {\n        const y = rng() * h;\n        const x = rng() * w;\n        const len = 30 + rng() * 90;\n        ctx.strokeStyle = i % 2 === 0 ? \"rgba(62, 33, 14, 0.22)\" : \"rgba(210, 155, 102, 0.16)\";\n        ctx.lineWidth = 1 + rng() * 1.5;\n        ctx.beginPath();\n        ctx.moveTo(x, y);\n        ctx.quadraticCurveTo(x + len * 0.5, y + (rng() - 0.5) * 5, x + len, y);\n        ctx.stroke();\n    }\n    for (let k = 0; k < 4; k++) {\n        const kx = 28 + rng() * (w - 56);\n        const ky = 28 + rng() * (h - 56);\n        ctx.fillStyle = \"rgba(68, 36, 15, 0.32)\";\n        ctx.beginPath();\n        ctx.ellipse(kx, ky, 7, 3.2, 0, 0, Math.PI * 2);\n        ctx.fill();\n    }\n}, 2, 1);\n\nconst woodBump = mkTex(256, 256, (ctx, w, h) => {\n    const rng = makeRng(101);\n    ctx.fillStyle = \"#909090\";\n    ctx.fillRect(0, 0, w, h);\n    for (let y = 0; y < h; y += 2) {\n        const v = Math.min(255, Math.max(40, Math.round(145 + Math.sin(y * 0.22) * 22 + (rng() - 0.5) * 24)));\n        ctx.fillStyle = `rgb(${v},${v},${v})`;\n        ctx.fillRect(0, y, w, 2);\n    }\n    ctx.fillStyle = \"rgba(35,35,35,0.45)\";\n    ctx.fillRect(0, 0, w, 4);\n    ctx.fillRect(0, h - 4, w, 4);\n}, 2, 1);\n\n// Madera oscura para marcos, postes y remates\nconst trimTex = mkTex(128, 256, (ctx, w, h) => {\n    const rng = makeRng(202);\n    ctx.fillStyle = \"#59341b\";\n    ctx.fillRect(0, 0, w, h);\n    for (let x = 0; x < w; x += 2) {\n        const delta = Math.sin(x * 0.35) * 9 + (rng() - 0.5) * 12;\n        const r = Math.min(255, Math.max(0, Math.round(88 + delta)));\n        const g = Math.min(255, Math.max(0, Math.round(52 + delta * 0.6)));\n        const b = Math.min(255, Math.max(0, Math.round(28 + delta * 0.35)));\n        ctx.fillStyle = `rgb(${r},${g},${b})`;\n        ctx.fillRect(x, 0, 2, h);\n    }\n}, 1, 1);\n\n// Puerta de tablones verticales con juntas marcadas\nconst doorTex = mkTex(256, 256, (ctx, w, h) => {\n    const rng = makeRng(303);\n    ctx.fillStyle = \"#62391d\";\n    ctx.fillRect(0, 0, w, h);\n    const planks = 4;\n    const pw = w / planks;\n    for (let p = 0; p < planks; p++) {\n        const px = p * pw;\n        for (let x = 0; x < pw; x += 2) {\n            const d = (rng() - 0.5) * 16 + Math.sin((x + p * 13) * 0.3) * 8;\n            ctx.fillStyle = `rgb(${Math.round(98 + d)},${Math.round(58 + d * 0.65)},${Math.round(30 + d * 0.4)})`;\n            ctx.fillRect(px + x, 0, 2, h);\n        }\n        ctx.fillStyle = \"#2b160a\";\n        ctx.fillRect(px, 0, 4, h);\n    }\n    ctx.fillStyle = \"#41230f\";\n    ctx.fillRect(0, 24, w, 16);\n    ctx.fillRect(0, h - 40, w, 16);\n}, 1, 1);\n\n// 2. Textura de tejas cerámicas escalonadas para el tejado (color + relieve)\nconst roofTex = mkTex(256, 256, (ctx, w, h) => {\n    const rng = makeRng(404);\n    ctx.fillStyle = \"#8f261c\";\n    ctx.fillRect(0, 0, w, h);\n    const rows = 8;\n    const cols = 6;\n    const rh = h / rows;\n    const cw = w / cols;\n    for (let r = 0; r < rows; r++) {\n        const offset = (r % 2) * (cw * 0.5);\n        for (let c = -1; c <= cols; c++) {\n            const x = c * cw + offset;\n            const y = r * rh;\n            const shade = Math.round((rng() - 0.5) * 26);\n            ctx.fillStyle = `rgb(${162 + shade},${48 + Math.round(shade * 0.4)},${36 + Math.round(shade * 0.3)})`;\n            ctx.fillRect(x + 1, y + 1, cw - 2, rh - 3);\n            ctx.fillStyle = \"rgba(48, 10, 8, 0.52)\";\n            ctx.fillRect(x, y + rh - 4, cw, 4);\n            ctx.fillStyle = \"rgba(235, 130, 105, 0.16)\";\n            ctx.fillRect(x + 2, y + 2, cw - 4, 3);\n        }\n    }\n}, 3, 2);\n\nconst roofBump = mkTex(256, 256, (ctx, w, h) => {\n    ctx.fillStyle = \"#b8b8b8\";\n    ctx.fillRect(0, 0, w, h);\n    const rows = 8;\n    const cols = 6;\n    const rh = h / rows;\n    const cw = w / cols;\n    for (let r = 0; r < rows; r++) {\n        const offset = (r % 2) * (cw * 0.5);\n        for (let c = -1; c <= cols; c++) {\n            const x = c * cw + offset;\n            const y = r * rh;\n            ctx.fillStyle = \"#d8d8d8\";\n            ctx.fillRect(x + 2, y + 2, cw - 4, rh - 6);\n            ctx.fillStyle = \"#353535\";\n            ctx.fillRect(x, y + rh - 4, cw, 4);\n            ctx.fillRect(x, y, 2, rh);\n        }\n    }\n}, 3, 2);\n\n// 3. Textura de piedra/mampostería para zócalo y chimenea (color + relieve)\nconst stoneTex = mkTex(256, 256, (ctx, w, h) => {\n    const rng = makeRng(505);\n    ctx.fillStyle = \"#3b4452\";\n    ctx.fillRect(0, 0, w, h);\n    const rows = 5;\n    const rh = h / rows;\n    for (let r = 0; r < rows; r++) {\n        let x = -(r % 2) * 24;\n        while (x < w) {\n            const bw = 38 + rng() * 32;\n            const v = Math.round(92 + rng() * 40);\n            ctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;\n            ctx.fillRect(x + 3, r * rh + 3, bw - 6, rh - 6);\n            ctx.fillStyle = \"rgba(255,255,255,0.08)\";\n            ctx.fillRect(x + 4, r * rh + 4, bw - 8, 4);\n            x += bw;\n        }\n    }\n}, 3, 1);\n\nconst stoneBump = mkTex(256, 256, (ctx, w, h) => {\n    const rng = makeRng(505);\n    ctx.fillStyle = \"#303030\";\n    ctx.fillRect(0, 0, w, h);\n    const rows = 5;\n    const rh = h / rows;\n    for (let r = 0; r < rows; r++) {\n        let x = -(r % 2) * 24;\n        while (x < w) {\n            const bw = 38 + rng() * 32;\n            const v = Math.round(165 + rng() * 45);\n            ctx.fillStyle = `rgb(${v},${v},${v})`;\n            ctx.fillRect(x + 3, r * rh + 3, bw - 6, rh - 6);\n            x += bw;\n        }\n    }\n}, 3, 1);\n\n// 4. Textura cálida con cuarterones para cristales de ventana\nconst winTex = mkTex(128, 128, (ctx, w, h) => {\n    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 8, w * 0.5, h * 0.5, w * 0.7);\n    grad.addColorStop(0, \"#fef9c3\");\n    grad.addColorStop(0.6, \"#fde047\");\n    grad.addColorStop(1, \"#d97706\");\n    ctx.fillStyle = grad;\n    ctx.fillRect(0, 0, w, h);\n    ctx.fillStyle = \"#3b2110\";\n    ctx.fillRect(w * 0.46, 0, w * 0.08, h);\n    ctx.fillRect(0, h * 0.46, w, h * 0.08);\n}, 1, 1);\n\n// Materiales PBR\nconst slatMats = [0x9f6637, 0x8f592d, 0xab6f3d].map((hex) => new THREE.MeshStandardMaterial({\n    color: hex,\n    map: woodTex,\n    bumpMap: woodBump,\n    bumpScale: 0.014,\n    roughness: 0.80,\n    metalness: 0.04\n}));\nconst coreMat = new THREE.MeshStandardMaterial({ color: 0x26150a, roughness: 0.96, metalness: 0.02 });\nconst trimMat = new THREE.MeshStandardMaterial({\n    color: 0x5c361c,\n    map: trimTex,\n    bumpMap: woodBump,\n    bumpScale: 0.010,\n    roughness: 0.76,\n    metalness: 0.05\n});\nconst doorMat = new THREE.MeshStandardMaterial({\n    color: 0x6b3e1f,\n    map: doorTex,\n    bumpMap: woodBump,\n    bumpScale: 0.015,\n    roughness: 0.74,\n    metalness: 0.05\n});\nconst roofMat = new THREE.MeshStandardMaterial({\n    color: 0xb93829,\n    map: roofTex,\n    bumpMap: roofBump,\n    bumpScale: 0.018,\n    roughness: 0.78,\n    metalness: 0.04\n});\nconst stoneMat = new THREE.MeshStandardMaterial({\n    color: 0x768190,\n    map: stoneTex,\n    bumpMap: stoneBump,\n    bumpScale: 0.022,\n    roughness: 0.92,\n    metalness: 0.03\n});\nconst winMat = new THREE.MeshStandardMaterial({\n    color: 0xfef08a,\n    map: winTex,\n    emissive: 0xfbbf24,\n    emissiveMap: winTex,\n    emissiveIntensity: 0.75,\n    roughness: 0.18,\n    metalness: 0.05\n});\nconst brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.88, roughness: 0.24 });\n\n// 5. Zócalo de piedra y peldaño frontal (apoyados exactamente en y = 0)\nconst plinth = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.09, 0.98), stoneMat);\nplinth.position.set(0, 0.045, 0);\ngroup.add(plinth);\n\nconst step = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.11), stoneMat);\nstep.position.set(0, 0.025, 0.505);\ngroup.add(step);\n\n// 6. Núcleo interior oscuro retraído (da profundidad real a las juntas entre listones)\nconst coreBody = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.68, 0.84), coreMat);\ncoreBody.position.set(0, 0.43, 0);\ngroup.add(coreBody);\n\n// 7. Postes verticales de esquina en madera oscura\n[[-0.545, 0.425], [0.545, 0.425], [-0.545, -0.425], [0.545, -0.425]].forEach(([px, pz]) => {\n    const post = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.70, 0.062), trimMat);\n    post.position.set(px, 0.44, pz);\n    group.add(post);\n});\n\n// 8. Listones horizontales 3D en relieve en fachada, trasera y ambos laterales\nfor (let i = 0; i < 7; i++) {\n    const cy = 0.09 + 0.049 + i * 0.097;\n    const mat = slatMats[i % slatMats.length];\n\n    // Fachada frontal (se interrumpe alrededor de la puerta en los 5 listones inferiores)\n    if (i <= 4) {\n        [-0.325, 0.325].forEach((sx) => {\n            const fSlat = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.080, 0.024), mat);\n            fSlat.position.set(sx, cy, 0.432);\n            group.add(fSlat);\n        });\n    } else {\n        const fFull = new THREE.Mesh(new THREE.BoxGeometry(1.03, 0.080, 0.024), mat);\n        fFull.position.set(0, cy, 0.432);\n        group.add(fFull);\n    }\n\n    // Trasera continua\n    const bSlat = new THREE.Mesh(new THREE.BoxGeometry(1.03, 0.080, 0.024), mat);\n    bSlat.position.set(0, cy, -0.432);\n    group.add(bSlat);\n\n    // Laterales izquierdo y derecho\n    [-0.552, 0.552].forEach((lx) => {\n        const sSlat = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.080, 0.79), mat);\n        sSlat.position.set(lx, cy, 0);\n        group.add(sSlat);\n    });\n}\n\n// Vigas superiores de coronación bajo el alero\n[-0.435, 0.435].forEach((ez) => {\n    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.032, 0.045), trimMat);\n    beam.position.set(0, 0.77, ez);\n    group.add(beam);\n});\n[-0.55, 0.55].forEach((ex) => {\n    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.90), trimMat);\n    sideBeam.position.set(ex, 0.77, 0);\n    group.add(sideBeam);\n});\n\n// 9. Hastiales triangulares (ExtrudeGeometry) + listones de madera en relieve en frontón delantero y trasero\nconst gableShape = new THREE.Shape();\ngableShape.moveTo(-0.545, 0);\ngableShape.lineTo(0.545, 0);\ngableShape.lineTo(0, 0.37);\ngableShape.closePath();\nconst gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.84, bevelEnabled: false });\ngableGeo.translate(0, 0, -0.42);\nconst gableCore = new THREE.Mesh(gableGeo, coreMat);\ngableCore.position.set(0, 0.77, 0);\ngroup.add(gableCore);\n\n[\n    { ly: 0.055, w: 0.80 },\n    { ly: 0.145, w: 0.56 },\n    { ly: 0.235, w: 0.32 }\n].forEach((g, idx) => {\n    [-0.432, 0.432].forEach((gz) => {\n        const gSlat = new THREE.Mesh(new THREE.BoxGeometry(g.w, 0.072, 0.024), slatMats[idx % slatMats.length]);\n        gSlat.position.set(0, 0.77 + g.ly, gz);\n        group.add(gSlat);\n    });\n});\n\n// 10. Tejado a dos aguas con alero sobresaliente, cumbrera y remates inclinados\nconst roofDx = 0.70;\nconst roofDy = 0.47;\nconst roofAngle = Math.atan2(roofDy, roofDx);\nconst slopeLen = Math.hypot(roofDx, roofDy) + 0.025;\n\n[-1, 1].forEach((side) => {\n    const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.045, 1.08), roofMat);\n    slope.position.set(side * roofDx * 0.5, 0.72 + roofDy * 0.5, 0);\n    slope.rotation.z = -side * roofAngle;\n    group.add(slope);\n\n    // Listones de remate frontal y trasero del alero (bargeboards)\n    [-0.538, 0.538].forEach((bz) => {\n        const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.042, 0.028), trimMat);\n        barge.position.set(side * roofDx * 0.5, 0.715 + roofDy * 0.5, bz);\n        barge.rotation.z = -side * roofAngle;\n        group.add(barge);\n    });\n});\n\nconst ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 1.11), trimMat);\nridgeBeam.position.set(0, 1.198, 0);\ngroup.add(ridgeBeam);\n\n// 11. Chimenea de piedra con cornisa superior\nconst chimney = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.44, 0.17), stoneMat);\nchimney.position.set(-0.33, 1.07, -0.18);\ngroup.add(chimney);\n\nconst chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.042, 0.21), stoneMat);\nchimneyCap.position.set(-0.33, 1.30, -0.18);\ngroup.add(chimneyCap);\n\nconst chimneyFlue = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, 0.11), coreMat);\nchimneyFlue.position.set(-0.33, 1.322, -0.18);\ngroup.add(chimneyFlue);\n\n// 12. Puerta enmarcada con dintel en relieve y pomo de latón\nconst doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, 0.024), doorMat);\ndoorLeaf.position.set(0, 0.32, 0.444);\ngroup.add(doorLeaf);\n\n[-0.125, 0.125].forEach((jx) => {\n    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.48, 0.036), trimMat);\n    jamb.position.set(jx, 0.33, 0.452);\n    group.add(jamb);\n});\nconst doorLintel = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.038, 0.044), trimMat);\ndoorLintel.position.set(0, 0.57, 0.456);\ngroup.add(doorLintel);\n\nconst knobPlate = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.052, 0.008), brassMat);\nknobPlate.position.set(0.078, 0.31, 0.458);\ngroup.add(knobPlate);\n\nconst doorknob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), brassMat);\ndoorknob.position.set(0.078, 0.31, 0.470);\ngroup.add(doorknob);\n\n// 13. Helper para ventanas con marco en relieve, alféizar y cruceta 3D\nconst addFramedWindow = (px, py, pz, rotY, w, h) => {\n    const wg = new THREE.Group();\n    wg.position.set(px, py, pz);\n    wg.rotation.y = rotY;\n\n    const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.024, h - 0.024, 0.014), winMat);\n    glass.position.set(0, 0, 0.009);\n    wg.add(glass);\n\n    const frameT = 0.024;\n    const frameD = 0.026;\n    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + frameT, frameT, frameD), trimMat);\n    topBar.position.set(0, h * 0.5, 0.014);\n    wg.add(topBar);\n\n    [-w * 0.5, w * 0.5].forEach((fx) => {\n        const sideBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, frameD), trimMat);\n        sideBar.position.set(fx, 0, 0.014);\n        wg.add(sideBar);\n    });\n\n    // Alféizar inferior saliente\n    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.055, 0.024, 0.046), trimMat);\n    sill.position.set(0, -h * 0.5 - 0.004, 0.022);\n    wg.add(sill);\n\n    // Cruceta 3D delante del cristal\n    const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.012, h - 0.02, 0.008), trimMat);\n    vMullion.position.set(0, 0, 0.018);\n    wg.add(vMullion);\n    const hMullion = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.012, 0.008), trimMat);\n    hMullion.position.set(0, 0, 0.018);\n    wg.add(hMullion);\n\n    group.add(wg);\n};\n\n// Fachada frontal (2 ventanas)\naddFramedWindow(-0.34, 0.45, 0.445, 0, 0.18, 0.21);\naddFramedWindow(0.34, 0.45, 0.445, 0, 0.18, 0.21);\n\n// Lateral derecho (2 ventanas)\naddFramedWindow(0.565, 0.45, -0.19, Math.PI * 0.5, 0.20, 0.22);\naddFramedWindow(0.565, 0.45, 0.19, Math.PI * 0.5, 0.20, 0.22);\n\n// Lateral izquierdo (2 ventanas)\naddFramedWindow(-0.565, 0.45, -0.19, -Math.PI * 0.5, 0.20, 0.22);\naddFramedWindow(-0.565, 0.45, 0.19, -Math.PI * 0.5, 0.20, 0.22);\n\n// Trasera (1 ventana centrada)\naddFramedWindow(0, 0.45, -0.445, Math.PI, 0.22, 0.22);\n\nreturn group;",
        "updatedAt": 1796193900297
    },
    {
        "id": "item_1796107943785",
        "name": "Tablon De Anuncios De Corcho Colgado En Pared",
        "icon": "📌",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "// Tablon De Anuncios De Corcho Colgado En Pared\nconst group = new THREE.Group();\ngroup.name = \"TablonDeAnuncios\";\nconst frameMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.72, metalness: 0.05 });\nconst trimMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.80 });\nconst boardMat = new THREE.MeshStandardMaterial({ color: 0xc68b54, roughness: 0.93, metalness: 0.02 });\nconst metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 });\n\n// Marco de madera apoyado en y >= 0 (ancho 0.86m, alto 0.62m)\nconst boardW = 0.86;\nconst boardH = 0.62;\nconst cy = boardH * 0.5;\nconst frameT = 0.042;\nconst frameD = 0.044;\n\nconst topBar = new THREE.Mesh(new THREE.BoxGeometry(boardW, frameT, frameD), frameMat);\ntopBar.position.set(0, boardH - frameT * 0.5, 0);\ngroup.add(topBar);\nconst botBar = new THREE.Mesh(new THREE.BoxGeometry(boardW, frameT, frameD), frameMat);\nbotBar.position.set(0, frameT * 0.5, 0);\ngroup.add(botBar);\n[-boardW * 0.5 + frameT * 0.5, boardW * 0.5 - frameT * 0.5].forEach(fx => {\n    const sideBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, boardH - frameT * 2, frameD), frameMat);\n    sideBar.position.set(fx, cy, 0);\n    group.add(sideBar);\n});\n\n// Repisa inferior integrada para tizas / notas\nconst lip = new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.72, 0.016, 0.048), trimMat);\nlip.position.set(0, 0.026, 0.028);\ngroup.add(lip);\n\n// Superficie interior de corcho / pizarra\nconst panel = new THREE.Mesh(new THREE.BoxGeometry(boardW - frameT * 1.9, boardH - frameT * 1.9, 0.020), boardMat);\npanel.position.set(0, cy, 0);\ngroup.add(panel);\n\n// Papeles, folletos y notas fijados sobre el corcho\nconst inkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });\nconst notesSpec = [\n    { x: -0.25, y: cy + 0.12, w: 0.15, h: 0.18, rot: -0.06, col: 0xf8fafc, pinCol: 0xef4444, z: 0.014 },\n    { x: -0.02, y: cy + 0.10, w: 0.17, h: 0.21, rot: 0.04, col: 0xfef9c3, pinCol: 0x3b82f6, z: 0.016 },\n    { x: 0.23, y: cy + 0.13, w: 0.14, h: 0.15, rot: -0.08, col: 0xfde047, pinCol: 0x10b981, z: 0.015 },\n    { x: -0.22, y: cy - 0.11, w: 0.16, h: 0.14, rot: 0.07, col: 0xe0f2fe, pinCol: 0xf59e0b, z: 0.015 },\n    { x: 0.04, y: cy - 0.12, w: 0.15, h: 0.14, rot: -0.04, col: 0xffe4e6, pinCol: 0xef4444, z: 0.017 },\n    { x: 0.24, y: cy - 0.09, w: 0.16, h: 0.19, rot: 0.05, col: 0xf8fafc, pinCol: 0x8b5cf6, z: 0.014 }\n];\nnotesSpec.forEach((n, idx) => {\n    const paperGroup = new THREE.Group();\n    paperGroup.position.set(n.x, n.y, n.z);\n    paperGroup.rotation.z = n.rot;\n    const pMat = new THREE.MeshStandardMaterial({ color: n.col, roughness: 0.78 });\n    const sheet = new THREE.Mesh(new THREE.BoxGeometry(n.w, n.h, 0.004), pMat);\n    paperGroup.add(sheet);\n    for (let ln = 0; ln < 3; ln++) {\n        const lw = n.w * (ln === 2 ? 0.52 : 0.72);\n        const lineMesh = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.009, 0.002), inkMat);\n        lineMesh.position.set(-(n.w * 0.72 - lw) * 0.5, n.h * 0.18 - ln * 0.032, 0.003);\n        paperGroup.add(lineMesh);\n    }\n    \n    const pinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.012, 6), metalMat);\n    pinShaft.rotation.x = Math.PI * 0.5;\n    pinShaft.position.set(0, n.h * 0.38, 0.008);\n    paperGroup.add(pinShaft);\n    const pinHead = new THREE.Mesh(\n        new THREE.SphereGeometry(0.011, 10, 8),\n        new THREE.MeshStandardMaterial({ color: n.pinCol, roughness: 0.35 })\n    );\n    pinHead.position.set(0, n.h * 0.38, 0.016);\n    paperGroup.add(pinHead);\n    group.add(paperGroup);\n});\n\nreturn group;",
        "updatedAt": 1796107943786
    },
    {
        "id": "item_1795556107677",
        "name": "BAUL ANIMADO",
        "icon": "✨",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "// Baúl Articulado con Interior Hueco y Tapa Móvil\nconst group = new THREE.Group();\ngroup.name = \"BaulArticulado\";\n\n// Materiales\nconst woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1e, roughness: 0.78, metalness: 0.05 });\nconst darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2110, roughness: 0.88, metalness: 0.04 });\nconst interiorMat = new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.95, metalness: 0.0 });\nconst goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.22 });\nconst ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 });\n\n// ==================================================\n// 1. CAJA INFERIOR HUECA (base en y = 0, frente en +Z)\n// ==================================================\nconst baseGroup = new THREE.Group();\nbaseGroup.name = \"chestBase\";\n\n// Suelo exterior + forro interior oscuro\nconst bottom = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.50), darkWoodMat);\nbottom.position.set(0, 0.02, 0);\nbaseGroup.add(bottom);\n\nconst innerLiner = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.015, 0.44), interiorMat);\ninnerLiner.position.set(0, 0.045, 0);\nbaseGroup.add(innerLiner);\n\n// 4 paredes para dejar el interior hueco real\nconst wallFront = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.40, 0.045), woodMat);\nwallFront.position.set(0, 0.22, 0.2475);\nbaseGroup.add(wallFront);\n\nconst wallBack = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.40, 0.045), woodMat);\nwallBack.position.set(0, 0.22, -0.2475);\nbaseGroup.add(wallBack);\n\nconst wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.40, 0.45), woodMat);\nwallLeft.position.set(-0.4275, 0.22, 0);\nbaseGroup.add(wallLeft);\n\nconst wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.40, 0.45), woodMat);\nwallRight.position.set(0.4275, 0.22, 0);\nbaseGroup.add(wallRight);\n\n// Refuerzos metálicos verticales en las esquinas y franja inferior\n[-0.435, 0.435].forEach((x) => {\n    [-0.255, 0.255].forEach((z) => {\n        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), ironMat);\n        corner.position.set(x, 0.21, z);\n        baseGroup.add(corner);\n    });\n    // Asas laterales doradas\n    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 10, 20), goldMat);\n    handle.position.set(x > 0 ? 0.46 : -0.46, 0.22, 0);\n    handle.rotation.y = Math.PI / 2;\n    baseGroup.add(handle);\n});\n\n// Placa base de la cerradura frontal\nconst lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.025), goldMat);\nlockPlate.position.set(0, 0.33, 0.275);\nbaseGroup.add(lockPlate);\n\nconst keyhole = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.045, 0.01), ironMat);\nkeyhole.position.set(0, 0.32, 0.288);\nbaseGroup.add(keyhole);\n\n// Luz interior opcional (intensidad 0 en reposo; se puede encender en la cinemática)\nconst interiorLight = new THREE.PointLight(0xffd54f, 0, 3.0);\ninteriorLight.name = \"chestInteriorLight\";\ninteriorLight.position.set(0, 0.25, 0);\nbaseGroup.add(interiorLight);\n\ngroup.add(baseGroup);\n\n// ==================================================\n// 2. TAPA ARTICULADA (pivote exacto en la bisagra trasera)\n//    Cerrada: rotation.x = 0\n//    Abierta: rotation.x = -1.9 (aprox. -110 grados)\n// ==================================================\nconst lidPivot = new THREE.Group();\nlidPivot.name = \"chestLidPivot\";\nlidPivot.position.set(0, 0.42, -0.27); // Arista superior trasera\n\n// Panel base de la tapa (evita ver huecos por debajo al abrir)\nconst lidBasePlate = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.026, 0.54), darkWoodMat);\nlidBasePlate.position.set(0, 0.013, 0.27);\nlidPivot.add(lidBasePlate);\n\n// Bóveda superior de madera\nconst lidArch = new THREE.Mesh(\n    new THREE.CylinderGeometry(0.27, 0.27, 0.88, 20, 1, false, 0, Math.PI),\n    woodMat\n);\nlidArch.scale.set(0.68, 1, 1);\nlidArch.rotation.z = Math.PI / 2;\nlidArch.position.set(0, 0.02, 0.27);\nlidPivot.add(lidArch);\n\n// Bandas metálicas curvas sobre la tapa (izquierda, centro y derecha)\n[-0.425, 0, 0.425].forEach((xPos) => {\n    const band = new THREE.Mesh(\n        new THREE.CylinderGeometry(0.276, 0.276, 0.045, 20, 1, false, 0, Math.PI),\n        xPos === 0 ? goldMat : ironMat\n    );\n    band.scale.set(0.69, 1, 1);\n    band.rotation.z = Math.PI / 2;\n    band.position.set(xPos, 0.02, 0.27);\n    lidPivot.add(band);\n});\n\n// Dos bisagras traseras visibles en el eje de giro\n[-0.25, 0.25].forEach((xPos) => {\n    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 12), goldMat);\n    hinge.rotation.z = Math.PI / 2;\n    hinge.position.set(xPos, 0, 0);\n    lidPivot.add(hinge);\n});\n\n// Pestillo superior frontal (sube junto con la tapa al abrir)\nconst latch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.026), goldMat);\nlatch.position.set(0, -0.015, 0.545);\nlidPivot.add(latch);\n\n// Dejar cerrada por defecto (prueba cambiando temporalmente a -1.85 para verla abierta)\nlidPivot.rotation.x = 0;\n\ngroup.add(lidPivot);\n\nreturn group;",
        "updatedAt": 1795556107679
    },
    {
        "id": "item_1794984046286",
        "name": "Escritorio con Portátil",
        "icon": "🪑",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "// Mesa / Escritorio Modular\nconst group = new THREE.Group();\ngroup.name = \"MesaEscritorio\";\n\n// Materiales\nconst topMat = new THREE.MeshStandardMaterial({ \n    color: 0x1e293b, \n    roughness: 0.6, \n    metalness: 0.1,\n    transparent: false,\n    opacity: 1.0\n});\nconst legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.2 });\n\n// 1. Tablero principal\nconst topGeo = new THREE.BoxGeometry(1.20, 0.05, 0.65);\nconst top = new THREE.Mesh(topGeo, topMat);\ntop.position.set(0, 0.72, 0);\ngroup.add(top);\n\n// 2. Cuatro patas metálicas resistentes\nconst legGeo = new THREE.CylinderGeometry(0.024, 0.022, 0.70, 16);\nconst offsets = [\n    [-0.52, 0.35, -0.26],\n    [0.52, 0.35, -0.26],\n    [-0.52, 0.35, 0.26],\n    [0.52, 0.35, 0.26]\n];\noffsets.forEach(([x, y, z]) => {\n    const leg = new THREE.Mesh(legGeo, legMat);\n    leg.position.set(x, y, z);\n    group.add(leg);\n    // Taco de goma en la base\n    const footGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.02, 12);\n    const foot = new THREE.Mesh(footGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));\n    foot.position.set(x, 0.01, z);\n    group.add(foot);\n});\n\n// 3. Portátil integrado ampliado sobre el escritorio\nconst lapChassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.15 });\nconst lapKeyboardMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 });\nconst lapScreenMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.2 });\n\n// Base del portátil ampliada (0.60m x 0.40m sobre tablero de 1.20m x 0.65m)\nconst lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.024, 0.40), lapChassisMat);\nlapBase.position.set(0, 0.757, 0.05);\ngroup.add(lapBase);\n\n// Teclado integrado\nconst lapKeyboard = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.004, 0.17), lapKeyboardMat);\nlapKeyboard.position.set(0, 0.771, 0.00);\ngroup.add(lapKeyboard);\n\n// Tapa y pantalla abierta ampliada\nconst lapLidGroup = new THREE.Group();\nlapLidGroup.position.set(0, 0.769, -0.15);\nlapLidGroup.rotation.x = -1.90;\n\nconst lapLid = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.016, 0.40), lapChassisMat);\nlapLid.position.set(0, 0, 0.20);\nlapLidGroup.add(lapLid);\n\nconst lapScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), lapScreenMat);\nlapScreen.position.set(0, 0.009, 0.20);\nlapScreen.rotation.x = -Math.PI / 2;\nlapLidGroup.add(lapScreen);\n\nconst lapScreenInner = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), lapScreenMat);\nlapScreenInner.position.set(0, -0.009, 0.20);\nlapScreenInner.rotation.x = Math.PI / 2;\nlapLidGroup.add(lapScreenInner);\n\ngroup.add(lapLidGroup);\n\n// Luz del portátil iluminando el escritorio\nconst lapLight = new THREE.PointLight(0x38bdf8, 1.15, 2.2);\nlapLight.position.set(0, 0.98, 0.02);\ngroup.add(lapLight);\n\nreturn group;",
        "updatedAt": 1795085050000
    },
    {
        "id": "item_1793626331832",
        "name": "Detector de Metales",
        "icon": "📡",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 0.6,
        "transform": {
            "position": {
                "x": -0.16,
                "y": 0.37,
                "z": 0.09
            },
            "rotation": {
                "x": -120,
                "y": -135,
                "z": 20
            },
            "scale": 0.6
        },
        "prompt": "",
        "code": "// Detector de Metales Ergonómico\nconst group = new THREE.Group();\ngroup.name = \"DetectorDeMetales\";\n\n// Materiales de alta fidelidad con soporte de colores personalizados\nconst shaftMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.85, roughness: 0.25 });\nconst rubberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });\nconst accentMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.3 });\nconst screenMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x2563eb, emissiveIntensity: 1.2, roughness: 0.1 });\nconst coilMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.65, roughness: 0.3, emissive: 0xdc2626, emissiveIntensity: 0.25 });\n\n// 1. Mástil telescópico central con inclinación ergonómica\nconst shaftGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.95, 16);\nconst shaft = new THREE.Mesh(shaftGeo, shaftMat);\nshaft.position.set(0, 0.15, -0.15);\nshaft.rotation.x = 0.28; // Inclinación hacia adelante\ngroup.add(shaft);\n\n// 2. Empuñadura ergonómica de goma\nconst gripGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.18, 16);\nconst grip = new THREE.Mesh(gripGeo, rubberMat);\ngrip.position.set(0, 0.32, -0.09);\ngrip.rotation.x = 0.28;\ngroup.add(grip);\n\n// 3. Apoyabrazos en 'U' (codo / antebrazo)\nconst cuffGeo = new THREE.TorusGeometry(0.065, 0.014, 12, 24, Math.PI);\nconst cuff = new THREE.Mesh(cuffGeo, shaftMat);\ncuff.position.set(0, 0.46, -0.04);\ncuff.rotation.x = Math.PI / 2 + 0.28;\ngroup.add(cuff);\n\n// 4. Caja de control con pantalla y botonera\nconst boxGeo = new THREE.BoxGeometry(0.09, 0.12, 0.07);\nconst controlBox = new THREE.Mesh(boxGeo, accentMat);\ncontrolBox.position.set(0, 0.24, -0.14);\ncontrolBox.rotation.x = 0.28;\ngroup.add(controlBox);\n\n// Pantalla LCD digital emisiva\nconst screenGeo = new THREE.PlaneGeometry(0.065, 0.05);\nconst screen = new THREE.Mesh(screenGeo, screenMat);\nscreen.position.set(0, 0.25, -0.10);\nscreen.rotation.x = 0.28;\ngroup.add(screen);\n\n// Diales de ajuste\nconst dialGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.01, 12);\nconst dial1 = new THREE.Mesh(dialGeo, rubberMat);\ndial1.position.set(-0.025, 0.20, -0.11);\ndial1.rotation.x = Math.PI / 2 + 0.28;\ngroup.add(dial1);\nconst dial2 = new THREE.Mesh(dialGeo, rubberMat);\ndial2.position.set(0.025, 0.20, -0.11);\ndial2.rotation.x = Math.PI / 2 + 0.28;\ngroup.add(dial2);\n\n// 5. Rótula inferior y Bobina / Plato sensor de búsqueda\nconst jointGeo = new THREE.SphereGeometry(0.024, 12, 12);\nconst joint = new THREE.Mesh(jointGeo, rubberMat);\njoint.position.set(0, -0.28, -0.29);\ngroup.add(joint);\n\n// Bobina de búsqueda circular (Search Coil)\nconst coilRingGeo = new THREE.TorusGeometry(0.14, 0.018, 16, 32);\nconst coilRing = new THREE.Mesh(coilRingGeo, coilMat);\ncoilRing.position.set(0, -0.30, -0.29);\ncoilRing.rotation.x = Math.PI / 2; // Paralelo al suelo\ngroup.add(coilRing);\n\n// Rayos o brazos del plato sensor\nconst crossGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8);\nconst crossX = new THREE.Mesh(crossGeo, coilMat);\ncrossX.position.set(0, -0.30, -0.29);\ncrossX.rotation.z = Math.PI / 2;\ngroup.add(crossX);\nconst crossZ = new THREE.Mesh(crossGeo, coilMat);\ncrossZ.position.set(0, -0.30, -0.29);\ncrossZ.rotation.x = Math.PI / 2;\ngroup.add(crossZ);\n\nreturn group;",
        "updatedAt": 1794344296634
    },
    {
        "id": "item_1793626690019",
        "name": "Escritorio con Portátil (Original)",
        "icon": "🪑",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "",
        "code": "// Mesa / Escritorio Modular\nconst group = new THREE.Group();\ngroup.name = \"MesaEscritorio\";\n\n// Materiales\nconst topMat = new THREE.MeshStandardMaterial({ \n    color: 0x422a16, \n    roughness: 0.6, \n    metalness: 0.1,\n    transparent: false,\n    opacity: 1.0\n});\nconst legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.2 });\n\n// 1. Tablero principal\nconst topGeo = new THREE.BoxGeometry(1.20, 0.05, 0.65);\nconst top = new THREE.Mesh(topGeo, topMat);\ntop.position.set(0, 0.72, 0);\ngroup.add(top);\n\n// 2. Cuatro patas metálicas resistentes\nconst legGeo = new THREE.CylinderGeometry(0.024, 0.022, 0.70, 16);\nconst offsets = [\n    [-0.52, 0.35, -0.26],\n    [0.52, 0.35, -0.26],\n    [-0.52, 0.35, 0.26],\n    [0.52, 0.35, 0.26]\n];\noffsets.forEach(([x, y, z]) => {\n    const leg = new THREE.Mesh(legGeo, legMat);\n    leg.position.set(x, y, z);\n    group.add(leg);\n    // Taco de goma en la base\n    const footGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.02, 12);\n    const foot = new THREE.Mesh(footGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));\n    foot.position.set(x, 0.01, z);\n    group.add(foot);\n});\n\n// 3. Portátil integrado sobre el escritorio\nconst lapChassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.15 });\nconst lapScreenMat = new THREE.MeshStandardMaterial({ color: 0xa16207, emissive: 0x6e4726, emissiveIntensity: 1.2 });\n\n// Base del portátil\nconst lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.22), lapChassisMat);\nlapBase.position.set(0, 0.75, 0.05);\ngroup.add(lapBase);\n\n// Tapa y pantalla abierta\nconst lapLidGroup = new THREE.Group();\nlapLidGroup.position.set(0, 0.755, -0.06);\nlapLidGroup.rotation.x = -1.90;\n\nconst lapLid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.010, 0.22), lapChassisMat);\nlapLid.position.set(0, 0, 0.11);\nlapLidGroup.add(lapLid);\n\nconst lapScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), lapScreenMat);\nlapScreen.position.set(0, 0.006, 0.11);\nlapScreen.rotation.x = -Math.PI / 2;\nlapLidGroup.add(lapScreen);\n\ngroup.add(lapLidGroup);\n\n// Luz del portátil iluminando el escritorio\nconst lapLight = new THREE.PointLight(0xa16207, 0.9, 1.8);\nlapLight.position.set(0, 0.88, 0.02);\ngroup.add(lapLight);\n\nreturn group;",
        "updatedAt": 1793626690020
    },
    {
        "id": "item_1793605622735",
        "name": "Mesa con Portátil",
        "icon": "💻",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "transform": null,
        "prompt": "Mesa de oficina de madera noble con portátil abierto y patas de plata cromada brillante",
        "code": "const desk = new THREE.Group();\n\n// Materiales\nconst woodMaterial = new THREE.MeshStandardMaterial({\n  color: 0x5a341a,\n  roughness: 0.6,\n  metalness: 0.05\n});\n\n// Patas de Cromo / Plata Brillante Pulida\nconst silverMaterial = new THREE.MeshStandardMaterial({\n  color: 0xf8fafc,\n  metalness: 0.78,\n  roughness: 0.06,\n  emissive: 0x334455,\n  emissiveIntensity: 0.20\n});\n\nconst laptopBodyMaterial = new THREE.MeshStandardMaterial({\n  color: 0x2b2d31,\n  metalness: 0.7,\n  roughness: 0.3\n});\n\nconst keyboardMaterial = new THREE.MeshStandardMaterial({\n  color: 0x161719,\n  metalness: 0.2,\n  roughness: 0.8\n});\n\nconst greenScreenMaterial = new THREE.MeshStandardMaterial({\n  color: 0x052e16,\n  emissive: 0x22c55e,\n  emissiveIntensity: 0.85,\n  roughness: 0.2,\n  metalness: 0.1\n});\n\n// Tablero de madera (0.50m de ancho x 0.32m de fondo x 0.025m grosor)\nconst topGeo = new THREE.BoxGeometry(0.50, 0.025, 0.32);\nconst tableTop = new THREE.Mesh(topGeo, woodMaterial);\ntableTop.position.y = 0.30;\ndesk.add(tableTop);\n\n// Bastidor de refuerzo inferior\nconst frameGeo = new THREE.BoxGeometry(0.42, 0.015, 0.24);\nconst tableFrame = new THREE.Mesh(frameGeo, woodMaterial);\ntableFrame.position.y = 0.28;\ndesk.add(tableFrame);\n\n// 4 Patas anchas de cromo/plata brillante (0.045m x 0.045m x 0.30m)\nconst legGeo = new THREE.BoxGeometry(0.045, 0.30, 0.045);\nconst legPositions = [\n  [-0.21, 0.15, -0.12],\n  [0.21, 0.15, -0.12],\n  [-0.21, 0.15, 0.12],\n  [0.21, 0.15, 0.12]\n];\n\nlegPositions.forEach(pos => {\n  const leg = new THREE.Mesh(legGeo, silverMaterial);\n  leg.position.set(pos[0], pos[1], pos[2]);\n  desk.add(leg);\n  \n  // Base/tapa de cada pata\n  const footGeo = new THREE.BoxGeometry(0.048, 0.008, 0.048);\n  const foot = new THREE.Mesh(footGeo, silverMaterial);\n  foot.position.set(pos[0], 0.004, pos[2]);\n  desk.add(foot);\n});\n\n// --- Portátil ---\nconst laptopGroup = new THREE.Group();\nlaptopGroup.position.set(0, 0.3125, 0.02);\n\n// Base del portátil\nconst lapBaseGeo = new THREE.BoxGeometry(0.14, 0.006, 0.10);\nconst laptopBase = new THREE.Mesh(lapBaseGeo, laptopBodyMaterial);\nlaptopBase.position.y = 0.003;\nlaptopGroup.add(laptopBase);\n\n// Teclado incrustado\nconst kbGeo = new THREE.BoxGeometry(0.12, 0.001, 0.045);\nconst keyboard = new THREE.Mesh(kbGeo, keyboardMaterial);\nkeyboard.position.set(0, 0.0065, -0.015);\nlaptopGroup.add(keyboard);\n\n// Touchpad\nconst padGeo = new THREE.BoxGeometry(0.04, 0.001, 0.025);\nconst touchpad = new THREE.Mesh(padGeo, laptopBodyMaterial);\ntouchpad.position.set(0, 0.0065, 0.025);\nlaptopGroup.add(touchpad);\n\n// Pantalla / Tapa inclinada abierta\nconst screenGroup = new THREE.Group();\nscreenGroup.position.set(0, 0.006, -0.05);\nscreenGroup.rotation.x = -Math.PI * 0.18; // Inclinación unos 115° respecto a la base\n\n// Marco de la tapa\nconst lidGeo = new THREE.BoxGeometry(0.14, 0.09, 0.005);\nconst lid = new THREE.Mesh(lidGeo, laptopBodyMaterial);\nlid.position.set(0, 0.045, 0);\nscreenGroup.add(lid);\n\n// Pantalla brillante verdosa (Matrix / Terminal green glow)\nconst displayGeo = new THREE.BoxGeometry(0.128, 0.078, 0.002);\nconst display = new THREE.Mesh(displayGeo, greenScreenMaterial);\ndisplay.position.set(0, 0.045, 0.0026);\nscreenGroup.add(display);\n\nlaptopGroup.add(screenGroup);\ndesk.add(laptopGroup);\n\n// Ajuste de pivote al centro de agarre del socket\ndesk.position.set(0, -0.20, 0);\n\nreturn desk;",
        "updatedAt": 1793609999000
    },
    {
        "id": "item_1792214064397",
        "name": "Detector & Mochila Táctica",
        "icon": "🎒",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "prompt": "",
        "code": "const group = new THREE.Group();\n\nconst matBlackShiny = new THREE.MeshStandardMaterial({\n  color: 0x111116,\n  metalness: 0.88,\n  roughness: 0.18\n});\n\nconst matGreenMetal = new THREE.MeshStandardMaterial({\n  color: 0x1b5936,\n  metalness: 0.85,\n  roughness: 0.26\n});\n\nconst matDarkGreen = new THREE.MeshStandardMaterial({\n  color: 0x0d331e,\n  metalness: 0.75,\n  roughness: 0.35\n});\n\nconst matRedCircle = new THREE.MeshStandardMaterial({\n  color: 0xd61a2b,\n  metalness: 0.5,\n  roughness: 0.2,\n  emissive: 0x550a12,\n  emissiveIntensity: 0.35\n});\n\nconst matRedGlow = new THREE.MeshStandardMaterial({\n  color: 0xff2438,\n  emissive: 0xff1e2e,\n  emissiveIntensity: 0.85,\n  roughness: 0.2\n});\n\nconst matScreen = new THREE.MeshStandardMaterial({\n  color: 0x04180d,\n  emissive: 0x005024,\n  emissiveIntensity: 0.4,\n  roughness: 0.15\n});\n\nconst detector = new THREE.Group();\n\nconst gripGeom = new THREE.CylinderGeometry(0.016, 0.016, 0.13, 16);\nconst grip = new THREE.Mesh(gripGeom, matBlackShiny);\ngrip.position.set(0, 0, 0);\ngrip.rotation.x = Math.PI / 8;\ndetector.add(grip);\n\nconst braceGeom = new THREE.TorusGeometry(0.048, 0.012, 12, 24, Math.PI * 1.1);\nconst armBrace = new THREE.Mesh(braceGeom, matGreenMetal);\narmBrace.position.set(0, 0.07, -0.16);\narmBrace.rotation.x = -Math.PI / 2.3;\ndetector.add(armBrace);\n\nconst braceStemGeom = new THREE.CylinderGeometry(0.012, 0.012, 0.17, 12);\nconst braceStem = new THREE.Mesh(braceStemGeom, matBlackShiny);\nbraceStem.position.set(0, 0.035, -0.09);\nbraceStem.rotation.x = Math.PI / 3.4;\ndetector.add(braceStem);\n\nconst upperShaftGeom = new THREE.CylinderGeometry(0.013, 0.013, 0.24, 16);\nconst upperShaft = new THREE.Mesh(upperShaftGeom, matGreenMetal);\nupperShaft.position.set(0, -0.06, 0.07);\nupperShaft.rotation.x = Math.PI / 3.4;\ndetector.add(upperShaft);\n\nconst lowerShaftGeom = new THREE.CylinderGeometry(0.01, 0.01, 0.38, 16);\nconst lowerShaft = new THREE.Mesh(lowerShaftGeom, matBlackShiny);\nlowerShaft.position.set(0, -0.26, 0.24);\nlowerShaft.rotation.x = Math.PI / 3.4;\ndetector.add(lowerShaft);\n\nconst collarGeom = new THREE.CylinderGeometry(0.016, 0.016, 0.03, 16);\nconst collar = new THREE.Mesh(collarGeom, matGreenMetal);\ncollar.position.set(0, -0.135, 0.135);\ncollar.rotation.x = Math.PI / 3.4;\ndetector.add(collar);\n\nconst boxHousingGeom = new THREE.BoxGeometry(0.08, 0.05, 0.09);\nconst boxHousing = new THREE.Mesh(boxHousingGeom, matBlackShiny);\nboxHousing.position.set(0, 0.07, 0.03);\nboxHousing.rotation.x = Math.PI / 4.8;\ndetector.add(boxHousing);\n\nconst boxBezelGeom = new THREE.BoxGeometry(0.084, 0.012, 0.094);\nconst boxBezel = new THREE.Mesh(boxBezelGeom, matGreenMetal);\nboxHousing.add(boxBezel);\n\nconst screenGeom = new THREE.PlaneGeometry(0.062, 0.055);\nconst screen = new THREE.Mesh(screenGeom, matScreen);\nscreen.position.set(0, 0.026, 0);\nscreen.rotation.x = -Math.PI / 2;\nboxHousing.add(screen);\n\nconst diodeGeom = new THREE.SphereGeometry(0.005, 8, 8);\nconst diode = new THREE.Mesh(diodeGeom, matRedGlow);\ndiode.position.set(0.028, 0.027, -0.032);\nboxHousing.add(diode);\n\nconst searchHead = new THREE.Group();\nsearchHead.position.set(0, -0.42, 0.38);\nsearchHead.rotation.x = 0.08;\n\nconst clevisGeom = new THREE.BoxGeometry(0.028, 0.035, 0.035);\nconst clevis = new THREE.Mesh(clevisGeom, matBlackShiny);\nclevis.position.set(0, 0.02, 0);\nsearchHead.add(clevis);\n\nconst outerCircleGeom = new THREE.TorusGeometry(0.12, 0.013, 16, 36);\nconst outerCircle = new THREE.Mesh(outerCircleGeom, matRedCircle);\nouterCircle.rotation.x = Math.PI / 2;\nsearchHead.add(outerCircle);\n\nconst innerCircleGeom = new THREE.TorusGeometry(0.055, 0.009, 14, 28);\nconst innerCircle = new THREE.Mesh(innerCircleGeom, matRedCircle);\ninnerCircle.rotation.x = Math.PI / 2;\nsearchHead.add(innerCircle);\n\nconst spokeGeom = new THREE.BoxGeometry(0.016, 0.01, 0.22);\nconst spokeZ = new THREE.Mesh(spokeGeom, matBlackShiny);\nsearchHead.add(spokeZ);\n\nconst spokeXGeom = new THREE.BoxGeometry(0.22, 0.01, 0.016);\nconst spokeX = new THREE.Mesh(spokeXGeom, matBlackShiny);\nsearchHead.add(spokeX);\n\nconst centerCoreGeom = new THREE.CylinderGeometry(0.032, 0.032, 0.016, 20);\nconst centerCore = new THREE.Mesh(centerCoreGeom, matGreenMetal);\nsearchHead.add(centerCore);\n\ndetector.add(searchHead);\ngroup.add(detector);\n\nconst backpack = new THREE.Group();\nbackpack.position.set(-0.16, 0.25, -0.32);\nbackpack.rotation.y = -0.15;\n\nconst packBodyGeom = new THREE.BoxGeometry(0.18, 0.26, 0.09);\nconst packBody = new THREE.Mesh(packBodyGeom, matBlackShiny);\nbackpack.add(packBody);\n\nconst packShieldGeom = new THREE.BoxGeometry(0.16, 0.22, 0.02);\nconst packShield = new THREE.Mesh(packShieldGeom, matGreenMetal);\npackShield.position.set(0, 0, -0.05);\nbackpack.add(packShield);\n\nconst topCapGeom = new THREE.CylinderGeometry(0.08, 0.08, 0.16, 16);\nconst topCap = new THREE.Mesh(topCapGeom, matDarkGreen);\ntopCap.rotation.z = Math.PI / 2;\ntopCap.position.set(0, 0.13, 0);\nbackpack.add(topCap);\n\nconst canLGeom = new THREE.CylinderGeometry(0.024, 0.024, 0.2, 16);\nconst canL = new THREE.Mesh(canLGeom, matGreenMetal);\ncanL.position.set(-0.105, -0.01, 0);\nbackpack.add(canL);\n\nconst ringLGeom = new THREE.TorusGeometry(0.026, 0.005, 10, 20);\nconst ringL = new THREE.Mesh(ringLGeom, matRedGlow);\nringL.rotation.x = Math.PI / 2;\nringL.position.set(-0.105, 0.04, 0);\nbackpack.add(ringL);\n\nconst canR = canL.clone();\ncanR.position.x = 0.105;\nbackpack.add(canR);\n\nconst ringR = ringL.clone();\nringR.position.x = 0.105;\nbackpack.add(ringR);\n\nconst strapGeom = new THREE.TorusGeometry(0.13, 0.008, 8, 24, Math.PI * 1.15);\nconst strapR = new THREE.Mesh(strapGeom, matDarkGreen);\nstrapR.position.set(0.06, 0.03, 0.08);\nstrapR.rotation.y = Math.PI / 2;\nstrapR.rotation.x = 0.2;\nbackpack.add(strapR);\n\ngroup.add(backpack);\n\nconst cableCurve = new THREE.CatmullRomCurve3([\n  new THREE.Vector3(-0.08, 0.14, -0.3),\n  new THREE.Vector3(-0.06, -0.02, -0.18),\n  new THREE.Vector3(-0.02, 0.02, -0.02),\n  new THREE.Vector3(0, 0.05, 0.02)\n]);\nconst cableGeom = new THREE.TubeGeometry(cableCurve, 20, 0.007, 8, false);\nconst cable = new THREE.Mesh(cableGeom, matBlackShiny);\ngroup.add(cable);\n\nreturn group;",
        "updatedAt": 1792214064398
    },
    {
        "id": "item_1792180576343",
        "name": "Detector & Mochila",
        "icon": "🎒",
        "socket": "rightHand",
        "category": "Personalizados",
        "scale": 1,
        "prompt": "",
        "code": "const group = new THREE.Group();\n\n// --- MATERIALES ---\nconst matPlasticDark = new THREE.MeshStandardMaterial({ color: 0x1f2326, roughness: 0.5, metalness: 0.2 });\nconst matShaft = new THREE.MeshStandardMaterial({ color: 0x8a939e, roughness: 0.3, metalness: 0.8 });\nconst matYellow = new THREE.MeshStandardMaterial({ color: 0xeb9800, roughness: 0.4, metalness: 0.1 });\nconst matScreen = new THREE.MeshStandardMaterial({ color: 0x0a1c1a, emissive: 0x00ffaa, emissiveIntensity: 0.6, roughness: 0.2 });\nconst matCable = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8, metalness: 0.1 });\nconst matCoil = new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.6, metalness: 0.3 });\nconst matBackpack = new THREE.MeshStandardMaterial({ color: 0x2b332b, roughness: 0.7, metalness: 0.15 });\nconst matBattery = new THREE.MeshStandardMaterial({ color: 0x3d6647, roughness: 0.4, metalness: 0.5 });\nconst matLedRed = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff2222, emissiveIntensity: 0.8 });\n\n// --- MANGO Y DETECTOR (MANO DERECHA EN 0,0,0) ---\n// Mango de agarre\nconst handleGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.13, 16);\nhandleGeo.rotateZ(Math.PI / 12);\nconst handle = new THREE.Mesh(handleGeo, matPlasticDark);\nhandle.position.set(0, 0, 0);\ngroup.add(handle);\n\n// Apoyabrazos trasero (cuff)\nconst cuffGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.08, 16, 1, true, 0, Math.PI);\ncuffGeo.rotateX(Math.PI / 2);\nconst cuff = new THREE.Mesh(cuffGeo, matYellow);\ncuff.position.set(0, 0.04, -0.16);\ngroup.add(cuff);\n\nconst cuffBarGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.12, 12);\ncuffBarGeo.rotateX(Math.PI / 2);\nconst cuffBar = new THREE.Mesh(cuffBarGeo, matShaft);\ncuffBar.position.set(0, 0, -0.1);\ngroup.add(cuffBar);\n\n// Unidad de control / pantalla digital (sobre el mango)\nconst controlBoxGeo = new THREE.BoxGeometry(0.07, 0.06, 0.09);\nconst controlBox = new THREE.Mesh(controlBoxGeo, matYellow);\ncontrolBox.position.set(0, 0.07, 0.04);\ncontrolBox.rotation.x = -Math.PI / 6;\ngroup.add(controlBox);\n\nconst screenGeo = new THREE.PlaneGeometry(0.05, 0.04);\nconst screen = new THREE.Mesh(screenGeo, matScreen);\nscreen.position.set(0, 0.1, 0.04);\nscreen.rotation.x = -Math.PI / 3;\ngroup.add(screen);\n\n// Mástil telescópico que baja hacia el suelo\nconst shaftGroup = new THREE.Group();\nconst upperShaftGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.35, 12);\nupperShaftGeo.rotateX(Math.PI / 4);\nconst upperShaft = new THREE.Mesh(upperShaftGeo, matShaft);\nupperShaft.position.set(0, -0.12, 0.15);\nshaftGroup.add(upperShaft);\n\nconst lowerShaftGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.35, 12);\nlowerShaftGeo.rotateX(Math.PI / 4);\nconst lowerShaft = new THREE.Mesh(lowerShaftGeo, matShaft);\nlowerShaft.position.set(0, -0.32, 0.35);\nshaftGroup.add(lowerShaft);\n\nconst jointGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.03, 12);\njointGeo.rotateX(Math.PI / 4);\nconst joint = new THREE.Mesh(jointGeo, matPlasticDark);\njoint.position.set(0, -0.22, 0.25);\nshaftGroup.add(joint);\ngroup.add(shaftGroup);\n\n// Bobina / Plato circular de detección en el extremo inferior\nconst coilGroup = new THREE.Group();\ncoilGroup.position.set(0, -0.45, 0.48);\ncoilGroup.rotation.x = 0.15;\n\n// Aro exterior\nconst outerRingGeo = new THREE.TorusGeometry(0.12, 0.012, 12, 32);\nouterRingGeo.rotateX(Math.PI / 2);\nconst outerRing = new THREE.Mesh(outerRingGeo, matCoil);\ncoilGroup.add(outerRing);\n\n// Disco central y varillas de soporte\nconst centerHubGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16);\nconst centerHub = new THREE.Mesh(centerHubGeo, matCoil);\ncoilGroup.add(centerHub);\n\nconst spokeGeo = new THREE.BoxGeometry(0.22, 0.01, 0.02);\nconst spoke = new THREE.Mesh(spokeGeo, matCoil);\ncoilGroup.add(spoke);\n\ngroup.add(coilGroup);\n\n// --- MOCHILA DE ALIMENTACIÓN / PROCESAMIENTO (ESPALDA) ---\n// Se posiciona respecto a la mano en el eje de la espalda del jugador\nconst backpackGroup = new THREE.Group();\nbackpackGroup.position.set(-0.24, 0.22, -0.32);\nbackpackGroup.rotation.y = -0.1;\n\n// Cuerpo principal de la mochila\nconst packGeo = new THREE.BoxGeometry(0.22, 0.3, 0.12);\nconst packMesh = new THREE.Mesh(packGeo, matBackpack);\nbackpackGroup.add(packMesh);\n\n// Tapa y compartimento frontal\nconst frontPocketGeo = new THREE.BoxGeometry(0.18, 0.18, 0.05);\nconst frontPocket = new THREE.Mesh(frontPocketGeo, matPlasticDark);\nfrontPocket.position.set(0, -0.03, -0.08);\nbackpackGroup.add(frontPocket);\n\n// Batería lateral externa\nconst battGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.24, 16);\nconst battery = new THREE.Mesh(battGeo, matBattery);\nbattery.position.set(0.13, 0, 0);\nbackpackGroup.add(battery);\n\n// Antena / Módulo transmisor\nconst antennaBaseGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.04, 8);\nconst antennaBase = new THREE.Mesh(antennaBaseGeo, matPlasticDark);\nantennaBase.position.set(-0.07, 0.16, 0);\nconst antennaRodGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.16, 8);\nconst antennaRod = new THREE.Mesh(antennaRodGeo, matShaft);\nantennaRod.position.set(-0.07, 0.25, 0);\nbackpackGroup.add(antennaBase);\nbackpackGroup.add(antennaRod);\n\n// Luces de estado en la mochila\nconst ledGeo = new THREE.SphereGeometry(0.008, 8, 8);\nconst led = new THREE.Mesh(ledGeo, matLedRed);\nled.position.set(0.05, 0.12, -0.06);\nbackpackGroup.add(led);\n\ngroup.add(backpackGroup);\n\n// --- CABLES DE CONEXIÓN ENTRE DETECTOR Y MOCHILA ---\nconst cableCurve = new THREE.CatmullRomCurve3([\n  new THREE.Vector3(0, 0.05, 0.02),           // Conector en caja de control\n  new THREE.Vector3(0.02, 0.02, -0.08),        // Pasa bajo el brazo\n  new THREE.Vector3(-0.06, 0.08, -0.18),       // Curva holgada subiendo\n  new THREE.Vector3(-0.16, 0.16, -0.25),       // Llegando hacia el costado\n  new THREE.Vector3(-0.22, 0.18, -0.32)        // Entrada a la mochila\n]);\n\nconst cableGeo = new THREE.TubeGeometry(cableCurve, 24, 0.006, 8, false);\nconst cable = new THREE.Mesh(cableGeo, matCable);\ngroup.add(cable);\n\n// Cable espiral que baja de la caja al plato\nconst lowerCableCurve = new THREE.CatmullRomCurve3([\n  new THREE.Vector3(0, 0.04, 0.06),\n  new THREE.Vector3(0.015, -0.1, 0.14),\n  new THREE.Vector3(-0.015, -0.22, 0.26),\n  new THREE.Vector3(0.012, -0.34, 0.38),\n  new THREE.Vector3(0, -0.44, 0.46)\n]);\nconst lowerCableGeo = new THREE.TubeGeometry(lowerCableCurve, 20, 0.004, 6, false);\nconst lowerCable = new THREE.Mesh(lowerCableGeo, matCable);\ngroup.add(lowerCable);\n\nreturn group;",
        "updatedAt": 1792180893935
    },
    {
        "id": "preset_energy_sword",
        "name": "Espada de Energía",
        "icon": "⚔️",
        "socket": "rightHand",
        "category": "Armas",
        "scale": 1,
        "prompt": "Espada de energía futurista con empuñadura táctica dorada y hoja de plasma cian resplandeciente",
        "code": "// Espada de Energía Monteserín\nconst group = new THREE.Group();\ngroup.name = \"EspadaEnergia\";\n\n// Empuñadura ergonómica\nconst hiltGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.22, 16);\nconst hiltMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.3 });\nconst hilt = new THREE.Mesh(hiltGeo, hiltMat);\nhilt.position.y = -0.11;\ngroup.add(hilt);\n\n// Pomo dorado\nconst pommelGeo = new THREE.SphereGeometry(0.035, 16, 16);\nconst goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.95, roughness: 0.2 });\nconst pommel = new THREE.Mesh(pommelGeo, goldMat);\npommel.position.y = -0.22;\ngroup.add(pommel);\n\n// Guarda transversal con alas\nconst guardGeo = new THREE.BoxGeometry(0.18, 0.035, 0.05);\nconst guard = new THREE.Mesh(guardGeo, goldMat);\nguard.position.y = 0.0;\ngroup.add(guard);\n\n// Hoja de energía de plasma cian (resplandeciente)\nconst bladeGeo = new THREE.BoxGeometry(0.045, 0.72, 0.015);\nconst bladeMat = new THREE.MeshStandardMaterial({\n    color: 0x38bdf8,\n    emissive: 0x0284c7,\n    emissiveIntensity: 1.5,\n    roughness: 0.1,\n    metalness: 0.2,\n    transparent: true,\n    opacity: 0.92\n});\nconst blade = new THREE.Mesh(bladeGeo, bladeMat);\nblade.position.y = 0.36;\ngroup.add(blade);\n\n// Luz puntual emitida por la hoja\nconst light = new THREE.PointLight(0x38bdf8, 1.4, 4.0);\nlight.position.y = 0.45;\ngroup.add(light);\n\nreturn group;"
    },
    {
        "id": "preset_runic_shield",
        "name": "Escudo Rúnico",
        "icon": "🛡️",
        "socket": "leftHand",
        "category": "Defensa",
        "scale": 1,
        "prompt": "Escudo defensivo circular con emblema rúnico esmeralda y borde dorado reforzado",
        "code": "// Escudo Rúnico Monteserín\nconst group = new THREE.Group();\ngroup.name = \"EscudoRunico\";\n\n// Cuerpo principal del escudo\nconst shieldGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.025, 32);\nconst shieldMat = new THREE.MeshStandardMaterial({ color: 0x064e3b, metalness: 0.5, roughness: 0.4 });\nconst shield = new THREE.Mesh(shieldGeo, shieldMat);\nshield.rotation.x = Math.PI / 2;\ngroup.add(shield);\n\n// Borde exterior dorado reforzado\nconst rimGeo = new THREE.TorusGeometry(0.265, 0.02, 16, 32);\nconst goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.25 });\nconst rim = new THREE.Mesh(rimGeo, goldMat);\ngroup.add(rim);\n\n// Umbo central saliente\nconst bossGeo = new THREE.SphereGeometry(0.08, 18, 18);\nconst boss = new THREE.Mesh(bossGeo, goldMat);\nboss.position.z = 0.02;\ngroup.add(boss);\n\n// Gema rúnica central brillante\nconst gemGeo = new THREE.OctahedronGeometry(0.045);\nconst gemMat = new THREE.MeshStandardMaterial({\n    color: 0x34d399,\n    emissive: 0x10b981,\n    emissiveIntensity: 1.3,\n    roughness: 0.1\n});\nconst gem = new THREE.Mesh(gemGeo, gemMat);\ngem.position.z = 0.08;\ngroup.add(gem);\n\n// Manija de agarre posterior\nconst handleGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.22, 12);\nconst handleMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.7 });\nconst handle = new THREE.Mesh(handleGeo, handleMat);\nhandle.position.z = -0.05;\ngroup.add(handle);\n\nreturn group;"
    },
    {
        "id": "preset_crystal_staff",
        "name": "Cetro de Cristal",
        "icon": "🔮",
        "socket": "rightHand",
        "category": "Magia",
        "scale": 1,
        "prompt": "Báculo arcano estilizado con orbe de cristal violeta levitante y filigrana dorada",
        "code": "// Cetro Arcano de Cristal\nconst group = new THREE.Group();\ngroup.name = \"CetroCristal\";\n\n// Vara o mástil de madera oscura noble\nconst staffGeo = new THREE.CylinderGeometry(0.022, 0.028, 1.10, 16);\nconst staffMat = new THREE.MeshStandardMaterial({ color: 0x271911, roughness: 0.65, metalness: 0.1 });\nconst staff = new THREE.Mesh(staffGeo, staffMat);\nstaff.position.y = 0.10;\ngroup.add(staff);\n\n// Anillos dorados de fijación\nconst goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.92, roughness: 0.2 });\n[-0.2, 0.1, 0.4, 0.6].forEach(y => {\n    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 20), goldMat);\n    ring.rotation.x = Math.PI / 2;\n    ring.position.y = y;\n    group.add(ring);\n});\n\n// Soporte o corona superior para el cristal\nconst crownGeo = new THREE.CylinderGeometry(0.075, 0.03, 0.12, 6);\nconst crown = new THREE.Mesh(crownGeo, goldMat);\ncrown.position.y = 0.66;\ngroup.add(crown);\n\n// Orbe de cristal violeta resplandeciente\nconst crystalGeo = new THREE.DodecahedronGeometry(0.085);\nconst crystalMat = new THREE.MeshStandardMaterial({\n    color: 0xc084fc,\n    emissive: 0x9333ea,\n    emissiveIntensity: 1.6,\n    roughness: 0.08,\n    metalness: 0.3,\n    transparent: true,\n    opacity: 0.90\n});\nconst crystal = new THREE.Mesh(crystalGeo, crystalMat);\ncrystal.position.y = 0.76;\ngroup.add(crystal);\n\n// Luz arcana envolvente\nconst staffLight = new THREE.PointLight(0xa855f7, 1.5, 4.5);\nstaffLight.position.y = 0.78;\ngroup.add(staffLight);\n\nreturn group;"
    },
    {
        "id": "preset_tactical_radio",
        "name": "Radio Comunicador",
        "icon": "📻",
        "socket": "back",
        "category": "Tecnología",
        "scale": 1,
        "prompt": "Transmisor de comunicaciones militar con antena flexible y pantalla LCD",
        "code": "// Radio Comunicador Táctico\nconst group = new THREE.Group();\ngroup.name = \"RadioTactico\";\n\n// Chasis principal de polímero negro\nconst bodyGeo = new THREE.BoxGeometry(0.14, 0.22, 0.07);\nconst bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 });\nconst body = new THREE.Mesh(bodyGeo, bodyMat);\ngroup.add(body);\n\n// Pantalla LCD verdosa\nconst screenGeo = new THREE.PlaneGeometry(0.09, 0.055);\nconst screenMat = new THREE.MeshStandardMaterial({\n    color: 0x86efac,\n    emissive: 0x22c55e,\n    emissiveIntensity: 0.8,\n    roughness: 0.2\n});\nconst screen = new THREE.Mesh(screenGeo, screenMat);\nscreen.position.set(0, 0.045, 0.036);\ngroup.add(screen);\n\n// Rejilla de altavoz\nconst speakerGeo = new THREE.BoxGeometry(0.08, 0.04, 0.005);\nconst speakerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });\nconst speaker = new THREE.Mesh(speakerGeo, speakerMat);\nspeaker.position.set(0, -0.045, 0.036);\ngroup.add(speaker);\n\n// Antena de alta frecuencia\nconst antennaGeo = new THREE.CylinderGeometry(0.006, 0.009, 0.38, 10);\nconst antennaMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.3 });\nconst antenna = new THREE.Mesh(antennaGeo, antennaMat);\nantenna.position.set(0.045, 0.28, 0);\ngroup.add(antenna);\n\n// Dial rotativo dorado de frecuencia\nconst dialGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.025, 16);\nconst goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });\nconst dial = new THREE.Mesh(dialGeo, goldMat);\ndial.position.set(-0.035, 0.12, 0);\ngroup.add(dial);\n\nreturn group;"
    },
    {
        "id": "preset_explorer_pack",
        "name": "Mochila de Explorador",
        "icon": "🎒",
        "socket": "back",
        "category": "Accesorios",
        "scale": 1,
        "prompt": "Mochila de supervivencia de lona reforzada con correas doradas y esterilla enrollada",
        "code": "// Mochila de Supervivencia Monteserín\nconst group = new THREE.Group();\ngroup.name = \"MochilaExplorador\";\n\n// Compartimento principal\nconst packGeo = new THREE.BoxGeometry(0.32, 0.40, 0.18);\nconst canvasMat = new THREE.MeshStandardMaterial({ color: 0x2d3a33, roughness: 0.85, metalness: 0.05 });\nconst pack = new THREE.Mesh(packGeo, canvasMat);\ngroup.add(pack);\n\n// Bolsillo frontal\nconst pocketGeo = new THREE.BoxGeometry(0.24, 0.20, 0.08);\nconst pocket = new THREE.Mesh(pocketGeo, canvasMat);\npocket.position.set(0, -0.06, 0.12);\ngroup.add(pocket);\n\n// Correas y hebillas doradas\nconst strapMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.3 });\n[-0.08, 0.08].forEach(x => {\n    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.41, 0.19), strapMat);\n    strap.position.x = x;\n    group.add(strap);\n});\n\n// Esterilla enrollada superior\nconst rollGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.36, 18);\nrollGeo.rotateZ(Math.PI / 2);\nconst rollMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.7 });\nconst roll = new THREE.Mesh(rollGeo, rollMat);\nroll.position.set(0, 0.24, 0.02);\ngroup.add(roll);\n\nreturn group;"
    }
];
// BAKE_DEFAULT_3D_PRESETS_END

function sortCustomItemsByRecency(list) {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => (Number(b?.updatedAt) || 0) - (Number(a?.updatedAt) || 0));
}

/**
 * Obtiene todos los objetos de la biblioteca (combinando los predeterminados y guardados por el usuario),
 * ordenados de más reciente a más antiguo.
 */
export function getCustomItems() {
    if (!isLocalEditorRuntime()) {
        return sortCustomItemsByRecency(staticOfficialCustomItems || DEFAULT_3D_PRESETS);
    }

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const localUpdatedAt = Number(localStorage.getItem(STORAGE_UPDATED_KEY) || 0);
        if (!raw) {
            // Inicializar con los presets base
            localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_3D_PRESETS));
            localStorage.setItem(STORAGE_UPDATED_KEY, String(DEFAULT_3D_PRESETS_UPDATED_AT || Date.now()));
            return sortCustomItemsByRecency(DEFAULT_3D_PRESETS);
        }
        let parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            let updated = false;
            const codeIsNewerThanCache = DEFAULT_3D_PRESETS_UPDATED_AT > localUpdatedAt;

            if (codeIsNewerThanCache) {
                DEFAULT_3D_PRESETS.forEach(defItem => {
                    const existingIdx = parsed.findIndex(i => i.id === defItem.id);
                    if (existingIdx === -1) {
                        parsed.push(defItem);
                        updated = true;
                    } else {
                        const defTime = Number(defItem.updatedAt || 0);
                        const localTime = Number(parsed[existingIdx].updatedAt || 0);
                        if ((defTime && defTime > localTime) || codeIsNewerThanCache) {
                            parsed[existingIdx] = defItem;
                            updated = true;
                        }
                    }
                });
            }
            if (updated || codeIsNewerThanCache) {
                try {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
                    localStorage.setItem(STORAGE_UPDATED_KEY, String(Math.max(localUpdatedAt, DEFAULT_3D_PRESETS_UPDATED_AT)));
                } catch (_) {}
            }
            return sortCustomItemsByRecency(parsed);
        }
        return sortCustomItemsByRecency(DEFAULT_3D_PRESETS);
    } catch (err) {
        console.warn('[CustomItemStorage] Error leyendo de localStorage:', err);
        return sortCustomItemsByRecency(DEFAULT_3D_PRESETS);
    }
}

/**
 * Guarda o actualiza un objeto en la biblioteca persistente.
 */
export function saveCustomItem(item) {
    if (!item || !DEV_CONFIG.enabled) return null;
    const items = getCustomItems();

    const now = Date.now();
    const normalizedItem = {
        id: item.id || `custom_${now}_${Math.random().toString(36).substr(2, 5)}`,
        name: item.name || 'Objeto 3D Personalizado',
        icon: item.icon || '📦',
        socket: item.socket || 'rightHand',
        category: item.category || 'Personalizados',
        scale: typeof item.scale === 'number' ? item.scale : 1.0,
        transform: item.transform || null,
        prompt: item.prompt || '',
        code: item.code || '',
        updatedAt: now
    };

    const existingIndex = items.findIndex(i => i.id === normalizedItem.id);
    if (existingIndex >= 0) {
        // Preservar transform previo si el nuevo guardado no lo incluye explícitamente
        if (!normalizedItem.transform && items[existingIndex].transform) {
            normalizedItem.transform = items[existingIndex].transform;
        }
        items[existingIndex] = normalizedItem;
    } else {
        items.unshift(normalizedItem); // Los nuevos primero
    }

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        localStorage.setItem(STORAGE_UPDATED_KEY, String(now));
    } catch (e) {
        console.error('[CustomItemStorage] Error guardando en localStorage:', e);
    }

    notifyStorageUpdate();
    sendServerSync({ action: 'save', item: normalizedItem });
    return normalizedItem;
}

/**
 * Actualiza el nombre de un objeto en la biblioteca persistente.
 */
export function updateCustomItemName(id, newName) {
    if (!id || !newName || !DEV_CONFIG.enabled) return null;
    const items = getCustomItems();
    const item = items.find(i => i.id === id);
    if (!item) return null;

    const now = Date.now();
    item.name = newName.trim();
    item.updatedAt = now;

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        localStorage.setItem(STORAGE_UPDATED_KEY, String(now));
    } catch (e) {
        console.error('[CustomItemStorage] Error renombrando en localStorage:', e);
    }

    notifyStorageUpdate();
    sendServerSync({ action: 'rename', id, name: newName.trim() });
    return item;
}

/**
 * Guarda o actualiza la calibración de acople (socket, posición, rotación, escala) de un objeto.
 */
export function updateCustomItemTransform(id, transform) {
    if (!id || !transform || !DEV_CONFIG.enabled) return null;
    const items = getCustomItems();
    const item = items.find(i => i.id === id);
    if (!item) return null;

    item.transform = {
        position: { ...(transform.position || { x: 0, y: 0, z: 0 }) },
        rotation: { ...(transform.rotation || { x: 0, y: 0, z: 0 }) },
        scale: transform.scale ?? 1.0
    };

    if (transform.socket) {
        item.socket = transform.socket;
    }
    if (typeof transform.scale === 'number') {
        item.scale = transform.scale;
    }
    const now = Date.now();
    item.updatedAt = now;

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        localStorage.setItem(STORAGE_UPDATED_KEY, String(now));
    } catch (e) {
        console.error('[CustomItemStorage] Error actualizando calibración en localStorage:', e);
    }

    notifyStorageUpdate();
    sendServerSync({ action: 'transform', id, transform });
    return item;
}

/**
 * Elimina un objeto de la biblioteca por su ID.
 */
export function deleteCustomItem(id) {
    let items = getCustomItems();
    if (!DEV_CONFIG.enabled) return items;
    items = items.filter(i => i.id !== id);

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        localStorage.setItem(STORAGE_UPDATED_KEY, String(Date.now()));
    } catch (e) {
        console.error('[CustomItemStorage] Error eliminando en localStorage:', e);
    }

    notifyStorageUpdate();
    sendServerSync({ action: 'delete', id });
    return items;
}

/**
 * Busca un ítem específico por ID.
 */
export function getCustomItemById(id) {
    const items = getCustomItems();
    return items.find(i => i.id === id) || null;
}

/**
 * Restablece la biblioteca a los valores iniciales.
 */
export function resetCustomLibrary() {
    if (!DEV_CONFIG.enabled) return [...DEFAULT_3D_PRESETS];
    const ts = DEFAULT_3D_PRESETS_UPDATED_AT || Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_3D_PRESETS));
    localStorage.setItem(STORAGE_UPDATED_KEY, String(ts));
    notifyStorageUpdate();
    sendServerSync({ action: 'sync-all', items: [...DEFAULT_3D_PRESETS], updatedAt: ts });
    return [...DEFAULT_3D_PRESETS];
}

/**
 * Exporta todos los objetos en formato JSON para copias de seguridad.
 */
export function exportItemsJSON() {
    const items = getCustomItems();
    return JSON.stringify(items, null, 2);
}

/**
 * Importa objetos desde una cadena JSON.
 */
export function importItemsJSON(jsonString) {
    if (!DEV_CONFIG.enabled) {
        return { success: false, error: 'Edición deshabilitada en modo jugador.' };
    }
    try {
        const parsed = JSON.parse(jsonString);
        if (Array.isArray(parsed)) {
            const ts = Date.now();
            localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
            localStorage.setItem(STORAGE_UPDATED_KEY, String(ts));
            notifyStorageUpdate();
            sendServerSync({ action: 'sync-all', items: parsed, updatedAt: ts });
            return { success: true, count: parsed.length };
        }
        return { success: false, error: 'El archivo JSON no contiene una lista válida.' };
    } catch (err) {
        return { success: false, error: String(err) };
    }
}

/**
 * Dispara un evento custom global para que otras pestañas (como Acople 3D)
 * se enteren de que hay nuevos ítems sin recargar.
 */
function notifyStorageUpdate() {
    window.dispatchEvent(new CustomEvent('customItemsUpdated', {
        detail: { timestamp: Date.now() }
    }));
}

/**
 * Compila de forma aislada y segura código Three.js JavaScript
 * que retorna un Object3D o Group.
 *
 * @param {string} code Código de la función que construye el objeto y retorna Object3D
 * @returns {{ success: boolean, object?: THREE.Object3D, error?: string, stats?: { meshes: number, size: THREE.Vector3 } }}
 */
export function buildThreeMeshFromCode(code) {
    if (!code || typeof code !== 'string') {
        return { success: false, error: 'Código Three.js vacío.' };
    }

    try {
        // Limpiar código: remover fences markdown, imports/exports accidentales
        let cleanCode = code.trim();
        cleanCode = cleanCode.replace(/^```(?:javascript|js|typescript|ts)?\s*/i, '');
        cleanCode = cleanCode.replace(/\s*```$/, '');
        cleanCode = cleanCode.replace(/^\s*import\s+.*?;?\s*$/gm, '');
        cleanCode = cleanCode.replace(/^\s*export\s+default\s+/gm, '');
        cleanCode = cleanCode.replace(/^\s*export\s+(?:const|let|var|function)\s+/gm, '');

        // Envolver en una función que recibe THREE como argumento
        // Permite sintaxis directa tipo: "const group = new THREE.Group(); ... return group;"
        const factoryFunction = new Function('THREE', `
            "use strict";
            try {
                ${cleanCode}
            } catch(e) {
                throw new Error("Error en ejecución de código Three.js: " + e.message);
            }
        `);

        const result = factoryFunction(THREE);

        if (!result || !(result instanceof THREE.Object3D)) {
            return {
                success: false,
                error: 'El código Three.js debe retornar una instancia de THREE.Object3D o THREE.Group (ej: return group;).'
            };
        }

        // Analizar estadísticas
        let meshes = 0;
        result.traverse((child) => {
            if (child.isMesh) {
                meshes++;
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        const box = new THREE.Box3().setFromObject(result);
        const size = new THREE.Vector3();
        box.getSize(size);

        return {
            success: true,
            object: result,
            stats: {
                meshes,
                size
            }
        };
    } catch (err) {
        console.error('[CustomItemStorage] Error compilando Three.js:', err);
        return {
            success: false,
            error: err.message || String(err)
        };
    }
}

/**
 * Envía las mutaciones de objetos al servidor para persistencia automática en disco.
 */
function sendServerSync(payload) {
    if (typeof window === 'undefined' || !isLocalEditorRuntime()) return;
    try {
        fetch('/api/custom-items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).catch(err => {
            console.warn('[CustomItemStorage] Sincronización en segundo plano con servidor:', err);
        });
    } catch (_) {}
}

let isServerSyncInitialized = false;

/**
 * Sincroniza al iniciar la aplicación los objetos del servidor (o manifiesto estático) y los del navegador.
 */
export async function initServerSync() {
    if (typeof window === 'undefined' || isServerSyncInitialized) return;
    isServerSyncInitialized = true;

    try {
        let serverItems = null;
        let serverUpdatedAt = 0;
        let isDevApi = false;
        const localEditor = isLocalEditorRuntime();

        if (localEditor) {
            const res = await fetch('/api/custom-items', { cache: 'no-store' }).catch(() => null);
            const contentType = (res?.headers?.get('content-type') || '').toLowerCase();
            if (res && res.ok && contentType.includes('application/json')) {
                const data = await res.json().catch(() => null);
                if (Array.isArray(data?.items)) {
                    serverItems = data.items;
                    serverUpdatedAt = Number(data.updatedAt || 0);
                    isDevApi = true;
                }
            }
        }

        // Fallback estático oficial para GitHub Pages / versión final / pruebas móviles
        if (!serverItems) {
            const staticRes = await fetch('./assets/data/custom_3d_items.json', { cache: 'no-store' }).catch(() => null);
            const staticType = (staticRes?.headers?.get('content-type') || '').toLowerCase();
            if (staticRes && staticRes.ok && staticType.includes('application/json')) {
                const parsedStatic = await staticRes.json().catch(() => null);
                if (Array.isArray(parsedStatic)) {
                    serverItems = parsedStatic;
                    serverUpdatedAt = parsedStatic.reduce((acc, it) => Math.max(acc, Number(it?.updatedAt) || 0), 0);
                } else if (parsedStatic && typeof parsedStatic === 'object' && Array.isArray(parsedStatic.items)) {
                    serverItems = parsedStatic.items;
                    serverUpdatedAt = Number(parsedStatic.updatedAt || 0);
                }
            }
        }

        if (!localEditor) {
            if (Array.isArray(serverItems)) {
                const serverMaxTime = serverItems.reduce((acc, it) => Math.max(acc, Number(it?.updatedAt) || 0), 0);
                const effectiveServerTime = Math.max(serverUpdatedAt, serverMaxTime);
                if (effectiveServerTime > Number(DEFAULT_3D_PRESETS_UPDATED_AT || 0)) {
                    staticOfficialCustomItems = sortCustomItemsByRecency(serverItems);
                    notifyStorageUpdate();
                }
            }
            return;
        }

        const localRaw = localStorage.getItem(STORAGE_KEY);
        const localUpdatedAt = Number(localStorage.getItem(STORAGE_UPDATED_KEY) || 0);
        const localItems = getCustomItems();
        const serverMaxItemTime = Array.isArray(serverItems)
            ? serverItems.reduce((acc, it) => Math.max(acc, Number(it?.updatedAt) || 0), 0)
            : 0;
        const effectiveServerTime = Math.max(serverUpdatedAt, serverMaxItemTime);
        const effectiveLocalTime = localRaw === null
            ? Number(DEFAULT_3D_PRESETS_UPDATED_AT || 0)
            : Math.max(localUpdatedAt, Number(DEFAULT_3D_PRESETS_UPDATED_AT || 0));

        if (Array.isArray(serverItems) && (serverItems.length > 0 || effectiveServerTime > effectiveLocalTime)) {
            if (effectiveServerTime > effectiveLocalTime) {
                // El disco/servidor es más reciente (incluye posibles borrados): prevalece
                const syncedList = sortCustomItemsByRecency(serverItems);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(syncedList));
                localStorage.setItem(STORAGE_UPDATED_KEY, String(effectiveServerTime));
                notifyStorageUpdate();
            } else {
                const mergedMap = new Map();
                // 1. Añadir server/static items como base
                serverItems.forEach(item => mergedMap.set(item.id, item));
                // 2. Fusionar local items creados o más recientes en caché dev
                localItems.forEach(localItem => {
                    const existing = mergedMap.get(localItem.id);
                    if (!existing && !localItem.id.startsWith('preset_')) {
                        mergedMap.set(localItem.id, localItem);
                    } else if (existing && localItem.updatedAt && (!existing.updatedAt || localItem.updatedAt > existing.updatedAt)) {
                        mergedMap.set(localItem.id, localItem);
                    }
                });

                const mergedList = sortCustomItemsByRecency(Array.from(mergedMap.values()));
                const maxTime = mergedList.reduce((acc, it) => Math.max(acc, Number(it?.updatedAt) || 0), Math.max(DEFAULT_3D_PRESETS_UPDATED_AT, localUpdatedAt));
                localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedList));
                localStorage.setItem(STORAGE_UPDATED_KEY, String(maxTime));
                notifyStorageUpdate();

                if (isDevApi) {
                    sendServerSync({ action: 'sync-all', items: mergedList, updatedAt: maxTime });
                }
            }
        } else if (isDevApi && localItems.length > 0) {
            sendServerSync({ action: 'sync-all', items: localItems, updatedAt: effectiveLocalTime || Date.now() });
        }
    } catch (e) {
        console.warn('[CustomItemStorage] Servidor de persistencia no disponible:', e);
    }
}

// Iniciar sincronización en segundo plano al cargar el módulo
if (typeof window !== 'undefined') {
    initServerSync();
}


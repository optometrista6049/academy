/* ======================================================
   MONTESERIN ACADEMY - EXTENDED PROCEDURAL 3D LIBRARY
   Catálogo ampliado de modelos Three.js (compatible r128)
   + Compositor Paramétrico por Atributos Físicos
   ====================================================== */

export function buildExtendedConceptModel(conceptId, sem, pal, socket) {
    const title = capitalizeTitle(truncateTitleClean(sem.original, 48));

    switch (conceptId) {
        case 'key':
            return {
                name: title || 'Llave',
                icon: '🔑',
                socket: socket || 'rightHand',
                explanation: 'Llave metálica esculpida con ExtrudeGeometry en el ojo ornamental, caña torneada y paletón biselado.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Llave";
const keyMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.92, roughness: 0.18 });
const gripMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.5, roughness: 0.35 });

// Ojo ornamental esculpido con hueco central (ExtrudeGeometry)
const bowShape = new THREE.Shape();
bowShape.absarc(0, 0, 0.062, 0, Math.PI * 2, false);
const bowHole = new THREE.Path();
bowHole.absarc(0, 0, 0.032, 0, Math.PI * 2, true);
bowShape.holes.push(bowHole);
const bowGeo = new THREE.ExtrudeGeometry(bowShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 3
});
bowGeo.center();
const bow = new THREE.Mesh(bowGeo, keyMat);
bow.position.set(0, -0.14, 0);
group.add(bow);

const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.020, 0), gripMat);
jewel.position.set(0, -0.14, 0);
group.add(jewel);

// Collar y caña
const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.016, 0.028, 16), keyMat);
collar.position.set(0, -0.070, 0);
group.add(collar);

const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 16), keyMat);
shaft.position.set(0, 0.05, 0);
group.add(shaft);

// Paletón dentado biselado (ExtrudeGeometry)
const bitShape = new THREE.Shape();
bitShape.moveTo(0, 0);
bitShape.lineTo(0.052, 0);
bitShape.lineTo(0.052, 0.022);
bitShape.lineTo(0.030, 0.022);
bitShape.lineTo(0.030, 0.040);
bitShape.lineTo(0.056, 0.040);
bitShape.lineTo(0.056, 0.072);
bitShape.lineTo(0, 0.072);
bitShape.closePath();
const bitGeo = new THREE.ExtrudeGeometry(bitShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2
});
const bit = new THREE.Mesh(bitGeo, keyMat);
bit.position.set(0.008, 0.095, -0.006);
group.add(bit);

const tip = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 12), keyMat);
tip.position.set(0, 0.175, 0);
group.add(tip);

return group;`
            };

        case 'padlock':
            return {
                name: title || 'Candado',
                icon: '🔒',
                socket: socket || 'rightHand',
                explanation: 'Candado blindado con arco de acero cromado, cuerpo metálico y bocallave.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Candado";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.85, roughness: 0.25 });
const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.12 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.17, 0.06), bodyMat);
body.position.set(0, 0, 0);
group.add(body);

const band = new THREE.Mesh(new THREE.BoxGeometry(0.166, 0.03, 0.066), steelMat);
band.position.set(0, 0.04, 0);
group.add(band);

const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.013, 14, 28, Math.PI), steelMat);
shackle.position.set(0, 0.09, 0);
group.add(shackle);

const keyhole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 12), darkMat);
keyhole.rotation.x = Math.PI / 2;
keyhole.position.set(0, -0.02, 0.03);
group.add(keyhole);

const keySlot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.028, 0.01), darkMat);
keySlot.position.set(0, -0.036, 0.03);
group.add(keySlot);

return group;`
            };

        case 'mug':
            return {
                name: title || 'Taza de Café',
                icon: '☕',
                socket: socket || 'rightHand',
                explanation: 'Taza de cerámica torneada con LatheGeometry, pared doble hueca, asa ergonómica y contenido caliente.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Taza";
const ceramicMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xf8fafc' : pal.primary}, roughness: 0.16, metalness: 0.06 });
const rimMat = new THREE.MeshStandardMaterial({ color: ${pal.partColors?.rim || pal.accent || '0xd4af37'}, roughness: 0.22, metalness: 0.45 });
const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.10, metalness: 0.05 });

// Cuerpo cerámico torneado (pared exterior + labio + cavidad interior)
const cupPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.052, 0.000),
    new THREE.Vector2(0.058, 0.012),
    new THREE.Vector2(0.064, 0.065),
    new THREE.Vector2(0.068, 0.132),
    new THREE.Vector2(0.069, 0.144),
    new THREE.Vector2(0.062, 0.144),
    new THREE.Vector2(0.058, 0.125),
    new THREE.Vector2(0.052, 0.022),
    new THREE.Vector2(0.001, 0.016)
];
const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 32), ceramicMat);
group.add(cup);

// Ribete superior y base
const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0655, 0.0045, 12, 32), rimMat);
rim.rotation.x = Math.PI / 2;
rim.position.set(0, 0.144, 0);
group.add(rim);

const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.004, 10, 28), rimMat);
footRing.rotation.x = Math.PI / 2;
footRing.position.set(0, 0.004, 0);
group.add(footRing);

// Café / té interior
const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.056, 0.006, 28), coffeeMat);
liquid.position.set(0, 0.122, 0);
group.add(liquid);

// Asa lateral curva
const handle = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0095, 14, 26, Math.PI), ceramicMat);
handle.rotation.z = -Math.PI / 2;
handle.position.set(0.062, 0.074, 0);
group.add(handle);

return group;`
            };

        case 'glass':
            const isStemmedCup = sem.has('copa', 'caliz', 'vino', 'champan');
            return {
                name: title || (isStemmedCup ? 'Copa de Cristal' : 'Vaso de Cristal'),
                icon: isStemmedCup ? '🍷' : '🥛',
                socket: socket || 'rightHand',
                explanation: isStemmedCup
                    ? 'Copa estilizada torneada con LatheGeometry, pie ancho, tallo fino, cáliz curvo y líquido translúcido.'
                    : 'Vaso torneado con LatheGeometry de vidrio translúcido, base gruesa y bebida interior.',
                code: isStemmedCup ? `// ${title}
const group = new THREE.Group();
group.name = "CopaCristal";
const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.12,
    transparent: true,
    opacity: 0.58
});
const liquidMat = new THREE.MeshStandardMaterial({
    color: ${pal.primary === '0x0284c7' ? '0x991b1b' : pal.primary},
    emissive: ${pal.glow},
    emissiveIntensity: 0.22,
    roughness: 0.12,
    transparent: true,
    opacity: 0.88
});

const chalicePts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.052, 0.000),
    new THREE.Vector2(0.046, 0.008),
    new THREE.Vector2(0.014, 0.018),
    new THREE.Vector2(0.008, 0.045),
    new THREE.Vector2(0.008, 0.095),
    new THREE.Vector2(0.015, 0.108),
    new THREE.Vector2(0.056, 0.132),
    new THREE.Vector2(0.064, 0.172),
    new THREE.Vector2(0.058, 0.215),
    new THREE.Vector2(0.053, 0.215),
    new THREE.Vector2(0.057, 0.172),
    new THREE.Vector2(0.048, 0.136),
    new THREE.Vector2(0.001, 0.114)
];
const chalice = new THREE.Mesh(new THREE.LatheGeometry(chalicePts, 32), glassMat);
group.add(chalice);

const liquidPts = [
    new THREE.Vector2(0.001, 0.118),
    new THREE.Vector2(0.044, 0.136),
    new THREE.Vector2(0.054, 0.168),
    new THREE.Vector2(0.052, 0.180),
    new THREE.Vector2(0.001, 0.180)
];
const liquid = new THREE.Mesh(new THREE.LatheGeometry(liquidPts, 28), liquidMat);
group.add(liquid);

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "VasoCopa";
const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55
});
const liquidMat = new THREE.MeshStandardMaterial({
    color: ${pal.primary},
    emissive: ${pal.glow},
    emissiveIntensity: 0.25,
    roughness: 0.15,
    transparent: true,
    opacity: 0.85
});

const glassPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.044, 0.000),
    new THREE.Vector2(0.046, 0.018),
    new THREE.Vector2(0.053, 0.095),
    new THREE.Vector2(0.060, 0.175),
    new THREE.Vector2(0.055, 0.175),
    new THREE.Vector2(0.049, 0.095),
    new THREE.Vector2(0.042, 0.022),
    new THREE.Vector2(0.001, 0.018)
];
const body = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 32), glassMat);
group.add(body);

const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.042, 0.11, 24), liquidMat);
liquid.position.set(0, 0.076, 0);
group.add(liquid);

return group;`
            };

        case 'phone':
            return {
                name: title || 'Teléfono Móvil',
                icon: '📱',
                socket: socket || 'rightHand',
                explanation: 'Smartphone moderno con chasis metálico, pantalla CanvasTexture interactiva y módulo de cámaras.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "TelefonoMovil";
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x1e293b'}, metalness: 0.85, roughness: 0.2 });

let screenTex = null;
if (typeof document !== 'undefined') {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 512;
    const ctx = cvs.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1e3a8a');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('12:30', 128, 128);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('MONTESERIN OS', 128, 162);
    const icons = ['#38bdf8', '#22c55e', '#f59e0b', '#ec4899', '#a855f7', '#f97316'];
    for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
            ctx.fillStyle = icons[(r * 3 + c) % icons.length];
            ctx.fillRect(36 + c * 66, 260 + r * 72, 48, 48);
        }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(88, 486, 80, 6);
    screenTex = new THREE.CanvasTexture(cvs);
}

const screenMat = new THREE.MeshStandardMaterial({
    color: screenTex ? 0xffffff : ${pal.primary},
    map: screenTex,
    emissive: ${pal.glow},
    emissiveMap: screenTex,
    emissiveIntensity: 0.78,
    roughness: 0.1
});
const camMat = new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.9, roughness: 0.15 });
const lensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.95, roughness: 0.05 });

const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.19, 0.014), frameMat);
body.position.set(0, 0.095, 0);
group.add(body);

const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.174), screenMat);
screen.position.set(0, 0.095, 0.0075);
group.add(screen);

// Isla de cámaras trasera
const camBump = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.005), camMat);
camBump.position.set(-0.022, 0.158, -0.009);
group.add(camBump);

[0.168, 0.148].forEach(y => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 16), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(-0.026, y, -0.012);
    group.add(lens);
});

const btn = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.028, 0.006), frameMat);
btn.position.set(0.049, 0.11, 0);
group.add(btn);

return group;`
            };

        case 'tablet':
            return {
                name: title || 'Tablet',
                icon: '📲',
                socket: socket || 'rightHand',
                explanation: 'Tableta digital ultrafina con pantalla CanvasTexture iluminada y marco metálico.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Tablet";
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, metalness: 0.85, roughness: 0.2 });

let tabTex = null;
if (typeof document !== 'undefined') {
    const cvs = document.createElement('canvas');
    cvs.width = 320;
    cvs.height = 440;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#0b1320';
    ctx.fillRect(0, 0, 320, 440);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(18, 22, 284, 52);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(28, 36, 120, 24);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(18, 92, 134, 150);
    ctx.fillStyle = '#6366f1';
    ctx.fillRect(168, 92, 134, 150);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(18, 260, 284, 145);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, 370);
    ctx.lineTo(95, 325);
    ctx.lineTo(165, 345);
    ctx.lineTo(240, 290);
    ctx.lineTo(286, 310);
    ctx.stroke();
    tabTex = new THREE.CanvasTexture(cvs);
}

const screenMat = new THREE.MeshStandardMaterial({
    color: tabTex ? 0xffffff : ${pal.primary},
    map: tabTex,
    emissive: ${pal.glow},
    emissiveMap: tabTex,
    emissiveIntensity: 0.72,
    roughness: 0.1
});

const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.012), frameMat);
body.position.set(0, 0.15, 0);
group.add(body);

const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.198, 0.276), screenMat);
screen.position.set(0, 0.15, 0.0065);
group.add(screen);

const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.002, 12), frameMat);
cam.rotation.x = Math.PI / 2;
cam.position.set(0, 0.285, 0.0065);
group.add(cam);

return group;`
            };

        case 'book': {
            const isOpen = sem.has('abierto', 'abierta', 'abiertos', 'abiertas');
            const isArcane = sem.has('runa', 'runas', 'magico', 'magica', 'hechizo', 'hechizos', 'grimorio', 'arcano', 'brillante', 'brillantes', 'encantado', 'encantada');
            const runeGlow = pal.glow || '0x38bdf8';
            return {
                name: title || (isOpen ? (isArcane ? 'Grimorio con Runas' : 'Libro Abierto') : 'Libro'),
                icon: isArcane ? '✨' : '📖',
                socket: socket || 'rightHand',
                explanation: isOpen
                    ? (isArcane
                        ? 'Libro abierto con páginas desplegadas en V, runas arcanas brillantes y sello mágico luminoso.'
                        : 'Libro abierto en V sobre su lomo central con tapas de tapa dura y páginas extendidas.')
                    : 'Libro encuadernado en tapa dura con lomo reforzado, páginas y emblema en portada.',
                code: isOpen ? `// ${title}
const group = new THREE.Group();
group.name = "Libro";
const coverMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.65, metalness: 0.15 });
const pageMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9, metalness: 0.0 });
const goldMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.9, roughness: 0.2 });

const spine = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.25), coverMat);
spine.position.set(0, 0.008, 0);
group.add(spine);

[-1, 1].forEach(side => {
    const coverWing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.25), coverMat);
    coverWing.position.set(side * 0.092, 0.022, 0);
    coverWing.rotation.z = side * 0.18;
    group.add(coverWing);

    const pageWing = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.018, 0.236), pageMat);
    pageWing.position.set(side * 0.088, 0.035, 0);
    pageWing.rotation.z = side * 0.18;
    group.add(pageWing);
});

const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.28), goldMat);
ribbon.position.set(0.01, 0.024, 0.02);
group.add(ribbon);
${isArcane ? `
// Runas arcanas brillantes y sello mágico flotante
const runeMat = new THREE.MeshStandardMaterial({ color: ${runeGlow}, emissive: ${runeGlow}, emissiveIntensity: 1.65, roughness: 0.12 });
const sigilRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.004, 8, 24), runeMat);
sigilRing.rotation.x = Math.PI / 2;
sigilRing.position.set(0.088, 0.052, 0);
sigilRing.rotation.y = 0.18;
group.add(sigilRing);

[-0.06, -0.02, 0.02, 0.06].forEach((rz, idx) => {
    const runeBar = new THREE.Mesh(new THREE.BoxGeometry(0.055 - (idx % 2) * 0.016, 0.004, 0.008), runeMat);
    runeBar.position.set(-0.088, 0.049, rz);
    runeBar.rotation.z = -0.18;
    group.add(runeBar);
});

const magicLight = new THREE.PointLight(${runeGlow}, 1.2, 1.8);
magicLight.position.set(0, 0.14, 0);
group.add(magicLight);` : ''}

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "Libro";
const coverMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.65, metalness: 0.15 });
const pageMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9, metalness: 0.0 });
const goldMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.9, roughness: 0.2 });

// Bloque de páginas
const pages = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.24, 0.038), pageMat);
pages.position.set(0.006, 0.12, 0);
group.add(pages);

// Tapas y lomo
const frontCover = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.25, 0.006), coverMat);
frontCover.position.set(0, 0.12, 0.022);
group.add(frontCover);

const backCover = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.25, 0.006), coverMat);
backCover.position.set(0, 0.12, -0.022);
group.add(backCover);

const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 16, 1, false, Math.PI / 2, Math.PI), coverMat);
spine.position.set(-0.088, 0.12, 0);
group.add(spine);

// Emblema en portada
const emblemMat = ${isArcane ? `new THREE.MeshStandardMaterial({ color: ${runeGlow}, emissive: ${runeGlow}, emissiveIntensity: 1.4, roughness: 0.2 })` : 'goldMat'};
const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), emblemMat);
emblem.scale.set(1, 1, 0.3);
emblem.position.set(0.01, 0.13, 0.027);
group.add(emblem);

return group;`
            };
        }

        case 'glasses':
            return {
                name: title || 'Gafas',
                icon: '🕶️',
                socket: socket || 'head',
                explanation: 'Gafas con montura estilizada, puente nasal, cristales tintados y patillas articuladas.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Gafas";
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x18181b'}, metalness: 0.75, roughness: 0.22 });
const lensMat = new THREE.MeshStandardMaterial({
    color: ${pal.primary},
    metalness: 0.4,
    roughness: 0.08,
    transparent: true,
    opacity: 0.72
});

[-0.055, 0.055].forEach(x => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 10, 24), frameMat);
    rim.position.set(x, 0, 0.09);
    group.add(rim);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.004, 24), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, 0, 0.09);
    group.add(lens);
});

const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.007), frameMat);
bridge.position.set(0, 0.01, 0.09);
group.add(bridge);

[-0.092, 0.092].forEach(x => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.18), frameMat);
    arm.position.set(x, 0.008, 0.0);
    group.add(arm);
});

return group;`
            };

        case 'headphones':
            return {
                name: title || 'Auriculares',
                icon: '🎧',
                socket: socket || 'head',
                explanation: 'Auriculares de estudio con diadema acolchada, copas acústicas y detalle luminoso.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Auriculares";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, metalness: 0.65, roughness: 0.25 });
const padMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
const accentMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, emissive: ${pal.glow}, emissiveIntensity: 0.9 });

const band = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 12, 28, Math.PI), bodyMat);
band.position.set(0, 0.04, 0);
group.add(band);

[-1, 1].forEach(side => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.045, 24), bodyMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.145, 0.01, 0);
    group.add(cup);

    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 10, 24), padMat);
    pad.rotation.y = Math.PI / 2;
    pad.position.set(side * 0.12, 0.01, 0);
    group.add(pad);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.005, 8, 24), accentMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(side * 0.17, 0.01, 0);
    group.add(ring);
});

return group;`
            };

        case 'clock': {
            const isHourglass = sem.has('arena', 'clepsidra');
            if (isHourglass) {
                const frameCol = pal.primary === '0x0284c7' ? '0x7c4a2d' : pal.primary;
                return {
                    name: title || 'Reloj de Arena',
                    icon: '⏳',
                    socket: socket || 'rightHand',
                    explanation: 'Reloj de arena clásico con tapas de madera torneadas, cuatro pilares, ampolla doble de cristal y arena dorada fluyendo.',
                    code: `// ${title}
const group = new THREE.Group();
group.name = "RelojArena";
const woodMat = new THREE.MeshStandardMaterial({ color: ${frameCol}, roughness: 0.62, metalness: 0.12 });
const brassMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.88, roughness: 0.22 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.36, roughness: 0.06, metalness: 0.1 });
const sandMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.9 });

// Tapas superior e inferior
[0.016, 0.324].forEach(y => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.032, 24), woodMat);
    cap.position.set(0, y, 0);
    group.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.007, 8, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, y, 0);
    group.add(ring);
});

// 4 pilares laterales
[[-0.075, -0.075], [0.075, -0.075], [-0.075, 0.075], [0.075, 0.075]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.29, 10), brassMat);
    post.position.set(px, 0.17, pz);
    group.add(post);
});

// Ampolla doble de cristal (conos unidos en cuello central)
const bottomGlass = new THREE.Mesh(new THREE.ConeGeometry(0.076, 0.138, 20), glassMat);
bottomGlass.position.set(0, 0.101, 0);
group.add(bottomGlass);
const topGlass = new THREE.Mesh(new THREE.ConeGeometry(0.076, 0.138, 20), glassMat);
topGlass.rotation.x = Math.PI;
topGlass.position.set(0, 0.239, 0);
group.add(topGlass);

// Arena dorada superior, inferior y chorro central
const sandBottom = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.068, 18), sandMat);
sandBottom.position.set(0, 0.066, 0);
group.add(sandBottom);
const sandTop = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.052, 18), sandMat);
sandTop.rotation.x = Math.PI;
sandTop.position.set(0, 0.205, 0);
group.add(sandTop);
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.10, 8), sandMat);
stream.position.set(0, 0.145, 0);
group.add(stream);

return group;`
                };
            }
            return {
                name: title || 'Reloj',
                icon: '⏰',
                socket: socket || 'rightHand',
                explanation: 'Reloj clásico con esfera numérica CanvasTexture, manecillas, marco metálico y campanas superiores.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Reloj";
const caseMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.75, roughness: 0.25 });

let dialTex = null;
if (typeof document !== 'undefined') {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
        const a = (i * Math.PI) / 6 - Math.PI / 2;
        ctx.fillText(String(i), 128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88);
    }
    dialTex = new THREE.CanvasTexture(cvs);
}

const faceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: dialTex, roughness: 0.35 });
const handMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 28), caseMat);
body.rotation.x = Math.PI / 2;
body.position.set(0, 0.12, 0);
group.add(body);

const face = new THREE.Mesh(new THREE.CircleGeometry(0.094, 32), faceMat);
face.position.set(0, 0.12, 0.027);
group.add(face);

const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.05, 0.005), handMat);
hourHand.position.set(0, 0.14, 0.031);
group.add(hourHand);

const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.008, 0.005), handMat);
minHand.position.set(0.028, 0.12, 0.032);
group.add(minHand);

[-0.075, 0.075].forEach(x => {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), brassMat);
    bell.position.set(x, 0.225, 0);
    bell.rotation.z = x > 0 ? -0.4 : 0.4;
    group.add(bell);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.03, 12), brassMat);
    foot.position.set(x * 0.85, 0.015, 0);
    group.add(foot);
});

return group;`
            };
        }

        case 'compass':
            return {
                name: title || 'Brújula',
                icon: '🧭',
                socket: socket || 'rightHand',
                explanation: 'Brújula de latón con esfera náutica y aguja magnetizada bicolor.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Brujula";
const brassMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0xd4af37'}, metalness: 0.92, roughness: 0.18 });
const dialMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.4 });
const northMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.3 });
const southMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.3 });

const caseBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.024, 28), brassMat);
group.add(caseBody);

const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.004, 24), dialMat);
dial.position.y = 0.012;
group.add(dial);

const needleN = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.052, 4), northMat);
needleN.rotation.x = Math.PI / 2;
needleN.position.set(0, 0.018, -0.026);
group.add(needleN);

const needleS = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.052, 4), southMat);
needleS.rotation.x = -Math.PI / 2;
needleS.position.set(0, 0.018, 0.026);
group.add(needleS);

const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 10, 20), brassMat);
ring.position.set(0, 0, -0.105);
group.add(ring);

return group;`
            };

        case 'car': {
            const noWheels = sem.isNegated('rueda', 'ruedas', 'llanta', 'llantas', 'neumatico', 'neumaticos');
            const noRoof = sem.isNegated('techo', 'capota', 'tejadillo') || sem.has('descapotable', 'cabrio', 'convertible');
            const isPolice = sem.has('policia', 'patrulla');
            const carColor = isPolice && pal.primary === '0x0284c7' ? '0xf8fafc' : pal.primary;
            return {
                name: title || (isPolice ? 'Coche de Policía' : (noRoof ? 'Coche Descapotable' : 'Coche')),
                icon: isPolice ? '🚓' : '🚗',
                socket: socket || 'rightHand',
                explanation: `${isPolice ? 'Coche patrulla policial con sirena bicolor' : (noRoof ? 'Descapotable deportivo sin techo con parabrisas y cabina abierta' : 'Coche aerodinámico esculpido con ExtrudeGeometry biselado, cabina curva acristalada')}${noWheels ? ' sin ruedas' : ', cuatro ruedas'} y faros.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Coche";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${carColor}, metalness: 0.74, roughness: 0.20 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.35, roughness: 0.08, transparent: true, opacity: 0.78 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.15 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 });
const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.2 });
const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.78 });
${noRoof ? `
// Carrocería baja descapotable sin techo
const lowerShape = new THREE.Shape();
lowerShape.moveTo(-0.25, 0.035);
lowerShape.lineTo(0.25, 0.035);
lowerShape.lineTo(0.255, 0.092);
lowerShape.lineTo(0.115, 0.122);
lowerShape.lineTo(0.08, 0.095);
lowerShape.lineTo(-0.10, 0.095);
lowerShape.lineTo(-0.14, 0.125);
lowerShape.lineTo(-0.255, 0.115);
lowerShape.closePath();

const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 2
});
lowerGeo.translate(0, 0, -0.11);
lowerGeo.rotateY(-Math.PI / 2);
group.add(new THREE.Mesh(lowerGeo, bodyMat));

// Puertas laterales y parabrisas inclinado abierto
[-0.102, 0.102].forEach(dx => {
    const doorSide = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.22), bodyMat);
    doorSide.position.set(dx, 0.102, -0.01);
    group.add(doorSide);
});
const seat = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.06, 0.10), interiorMat);
seat.position.set(0, 0.105, -0.06);
group.add(seat);
const steering = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 8, 16), interiorMat);
steering.position.set(-0.045, 0.135, 0.065);
steering.rotation.x = 0.55;
group.add(steering);
const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.075, 0.010), glassMat);
windshield.position.set(0, 0.145, 0.095);
windshield.rotation.x = -0.65;
group.add(windshield);` : `
// Silueta lateral fastback extruida en Z y rotada para avanzar en +Z
const carShape = new THREE.Shape();
carShape.moveTo(-0.25, 0.035);
carShape.lineTo(0.25, 0.035);
carShape.lineTo(0.255, 0.088);
carShape.quadraticCurveTo(0.22, 0.118, 0.125, 0.125);
carShape.lineTo(0.055, 0.188);
carShape.lineTo(-0.095, 0.188);
carShape.lineTo(-0.205, 0.128);
carShape.lineTo(-0.255, 0.112);
carShape.closePath();

const carGeo = new THREE.ExtrudeGeometry(carShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 3
});
carGeo.translate(0, 0, -0.11);
carGeo.rotateY(-Math.PI / 2);
const body = new THREE.Mesh(carGeo, bodyMat);
group.add(body);

// Parabrisas y cabina acristalada
const glassShape = new THREE.Shape();
glassShape.moveTo(-0.145, 0.124);
glassShape.lineTo(0.115, 0.124);
glassShape.lineTo(0.048, 0.180);
glassShape.lineTo(-0.085, 0.180);
glassShape.closePath();
const glassGeo = new THREE.ExtrudeGeometry(glassShape, { depth: 0.228, bevelEnabled: false });
glassGeo.translate(0, 0, -0.114);
glassGeo.rotateY(-Math.PI / 2);
const cabin = new THREE.Mesh(glassGeo, glassMat);
group.add(cabin);`}
${isPolice ? `
// Distintivos laterales y puente de sirena policial
const policeSideMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35 });
[-0.124, 0.124].forEach(px => {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.19), policeSideMat);
    badge.position.set(px, 0.085, 0);
    group.add(badge);
});
const sirenY = ${noRoof ? '0.135' : '0.206'};
const sirenZ = ${noRoof ? '-0.18' : '-0.02'};
const sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, 0.036), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.8 }));
sirenRed.position.set(-0.036, sirenY, sirenZ);
group.add(sirenRed);
const sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, 0.036), new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.8 }));
sirenBlue.position.set(0.036, sirenY, sirenZ);
group.add(sirenBlue);` : ''}
${noWheels ? '' : `
const wheelPositions = [[-0.125, 0.045, 0.15], [0.125, 0.045, 0.15], [-0.125, 0.045, -0.15], [0.125, 0.045, -0.15]];
wheelPositions.forEach(([x, y, z]) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.034, 22), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(x, y, z);
    group.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.037, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(x, y, z);
    group.add(rim);
});`}

[-0.08, 0.08].forEach(x => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.014), headMat);
    hl.position.set(x, 0.078, 0.258);
    group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.014), tailMat);
    tl.position.set(x, 0.086, -0.258);
    group.add(tl);
});
${(pal.partColors?.stripes || sem.has('raya', 'rayas', 'franja', 'franjas', 'carreras', 'deportivo')) ? `
// Franjas deportivas longitudinales
const stripeMat = new THREE.MeshStandardMaterial({ color: ${pal.partColors?.stripes || '0x18181b'}, roughness: 0.28, metalness: 0.25 });
[-0.036, 0.036].forEach(sx => {
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.14), stripeMat);
    hoodStripe.position.set(sx, 0.130, 0.175);
    hoodStripe.rotation.x = 0.14;
    group.add(hoodStripe);
    ${noRoof ? '' : `const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.15), stripeMat);
    roofStripe.position.set(sx, 0.200, -0.02);
    group.add(roofStripe);`}
    const trunkStripe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.12), stripeMat);
    trunkStripe.position.set(sx, 0.137, -0.185);
    trunkStripe.rotation.x = -0.22;
    group.add(trunkStripe);
});` : ''}

return group;`
            };
        }

        case 'bicycle': {
            const noWheels = sem.isNegated('rueda', 'ruedas', 'llanta', 'llantas', 'neumatico', 'neumaticos');
            return {
                name: title || 'Bicicleta',
                icon: '🚲',
                socket: socket || 'rightHand',
                explanation: `Bicicleta con cuadro triangular metálico, manillar, sillín${noWheels ? ' sin ruedas' : ' y dos ruedas'}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Bicicleta";
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.8, roughness: 0.25 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
const seatMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.7 });
${noWheels ? '' : `
[-0.18, 0.18].forEach(z => {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 12, 28), tireMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.11, z);
    group.add(wheel);
});`}

const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 12), frameMat);
topBar.rotation.x = Math.PI / 2;
topBar.position.set(0, 0.23, 0);
group.add(topBar);

const frontFork = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 12), frameMat);
frontFork.rotation.x = -0.3;
frontFork.position.set(0, 0.21, 0.14);
group.add(frontFork);

const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 12), frameMat);
seatPost.rotation.x = 0.25;
seatPost.position.set(0, 0.21, -0.10);
group.add(seatPost);

const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.18, 12), seatMat);
handlebar.rotation.z = Math.PI / 2;
handlebar.position.set(0, 0.32, 0.11);
group.add(handlebar);

const seat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 0.09), seatMat);
seat.position.set(0, 0.31, -0.12);
group.add(seat);

return group;`
            };
        }

        case 'boat': {
            const isPirate = sem.has('pirata', 'galeon', 'fragata', 'corsario', 'bucanero');
            if (isPirate) {
                const hullCol = pal.primary === '0x0284c7' ? '0x5c2d16' : pal.primary;
                return {
                    name: title || 'Barco Pirata',
                    icon: '🏴‍☠️',
                    socket: socket || 'rightHand',
                    explanation: 'Galeón pirata con casco amplio extruido, alcázar elevado, dos mástiles con cofa y velas cuadras, bauprés, cañones y bandera negra.',
                    code: `// ${title}
const group = new THREE.Group();
group.name = "BarcoPirata";
const hullMat = new THREE.MeshStandardMaterial({ color: ${hullCol}, roughness: 0.72, metalness: 0.12 });
const deckMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
const sailMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65, side: THREE.DoubleSide });
const flagMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.7, side: THREE.DoubleSide });
const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.88, roughness: 0.25 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

// Casco ancho de galeón
const hullShape = new THREE.Shape();
hullShape.moveTo(-0.14, -0.42);
hullShape.lineTo(0.14, -0.42);
hullShape.quadraticCurveTo(0.24, 0.02, 0, 0.52);
hullShape.quadraticCurveTo(-0.24, 0.02, -0.14, -0.42);
const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 });
hullGeo.rotateX(Math.PI / 2);
const hull = new THREE.Mesh(hullGeo, hullMat);
hull.position.set(0, 0.18, 0);
group.add(hull);

// Cubierta y alcázar de popa con faroles
const quarterdeck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.22), deckMat);
quarterdeck.position.set(0, 0.23, -0.28);
group.add(quarterdeck);

[-0.12, 0.12].forEach(cx => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.8 }));
    win.position.set(cx * 0.6, 0.23, -0.395);
    group.add(win);
});

// Bauprés delantero
const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.018, 0.34, 10), deckMat);
bowsprit.rotation.x = Math.PI / 2 - 0.32;
bowsprit.position.set(0, 0.24, 0.58);
group.add(bowsprit);

// Dos mástiles con vergas y velas cuadras
[[0.06, 0.82, 0.44], [-0.24, 0.64, 0.32]].forEach(([mz, mh, sw], mIdx) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, mh, 12), deckMat);
    mast.position.set(0, 0.18 + mh * 0.5, mz);
    group.add(mast);

    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, sw + 0.06, 10), deckMat);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, 0.18 + mh * 0.72, mz + 0.01);
    group.add(yard);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(sw, mh * 0.48, 0.012), sailMat);
    sail.position.set(0, 0.18 + mh * 0.48, mz + 0.02);
    group.add(sail);

    if (mIdx === 0) {
        const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.048, 0.04, 12), deckMat);
        nest.position.set(0, 0.18 + mh * 0.78, mz);
        group.add(nest);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.11, 0.19), flagMat);
        flag.position.set(0, 0.18 + mh - 0.05, mz - 0.09);
        group.add(flag);
        const skullDot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), sailMat);
        skullDot.position.set(0, 0.18 + mh - 0.05, mz - 0.09);
        group.add(skullDot);
    }
});

// Cañones laterales
[-0.14, 0.10].forEach(cz => {
    [-1, 1].forEach(side => {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.10, 10), ironMat);
        cannon.rotation.z = Math.PI / 2;
        cannon.position.set(side * 0.18, 0.18, cz);
        group.add(cannon);
    });
});

return group;`
                };
            }
            return {
                name: title || 'Barco / Velero',
                icon: '⛵',
                socket: socket || 'rightHand',
                explanation: 'Velero con casco ahusado esculpido con ExtrudeGeometry, cubierta de madera, mástil y vela triangular.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "BarcoVelero";
const hullMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0x7c2d12' : pal.primary}, roughness: 0.62, metalness: 0.12 });
const deckMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, side: THREE.DoubleSide });

// Planta en forma de casco naval ahusado
const hullShape = new THREE.Shape();
hullShape.moveTo(-0.08, -0.24);
hullShape.lineTo(0.08, -0.24);
hullShape.quadraticCurveTo(0.13, 0.04, 0, 0.32);
hullShape.quadraticCurveTo(-0.13, 0.04, -0.08, -0.24);
const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 3
});
hullGeo.rotateX(Math.PI / 2);
const hull = new THREE.Mesh(hullGeo, hullMat);
hull.position.set(0, 0.095, 0);
group.add(hull);

const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.48, 12), deckMat);
mast.position.set(0, 0.33, 0.02);
group.add(mast);

const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.24, 10), deckMat);
boom.rotation.x = Math.PI / 2;
boom.position.set(0, 0.16, -0.09);
group.add(boom);

// Vela triangular
const sailShape = new THREE.Shape();
sailShape.moveTo(0, 0);
sailShape.lineTo(0.22, 0.02);
sailShape.quadraticCurveTo(0.08, 0.20, 0, 0.38);
sailShape.closePath();
const sailGeo = new THREE.ShapeGeometry(sailShape);
sailGeo.rotateY(Math.PI / 2);
const sail = new THREE.Mesh(sailGeo, sailMat);
sail.position.set(0.005, 0.165, 0.01);
group.add(sail);

return group;`
            };
        }

        case 'plane':
            return {
                name: title || 'Avión',
                icon: '✈️',
                socket: socket || 'rightHand',
                explanation: 'Avión aerodinámico con fuselaje estilizado, alas en flecha biseladas con ExtrudeGeometry, cola y cabina.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Avion";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.75, roughness: 0.22 });
const wingMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xe2e8f0'}, metalness: 0.85, roughness: 0.18 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5, roughness: 0.1 });

const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.028, 0.48, 22), bodyMat);
fuselage.rotation.x = Math.PI / 2;
group.add(fuselage);

const nose = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.12, 22), bodyMat);
nose.rotation.x = Math.PI / 2;
nose.position.set(0, 0, 0.30);
group.add(nose);

const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), glassMat);
cockpit.scale.set(0.9, 0.7, 1.8);
cockpit.position.set(0, 0.032, 0.13);
group.add(cockpit);

// Alas principales en flecha (ExtrudeGeometry)
const wingShape = new THREE.Shape();
wingShape.moveTo(-0.28, -0.07);
wingShape.lineTo(0, 0.08);
wingShape.lineTo(0.28, -0.07);
wingShape.lineTo(0.26, -0.12);
wingShape.lineTo(0, -0.02);
wingShape.lineTo(-0.26, -0.12);
wingShape.closePath();
const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
wingGeo.rotateX(Math.PI / 2);
const wings = new THREE.Mesh(wingGeo, wingMat);
wings.position.set(0, 0.005, 0.03);
group.add(wings);

// Estabilizador vertical en flecha
const finShape = new THREE.Shape();
finShape.moveTo(0, 0);
finShape.lineTo(0.09, 0);
finShape.lineTo(0.02, 0.115);
finShape.lineTo(-0.025, 0.115);
finShape.closePath();
const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 });
finGeo.translate(0, 0, -0.005);
finGeo.rotateY(Math.PI / 2);
const tailFin = new THREE.Mesh(finGeo, bodyMat);
tailFin.position.set(0, 0.022, -0.18);
group.add(tailFin);

const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.008, 0.055), wingMat);
tailWing.position.set(0, 0.008, -0.20);
group.add(tailWing);

return group;`
            };

        case 'rocket':
            return {
                name: title || 'Cohete Espacial',
                icon: '🚀',
                socket: socket || 'rightHand',
                explanation: 'Cohete espacial con ojiva cónica, fuselaje, ojo de buey, aletas estabilizadoras y propulsor.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Cohete";
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.25 });
const accentMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xdc2626' : pal.primary}, metalness: 0.6, roughness: 0.25 });
const windowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.1 });
const flameMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });

const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.30, 24), bodyMat);
hull.position.set(0, 0.20, 0);
group.add(hull);

const nose = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 24), accentMat);
nose.position.set(0, 0.425, 0);
group.add(nose);

const porthole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.015, 20), windowMat);
porthole.rotation.x = Math.PI / 2;
porthole.position.set(0, 0.25, 0.076);
group.add(porthole);

for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.11, 0.08), accentMat);
    fin.position.set(Math.sin(ang) * 0.09, 0.10, Math.cos(ang) * 0.09);
    fin.rotation.y = ang;
    group.add(fin);
}

const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.05, 18), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 }));
thruster.position.set(0, 0.03, 0);
group.add(thruster);

const flame = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 14), flameMat);
flame.rotation.x = Math.PI;
flame.position.set(0, -0.04, 0);
group.add(flame);

return group;`
            };

        case 'ball':
            return {
                name: title || 'Pelota / Balón',
                icon: '⚽',
                socket: socket || 'rightHand',
                explanation: 'Balón esférico con paneles geométricos contrastados y acabado deportivo.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Balon";
const mainMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xf8fafc' : pal.primary}, roughness: 0.45, metalness: 0.05 });
const seamMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 28), mainMat);
group.add(sphere);

const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.006, 8, 32), seamMat);
group.add(band1);
const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.006, 8, 32), seamMat);
band2.rotation.y = Math.PI / 2;
group.add(band2);
const band3 = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.006, 8, 32), seamMat);
band3.rotation.x = Math.PI / 2;
group.add(band3);

return group;`
            };

        case 'trophy':
            return {
                name: title || 'Trofeo',
                icon: '🏆',
                socket: socket || 'rightHand',
                explanation: 'Copa de campeonato dorada torneada con LatheGeometry, asas laterales y pedestal de mármol oscuro.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Trofeo";
const goldMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xf59e0b' : pal.primary}, metalness: 0.94, roughness: 0.14 });
const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.25 });

const base = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.14), baseMat);
base.position.set(0, 0.0275, 0);
group.add(base);

const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.026, 0.006), goldMat);
plaque.position.set(0, 0.028, 0.072);
group.add(plaque);

// Copa y pedestal torneados en una pieza continua con concavidad interior
const trophyPts = [
    new THREE.Vector2(0.001, 0.055),
    new THREE.Vector2(0.052, 0.055),
    new THREE.Vector2(0.036, 0.072),
    new THREE.Vector2(0.020, 0.098),
    new THREE.Vector2(0.028, 0.120),
    new THREE.Vector2(0.018, 0.140),
    new THREE.Vector2(0.045, 0.160),
    new THREE.Vector2(0.088, 0.215),
    new THREE.Vector2(0.104, 0.285),
    new THREE.Vector2(0.110, 0.296),
    new THREE.Vector2(0.100, 0.296),
    new THREE.Vector2(0.080, 0.220),
    new THREE.Vector2(0.036, 0.168),
    new THREE.Vector2(0.001, 0.155)
];
const chalice = new THREE.Mesh(new THREE.LatheGeometry(trophyPts, 32), goldMat);
group.add(chalice);

[-1, 1].forEach(side => {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0085, 12, 22, Math.PI), goldMat);
    handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    handle.position.set(side * 0.092, 0.235, 0);
    group.add(handle);
});

return group;`
            };

        case 'guitar': {
            const isElectric = sem.has('electrica', 'electrico', 'rock', 'metal', 'bajo', 'fender', 'gibson');
            const noStrings = sem.isNegated('cuerda', 'cuerdas');
            if (isElectric) {
                return {
                    name: title || 'Guitarra Eléctrica',
                    icon: '🎸',
                    socket: socket || 'rightHand',
                    explanation: `Guitarra eléctrica sólida con cuerpo double-cutaway biselado, golpeador, pastillas humbucker cromadas${noStrings ? '' : ', cuerdas'} y mástil.`,
                    code: `// ${title}
const group = new THREE.Group();
group.name = "GuitarraElectrica";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xdc2626' : pal.primary}, roughness: 0.20, metalness: 0.32 });
const guardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
const neckMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.48 });
const boardMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.65 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.12 });

// Cuerpo double-cutaway asimétrico sólido
const eShape = new THREE.Shape();
eShape.moveTo(0, -0.20);
eShape.bezierCurveTo(0.16, -0.20, 0.16, -0.04, 0.10, 0.05);
eShape.bezierCurveTo(0.14, 0.14, 0.09, 0.21, 0.045, 0.12);
eShape.lineTo(0.025, 0.14);
eShape.lineTo(-0.025, 0.14);
eShape.bezierCurveTo(-0.065, 0.24, -0.14, 0.17, -0.10, 0.04);
eShape.bezierCurveTo(-0.17, -0.05, -0.16, -0.20, 0, -0.20);
const eGeo = new THREE.ExtrudeGeometry(eShape, { depth: 0.042, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
eGeo.translate(0, 0, -0.021);
group.add(new THREE.Mesh(eGeo, bodyMat));

// Golpeador frontal, pastillas humbucker y puente trémolo
const pickguard = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.005), guardMat);
pickguard.position.set(0.015, 0.01, 0.028);
group.add(pickguard);

[0.06, -0.02].forEach(py => {
    const pickup = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.028, 0.010), metalMat);
    pickup.position.set(0, py, 0.030);
    group.add(pickup);
});

const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.012), metalMat);
bridge.position.set(0, -0.10, 0.030);
group.add(bridge);

const whammy = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 8), metalMat);
whammy.rotation.z = -0.35;
whammy.position.set(0.045, -0.14, 0.040);
group.add(whammy);

[-0.12, -0.08].forEach((ky, ki) => {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12), metalMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.07 + ki * 0.02, ky, 0.032);
    group.add(knob);
});

// Mástil, diapasón y clavijero
const neck = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.40, 0.016), neckMat);
neck.position.set(0, 0.34, 0.006);
group.add(neck);
const fretboard = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.40, 0.005), boardMat);
fretboard.position.set(0, 0.34, 0.016);
group.add(fretboard);
${noStrings ? '' : `for (let s = -2; s <= 2; s++) {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.68, 6), metalMat);
    str.position.set(s * 0.0065, 0.24, 0.026);
    group.add(str);
}`}
const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.12, 0.016), neckMat);
headstock.position.set(-0.008, 0.59, 0.004);
headstock.rotation.z = 0.08;
group.add(headstock);

return group;`
                };
            }
            return {
                name: title || 'Guitarra',
                icon: '🎸',
                socket: socket || 'rightHand',
                explanation: `Guitarra esculpida en forma de 8 con ExtrudeGeometry biselado, mástil con trastes${noStrings ? '' : ', cuerdas'} y clavijero.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Guitarra";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xb45309' : pal.primary}, roughness: 0.28, metalness: 0.15 });
const neckMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.65 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

// Caja de resonancia en forma continua de 8 con cintura estrecha (ExtrudeGeometry)
const bodyShape = new THREE.Shape();
bodyShape.moveTo(0, -0.18);
bodyShape.bezierCurveTo(0.16, -0.18, 0.17, -0.02, 0.085, 0.025);
bodyShape.bezierCurveTo(0.055, 0.045, 0.125, 0.11, 0.105, 0.17);
bodyShape.bezierCurveTo(0.085, 0.22, 0.03, 0.225, 0, 0.225);
bodyShape.bezierCurveTo(-0.03, 0.225, -0.085, 0.22, -0.105, 0.17);
bodyShape.bezierCurveTo(-0.125, 0.11, -0.055, 0.045, -0.085, 0.025);
bodyShape.bezierCurveTo(-0.17, -0.02, -0.16, -0.18, 0, -0.18);
const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3
});
bodyGeo.translate(0, 0, -0.0275);
const guitarBody = new THREE.Mesh(bodyGeo, bodyMat);
group.add(guitarBody);

const soundHole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.006, 24), darkMat);
soundHole.rotation.x = Math.PI / 2;
soundHole.position.set(0, 0.03, 0.034);
group.add(soundHole);

const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.012), darkMat);
bridge.position.set(0, -0.08, 0.036);
group.add(bridge);

const neck = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.36, 0.018), neckMat);
neck.position.set(0, 0.38, 0.01);
group.add(neck);

// Trastes${noStrings ? '' : ' y cuerdas metálicas'}
for (let f = 0; f < 6; f++) {
    const fret = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.003, 0.004), metalMat);
    fret.position.set(0, 0.24 + f * 0.05, 0.02);
    group.add(fret);
}
${noStrings ? '' : `for (let s = -2; s <= 2; s++) {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.63, 6), metalMat);
    str.position.set(s * 0.007, 0.24, 0.025);
    group.add(str);
}`}

const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.018), bodyMat);
headstock.position.set(0, 0.59, 0.01);
group.add(headstock);

return group;`
            };
        }

        case 'drum':
            return {
                name: title || 'Tambor',
                icon: '🥁',
                socket: socket || 'rightHand',
                explanation: 'Tambor cilíndrico con parches tensados, aros cromados y par de baquetas.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Tambor";
const shellMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.45, roughness: 0.3 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.65 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });

const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 28), shellMat);
shell.position.set(0, 0.08, 0);
group.add(shell);

const head = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.008, 28), headMat);
head.position.set(0, 0.162, 0);
group.add(head);

[0.005, 0.16].forEach(y => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.008, 10, 28), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, y, 0);
    group.add(rim);
});

[-0.04, 0.04].forEach((x, idx) => {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.26, 10), woodMat);
    stick.rotation.z = idx === 0 ? 0.5 : -0.5;
    stick.rotation.x = Math.PI / 2.2;
    stick.position.set(x, 0.19, 0.02);
    group.add(stick);
});

return group;`
            };

        case 'piano':
            return {
                name: title || 'Teclado Musical / Piano',
                icon: '🎹',
                socket: socket || 'rightHand',
                explanation: 'Sintetizador / piano compacto con teclas blancas y negras diferenciadas.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "TecladoMusical";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x18181b'}, metalness: 0.6, roughness: 0.3 });
const whiteKeyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
const blackKeyMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.35 });

const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.065, 0.22), bodyMat);
body.position.set(0, 0.032, 0);
group.add(body);

for (let i = -5; i <= 5; i++) {
    const wk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.11), whiteKeyMat);
    wk.position.set(i * 0.045, 0.068, 0.045);
    group.add(wk);
    if (i < 5 && i % 7 !== 2 && i % 7 !== 6) {
        const bk = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.065), blackKeyMat);
        bk.position.set(i * 0.045 + 0.022, 0.076, 0.02);
        group.add(bk);
    }
}

return group;`
            };

        case 'keyboard':
            return {
                name: title || 'Teclado de PC',
                icon: '⌨️',
                socket: socket || 'rightHand',
                explanation: 'Teclado mecánico con chasis inclinado, hileras de teclas y retroiluminación LED.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "TecladoPC";
const baseMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x1e293b'}, metalness: 0.7, roughness: 0.3 });
const keyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
const glowMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, emissive: ${pal.glow}, emissiveIntensity: 1.1 });

const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.15), baseMat);
base.position.set(0, 0.011, 0);
group.add(base);

const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.005, 0.135), glowMat);
ledStrip.position.set(0, 0.021, 0);
group.add(ledStrip);

for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 11; c++) {
        const key = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.024), keyMat);
        key.position.set(-0.175 + c * 0.035, 0.028, -0.045 + r * 0.03);
        group.add(key);
    }
}

return group;`
            };

        case 'mouse':
            return {
                name: title || 'Ratón de PC',
                icon: '🖱️',
                socket: socket || 'rightHand',
                explanation: 'Ratón ergonómico inalámbrico con rueda de desplazamiento e iluminación LED.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "RatonPC";
const shellMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x1e293b'}, metalness: 0.45, roughness: 0.25 });
const wheelMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, emissive: ${pal.glow}, emissiveIntensity: 1.1 });

const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
body.scale.set(0.85, 0.68, 1.45);
group.add(body);

const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 16), wheelMat);
scroll.rotation.z = Math.PI / 2;
scroll.position.set(0, 0.028, -0.035);
group.add(scroll);

const rim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.003, 8, 28), wheelMat);
rim.rotation.x = Math.PI / 2;
rim.scale.set(0.85, 1.45, 1);
rim.position.set(0, 0.004, 0);
group.add(rim);

return group;`
            };

        case 'camera':
            return {
                name: title || 'Cámara Fotográfica',
                icon: '📷',
                socket: socket || 'rightHand',
                explanation: 'Cámara réflex con cuerpo compacto, objetivo telescópico, lente azulada y flash superior.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Camara";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x18181b'}, metalness: 0.65, roughness: 0.35 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.15 });
const lensMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.4, metalness: 0.9, roughness: 0.05 });

const body = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.07), bodyMat);
body.position.set(0, 0.055, 0);
group.add(body);

const topBump = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.032, 0.055), metalMat);
topBump.position.set(0, 0.122, 0);
group.add(topBump);

const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.07, 24), bodyMat);
barrel.rotation.x = Math.PI / 2;
barrel.position.set(0, 0.055, 0.065);
group.add(barrel);

const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 24), lensMat);
lens.rotation.x = Math.PI / 2;
lens.position.set(0, 0.055, 0.098);
group.add(lens);

const shutter = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 14), metalMat);
shutter.position.set(-0.055, 0.114, 0.01);
group.add(shutter);

return group;`
            };

        case 'microphone':
            return {
                name: title || 'Micrófono',
                icon: '🎙️',
                socket: socket || 'rightHand',
                explanation: 'Micrófono de escenario / estudio con empuñadura metálica y rejilla esférica.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Microfono";
const gripMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x1e293b'}, metalness: 0.8, roughness: 0.25 });
const meshMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.22 });
const ringMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, emissive: ${pal.glow}, emissiveIntensity: 0.8 });

const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.19, 18), gripMat);
handle.position.set(0, -0.02, 0);
group.add(handle);

const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 10, 20), ringMat);
ring.rotation.x = Math.PI / 2;
ring.position.set(0, 0.075, 0);
group.add(ring);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 20), meshMat);
head.position.set(0, 0.115, 0);
group.add(head);

return group;`
            };

        case 'gamepad':
            return {
                name: title || 'Mando / Gamepad',
                icon: '🎮',
                socket: socket || 'rightHand',
                explanation: 'Controlador de consola ergonómico con agarres laterales, cruceta, joysticks y botones.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Gamepad";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x18181b'}, metalness: 0.4, roughness: 0.3 });
const btnMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, emissive: ${pal.glow}, emissiveIntensity: 0.9 });
const stickMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 });

const center = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.036, 0.095), bodyMat);
group.add(center);

[-0.085, 0.085].forEach((x, idx) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.09, 16), bodyMat);
    grip.rotation.x = Math.PI / 3;
    grip.rotation.z = idx === 0 ? 0.25 : -0.25;
    grip.position.set(x, -0.02, 0.04);
    group.add(grip);
});

[-0.04, 0.04].forEach(x => {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 14), stickMat);
    stick.position.set(x, 0.025, 0.015);
    group.add(stick);
});

const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.01, 12), btnMat);
btn.position.set(0.055, 0.022, -0.018);
group.add(btn);

return group;`
            };

        case 'speaker':
            return {
                name: title || 'Altavoz',
                icon: '🔊',
                socket: socket || 'rightHand',
                explanation: 'Altavoz acústico con caja resonante, woofer inferior, tweeter superior y aro LED.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Altavoz";
const boxMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x18181b'}, roughness: 0.55, metalness: 0.25 });
const coneMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.8 });
const ringMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, emissive: ${pal.glow}, emissiveIntensity: 1.0 });

const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.18), boxMat);
box.position.set(0, 0.17, 0);
group.add(box);

const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.045, 0.02, 24), coneMat);
woofer.rotation.x = Math.PI / 2;
woofer.position.set(0, 0.12, 0.088);
group.add(woofer);

const ring = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.006, 10, 28), ringMat);
ring.position.set(0, 0.12, 0.092);
group.add(ring);

const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.016, 20), coneMat);
tweeter.rotation.x = Math.PI / 2;
tweeter.position.set(0, 0.255, 0.088);
group.add(tweeter);

return group;`
            };

        case 'sofa':
            return {
                name: title || 'Sofá',
                icon: '🛋️',
                socket: socket || 'rightHand',
                explanation: 'Sofá mullido con reposabrazos redondeados (ExtrudeGeometry biselado), cojines y patas de madera.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Sofa";
const fabricMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.85, metalness: 0.05 });
const cushionMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.78, metalness: 0.05 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.7 });

const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.34), fabricMat);
seatBase.position.set(0, 0.10, 0.02);
group.add(seatBase);

[-0.18, 0.18].forEach(x => {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.31), cushionMat);
    cushion.position.set(x, 0.175, 0.03);
    group.add(cushion);
});

const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.25, 0.09), fabricMat);
back.position.set(0, 0.275, -0.12);
back.rotation.x = -0.06;
group.add(back);

// Reposabrazos con perfil curvo extruido
const armShape = new THREE.Shape();
armShape.moveTo(-0.18, 0);
armShape.lineTo(0.18, 0);
armShape.lineTo(0.18, 0.15);
armShape.quadraticCurveTo(0.18, 0.21, 0.10, 0.21);
armShape.lineTo(-0.18, 0.21);
armShape.closePath();
const armGeo = new THREE.ExtrudeGeometry(armShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 });
armGeo.translate(0, 0, -0.04);
armGeo.rotateY(Math.PI / 2);

[-0.36, 0.36].forEach(x => {
    const arm = new THREE.Mesh(armGeo, fabricMat);
    arm.position.set(x, 0.08, 0.01);
    group.add(arm);
});

[[-0.33, -0.13], [0.33, -0.13], [-0.33, 0.14], [0.33, 0.14]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.07, 10), woodMat);
    leg.position.set(x, 0.035, z);
    group.add(leg);
});

return group;`
            };

        case 'wardrobe': {
            const noDoors = sem.isNegated('puerta', 'puertas');
            const isOpenWardrobe = sem.has('abierto', 'abierta', 'abiertos', 'abiertas') || noDoors;
            return {
                name: title || (isOpenWardrobe ? 'Armario Abierto' : 'Armario'),
                icon: '🗄️',
                socket: socket || 'rightHand',
                explanation: isOpenWardrobe
                    ? 'Armario abierto con interior hueco, baldas, barra colgadora y puertas batientes desplegadas.'
                    : 'Armario vertical con dos puertas, zócalo inferior y tiradores metálicos.',
                code: isOpenWardrobe ? `// ${title}
const group = new THREE.Group();
group.name = "ArmarioAbierto";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0x78350f' : pal.primary}, roughness: 0.7, metalness: 0.08 });
const doorMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary === '0x1e293b' ? '0x92400e' : pal.secondary}, roughness: 0.65 });
const knobMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.28), bodyMat);
bottom.position.set(0, 0.02, 0);
group.add(bottom);
const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.28), bodyMat);
top.position.set(0, 0.76, 0);
group.add(top);
const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.70, 0.03), bodyMat);
back.position.set(0, 0.39, -0.125);
group.add(back);
[-0.215, 0.215].forEach(x => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.70, 0.28), bodyMat);
    side.position.set(x, 0.39, 0);
    group.add(side);
});
// Balda y barra interior
const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.022, 0.23), doorMat);
shelf.position.set(0, 0.26, -0.01);
group.add(shelf);
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.38, 10), knobMat);
rod.rotation.z = Math.PI / 2;
rod.position.set(0, 0.64, 0);
group.add(rod);
${noDoors ? '' : `
[-1, 1].forEach(side => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.215, 0.39, 0.14);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.68, 0.02), doorMat);
    door.position.set(-side * 0.10, 0, 0);
    hinge.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), knobMat);
    knob.position.set(-side * 0.17, 0, 0.02);
    hinge.add(knob);
    hinge.rotation.y = side * 1.35;
    group.add(hinge);
});`}

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "Armario";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0x78350f' : pal.primary}, roughness: 0.7, metalness: 0.08 });
const doorMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary === '0x1e293b' ? '0x92400e' : pal.secondary}, roughness: 0.65 });
const knobMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.28), bodyMat);
cabinet.position.set(0, 0.39, 0);
group.add(cabinet);

[-0.11, 0.11].forEach((x, i) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.68, 0.02), doorMat);
    door.position.set(x, 0.40, 0.145);
    group.add(door);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), knobMat);
    knob.position.set(i === 0 ? -0.03 : 0.03, 0.40, 0.162);
    group.add(knob);
});

return group;`
            };
        }

        case 'potted_plant':
            return {
                name: title || 'Planta en Maceta',
                icon: '🪴',
                socket: socket || 'rightHand',
                explanation: 'Maceta cerámica torneada con LatheGeometry, borde moldurado, tierra orgánica y hojas verdes.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "PlantaMaceta";
const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.68, metalness: 0.05 });
const soilMat = new THREE.MeshStandardMaterial({ color: 0x3f2310, roughness: 0.95 });
const leafMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0x16a34a' : pal.primary}, roughness: 0.58 });

const potPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.072, 0.000),
    new THREE.Vector2(0.086, 0.055),
    new THREE.Vector2(0.104, 0.118),
    new THREE.Vector2(0.116, 0.125),
    new THREE.Vector2(0.118, 0.146),
    new THREE.Vector2(0.104, 0.146),
    new THREE.Vector2(0.098, 0.126),
    new THREE.Vector2(0.001, 0.122)
];
const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 28), potMat);
group.add(pot);

const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.095, 0.012, 22), soilMat);
soil.position.set(0, 0.126, 0);
group.add(soil);

for (let i = 0; i < 7; i++) {
    const ang = (i * Math.PI * 2) / 7;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), leafMat);
    leaf.scale.set(0.58, 1.55, 0.28);
    leaf.position.set(Math.cos(ang) * 0.056, 0.215 + (i % 2) * 0.032, Math.sin(ang) * 0.056);
    leaf.rotation.z = -Math.cos(ang) * 0.45;
    leaf.rotation.x = Math.sin(ang) * 0.45;
    group.add(leaf);
}

return group;`
            };

        case 'flower':
            return {
                name: title || 'Flor',
                icon: '🌸',
                socket: socket || 'rightHand',
                explanation: 'Flor estilizada con tallo verde, hojas, centro dorado y corona de pétalos.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Flor";
const stemMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
const petalMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xec4899' : pal.primary}, roughness: 0.45 });
const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.30, 12), stemMat);
stem.position.set(0, 0.15, 0);
group.add(stem);

const center = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 16), centerMat);
center.position.set(0, 0.31, 0);
group.add(center);

for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), petalMat);
    petal.scale.set(1.2, 0.35, 0.75);
    petal.position.set(Math.cos(a) * 0.058, 0.31, Math.sin(a) * 0.058);
    petal.rotation.y = -a;
    group.add(petal);
}

return group;`
            };

        case 'mushroom': {
            const capCol = pal.primary === '0x0284c7' ? '0xdc2626' : pal.primary;
            return {
                name: title || 'Seta / Hongo',
                icon: '🍄',
                socket: socket || 'rightHand',
                explanation: 'Seta de bosque con pie cremoso torneado, falda de láminas y sombrerete moteado en cúpula.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Seta";
const stalkMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 });
const capMat = new THREE.MeshStandardMaterial({ color: ${capCol}, roughness: 0.48 });
const spotMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });

const stalkPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.075, 0.0),
    new THREE.Vector2(0.065, 0.09),
    new THREE.Vector2(0.050, 0.20),
    new THREE.Vector2(0.072, 0.23),
    new THREE.Vector2(0.001, 0.23)
];
const stalk = new THREE.Mesh(new THREE.LatheGeometry(stalkPts, 20), stalkMat);
group.add(stalk);

const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
cap.scale.set(1.0, 0.72, 1.0);
cap.position.set(0, 0.20, 0);
group.add(cap);

const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.015, 24), stalkMat);
capBase.position.set(0, 0.205, 0);
group.add(capBase);

const spots = [[0, 0.325, 0], [0.10, 0.285, 0.06], [-0.11, 0.28, -0.05], [0.05, 0.275, -0.11], [-0.06, 0.29, 0.10], [0.12, 0.25, -0.06], [-0.13, 0.24, 0.03]];
spots.forEach(([sx, sy, sz], idx) => {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(idx === 0 ? 0.034 : 0.025, 10, 8), spotMat);
    sp.scale.set(1.1, 0.55, 1.1);
    sp.position.set(sx, sy, sz);
    group.add(sp);
});

return group;`
            };
        }

        case 'crystal':
            return {
                name: title || 'Cristal / Gema',
                icon: '💎',
                socket: socket || 'rightHand',
                explanation: 'Racimo de cristales facetados luminiscentes sobre base rocosa.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "CristalGema";
const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
const crystalMat = new THREE.MeshStandardMaterial({
    color: ${pal.primary},
    emissive: ${pal.glow},
    emissiveIntensity: 1.15,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.9
});

const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), rockMat);
base.scale.set(1.2, 0.5, 1.2);
base.position.set(0, 0.03, 0);
group.add(base);

const mainCrystal = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.055, 0.26, 6), crystalMat);
mainCrystal.position.set(0, 0.16, 0);
group.add(mainCrystal);

[-1, 1].forEach(s => {
    const shard = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.035, 0.17, 6), crystalMat);
    shard.position.set(s * 0.05, 0.11, 0.02);
    shard.rotation.z = -s * 0.35;
    group.add(shard);
});

const light = new THREE.PointLight(${pal.glow}, 1.2, 2.5);
light.position.set(0, 0.22, 0);
group.add(light);

return group;`
            };

        case 'umbrella':
            return {
                name: title || 'Paraguas',
                icon: '☂️',
                socket: socket || 'rightHand',
                explanation: 'Paraguas abierto con cúpula de tela tensada, mástil metálico y mango curvo.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Paraguas";
const canopyMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.65, side: THREE.DoubleSide });
const shaftMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 });
const handleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });

const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.58, 12), shaftMat);
shaft.position.set(0, 0.25, 0);
group.add(shaft);

const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.14, 12, 1, true), canopyMat);
canopy.position.set(0, 0.46, 0);
group.add(canopy);

const handle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.01, 10, 18, Math.PI), handleMat);
handle.rotation.z = Math.PI;
handle.position.set(0.028, -0.04, 0);
group.add(handle);

return group;`
            };

        case 'fire_extinguisher':
            return {
                name: title || 'Extintor',
                icon: '🧯',
                socket: socket || 'rightHand',
                explanation: 'Extintor presurizado torneado con LatheGeometry, cuello valvular cromado y manguera flexible con TubeGeometry.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Extintor";
const tankMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0xdc2626'}, metalness: 0.58, roughness: 0.24 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.16 });
const hoseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

const tankPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.066, 0.000),
    new THREE.Vector2(0.070, 0.018),
    new THREE.Vector2(0.070, 0.255),
    new THREE.Vector2(0.058, 0.295),
    new THREE.Vector2(0.028, 0.320),
    new THREE.Vector2(0.020, 0.332),
    new THREE.Vector2(0.001, 0.332)
];
const tank = new THREE.Mesh(new THREE.LatheGeometry(tankPts, 28), tankMat);
group.add(tank);

const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.020, 0.046, 16), metalMat);
valve.position.set(0, 0.355, 0);
group.add(valve);

const lever = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.01, 0.014), metalMat);
lever.position.set(-0.025, 0.378, 0);
lever.rotation.z = -0.15;
group.add(lever);

const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.015, 0.352, 0),
    new THREE.Vector3(0.065, 0.345, 0.015),
    new THREE.Vector3(0.088, 0.295, 0.022),
    new THREE.Vector3(0.080, 0.242, 0.020)
]);
const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 18, 0.0085, 8, false), hoseMat);
group.add(hose);

const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.07, 14), hoseMat);
nozzle.rotation.z = 0.28;
nozzle.position.set(0.088, 0.215, 0.02);
group.add(nozzle);

return group;`
            };

        case 'trash_bin':
            return {
                name: title || 'Papelera',
                icon: '🗑️',
                socket: socket || 'rightHand',
                explanation: 'Papelera cilíndrica con borde superior reforzado y cuerpo metálico.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Papelera";
const binMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.65, roughness: 0.35 });
const rimMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, metalness: 0.8, roughness: 0.25 });

const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.28, 24), binMat);
body.position.set(0, 0.14, 0);
group.add(body);

const rim = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.012, 10, 26), rimMat);
rim.rotation.x = Math.PI / 2;
rim.position.set(0, 0.28, 0);
group.add(rim);

return group;`
            };

        case 'traffic_cone':
            return {
                name: title || 'Cono de Tráfico',
                icon: '🚧',
                socket: socket || 'rightHand',
                explanation: 'Cono vial con base cuadrada negra y banda reflectante blanca.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "ConoTrafico";
const orangeMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0xf97316'}, roughness: 0.45 });
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.3 });
const baseMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.24), baseMat);
base.position.set(0, 0.014, 0);
group.add(base);

const cone = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.34, 24), orangeMat);
cone.position.set(0, 0.195, 0);
group.add(cone);

const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.075, 24, 1, true), whiteMat);
stripe.position.set(0, 0.21, 0);
group.add(stripe);

return group;`
            };

        case 'bench':
            return {
                name: title || 'Banco de Parque',
                icon: '🪑',
                socket: socket || 'rightHand',
                explanation: 'Banco clásico de parque con listones de madera y soportes laterales de hierro forjado.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "BancoParque";
const woodMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0x92400e'}, roughness: 0.72 });
const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.85, roughness: 0.35 });

const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.032, 0.24), woodMat);
seat.position.set(0, 0.20, 0.02);
group.add(seat);

const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.028), woodMat);
back.position.set(0, 0.36, -0.10);
back.rotation.x = -0.15;
group.add(back);

[-0.33, 0.33].forEach(x => {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.20, 0.032), ironMat);
    legF.position.set(x, 0.10, 0.11);
    group.add(legF);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.032), ironMat);
    legB.position.set(x, 0.21, -0.09);
    group.add(legB);
});

return group;`
            };

        case 'ladder': {
            const isSpiral = sem.has('caracol', 'espiral');
            return {
                name: title || (isSpiral ? 'Escalera de Caracol' : 'Escalera'),
                icon: '🪜',
                socket: socket || 'rightHand',
                explanation: isSpiral
                    ? 'Escalera de caracol helicoidal con mástil central, peldaños radiales ascendentes y balaustres.'
                    : 'Escalera de mano con dos largueros paralelos y peldaños antideslizantes.',
                code: isSpiral ? `// ${title}
const group = new THREE.Group();
group.name = "EscaleraCaracol";
const poleMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, metalness: 0.78, roughness: 0.28 });
const stepMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xb45309' : pal.primary}, roughness: 0.62, metalness: 0.18 });
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.15, 16), poleMat);
pole.position.set(0, 0.575, 0);
group.add(pole);
const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.03, 24), poleMat);
basePlate.position.set(0, 0.015, 0);
group.add(basePlate);
for (let i = 0; i < 10; i++) {
    const ang = i * 0.52;
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.08 + i * 0.10, 0);
    pivot.rotation.y = ang;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.12), stepMat);
    step.position.set(0.16, 0, 0);
    pivot.add(step);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), poleMat);
    post.position.set(0.28, 0.11, 0);
    pivot.add(post);
    group.add(pivot);
}
return group;` : `// ${title}
const group = new THREE.Group();
group.name = "Escalera";
const railMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xb45309' : pal.primary}, roughness: 0.65, metalness: 0.25 });

[-0.12, 0.12].forEach(x => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.78, 0.045), railMat);
    rail.position.set(x, 0.39, 0);
    group.add(rail);
});

for (let i = 0; i < 5; i++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 12), railMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 0.10 + i * 0.145, 0);
    group.add(rung);
}

return group;`
            };
        }

        case 'mailbox':
            return {
                name: title || 'Buzón',
                icon: '📬',
                socket: socket || 'rightHand',
                explanation: 'Buzón postal con poste, caja abovedada, ranura de cartas y banderín lateral.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Buzon";
const boxMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.65, roughness: 0.3 });
const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
const flagMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });

const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.055), postMat);
post.position.set(0, 0.21, 0);
group.add(post);

const box = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.24), boxMat);
box.position.set(0, 0.45, 0);
group.add(box);

const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 18, 1, false, 0, Math.PI), boxMat);
arch.rotation.x = Math.PI / 2;
arch.rotation.z = Math.PI / 2;
arch.position.set(0, 0.505, 0);
group.add(arch);

const flag = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.09, 0.025), flagMat);
flag.position.set(0.082, 0.49, 0.04);
group.add(flag);

return group;`
            };

        case 'pencil':
            return {
                name: title || 'Lápiz / Bolígrafo',
                icon: '✏️',
                socket: socket || 'rightHand',
                explanation: 'Lápiz hexagonal con punta afilada de grafito, virola metálica y goma trasera.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Lapiz";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xfacc15' : pal.primary}, roughness: 0.5 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 });
const leadMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.15 });
const eraserMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.85 });

const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 6), bodyMat);
group.add(shaft);

const cone = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.045, 12), woodMat);
cone.position.set(0, 0.162, 0);
group.add(cone);

const tip = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.018, 10), leadMat);
tip.position.set(0, 0.18, 0);
group.add(tip);

const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.026, 14), metalMat);
ferrule.position.set(0, -0.153, 0);
group.add(ferrule);

const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.022, 14), eraserMat);
eraser.position.set(0, -0.176, 0);
group.add(eraser);

return group;`
            };

        case 'plate':
            return {
                name: title || 'Plato / Cuenco',
                icon: '🍽️',
                socket: socket || 'rightHand',
                explanation: 'Plato de cerámica esmaltada con borde elevado y ribete decorativo.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Plato";
const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.05 });
const rimMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.25 });

const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.10, 0.022, 32), ceramicMat);
base.position.set(0, 0.011, 0);
group.add(base);

const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 10, 32), rimMat);
rim.rotation.x = Math.PI / 2;
rim.position.set(0, 0.022, 0);
group.add(rim);

return group;`
            };

        case 'cutlery':
            return {
                name: title || 'Cubierto',
                icon: '🥄',
                socket: socket || 'rightHand',
                explanation: 'Cubierto metálico ergonómico de acero inoxidable pulido.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Cubierto";
const steelMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0xe2e8f0'}, metalness: 0.94, roughness: 0.12 });
const isFork = ${sem.has('tenedor', 'fork')};

const handle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.20, 0.006), steelMat);
handle.position.set(0, -0.02, 0);
group.add(handle);

if (isFork) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.02, 0.006), steelMat);
    base.position.set(0, 0.088, 0);
    group.add(base);
    [-0.012, 0, 0.012].forEach(x => {
        const prong = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.055, 0.005), steelMat);
        prong.position.set(x, 0.12, 0);
        group.add(prong);
    });
} else {
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), steelMat);
    bowl.scale.set(0.8, 1.35, 0.35);
    bowl.position.set(0, 0.11, 0);
    group.add(bowl);
}

return group;`
            };

        case 'pan':
            return {
                name: title || 'Sartén / Olla',
                icon: '🍳',
                socket: socket || 'rightHand',
                explanation: 'Sartén antiadherente con cuerpo metálico, aro interior y mango largo aislante.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Sarten";
const panMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 });
const handleMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0x0f172a' : pal.primary}, roughness: 0.7 });

const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.055, 28), panMat);
body.position.set(0, 0.028, 0);
group.add(body);

const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.22, 12), handleMat);
handle.rotation.z = Math.PI / 2;
handle.position.set(0.22, 0.042, 0);
group.add(handle);

return group;`
            };

        case 'teapot':
            return {
                name: title || 'Tetera / Cafetera',
                icon: '🫖',
                socket: socket || 'rightHand',
                explanation: 'Tetera esmaltada torneada con LatheGeometry, cuello abocinado, tapa con pomo, pico vertedor y asa.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Tetera";
const potMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.42, roughness: 0.20 });
const accentMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

const potPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.064, 0.000),
    new THREE.Vector2(0.060, 0.015),
    new THREE.Vector2(0.104, 0.065),
    new THREE.Vector2(0.108, 0.105),
    new THREE.Vector2(0.088, 0.148),
    new THREE.Vector2(0.056, 0.172),
    new THREE.Vector2(0.064, 0.184),
    new THREE.Vector2(0.054, 0.184),
    new THREE.Vector2(0.001, 0.172)
];
const body = new THREE.Mesh(new THREE.LatheGeometry(potPts, 32), potMat);
group.add(body);

const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.018, 24), accentMat);
lid.position.set(0, 0.186, 0);
group.add(lid);

const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 14, 14), accentMat);
knob.position.set(0, 0.206, 0);
group.add(knob);

const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.022, 0.11, 16), potMat);
spout.rotation.z = -0.78;
spout.position.set(0.105, 0.118, 0);
group.add(spout);

const handle = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 12, 24, Math.PI), potMat);
handle.rotation.z = Math.PI / 2;
handle.position.set(-0.095, 0.102, 0);
group.add(handle);

return group;`
            };

        case 'apple': {
            const isPear = sem.has('pera', 'peras', 'pear');
            const defaultFruitCol = isPear ? '0x84cc16' : '0xdc2626';
            return {
                name: title || (isPear ? 'Pera' : 'Fruta / Manzana'),
                icon: isPear ? '🍐' : '🍎',
                socket: socket || 'rightHand',
                explanation: isPear
                    ? 'Pera orgánica torneada con LatheGeometry, rabillo de madera y hoja verde.'
                    : 'Fruta orgánica lustrosa con rabillo de madera y hoja verde.',
                code: isPear ? `// ${title}
const group = new THREE.Group();
group.name = "Pera";
const skinMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? defaultFruitCol : pal.primary}, roughness: 0.30, metalness: 0.04 });
const stemMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });

const pearPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.046, 0.004),
    new THREE.Vector2(0.068, 0.036),
    new THREE.Vector2(0.064, 0.068),
    new THREE.Vector2(0.044, 0.098),
    new THREE.Vector2(0.036, 0.128),
    new THREE.Vector2(0.022, 0.148),
    new THREE.Vector2(0.001, 0.152)
];
const body = new THREE.Mesh(new THREE.LatheGeometry(pearPts, 28), skinMat);
group.add(body);

const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.034, 8), stemMat);
stem.rotation.z = 0.22;
stem.position.set(-0.003, 0.165, 0);
group.add(stem);

const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), leafMat);
leaf.scale.set(1.4, 0.3, 0.7);
leaf.position.set(0.020, 0.168, 0);
group.add(leaf);

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "Fruta";
const skinMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? defaultFruitCol : pal.primary}, roughness: 0.28, metalness: 0.05 });
const stemMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });

const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 20), skinMat);
body.scale.set(1.05, 0.94, 1.05);
body.position.set(0, 0.072, 0);
group.add(body);

const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.035, 8), stemMat);
stem.rotation.z = 0.2;
stem.position.set(0, 0.15, 0);
group.add(stem);

const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), leafMat);
leaf.scale.set(1.4, 0.3, 0.7);
leaf.position.set(0.025, 0.155, 0);
group.add(leaf);

return group;`
            };
        }

        case 'gift':
            return {
                name: title || 'Caja de Regalo',
                icon: '🎁',
                socket: socket || 'rightHand',
                explanation: 'Caja de regalo envuelta con tapa superior, cinta cruzada dorada y lazo.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Regalo";
const boxMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xdc2626' : pal.primary}, roughness: 0.5 });
const ribbonMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xfacc15'}, metalness: 0.65, roughness: 0.25 });

const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), boxMat);
box.position.set(0, 0.09, 0);
group.add(box);

const lid = new THREE.Mesh(new THREE.BoxGeometry(0.236, 0.04, 0.236), boxMat);
lid.position.set(0, 0.19, 0);
group.add(lid);

const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.242, 0.215, 0.036), ribbonMat);
r1.position.set(0, 0.105, 0);
group.add(r1);
const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.215, 0.242), ribbonMat);
r2.position.set(0, 0.105, 0);
group.add(r2);

[-0.035, 0.035].forEach(x => {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 10, 18), ribbonMat);
    bow.position.set(x, 0.23, 0);
    bow.rotation.y = x > 0 ? 0.5 : -0.5;
    group.add(bow);
});

return group;`
            };

        case 'shovel':
            return {
                name: title || 'Pala',
                icon: '🪏',
                socket: socket || 'rightHand',
                explanation: 'Pala resistente con mango de madera en D y hoja metálica cóncava.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Pala";
const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
const steelMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0x94a3b8'}, metalness: 0.85, roughness: 0.25 });

const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.58, 12), woodMat);
shaft.position.set(0, 0.10, 0);
group.add(shaft);

const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 12), woodMat);
grip.rotation.z = Math.PI / 2;
grip.position.set(0, 0.40, 0);
group.add(grip);

const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 0.014), steelMat);
blade.position.set(0, -0.24, 0);
group.add(blade);

return group;`
            };

        case 'saw':
            return {
                name: title || 'Serrucho / Sierra',
                icon: '🪚',
                socket: socket || 'rightHand',
                explanation: 'Serrucho de carpintero con hoja larga de acero y empuñadura ergonómica.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Sierra";
const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.18 });
const handleMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xd97706' : pal.primary}, roughness: 0.65 });

const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.005), steelMat);
blade.position.set(0, 0.22, 0);
group.add(blade);

const handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.028), handleMat);
handle.position.set(-0.01, -0.02, 0);
group.add(handle);

return group;`
            };

        case 'bow': {
            const hasArrow = sem.has('flecha', 'flechas', 'carcaj', 'cargado', 'cargada', 'caza');
            return {
                name: title || (hasArrow ? 'Arco con Flecha' : 'Arco'),
                icon: '🏹',
                socket: socket || 'leftHand',
                explanation: `Arco recurvo orgánico moldeado con TubeGeometry en doble S, empuñadura metálica, cuerda tensada${hasArrow ? ' y flecha emplumada en posición de tiro' : ''}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Arco";
const woodMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0x78350f' : pal.primary}, roughness: 0.60, metalness: 0.12 });
const stringMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.2 });

// Palas recurvas en doble S usando CatmullRomCurve3 + TubeGeometry
const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, -0.34, 0),
    new THREE.Vector3(-0.12, -0.24, 0),
    new THREE.Vector3(0.04, -0.11, 0),
    new THREE.Vector3(0.08, 0.00, 0),
    new THREE.Vector3(0.04, 0.11, 0),
    new THREE.Vector3(-0.12, 0.24, 0),
    new THREE.Vector3(-0.18, 0.34, 0)
]);
const limbs = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 36, 0.014, 10, false), woodMat);
group.add(limbs);

const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.14, 14), goldMat);
grip.position.set(0.08, 0, 0);
group.add(grip);

const string = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.68, 8), stringMat);
string.position.set(-0.18, 0, 0);
group.add(string);
${hasArrow ? `
// Flecha armada con astil, punta cónica y plumas traseras
const arrowWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
const steelTip = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 });
const featherMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });

const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.48, 10), arrowWood);
arrowShaft.rotation.z = -Math.PI / 2;
arrowShaft.position.set(0.055, 0, 0);
group.add(arrowShaft);

const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 4), steelTip);
arrowHead.rotation.z = -Math.PI / 2;
arrowHead.position.set(0.32, 0, 0);
group.add(arrowHead);

[-0.014, 0.014].forEach(fy => {
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.004), featherMat);
    fletch.position.set(-0.15, fy, 0);
    group.add(fletch);
});` : ''}

return group;`
            };
        }

        case 'hat':
            return {
                name: title || 'Sombrero / Gorra',
                icon: '🎩',
                socket: socket || 'head',
                explanation: 'Sombrero con ala circular, copa estructurada y cinta decorativa.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Sombrero";
const clothMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.8 });
const bandMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.5, roughness: 0.3 });

const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.012, 28), clothMat);
brim.position.set(0, 0.01, 0);
group.add(brim);

const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 24), clothMat);
crown.position.set(0, 0.09, 0);
group.add(crown);

const band = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.142, 0.028, 24), bandMat);
band.position.set(0, 0.03, 0);
group.add(band);

return group;`
            };

        case 'bomb':
            return {
                name: title || 'Bomba',
                icon: '💣',
                socket: socket || 'rightHand',
                explanation: 'Bomba clásica esférica de hierro fundido con cuello superior, mecha y chispa luminosa.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Bomba";
const ironMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0x18181b'}, metalness: 0.78, roughness: 0.35 });
const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 });
const sparkMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf97316, emissiveIntensity: 1.6 });

const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), ironMat);
sphere.position.set(0, 0.11, 0);
group.add(sphere);

const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 16), ironMat);
neck.position.set(0, 0.22, 0);
group.add(neck);

const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 10), ropeMat);
fuse.rotation.z = -0.3;
fuse.position.set(0.012, 0.26, 0);
group.add(fuse);

const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), sparkMat);
spark.position.set(0.024, 0.295, 0);
group.add(spark);

return group;`
            };

        case 'wheel_set':
            return {
                name: title || 'Juego de Ruedas',
                icon: '🛞',
                socket: socket || 'rightHand',
                explanation: 'Tren de rodaje con ejes metálicos y neumáticos con llantas cromadas.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "JuegoRuedas";
const tireMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0x111827' : pal.primary}, roughness: 0.85 });
const rimMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xe2e8f0'}, metalness: 0.9, roughness: 0.18 });
const axleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });

const axlePositions = [-0.11, 0.11];
axlePositions.forEach(z => {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.24, 12), axleMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.045, z);
    group.add(axle);

    [-0.12, 0.12].forEach(x => {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.032, 22), tireMat);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(x, 0.045, z);
        group.add(tire);

        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.035, 14), rimMat);
        rim.rotation.z = Math.PI / 2;
        rim.position.set(x, 0.045, z);
        group.add(rim);
    });
});

return group;`
            };

        case 'robot': {
            const noArms = sem.isNegated('brazo', 'brazos', 'mano', 'manos', 'hombro', 'hombros');
            const noLegs = sem.isNegated('pierna', 'piernas', 'pie', 'pies');
            const noHead = sem.isNegated('cabeza', 'craneo', 'visor');
            const noAntennas = noHead || sem.isNegated('antena', 'antenas');
            const yOff = noLegs ? -0.455 : 0;
            return {
                name: title || 'Robot Androide',
                icon: '🤖',
                socket: socket || 'rightHand',
                explanation: `Robot androide articulado con torso blindado, reactor luminoso${noLegs ? '' : ', piernas'}${noArms ? '' : ', brazos'}${noHead ? '' : ' y cabeza con visor'}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "RobotAndroide";
const armorMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.72, roughness: 0.28 });
const jointMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, metalness: 0.85, roughness: 0.32 });
const accentMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.88, roughness: 0.22 });
const visorMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.glow}, emissiveIntensity: 1.35, roughness: 0.12 });
${noLegs ? '' : `
// Pies y piernas
[-0.10, 0.10].forEach(x => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.18), jointMat);
    foot.position.set(x, 0.0275, 0.02);
    group.add(foot);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.24, 14), armorMat);
    shin.position.set(x, 0.175, 0);
    group.add(shin);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 12), accentMat);
    knee.position.set(x, 0.30, 0.01);
    group.add(knee);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.045, 0.18, 14), jointMat);
    thigh.position.set(x, 0.39, 0);
    group.add(thigh);
});`}

// Cadera y torso blindado
const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.16), jointMat);
pelvis.position.set(0, ${(0.50 + yOff).toFixed(3)}, 0);
group.add(pelvis);

const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.21), armorMat);
torso.position.set(0, ${(0.70 + yOff).toFixed(3)}, 0);
group.add(torso);

const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 10, 20), accentMat);
coreRing.position.set(0, ${(0.73 + yOff).toFixed(3)}, 0.108);
group.add(coreRing);

const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.016, 16), visorMat);
coreGlow.rotation.x = Math.PI / 2;
coreGlow.position.set(0, ${(0.73 + yOff).toFixed(3)}, 0.108);
group.add(coreGlow);
${noArms ? '' : `
// Hombros y brazos
[-0.23, 0.23].forEach(x => {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), armorMat);
    pauldron.position.set(x, ${(0.82 + yOff).toFixed(3)}, 0);
    group.add(pauldron);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.28, 12), jointMat);
    arm.position.set(x * 1.04, ${(0.66 + yOff).toFixed(3)}, 0.02);
    arm.rotation.z = x > 0 ? -0.10 : 0.10;
    group.add(arm);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, 0.075), armorMat);
    hand.position.set(x * 1.10, ${(0.50 + yOff).toFixed(3)}, 0.03);
    group.add(hand);
});`}
${noHead ? '' : `
// Cuello, cabeza y visor
const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.06, 14), jointMat);
neck.position.set(0, ${(0.89 + yOff).toFixed(3)}, 0);
group.add(neck);

const head = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.17, 0.18), armorMat);
head.position.set(0, ${(1.00 + yOff).toFixed(3)}, 0);
group.add(head);

const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.048, 0.02), visorMat);
visor.position.set(0, ${(1.01 + yOff).toFixed(3)}, 0.09);
group.add(visor);`}${noAntennas ? '' : `

[-0.07, 0.07].forEach(ax => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.09, 8), accentMat);
    ant.position.set(ax, ${(1.12 + yOff).toFixed(3)}, 0);
    group.add(ant);
});`}

return group;`
            };
        }

        case 'pedestal':
            return {
                name: title || 'Pedestal Clásico',
                icon: '🏛️',
                socket: socket || 'rightHand',
                explanation: 'Pedestal escalonado con fuste torneado (LatheGeometry), molduras biseladas y capitel superior.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Pedestal";
const stoneColor = ${pal.primary === '0x0284c7' ? '0xd6d3d1' : pal.primary};
const stoneMat = new THREE.MeshStandardMaterial({ color: stoneColor, roughness: 0.72, metalness: 0.08 });
const trimMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.78, roughness: 0.25 });

const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.54), stoneMat);
plinth.position.set(0, 0.04, 0);
group.add(plinth);

// Fuste torneado clásico con molduras
const shaftPts = [
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.17, 0.20),
    new THREE.Vector2(0.15, 0.45),
    new THREE.Vector2(0.165, 0.72),
    new THREE.Vector2(0.23, 0.78),
    new THREE.Vector2(0.23, 0.82),
    new THREE.Vector2(0.001, 0.82)
];
const shaft = new THREE.Mesh(new THREE.LatheGeometry(shaftPts, 24), stoneMat);
group.add(shaft);

const band = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.014, 10, 24), trimMat);
band.rotation.x = Math.PI / 2;
band.position.set(0, 0.74, 0);
group.add(band);

const topSlab = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.07, 0.50), stoneMat);
topSlab.position.set(0, 0.855, 0);
group.add(topSlab);

return group;`
            };

        case 'rug': {
            const isRoundRug = sem.has('redonda', 'redondo', 'circular', 'ovalado', 'ovalada');
            const rugBaseCol = pal.primary === '0x0284c7' ? '0x991b1b' : pal.primary;
            const rugAccentCol = pal.accent || '0xfbbf24';
            return {
                name: title || (isRoundRug ? 'Alfombra Redonda' : 'Alfombra Decorativa'),
                icon: '🧶',
                socket: socket || 'rightHand',
                explanation: isRoundRug
                    ? 'Alfombra circular tejida con diseño concéntrico y remate periférico.'
                    : 'Alfombra textil rectangular con tejido geométrico y flecos en ambos extremos.',
                code: isRoundRug ? `// ${title}
const group = new THREE.Group();
group.name = "Alfombra";
let rugTex = null;
if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
        ctx.fillStyle = '#' + new THREE.Color(${rugBaseCol}).getHexString();
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#' + new THREE.Color(${rugAccentCol}).getHexString();
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(128, 128, 108, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(128, 128, 76, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(128, 128, 38, 0, Math.PI * 2); ctx.fill();
        rugTex = new THREE.CanvasTexture(c);
    }
}
const rugMat = new THREE.MeshStandardMaterial({ color: rugTex ? 0xffffff : ${rugBaseCol}, ...(rugTex ? { map: rugTex } : {}), roughness: 0.92, metalness: 0.02 });
const fringeMat = new THREE.MeshStandardMaterial({ color: 0xe7d8c1, roughness: 0.95 });

const body = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.018, 36), rugMat);
body.position.set(0, 0.009, 0);
group.add(body);

const rimFringe = new THREE.Mesh(new THREE.TorusGeometry(0.625, 0.010, 8, 36), fringeMat);
rimFringe.rotation.x = Math.PI / 2;
rimFringe.position.set(0, 0.009, 0);
group.add(rimFringe);

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "Alfombra";
let rugTex = null;
if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 192;
    const ctx = c.getContext('2d');
    if (ctx) {
        ctx.fillStyle = '#' + new THREE.Color(${rugBaseCol}).getHexString();
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#' + new THREE.Color(${rugAccentCol}).getHexString();
        ctx.lineWidth = 10;
        ctx.strokeRect(14, 14, 228, 164);
        ctx.lineWidth = 4;
        ctx.strokeRect(32, 32, 192, 128);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.moveTo(128, 52); ctx.lineTo(176, 96); ctx.lineTo(128, 140); ctx.lineTo(80, 96); ctx.closePath();
        ctx.fill();
        rugTex = new THREE.CanvasTexture(c);
    }
}
const rugMat = new THREE.MeshStandardMaterial({ color: rugTex ? 0xffffff : ${rugBaseCol}, ...(rugTex ? { map: rugTex } : {}), roughness: 0.92, metalness: 0.02 });
const fringeMat = new THREE.MeshStandardMaterial({ color: 0xe7d8c1, roughness: 0.95 });

const body = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.018, 0.86), rugMat);
body.position.set(0, 0.009, 0);
group.add(body);

[-0.67, 0.67].forEach(x => {
    for (let i = -4; i <= 4; i++) {
        const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.008, 0.032), fringeMat);
        tassel.position.set(x, 0.004, i * 0.088);
        group.add(tassel);
    }
});

return group;`
            };
        }

        case 'mirror': {
            const isRoundMirror = sem.has('redondo', 'redonda', 'circular', 'ovalado', 'ovalada');
            return {
                name: title || (isRoundMirror ? 'Espejo Redondo' : 'Espejo de Pie'),
                icon: '🪞',
                socket: socket || 'rightHand',
                explanation: isRoundMirror
                    ? 'Espejo circular con marco torneado, luna reflectante pulida y caballete de apoyo.'
                    : 'Espejo de cuerpo entero con marco biselado, luna reflectante pulida y soporte trasero abatible.',
                code: isRoundMirror ? `// ${title}
const group = new THREE.Group();
group.name = "Espejo";
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xd4af37' : pal.primary}, metalness: 0.72, roughness: 0.28 });
const backMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, roughness: 0.75 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.96, roughness: 0.04, emissive: 0x0f172a, emissiveIntensity: 0.15 });

const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 12, 36), frameMat);
rim.position.set(0, 0.62, 0.01);
group.add(rim);

const backDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.025, 32), backMat);
backDisk.rotation.x = Math.PI / 2;
backDisk.position.set(0, 0.62, -0.005);
group.add(backDisk);

const mirrorPane = new THREE.Mesh(new THREE.CircleGeometry(0.305, 32), glassMat);
mirrorPane.position.set(0, 0.62, 0.012);
group.add(mirrorPane);

[-0.18, 0.18].forEach(x => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 12), frameMat);
    leg.position.set(x, 0.27, 0);
    leg.rotation.z = x > 0 ? 0.12 : -0.12;
    group.add(leg);
});

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "Espejo";
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.primary === '0x0284c7' ? '0xd4af37' : pal.primary}, metalness: 0.72, roughness: 0.28 });
const backMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, roughness: 0.75 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.96, roughness: 0.04, emissive: 0x0f172a, emissiveIntensity: 0.15 });

const frameGroup = new THREE.Group();
const backing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.18, 0.03), backMat);
backing.position.set(0, 0.66, 0);
frameGroup.add(backing);

const mirrorPane = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 1.10), glassMat);
mirrorPane.position.set(0, 0.66, 0.017);
frameGroup.add(mirrorPane);

[-0.24, 0.24].forEach(x => {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.22, 0.045), frameMat);
    stile.position.set(x, 0.66, 0.005);
    frameGroup.add(stile);
});
[0.07, 1.25].forEach(y => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.045, 0.045), frameMat);
    rail.position.set(0, y, 0.005);
    frameGroup.add(rail);
});
frameGroup.rotation.x = -0.09;
group.add(frameGroup);

[-0.20, 0.20].forEach(x => {
    const standLeg = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.84, 0.038), backMat);
    standLeg.rotation.x = 0.34;
    standLeg.position.set(x, 0.39, -0.18);
    group.add(standLeg);
});

return group;`
            };
        }

        case 'fence':
            return {
                name: title || 'Valla de Madera',
                icon: '🚧',
                socket: socket || 'rightHand',
                explanation: 'Tramo de valla con postes rematados en punta, travesaños horizontales y listones verticales.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Valla";
const woodColor = ${pal.primary === '0x0284c7' ? '0x7c4a2d' : pal.primary};
const postMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.85, metalness: 0.08 });
const railMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary === '0x1e293b' ? '0x5c3a21' : pal.secondary}, roughness: 0.82 });
const capMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.55, roughness: 0.4 });

[-0.56, 0, 0.56].forEach(x => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.72, 0.075), postMat);
    post.position.set(x, 0.36, 0);
    group.add(post);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.06, 4), capMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(x, 0.75, 0);
    group.add(cap);
});

[0.24, 0.54].forEach(y => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.048, 0.036), railMat);
    rail.position.set(0, y, 0);
    group.add(rail);
});

for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.60, 0.022), postMat);
    picket.position.set(i * 0.145, 0.32, 0.022);
    group.add(picket);
}

return group;`
            };

        case 'statue':
            return {
                name: title || 'Estatua Esculpida',
                icon: '🗿',
                socket: socket || 'rightHand',
                explanation: 'Escultura de busto/estatua sobre pedestal con torso clásico, cabeza esculpida y corona ceremonial.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Estatua";
const stoneColor = ${pal.primary === '0x0284c7' ? '0xe2e8f0' : pal.primary};
const statueMat = new THREE.MeshStandardMaterial({ color: stoneColor, roughness: 0.62, metalness: 0.18 });
const baseMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, roughness: 0.75 });
const accentMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.85, roughness: 0.22 });

const base1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.44), baseMat);
base1.position.set(0, 0.04, 0);
group.add(base1);

const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), baseMat);
plinth.position.set(0, 0.22, 0);
group.add(plinth);

const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.34, 16), statueMat);
torso.position.set(0, 0.53, 0);
group.add(torso);

const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.10, 0.18), statueMat);
shoulders.position.set(0, 0.64, 0);
group.add(shoulders);

const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.09, 14), statueMat);
neck.position.set(0, 0.73, 0);
group.add(neck);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 16), statueMat);
head.scale.set(0.88, 1.12, 0.96);
head.position.set(0, 0.86, 0.01);
group.add(head);

const laurel = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.012, 8, 22), accentMat);
laurel.rotation.x = Math.PI / 2 - 0.18;
laurel.position.set(0, 0.92, 0.01);
group.add(laurel);

return group;`
            };

        case 'fireplace': {
            const noFire = sem.isNegated('fuego', 'llama', 'llamas', 'luz', 'brillo');
            return {
                name: title || (noFire ? 'Chimenea Apagada' : 'Chimenea con Fuego'),
                icon: '🔥',
                socket: socket || 'rightHand',
                explanation: noFire
                    ? 'Chimenea de piedra con repisa superior y troncos apagados.'
                    : 'Chimenea de piedra con repisa superior, hogar interior oscuro, troncos y llamas iluminadas.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Chimenea";
const stoneColor = ${pal.primary === '0x0284c7' ? '0x78716c' : pal.primary};
const stoneMat = new THREE.MeshStandardMaterial({ color: stoneColor, roughness: 0.92 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.95 });
const flameMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5, roughness: 0.25 });

const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.56), stoneMat);
hearth.position.set(0, 0.035, 0.04);
group.add(hearth);

const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.12), darkMat);
backWall.position.set(0, 0.45, -0.16);
group.add(backWall);

[-0.36, 0.36].forEach(x => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.78, 0.40), stoneMat);
    col.position.set(x, 0.44, -0.01);
    group.add(col);
});

const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.46), woodMat);
mantel.position.set(0, 0.88, 0);
group.add(mantel);

const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.32), stoneMat);
chimney.position.set(0, 1.12, -0.05);
group.add(chimney);

[-0.12, 0.12].forEach((x, idx) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.42, 10), woodMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = idx === 0 ? 0.26 : -0.26;
    log.position.set(0, 0.11, -0.02 + x * 0.15);
    group.add(log);
});
${noFire ? '' : `
[-0.08, 0, 0.08].forEach((x, i) => {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.055, i === 1 ? 0.22 : 0.16, 10), flameMat);
    fl.position.set(x, 0.21, -0.01);
    group.add(fl);
});

const fireLight = new THREE.PointLight(0xfb923c, 1.4, 3.2);
fireLight.position.set(0, 0.32, 0.12);
group.add(fireLight);`}

return group;`
            };
        }

        case 'house': {
            const wallColor = pal.primary === '0x0284c7' ? '0xf1f5f9' : pal.primary;
            const roofColor = pal.partColors?.roof || '0xb91c1c';
            const doorColor = pal.partColors?.door || '0x5c3a21';
            const noRoof = sem.isNegated('tejado', 'techo', 'techado');
            const noChimney = noRoof || sem.isNegated('chimenea');
            const noWindows = sem.isNegated('ventana', 'ventanas');
            const noDoor = sem.isNegated('puerta', 'porton');
            return {
                name: title || 'Casa',
                icon: '🏠',
                socket: socket || 'rightHand',
                explanation: `Casa residencial con zócalo, fachada${noRoof ? '' : ', tejado a dos aguas'}${noChimney ? '' : ', chimenea'}${noDoor ? '' : ', puerta'}${noWindows ? '' : ' y ventanas iluminadas'}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Casa";
const wallMat = new THREE.MeshStandardMaterial({ color: ${wallColor}, roughness: 0.82 });
const roofMat = new THREE.MeshStandardMaterial({ color: ${roofColor}, roughness: 0.72 });
const woodMat = new THREE.MeshStandardMaterial({ color: ${doorColor}, roughness: 0.78 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.85, roughness: 0.2 });

const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.96), stoneMat);
plinth.position.set(0, 0.04, 0);
group.add(plinth);

const body = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.68, 0.88), wallMat);
body.position.set(0, 0.42, 0);
group.add(body);
${noRoof ? '' : `
// Tejado a dos aguas biselado
const roofShape = new THREE.Shape();
roofShape.moveTo(-0.66, 0);
roofShape.lineTo(0.66, 0);
roofShape.lineTo(0, 0.44);
roofShape.closePath();
const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 1.00, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
roofGeo.translate(0, 0, -0.50);
const roof = new THREE.Mesh(roofGeo, roofMat);
roof.position.set(0, 0.75, 0);
group.add(roof);`}
${noChimney ? '' : `
// Chimenea lateral
const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), stoneMat);
chimney.position.set(-0.30, 1.04, -0.18);
group.add(chimney);`}
${noDoor ? '' : `
// Puerta principal
const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.03), woodMat);
door.position.set(0, 0.30, 0.445);
group.add(door);`}
${noWindows ? '' : `
// Ventanas iluminadas
[-0.34, 0.34].forEach(x => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.03), winMat);
    win.position.set(x, 0.48, 0.445);
    group.add(win);
});`}

return group;`
            };
        }

        case 'castle': {
            const isSingleTower = sem.has('torre', 'torreon') && !sem.has('castillo', 'fortaleza', 'muralla', 'alcazar');
            const stoneColor = pal.primary === '0x0284c7' ? '0x78716c' : pal.primary;
            const roofColor = pal.partColors?.roof || '0x1e3a8a';
            const doorColor = pal.partColors?.door || '0x451a03';
            const noTowers = sem.isNegated('torre', 'torres', 'torreon', 'chapitel');
            const noGate = sem.isNegated('puerta', 'porton');
            return {
                name: title || (isSingleTower ? 'Torre Medieval' : 'Castillo Medieval'),
                icon: '🏰',
                socket: socket || 'rightHand',
                explanation: isSingleTower
                    ? 'Torre de vigía medieval almenada con sillares de piedra, puerta arqueada y saeteras.'
                    : `Castillo medieval con murallas almenadas${noTowers ? '' : ', cuatro torres esquineras cubiertas'}${noGate ? '' : ' y portón de madera'}.`,
                code: isSingleTower ? `// ${title}
const group = new THREE.Group();
group.name = "TorreMedieval";
const stoneMat = new THREE.MeshStandardMaterial({ color: ${stoneColor}, roughness: 0.90, metalness: 0.05 });
const darkMat = new THREE.MeshStandardMaterial({ color: ${doorColor}, roughness: 0.82 });
const slitMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 });

const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 12), stoneMat);
base.position.set(0, 0.07, 0);
group.add(base);

const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 1.05, 12), stoneMat);
shaft.position.set(0, 0.66, 0);
group.add(shaft);

const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.12, 12), stoneMat);
crownRing.position.set(0, 1.24, 0);
group.add(crownRing);

for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), stoneMat);
    merlon.position.set(Math.cos(a) * 0.27, 1.355, Math.sin(a) * 0.27);
    merlon.rotation.y = -a + Math.PI / 2;
    group.add(merlon);
}
${noGate ? '' : `
const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.30, 0.06), darkMat);
door.position.set(0, 0.16, 0.28);
group.add(door);`}

[0.58, 0.90].forEach(y => {
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.05), slitMat);
    slit.position.set(0, y, 0.265);
    group.add(slit);
});

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "CastilloMedieval";
const stoneMat = new THREE.MeshStandardMaterial({ color: ${stoneColor}, roughness: 0.90, metalness: 0.05 });
const roofMat = new THREE.MeshStandardMaterial({ color: ${roofColor}, roughness: 0.65 });
const gateMat = new THREE.MeshStandardMaterial({ color: ${doorColor}, roughness: 0.82 });

const keep = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.56), stoneMat);
keep.position.set(0, 0.34, -0.05);
group.add(keep);
${noTowers ? '' : `
// Torres de las cuatro esquinas con chapitel cónico
[[-0.44, -0.36], [0.44, -0.36], [-0.44, 0.36], [0.44, 0.36]].forEach(([x, z]) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.92, 12), stoneMat);
    tower.position.set(x, 0.46, z);
    group.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 12), roofMat);
    spire.position.set(x, 1.08, z);
    group.add(spire);
});`}

// Murallas y almenas frontales
const frontWallL = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.48, 0.10), stoneMat);
frontWallL.position.set(-0.26, 0.24, 0.36);
group.add(frontWallL);
const frontWallR = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.48, 0.10), stoneMat);
frontWallR.position.set(0.26, 0.24, 0.36);
group.add(frontWallR);
const gateArch = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.12), stoneMat);
gateArch.position.set(0, 0.41, 0.36);
group.add(gateArch);
${noGate ? '' : `const gate = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.05), gateMat);
gate.position.set(0, 0.17, 0.36);
group.add(gate);`}

[-0.30, -0.15, 0, 0.15, 0.30].forEach(bx => {
    const merl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.10), stoneMat);
    merl.position.set(bx, 0.52, 0.36);
    group.add(merl);
});

return group;`
            };
        }

        case 'bridge': {
            const bridgeColor = pal.primary === '0x0284c7' ? '0x7c4a2d' : pal.primary;
            return {
                name: title || 'Puente',
                icon: '🌉',
                socket: socket || 'rightHand',
                explanation: 'Puente arqueado con tablero de tablones, pilares de apoyo y barandillas laterales.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Puente";
const mat = new THREE.MeshStandardMaterial({ color: ${bridgeColor}, roughness: 0.78, metalness: 0.08 });
const railMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary === '0x1e293b' ? '0x5c3a21' : pal.secondary}, roughness: 0.82 });

// Tablones curvados formando arco
for (let i = -5; i <= 5; i++) {
    const t = i / 5;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.56), mat);
    const y = 0.08 + (1 - t * t) * 0.18;
    plank.position.set(t * 0.65, y, 0);
    plank.rotation.z = -t * 0.32;
    group.add(plank);
}

// Pilares extremos de apoyo al suelo
[-0.58, 0.58].forEach(px => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.58), railMat);
    pier.position.set(px, 0.06, 0);
    group.add(pier);
});

// Postes y barandillas
[-0.25, 0.25].forEach(rz => {
    for (let i = -2; i <= 2; i++) {
        const t = i / 2;
        const postY = 0.08 + (1 - t * t) * 0.18;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.045), railMat);
        post.position.set(t * 0.58, postY + 0.13, rz);
        group.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.04, 0.05), railMat);
    bar.position.set(0, 0.42, rz);
    group.add(bar);
});

return group;`
            };
        }

        case 'well': {
            const stoneColor = pal.primary === '0x0284c7' ? '0x78716c' : pal.primary;
            return {
                name: title || 'Pozo de Piedra',
                icon: '🪣',
                socket: socket || 'rightHand',
                explanation: 'Pozo tradicional con brocal circular de mampostería, agua interior, postes y tejadillo a dos aguas.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Pozo";
const stoneMat = new THREE.MeshStandardMaterial({ color: ${stoneColor}, roughness: 0.9, metalness: 0.05 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
const roofMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.08, metalness: 0.2 });

const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.34, 18, 1, true), stoneMat);
wall.material.side = THREE.DoubleSide;
wall.position.set(0, 0.17, 0);
group.add(wall);

const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 10, 22), stoneMat);
rim.rotation.x = Math.PI / 2;
rim.position.set(0, 0.35, 0);
group.add(rim);

const water = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 18), waterMat);
water.position.set(0, 0.16, 0);
group.add(water);

[-0.36, 0.36].forEach(px => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), woodMat);
    post.position.set(px, 0.64, 0);
    group.add(post);
});

const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.74, 10), woodMat);
axle.rotation.z = Math.PI / 2;
axle.position.set(0, 0.68, 0);
group.add(axle);

const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.12, 12), woodMat);
bucket.position.set(0, 0.48, 0);
group.add(bucket);

[-1, 1].forEach(side => {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.04, 0.38), roofMat);
    slope.position.set(0, 1.06, side * 0.14);
    slope.rotation.x = side * 0.56;
    group.add(slope);
});

return group;`
            };
        }

        case 'fountain': {
            const stoneColor = pal.primary === '0x0284c7' ? '0xcbd5e1' : pal.primary;
            return {
                name: title || 'Fuente Monumental',
                icon: '⛲',
                socket: socket || 'rightHand',
                explanation: 'Fuente monumental con pilón octagonal, pedestal escalonado y surtidor de agua azul.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "FuenteAgua";
const stoneMat = new THREE.MeshStandardMaterial({ color: ${stoneColor}, roughness: 0.75, metalness: 0.08 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.82 });

const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.70, 0.22, 12), stoneMat);
basinWall.position.set(0, 0.11, 0);
group.add(basinWall);

const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.04, 16), waterMat);
pool.position.set(0, 0.21, 0);
group.add(pool);

const col = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.15, 0.56, 14), stoneMat);
col.position.set(0, 0.42, 0);
group.add(col);

const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.12, 0.12, 16), stoneMat);
upperBowl.position.set(0, 0.66, 0);
group.add(upperBowl);

const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 0.30, 12), waterMat);
jet.position.set(0, 0.84, 0);
group.add(jet);

return group;`
            };
        }

        case 'cannon': {
            const barrelColor = pal.primary === '0x0284c7' ? '0x334155' : pal.primary;
            return {
                name: title || 'Cañón',
                icon: '💣',
                socket: socket || 'rightHand',
                explanation: 'Cañón histórico sobre cureña de madera con ruedas radiales y tubo troncocónico torneado.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Canon";
const ironMat = new THREE.MeshStandardMaterial({ color: ${barrelColor}, metalness: 0.88, roughness: 0.28 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

// Cureña y ruedas
[-0.14, 0.14].forEach(x => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.52), woodMat);
    cheek.position.set(x, 0.22, -0.04);
    group.add(cheek);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 18), woodMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x * 1.35, 0.16, 0.08);
    group.add(wheel);

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 20), ironMat);
    tire.rotation.y = Math.PI / 2;
    tire.position.set(x * 1.35, 0.16, 0.08);
    group.add(tire);
});

const barrelGrp = new THREE.Group();
barrelGrp.position.set(0, 0.31, 0.06);
barrelGrp.rotation.x = -0.18;
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.105, 0.74, 20), ironMat);
barrel.rotation.x = Math.PI / 2;
barrel.position.set(0, 0, 0.08);
barrelGrp.add(barrel);
const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 10, 20), goldMat);
muzzle.position.set(0, 0, 0.45);
barrelGrp.add(muzzle);
const cascabel = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), ironMat);
cascabel.position.set(0, 0, -0.31);
barrelGrp.add(cascabel);
group.add(barrelGrp);

return group;`
            };
        }

        case 'skull': {
            const boneColor = pal.primary === '0x0284c7' ? '0xf1f5f9' : pal.primary;
            return {
                name: title || 'Calavera',
                icon: '💀',
                socket: socket || 'rightHand',
                explanation: 'Cráneo anatómico estilizado con bóveda craneal, cuencas oculares oscuras y mandíbula con dientes.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Calavera";
const boneMat = new THREE.MeshStandardMaterial({ color: ${boneColor}, roughness: 0.48, metalness: 0.08 });
const holeMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.95 });

const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 18), boneMat);
cranium.scale.set(0.95, 1.05, 1.10);
cranium.position.set(0, 0.31, -0.02);
group.add(cranium);

const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.17, 0.22), boneMat);
jaw.position.set(0, 0.095, 0.09);
group.add(jaw);

[-0.085, 0.085].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), holeMat);
    eye.scale.set(1, 0.9, 0.55);
    eye.position.set(ex, 0.27, 0.205);
    group.add(eye);
});

const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.07, 4), holeMat);
nose.position.set(0, 0.19, 0.22);
group.add(nose);

for (let t = -2; t <= 2; t++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.042, 0.024), boneMat);
    tooth.position.set(t * 0.036, 0.065, 0.205);
    group.add(tooth);
}

return group;`
            };
        }

        case 'pumpkin': {
            const orangeColor = pal.primary === '0x0284c7' ? '0xea580c' : pal.primary;
            const isGlow = sem.has('halloween', 'terror', 'encendida', 'luz', 'brillante');
            return {
                name: title || 'Calabaza',
                icon: '🎃',
                socket: socket || 'rightHand',
                explanation: isGlow
                    ? 'Calabaza de Halloween con gajos marcados, tallo verde y rostro luminoso.'
                    : 'Calabaza orgánica con gajos redondeados y tallo curvo.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Calabaza";
const skinMat = new THREE.MeshStandardMaterial({ color: ${orangeColor}, roughness: 0.62 });
const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });

for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI * 2) / 8;
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), skinMat);
    lobe.scale.set(0.75, 0.85, 0.92);
    lobe.position.set(Math.cos(ang) * 0.08, 0.16, Math.sin(ang) * 0.08);
    lobe.rotation.y = -ang;
    group.add(lobe);
}

const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.12, 10), stemMat);
stem.position.set(0, 0.34, 0);
stem.rotation.z = 0.22;
group.add(stem);
${isGlow ? `
const faceMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.8 });
[-0.085, 0.085].forEach((ex, idx) => {
    const eye = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.055, 3), faceMat);
    eye.position.set(ex, 0.21, 0.22);
    eye.rotation.z = idx === 0 ? -0.15 : 0.15;
    group.add(eye);
});
const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.03), faceMat);
mouth.position.set(0, 0.11, 0.225);
group.add(mouth);
const pLight = new THREE.PointLight(0xf59e0b, 1.4, 2.5);
pLight.position.set(0, 0.18, 0.30);
group.add(pLight);` : ''}

return group;`
            };
        }

        case 'ghost': {
            const ghostColor = pal.primary === '0x0284c7' ? '0xf8fafc' : pal.primary;
            return {
                name: title || 'Fantasma',
                icon: '👻',
                socket: socket || 'rightHand',
                explanation: 'Fantasma espectral flotante con manto ondulado translúcido y rostro hueco.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Fantasma";
const sheetMat = new THREE.MeshStandardMaterial({
    color: ${ghostColor},
    emissive: ${ghostColor},
    emissiveIntensity: 0.28,
    roughness: 0.35,
    transparent: true,
    opacity: 0.88
});
const faceMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.95 });

const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), sheetMat);
head.position.set(0, 0.64, 0);
group.add(head);

const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, 0.46, 20, 1, true), sheetMat);
body.material.side = THREE.DoubleSide;
body.position.set(0, 0.41, 0);
group.add(body);

for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.18, 10), sheetMat);
    tail.rotation.x = Math.PI;
    tail.position.set(Math.cos(a) * 0.21, 0.10, Math.sin(a) * 0.21);
    group.add(tail);
}

[-0.075, 0.075].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), faceMat);
    eye.position.set(ex, 0.65, 0.205);
    group.add(eye);
});
const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), faceMat);
mouth.scale.set(0.85, 1.35, 0.5);
mouth.position.set(0, 0.56, 0.215);
group.add(mouth);

return group;`
            };
        }

        case 'dragon': {
            const scaleColor = pal.primary === '0x0284c7' ? '0xb91c1c' : pal.primary;
            const bellyColor = pal.accent || '0xfbbf24';
            return {
                name: title || 'Dragón',
                icon: '🐉',
                socket: socket || 'rightHand',
                explanation: 'Dragón alado con torso musculoso, cuello arqueado, cabeza cornuda, alas membranosas y cola articulada.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Dragon";
const scaleMat = new THREE.MeshStandardMaterial({ color: ${scaleColor}, roughness: 0.45, metalness: 0.25, flatShading: true });
const bellyMat = new THREE.MeshStandardMaterial({ color: ${bellyColor}, roughness: 0.55 });
const hornMat = new THREE.MeshStandardMaterial({ color: 0xe7d8c1, roughness: 0.6 });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: ${pal.glow}, emissiveIntensity: 1.5 });

// Cuerpo y patas
const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), scaleMat);
torso.scale.set(0.85, 0.78, 1.45);
torso.position.set(0, 0.34, 0);
group.add(torso);

[[-0.17, 0.16], [0.17, 0.16], [-0.18, -0.18], [0.18, -0.18]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.30, 8), scaleMat);
    leg.position.set(lx, 0.15, lz);
    group.add(leg);
});

// Cuello, cabeza y cuernos
const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.36, 10), scaleMat);
neck.position.set(0, 0.56, 0.28);
neck.rotation.x = 0.45;
group.add(neck);

const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), scaleMat);
head.position.set(0, 0.72, 0.44);
group.add(head);

[-0.065, 0.065].forEach(hx => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 8), hornMat);
    horn.position.set(hx, 0.83, 0.33);
    horn.rotation.x = -0.55;
    group.add(horn);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 8), eyeMat);
    eye.position.set(hx * 1.2, 0.74, 0.51);
    group.add(eye);
});

// Alas desplegadas
[-1, 1].forEach(side => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, 0.32), bellyMat);
    wing.position.set(side * 0.40, 0.56, -0.02);
    wing.rotation.z = side * 0.38;
    wing.rotation.y = side * -0.20;
    group.add(wing);
});

// Cola
const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 8), scaleMat);
tail.rotation.x = -Math.PI / 2 - 0.15;
tail.position.set(0, 0.26, -0.52);
group.add(tail);

return group;`
            };
        }

        case 'candle': {
            const isLit = !sem.has('apagada', 'apagado', 'apagadas', 'apagados', 'extinguida', 'extinguido') && !sem.isNegated('llama', 'fuego', 'luz', 'brillo', 'encendida', 'encendido');
            const waxCol = pal.primary === '0x0284c7' ? '0xfefce8' : pal.primary;
            const flameCol = pal.partColors?.light || '0xf97316';
            return {
                name: title || (isLit ? 'Vela Encendida' : 'Vela Apagada'),
                icon: '🕯️',
                socket: socket || 'rightHand',
                explanation: isLit
                    ? 'Vela de cera con platillo candelabro de latón, gotas derretidas y llama cálida luminosa.'
                    : 'Vela de cera con platillo candelabro de latón y mecha apagada.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Vela";
const brassMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.9, roughness: 0.22 });
const waxMat = new THREE.MeshStandardMaterial({ color: ${waxCol}, roughness: 0.48 });
const wickMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

// Platillo y asa lateral del candelabro
const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.014, 22), brassMat);
saucer.position.set(0, 0.007, 0);
group.add(saucer);
const ringHandle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 16), brassMat);
ringHandle.position.set(0.072, 0.024, 0);
group.add(ringHandle);

// Cuerpo de cera con goteos y mecha
const waxBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.135, 18), waxMat);
waxBody.position.set(0, 0.08, 0);
group.add(waxBody);
const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.055, 8), waxMat);
drip.position.set(0.025, 0.115, 0.008);
group.add(drip);
const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.0025, 0.018, 6), wickMat);
wick.position.set(0, 0.155, 0);
group.add(wick);
${isLit ? `
const flameMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: ${flameCol}, emissiveIntensity: 2.1, roughness: 0.2 });
const flame = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.042, 10), flameMat);
flame.position.set(0, 0.180, 0);
group.add(flame);
const candleLight = new THREE.PointLight(${flameCol}, 1.3, 2.6);
candleLight.position.set(0, 0.20, 0);
group.add(candleLight);` : ''}

return group;`
            };
        }

        case 'palm_tree': {
            const hasIsland = sem.has('isla', 'playa', 'arena', 'atolon', 'mar', 'costa');
            const frondCol = pal.primary === '0x0284c7' ? '0x16a34a' : pal.primary;
            return {
                name: title || (hasIsland ? 'Palmera en Isla' : 'Palmera'),
                icon: '🌴',
                socket: socket || 'rightHand',
                explanation: hasIsland
                    ? 'Palmera tropical de tronco curvado, hojas arqueadas y cocos sobre una isla de arena y agua turquesa.'
                    : 'Palmera tropical con tronco segmentado curvado, copa radial de hojas largas y cocos.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Palmera";
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.88 });
const frondMat = new THREE.MeshStandardMaterial({ color: ${frondCol}, roughness: 0.62, side: THREE.DoubleSide });
const cocoMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.82 });
${hasIsland ? `
// Isla de arena y borde de agua turquesa
const waterMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.82 });
const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.92 });
const sea = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.025, 28), waterMat);
sea.position.set(0, 0.0125, 0);
group.add(sea);
const mound = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), sandMat);
mound.scale.set(1.15, 0.34, 1.08);
mound.position.set(0, 0.02, 0);
group.add(mound);` : ''}

const baseOffset = ${hasIsland ? '0.12' : '0'};
let topX = 0;
let topY = baseOffset;
// Tronco segmentado curvado
for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const rBot = 0.072 * (1 - t * 0.42);
    const rTop = 0.066 * (1 - t * 0.42);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.18, 10), trunkMat);
    const xPos = Math.sin(t * 1.1) * 0.16;
    const yPos = baseOffset + 0.105 + i * 0.155;
    seg.position.set(xPos, yPos, 0);
    seg.rotation.z = -0.22 * (1 - t * 0.5);
    group.add(seg);
    topX = xPos;
    topY = yPos + 0.08;
}

// Cocos y hojas arqueadas radialmente
for (let c = 0; c < 3; c++) {
    const ca = (c * Math.PI * 2) / 3;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), cocoMat);
    coco.position.set(topX + Math.cos(ca) * 0.055, topY - 0.04, Math.sin(ca) * 0.055);
    group.add(coco);
}

for (let f = 0; f < 8; f++) {
    const ang = (f * Math.PI * 2) / 8 + 0.2;
    const piv = new THREE.Group();
    piv.position.set(topX, topY, 0);
    piv.rotation.y = ang;
    const leaf1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.36), frondMat);
    leaf1.position.set(0, 0.04, 0.18);
    leaf1.rotation.x = 0.22;
    piv.add(leaf1);
    const leafTip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.26, 4), frondMat);
    leafTip.rotation.x = Math.PI / 2 + 0.45;
    leafTip.scale.set(1.0, 1.0, 0.22);
    leafTip.position.set(0, -0.02, 0.42);
    piv.add(leafTip);
    group.add(piv);
}

return group;`
            };
        }

        case 'traffic_light': {
            const isOff = sem.has('apagado', 'apagada', 'apagados', 'apagadas') || sem.isNegated('luz', 'luces', 'brillo');
            const activeRed = !isOff && (sem.has('rojo', 'roja', 'alto', 'pare') || (!sem.has('verde', 'amarillo', 'amarilla', 'ambar')));
            const activeAmber = !isOff && !activeRed && sem.has('amarillo', 'amarilla', 'ambar', 'precaucion');
            const activeGreen = !isOff && !activeRed && !activeAmber && sem.has('verde', 'pase', 'siga');
            const activeColorHex = activeRed ? '0xef4444' : (activeAmber ? '0xf59e0b' : (activeGreen ? '0x22c55e' : '0x000000'));
            const activeY = activeRed ? '1.38' : (activeAmber ? '1.26' : '1.14');
            return {
                name: title || 'Semáforo',
                icon: '🚦',
                socket: socket || 'rightHand',
                explanation: 'Semáforo urbano con poste metálico, caja de tres lentes con viseras protectoras e iluminación activa.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Semaforo";
const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.28 });
const boxMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.45, roughness: 0.42 });

const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 16), poleMat);
base.position.set(0, 0.04, 0);
group.add(base);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.06, 14), poleMat);
pole.position.set(0, 0.56, 0);
group.add(pole);

const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.14), boxMat);
housing.position.set(0, 1.26, 0);
group.add(housing);

const lightsSpec = [
    { y: 1.38, col: 0xef4444, on: ${activeRed} },
    { y: 1.26, col: 0xf59e0b, on: ${activeAmber} },
    { y: 1.14, col: 0x22c55e, on: ${activeGreen} }
];
lightsSpec.forEach(spec => {
    const lensMat = new THREE.MeshStandardMaterial({
        color: spec.on ? spec.col : 0x1f2937,
        emissive: spec.on ? spec.col : 0x000000,
        emissiveIntensity: spec.on ? 2.2 : 0,
        roughness: 0.15
    });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), lensMat);
    lens.scale.set(1, 1, 0.45);
    lens.position.set(0, spec.y, 0.070);
    group.add(lens);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.055, 14, 1, true, -Math.PI / 2, Math.PI), boxMat);
    visor.rotation.x = Math.PI / 2;
    visor.position.set(0, spec.y + 0.008, 0.085);
    group.add(visor);
});
${!isOff ? `
const sigLight = new THREE.PointLight(${activeColorHex}, 1.5, 2.8);
sigLight.position.set(0, ${activeY}, 0.16);
group.add(sigLight);` : ''}

return group;`
            };
        }

        case 'skeleton': {
            const boneCol = pal.primary === '0x0284c7' ? '0xf1f5f9' : pal.primary;
            return {
                name: title || 'Esqueleto',
                icon: '💀',
                socket: socket || 'rightHand',
                explanation: 'Esqueleto humano articulado de pies a cráneo con costillas curvadas, columna vertebral, pelvis y extremidades.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Esqueleto";
const boneMat = new THREE.MeshStandardMaterial({ color: ${boneCol}, roughness: 0.72, metalness: 0.05 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.95 });

// Pies, tibias y fémures
[-0.09, 0.09].forEach(x => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 0.15), boneMat);
    foot.position.set(x, 0.0175, 0.03);
    group.add(foot);
    const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.28, 10), boneMat);
    tibia.position.set(x, 0.17, 0);
    group.add(tibia);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), boneMat);
    knee.position.set(x, 0.32, 0.008);
    group.add(knee);
    const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.26, 10), boneMat);
    femur.position.set(x, 0.45, 0);
    group.add(femur);
});

// Pelvis y columna vertebral
const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.11), boneMat);
pelvis.position.set(0, 0.59, 0);
group.add(pelvis);

for (let vi = 0; vi < 6; vi++) {
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.042, 8), boneMat);
    vert.position.set(0, 0.64 + vi * 0.06, -0.02);
    group.add(vert);
}

// Caja torácica y esternón
for (let ri = 0; ri < 4; ri++) {
    const ribRadius = 0.095 - ri * 0.008;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(ribRadius, 0.011, 8, 18), boneMat);
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1.25, 0.85, 1.0);
    rib.position.set(0, 0.76 + ri * 0.048, 0.01);
    group.add(rib);
}
const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.17, 0.016), boneMat);
sternum.position.set(0, 0.84, 0.085);
group.add(sternum);

// Clavículas, brazos y manos
const clavicle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), boneMat);
clavicle.rotation.z = Math.PI / 2;
clavicle.position.set(0, 0.96, 0.01);
group.add(clavicle);

[-0.19, 0.19].forEach(ax => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), boneMat);
    shoulder.position.set(ax, 0.95, 0);
    group.add(shoulder);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.015, 0.36, 8), boneMat);
    arm.position.set(ax * 1.05, 0.75, 0);
    arm.rotation.z = ax > 0 ? -0.08 : 0.08;
    group.add(arm);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.035), boneMat);
    hand.position.set(ax * 1.12, 0.54, 0.01);
    group.add(hand);
});

// Cráneo con cuencas y mandíbula
const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), boneMat);
cranium.position.set(0, 1.12, 0);
group.add(cranium);
const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.065, 0.11), boneMat);
jaw.position.set(0, 1.03, 0.025);
group.add(jaw);
[-0.042, 0.042].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), darkMat);
    eye.position.set(ex, 1.12, 0.095);
    group.add(eye);
});
const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.032, 3), darkMat);
nose.position.set(0, 1.09, 0.105);
group.add(nose);

return group;`
            };
        }

        case 'bat': {
            const furCol = pal.primary === '0x0284c7' ? '0x1e1b24' : pal.primary;
            const wingCol = pal.secondary || '0x09090b';
            const eyeCol = pal.partColors?.eyes || pal.glow || '0xef4444';
            return {
                name: title || 'Murciélago',
                icon: '🦇',
                socket: socket || 'rightHand',
                explanation: 'Murciélago nocturnal con cuerpo peludo, orejas puntiagudas, ojos brillantes y alas membranosas desplegadas con ExtrudeGeometry.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Murcielago";
const furMat = new THREE.MeshStandardMaterial({ color: ${furCol}, roughness: 0.85 });
const wingMat = new THREE.MeshStandardMaterial({ color: ${wingCol}, roughness: 0.72, side: THREE.DoubleSide });
const eyeMat = new THREE.MeshStandardMaterial({ color: ${eyeCol}, emissive: ${eyeCol}, emissiveIntensity: 1.5 });
const toothMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

// Cuerpo y cabeza
const torso = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), furMat);
torso.scale.set(0.85, 1.25, 0.8);
torso.position.set(0, 0.24, 0);
group.add(torso);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), furMat);
head.position.set(0, 0.36, 0.02);
group.add(head);

[-0.038, 0.038].forEach(ex => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 5), furMat);
    ear.position.set(ex, 0.43, 0.01);
    ear.rotation.z = ex > 0 ? -0.22 : 0.22;
    group.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), eyeMat);
    eye.position.set(ex * 0.65, 0.37, 0.072);
    group.add(eye);
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.02, 5), toothMat);
    fang.rotation.x = Math.PI;
    fang.position.set(ex * 0.4, 0.33, 0.076);
    group.add(fang);
});

// Alas membranosas festoneadas simétricas
const wingShape = new THREE.Shape();
wingShape.moveTo(0, 0.04);
wingShape.lineTo(0.18, 0.14);
wingShape.lineTo(0.38, 0.08);
wingShape.quadraticCurveTo(0.28, -0.02, 0.22, -0.06);
wingShape.quadraticCurveTo(0.14, 0.0, 0.10, -0.06);
wingShape.quadraticCurveTo(0.04, 0.0, 0, -0.04);
wingShape.closePath();
const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.008, bevelEnabled: false });

[-1, 1].forEach(side => {
    const wing = new THREE.Mesh(wingGeo, wingMat);
    if (side < 0) wing.scale.x = -1;
    wing.position.set(side * 0.04, 0.26, -0.02);
    wing.rotation.y = side * -0.22;
    wing.rotation.z = side * 0.14;
    group.add(wing);
});

return group;`
            };
        }

        case 'cauldron': {
            const ironCol = pal.primary === '0x0284c7' ? '0x1f2937' : pal.primary;
            const brewCol = pal.partColors?.light || (sem.has('morado', 'morada', 'arcano', 'magico') ? '0xa855f7' : '0x22c55e');
            const noLiquid = sem.isNegated('liquido', 'pocion', 'brebaje', 'verde', 'burbujas') || sem.has('vacio', 'vacia');
            return {
                name: title || 'Caldero de Bruja',
                icon: '🫕',
                socket: socket || 'rightHand',
                explanation: `Caldero de hierro fundido abombado con LatheGeometry, patas cortas, asas laterales${noLiquid ? '' : ' y pócima burbujeante luminosa'}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Caldero";
const ironMat = new THREE.MeshStandardMaterial({ color: ${ironCol}, metalness: 0.72, roughness: 0.42 });
const brewMat = new THREE.MeshStandardMaterial({ color: ${brewCol}, emissive: ${brewCol}, emissiveIntensity: 1.45, roughness: 0.18 });

const potPts = [
    new THREE.Vector2(0.001, 0.045),
    new THREE.Vector2(0.110, 0.052),
    new THREE.Vector2(0.195, 0.130),
    new THREE.Vector2(0.215, 0.215),
    new THREE.Vector2(0.192, 0.305),
    new THREE.Vector2(0.155, 0.345),
    new THREE.Vector2(0.182, 0.365),
    new THREE.Vector2(0.172, 0.378),
    new THREE.Vector2(0.145, 0.352),
    new THREE.Vector2(0.140, 0.285),
    new THREE.Vector2(0.001, 0.240)
];
group.add(new THREE.Mesh(new THREE.LatheGeometry(potPts, 28), ironMat));

for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.072, 10), ironMat);
    leg.position.set(Math.cos(a) * 0.115, 0.036, Math.sin(a) * 0.115);
    leg.rotation.z = -Math.cos(a) * 0.22;
    leg.rotation.x = Math.sin(a) * 0.22;
    group.add(leg);
}

[-0.198, 0.198].forEach(sx => {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 10, 18), ironMat);
    handle.position.set(sx, 0.275, 0);
    handle.rotation.y = Math.PI / 2;
    group.add(handle);
});
${noLiquid ? '' : `
const brew = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.018, 22), brewMat);
brew.position.set(0, 0.315, 0);
group.add(brew);

[[-0.045, 0.03, 0.018], [0.055, -0.02, 0.022], [0.01, 0.055, 0.014]].forEach(([bx, bz, br]) => {
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 10), brewMat);
    bubble.position.set(bx, 0.330, bz);
    group.add(bubble);
});
const pLight = new THREE.PointLight(${brewCol}, 1.3, 2.5);
pLight.position.set(0, 0.38, 0);
group.add(pLight);`}

return group;`
            };
        }

        case 'truck': {
            const isFireTruck = sem.has('bombero', 'bomberos');
            const isAmbulance = !isFireTruck && sem.has('ambulancia', 'medico', 'emergencia');
            const cabCol = pal.primary === '0x0284c7' ? (isFireTruck ? '0xdc2626' : (isAmbulance ? '0xf8fafc' : '0x2563eb')) : pal.primary;
            const cargoCol = isFireTruck ? '0xdc2626' : (isAmbulance ? '0xf8fafc' : (pal.secondary === '0x1e293b' ? '0xe2e8f0' : pal.secondary));
            return {
                name: title || (isFireTruck ? 'Camión de Bomberos' : (isAmbulance ? 'Ambulancia' : 'Camión de Carga')),
                icon: isFireTruck ? '🚒' : (isAmbulance ? '🚑' : '🚚'),
                socket: socket || 'rightHand',
                explanation: `${isFireTruck ? 'Camión de bomberos con escalera y sirena' : (isAmbulance ? 'Ambulancia de emergencias con cruz roja y baliza' : 'Camión con cabina alta, caja de carga, faros y ruedas')}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Camion";
const cabMat = new THREE.MeshStandardMaterial({ color: ${cabCol}, metalness: 0.55, roughness: 0.28 });
const cargoMat = new THREE.MeshStandardMaterial({ color: ${cargoCol}, metalness: 0.35, roughness: 0.42 });
const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.4 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, transparent: true, opacity: 0.78 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 });

const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.62), chassisMat);
chassis.position.set(0, 0.065, -0.02);
group.add(chassis);

const cab = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.19, 0.17), cabMat);
cab.position.set(0, 0.175, 0.20);
group.add(cab);

const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.08, 0.015), glassMat);
windshield.position.set(0, 0.21, 0.284);
group.add(windshield);

const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.24, 0.42), cargoMat);
cargo.position.set(0, 0.205, -0.11);
group.add(cargo);

[[-0.125, 0.20], [0.125, 0.20], [-0.125, -0.05], [0.125, -0.05], [-0.125, -0.22], [0.125, -0.22]].forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.038, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.052, wz);
    group.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.041, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.052, wz);
    group.add(rim);
});

[-0.075, 0.075].forEach(hx => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.014), headMat);
    hl.position.set(hx, 0.105, 0.288);
    group.add(hl);
});
${isFireTruck ? `
const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.44), rimMat);
ladder.position.set(0, 0.34, -0.10);
ladder.rotation.x = 0.08;
group.add(ladder);
const siren = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.035), new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.8 }));
siren.position.set(0, 0.282, 0.21);
group.add(siren);` : ''}
${isAmbulance ? `
const crossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
[-0.128, 0.128].forEach(cx => {
    const cV = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.11, 0.034), crossMat);
    cV.position.set(cx, 0.21, -0.11);
    group.add(cV);
    const cH = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.034, 0.11), crossMat);
    cH.position.set(cx, 0.21, -0.11);
    group.add(cH);
});
const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.035), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.8 }));
beacon.position.set(0, 0.282, 0.21);
group.add(beacon);` : ''}

return group;`
            };
        }

        case 'motorcycle': {
            const isScooter = sem.has('patinete', 'monopatin', 'scooter');
            const bodyCol = pal.primary === '0x0284c7' ? (isScooter ? '0x18181b' : '0xdc2626') : pal.primary;
            return {
                name: title || (isScooter ? 'Patinete / Scooter' : 'Motocicleta'),
                icon: isScooter ? '🛴' : '🏍️',
                socket: socket || 'rightHand',
                explanation: isScooter
                    ? 'Patinete urbano con plataforma base, dos ruedas compactas, mástil vertical y manillar.'
                    : 'Motocicleta deportiva con depósito esculpido, bloque motor, horquilla delantera, escape cromado, faro y dos ruedas anchas.',
                code: isScooter ? `// ${title}
const group = new THREE.Group();
group.name = "Patinete";
const deckMat = new THREE.MeshStandardMaterial({ color: ${bodyCol}, metalness: 0.65, roughness: 0.35 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

[-0.17, 0.17].forEach(wz => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.028, 20), tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.055, wz);
    group.add(wheel);
});
const deck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.32), deckMat);
deck.position.set(0, 0.052, 0);
group.add(deck);

const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.46, 12), metalMat);
stem.position.set(0, 0.28, 0.15);
stem.rotation.x = -0.14;
group.add(stem);

const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 12), deckMat);
handlebar.rotation.z = Math.PI / 2;
handlebar.position.set(0, 0.50, 0.12);
group.add(handlebar);

return group;` : `// ${title}
const group = new THREE.Group();
group.name = "Motocicleta";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${bodyCol}, metalness: 0.68, roughness: 0.22 });
const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.32 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.14 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.5 });

[-0.19, 0.19].forEach(wz => {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 12, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.position.set(0, 0.123, wz);
    group.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 14), chromeMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(0, 0.123, wz);
    group.add(hub);
});

const engine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.16), frameMat);
engine.position.set(0, 0.16, 0);
group.add(engine);

const tank = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), bodyMat);
tank.scale.set(0.85, 0.72, 1.35);
tank.position.set(0, 0.27, 0.06);
group.add(tank);

const seat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.16), frameMat);
seat.position.set(0, 0.24, -0.09);
group.add(seat);

const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 12), chromeMat);
fork.rotation.x = -0.42;
fork.position.set(0, 0.22, 0.15);
group.add(fork);

const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.22, 10), chromeMat);
handlebar.rotation.z = Math.PI / 2;
handlebar.position.set(0, 0.32, 0.105);
group.add(handlebar);

const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.26, 12), chromeMat);
exhaust.rotation.x = Math.PI / 2;
exhaust.position.set(0.072, 0.12, -0.10);
group.add(exhaust);

const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), headMat);
headlight.position.set(0, 0.27, 0.19);
group.add(headlight);

return group;`
            };
        }

        case 'helicopter': {
            const bodyCol = pal.primary === '0x0284c7' ? '0x2563eb' : pal.primary;
            return {
                name: title || 'Helicóptero',
                icon: '🚁',
                socket: socket || 'rightHand',
                explanation: 'Helicóptero con cabina burbuja acristalada, fuselaje trasero, rotor principal de cuatro palas, rotor de cola y patines de aterrizaje.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Helicoptero";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${bodyCol}, metalness: 0.62, roughness: 0.26 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, transparent: true, opacity: 0.72 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });

const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 16), bodyMat);
cabin.scale.set(0.90, 0.92, 1.45);
cabin.position.set(0, 0.20, 0.04);
group.add(cabin);

const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), glassMat);
canopy.scale.set(0.95, 0.90, 1.15);
canopy.position.set(0, 0.22, 0.12);
group.add(canopy);

const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.42, 14), bodyMat);
boom.rotation.x = Math.PI / 2;
boom.position.set(0, 0.21, -0.28);
group.add(boom);

const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.12, 0.07), bodyMat);
tailFin.position.set(0, 0.26, -0.47);
group.add(tailFin);

const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.13, 0.018), darkMat);
tailRotor.position.set(0.02, 0.27, -0.47);
group.add(tailRotor);

const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.09, 12), darkMat);
mast.position.set(0, 0.35, 0.04);
group.add(mast);

for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.008, 0.036), darkMat);
    blade.position.set(0, 0.39, 0.04);
    blade.rotation.y = (i * Math.PI) / 2;
    group.add(blade);
}

[-0.10, 0.10].forEach(sx => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.44, 10), darkMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.010, 0.03);
    group.add(skid);
    [-0.08, 0.12].forEach(sz => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.10, 8), darkMat);
        strut.position.set(sx * 0.85, 0.06, sz);
        strut.rotation.z = sx > 0 ? 0.25 : -0.25;
        group.add(strut);
    });
});

return group;`
            };
        }

        case 'ring': {
            const bandCol = pal.primary === '0x0284c7' ? (pal.accent || '0xd4af37') : pal.primary;
            const gemCol = pal.partColors?.gem || pal.glow || '0x38bdf8';
            return {
                name: title || 'Anillo',
                icon: '💍',
                socket: socket || 'rightHand',
                explanation: 'Anillo joya con aro metálico pulido, engaste corona y gema facetada brillante.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Anillo";
const bandMat = new THREE.MeshStandardMaterial({ color: ${bandCol}, metalness: 0.95, roughness: 0.14 });
const gemMat = new THREE.MeshStandardMaterial({ color: ${gemCol}, emissive: ${gemCol}, emissiveIntensity: 0.85, roughness: 0.08, metalness: 0.15 });

const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 16, 36), bandMat);
band.position.set(0, 0.103, 0);
group.add(band);

const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.022, 0.032, 6), bandMat);
bezel.position.set(0, 0.205, 0);
group.add(bezel);

// 4 garras de engaste alrededor de la gema
[0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(ang => {
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.038, 6), bandMat);
    prong.position.set(Math.cos(ang) * 0.028, 0.222, Math.sin(ang) * 0.028);
    prong.rotation.z = -Math.cos(ang) * 0.18;
    prong.rotation.x = Math.sin(ang) * 0.18;
    group.add(prong);
});

// Engastes laterales sobre los hombros del aro
[-0.044, 0.044].forEach(sx => {
    const sideGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), gemMat);
    sideGem.position.set(sx, 0.194, 0);
    group.add(sideGem);
});

const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), gemMat);
gem.scale.set(1.0, 0.85, 1.0);
gem.position.set(0, 0.232, 0);
group.add(gem);

return group;`
            };
        }

        case 'lighthouse': {
            const mainCol = pal.primary === '0x0284c7' ? '0xf8fafc' : pal.primary;
            const stripeCol = pal.secondary === '0x1e293b' ? '0xdc2626' : pal.secondary;
            const beamCol = pal.partColors?.light || '0xfef08a';
            const noLight = sem.isNegated('luz', 'foco', 'brillo', 'linterna');
            return {
                name: title || 'Faro Marítimo',
                icon: '🗼',
                socket: socket || 'rightHand',
                explanation: 'Faro costero sobre base rocosa con torre cónica a franjas, galería circular y linterna superior luminosa.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Faro";
const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92, flatShading: true });
const whiteMat = new THREE.MeshStandardMaterial({ color: ${mainCol}, roughness: 0.65 });
const bandMat = new THREE.MeshStandardMaterial({ color: ${stripeCol}, roughness: 0.60 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
const glowMat = new THREE.MeshStandardMaterial({ color: ${noLight ? '0x94a3b8' : beamCol}, emissive: ${noLight ? '0x000000' : beamCol}, emissiveIntensity: ${noLight ? 0 : 1.8} });

const rockBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 10), rockMat);
rockBase.position.set(0, 0.07, 0);
group.add(rockBase);

const segSpecs = [
    { y: 0.26, rB: 0.22, rT: 0.195, h: 0.24, mat: 'white' },
    { y: 0.50, rB: 0.195, rT: 0.17, h: 0.24, mat: 'band' },
    { y: 0.74, rB: 0.17, rT: 0.145, h: 0.24, mat: 'white' },
    { y: 0.98, rB: 0.145, rT: 0.125, h: 0.24, mat: 'band' }
];
segSpecs.forEach(s => {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(s.rT, s.rB, s.h, 20), s.mat === 'white' ? whiteMat : bandMat);
    seg.position.set(0, s.y, 0);
    group.add(seg);
});

const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.145, 0.05, 20), darkMat);
gallery.position.set(0, 1.125, 0);
group.add(gallery);

const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.14, 16), glowMat);
lantern.position.set(0, 1.22, 0);
group.add(lantern);

const dome = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.13, 16), bandMat);
dome.position.set(0, 1.355, 0);
group.add(dome);
${noLight ? '' : `
const beacon = new THREE.PointLight(${beamCol}, 2.2, 6.0);
beacon.position.set(0, 1.22, 0);
group.add(beacon);`}

return group;`
            };
        }

        case 'tent': {
            const clothCol = pal.primary === '0x0284c7' ? '0xd97706' : pal.primary;
            const trimCol = pal.accent || '0x16a34a';
            return {
                name: title || 'Tienda de Campaña',
                icon: '⛺',
                socket: socket || 'rightHand',
                explanation: 'Tienda de campaña a dos aguas con lona base, entrada triangular oscura, mástil y estacas.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "TiendaCampana";
const clothMat = new THREE.MeshStandardMaterial({ color: ${clothCol}, roughness: 0.85, side: THREE.DoubleSide });
const trimMat = new THREE.MeshStandardMaterial({ color: ${trimCol}, roughness: 0.82 });
const groundMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.95 });
const poleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });

const matFloor = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.025, 1.06), groundMat);
matFloor.position.set(0, 0.0125, 0);
group.add(matFloor);

const tentShape = new THREE.Shape();
tentShape.moveTo(-0.44, 0);
tentShape.lineTo(0.44, 0);
tentShape.lineTo(0, 0.64);
tentShape.closePath();
const tentGeo = new THREE.ExtrudeGeometry(tentShape, { depth: 0.98, bevelEnabled: false });
tentGeo.translate(0, 0, -0.49);
const canopy = new THREE.Mesh(tentGeo, clothMat);
canopy.position.set(0, 0.02, 0);
group.add(canopy);

const doorOpening = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 3), darkMat);
doorOpening.scale.set(1.0, 1.0, 0.14);
doorOpening.position.set(0, 0.23, 0.495);
group.add(doorOpening);

const ridgePole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.08, 10), poleMat);
ridgePole.rotation.x = Math.PI / 2;
ridgePole.position.set(0, 0.66, 0);
group.add(ridgePole);

const banner = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.06), trimMat);
banner.position.set(0, 0.05, 0);
group.add(banner);

return group;`
            };
        }

        case 'windmill': {
            const wallCol = pal.primary === '0x0284c7' ? '0xe7d8c1' : pal.primary;
            const roofCol = pal.partColors?.roof || '0x991b1b';
            return {
                name: title || 'Molino de Viento',
                icon: '🌬️',
                socket: socket || 'rightHand',
                explanation: 'Molino de viento tradicional con torre troncocónica, tejado cónico, puerta de madera y rotor de cuatro aspas en celosía.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "MolinoViento";
const wallMat = new THREE.MeshStandardMaterial({ color: ${wallCol}, roughness: 0.88 });
const roofMat = new THREE.MeshStandardMaterial({ color: ${roofCol}, roughness: 0.72 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.80 });
const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });

const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.10, 16), woodMat);
plinth.position.set(0, 0.05, 0);
group.add(plinth);

const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.30, 0.96, 16), wallMat);
tower.position.set(0, 0.56, 0);
group.add(tower);

const roof = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.34, 16), roofMat);
roof.position.set(0, 1.21, 0);
group.add(roof);

const door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.04), woodMat);
door.position.set(0, 0.22, 0.28);
group.add(door);

const rotorHub = new THREE.Group();
rotorHub.position.set(0, 0.98, 0.25);
const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 12), woodMat);
axle.rotation.x = Math.PI / 2;
rotorHub.add(axle);

for (let i = 0; i < 4; i++) {
    const armGrp = new THREE.Group();
    armGrp.rotation.z = (i * Math.PI) / 2 + 0.35;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.54, 0.022), woodMat);
    spar.position.set(0, 0.27, 0.02);
    armGrp.add(spar);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.40, 0.008), sailMat);
    sail.position.set(0.06, 0.32, 0.025);
    sail.rotation.y = 0.18;
    armGrp.add(sail);
    rotorHub.add(armGrp);
}
group.add(rotorHub);

return group;`
            };
        }

        case 'anvil': {
            const ironCol = pal.primary === '0x0284c7' ? '0x334155' : pal.primary;
            return {
                name: title || 'Yunque de Herrero',
                icon: '⚒️',
                socket: socket || 'rightHand',
                explanation: 'Yunque de hierro forjado con pedestal escalonado, cintura estrecha, tabla plana de trabajo y cuerno cónico.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Yunque";
const ironMat = new THREE.MeshStandardMaterial({ color: ${ironCol}, metalness: 0.86, roughness: 0.34 });

const base1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.26), ironMat);
base1.position.set(0, 0.035, 0);
group.add(base1);

const waist = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.16), ironMat);
waist.position.set(-0.02, 0.15, 0);
group.add(waist);

const face = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.20), ironMat);
face.position.set(-0.04, 0.285, 0);
group.add(face);

const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 16), ironMat);
horn.rotation.z = -Math.PI / 2;
horn.position.set(0.28, 0.285, 0);
group.add(horn);

const heel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.18), ironMat);
heel.position.set(-0.27, 0.305, 0);
group.add(heel);

return group;`
            };
        }

        case 'volcano': {
            const rockCol = pal.primary === '0x0284c7' ? '0x44403c' : pal.primary;
            const lavaCol = pal.partColors?.light || '0xf97316';
            const noLava = sem.isNegated('lava', 'magma', 'fuego', 'erupcion', 'luz') || sem.has('inactivo', 'apagado');
            return {
                name: title || 'Volcán',
                icon: '🌋',
                socket: socket || 'rightHand',
                explanation: `Volcán rocoso truncado con borde irregular${noLava ? ' inactivo' : ', cráter de magma brillante, coladas de lava y humo volcánico'}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "Volcan";
const rockMat = new THREE.MeshStandardMaterial({ color: ${rockCol}, roughness: 0.94, flatShading: true });
const lavaMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: ${lavaCol}, emissiveIntensity: 1.9, roughness: 0.2 });

const baseCone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.68, 0.72, 12), rockMat);
baseCone.position.set(0, 0.36, 0);
group.add(baseCone);

for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const ridge = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), rockMat);
    ridge.scale.set(1.2, 0.65, 1.0);
    ridge.position.set(Math.cos(a) * 0.42, 0.12, Math.sin(a) * 0.42);
    group.add(ridge);
}

const craterRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 8, 14), rockMat);
craterRim.rotation.x = Math.PI / 2;
craterRim.position.set(0, 0.72, 0);
group.add(craterRim);
${noLava ? '' : `
const magma = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.03, 14), lavaMat);
magma.position.set(0, 0.70, 0);
group.add(magma);

[-0.26, 0.22].forEach((lx, idx) => {
    const flow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.06), lavaMat);
    flow.position.set(lx, 0.42, idx === 0 ? 0.22 : -0.18);
    flow.rotation.z = lx > 0 ? 0.52 : -0.52;
    group.add(flow);
});

const vLight = new THREE.PointLight(${lavaCol}, 2.2, 4.5);
vLight.position.set(0, 0.85, 0);
group.add(vLight);`}

return group;`
            };
        }

        case 'telescope': {
            const brassCol = pal.primary === '0x0284c7' ? '0xd4af37' : pal.primary;
            return {
                name: title || 'Telescopio Astronómico',
                icon: '🔭',
                socket: socket || 'rightHand',
                explanation: 'Telescopio refractor con tubo óptico escalonado de latón, lente frontal azulada y trípode robusto.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Telescopio";
const tubeMat = new THREE.MeshStandardMaterial({ color: ${brassCol}, metalness: 0.88, roughness: 0.20 });
const tripodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });
const lensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, metalness: 0.3, roughness: 0.06 });

for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.62, 10), tripodMat);
    leg.position.set(Math.cos(a) * 0.14, 0.29, Math.sin(a) * 0.14);
    leg.rotation.z = Math.cos(a) * 0.42;
    leg.rotation.x = -Math.sin(a) * 0.42;
    group.add(leg);
}

const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.08, 14), darkMat);
mount.position.set(0, 0.56, 0);
group.add(mount);

const scopeGrp = new THREE.Group();
scopeGrp.position.set(0, 0.63, 0);
scopeGrp.rotation.x = -0.35;

const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.040, 0.48, 20), tubeMat);
mainTube.rotation.x = Math.PI / 2;
scopeGrp.add(mainTube);

const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.12, 20), darkMat);
hood.rotation.x = Math.PI / 2;
hood.position.set(0, 0, 0.28);
scopeGrp.add(hood);

const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.01, 20), lensMat);
lens.rotation.x = Math.PI / 2;
lens.position.set(0, 0, 0.33);
scopeGrp.add(lens);

const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.10, 14), darkMat);
eyepiece.rotation.x = Math.PI / 2;
eyepiece.position.set(0, 0, -0.28);
scopeGrp.add(eyepiece);

group.add(scopeGrp);

return group;`
            };
        }

        case 'spider': {
            const bodyCol = pal.primary === '0x0284c7' ? '0x18181b' : pal.primary;
            const eyeCol = pal.partColors?.eyes || '0xef4444';
            return {
                name: title || 'Araña',
                icon: '🕷️',
                socket: socket || 'rightHand',
                explanation: 'Arácnido articulado con cefalotórax, abdomen bulboso, múltiples ojos brillantes y ocho patas en doble segmento apoyadas en el suelo.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Arana";
const bodyMat = new THREE.MeshStandardMaterial({ color: ${bodyCol}, roughness: 0.72, metalness: 0.12 });
const legMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary || '0x27272a'}, roughness: 0.65 });
const eyeMat = new THREE.MeshStandardMaterial({ color: ${eyeCol}, emissive: ${eyeCol}, emissiveIntensity: 1.5 });

const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), bodyMat);
abdomen.scale.set(0.95, 0.85, 1.25);
abdomen.position.set(0, 0.16, -0.14);
group.add(abdomen);

const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), bodyMat);
thorax.scale.set(1.0, 0.82, 1.1);
thorax.position.set(0, 0.14, 0.07);
group.add(thorax);

[-0.032, -0.012, 0.012, 0.032].forEach((ex, i) => {
    const r = (i === 1 || i === 2) ? 0.015 : 0.010;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), eyeMat);
    eye.position.set(ex, 0.165, 0.155);
    group.add(eye);
});

[-0.07, -0.02, 0.03, 0.08].forEach((zOff, idx) => {
    [-1, 1].forEach(side => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.065, 0.13, 0.05 + zOff);
        legPivot.rotation.y = side * (idx - 1.5) * -0.26;
        const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.010, 0.18, 8), legMat);
        femur.position.set(side * 0.07, 0.045, 0);
        femur.rotation.z = side * -1.05;
        legPivot.add(femur);
        const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.006, 0.21, 8), legMat);
        tibia.position.set(side * 0.175, -0.025, 0);
        tibia.rotation.z = side * 0.35;
        legPivot.add(tibia);
        group.add(legPivot);
    });
});

return group;`
            };
        }

        case 'snake': {
            const scaleCol = pal.primary === '0x0284c7' ? '0x16a34a' : pal.primary;
            const bellyCol = pal.accent || '0xa3e635';
            const isCobra = sem.has('cobra', 'capucha');
            return {
                name: title || (isCobra ? 'Cobra' : 'Serpiente'),
                icon: '🐍',
                socket: socket || 'rightHand',
                explanation: 'Serpiente sinuosa moldeada con TubeGeometry curvado, cabeza esculpida, ojos brillantes y lengua bífida roja.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Serpiente";
const scaleMat = new THREE.MeshStandardMaterial({ color: ${scaleCol}, roughness: 0.42, metalness: 0.18 });
const bellyMat = new THREE.MeshStandardMaterial({ color: ${bellyCol}, roughness: 0.55 });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.4 });
const tongueMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });

const snakeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.035, -0.32),
    new THREE.Vector3(0.16, 0.035, -0.18),
    new THREE.Vector3(-0.14, 0.035, 0.02),
    new THREE.Vector3(0.10, 0.055, 0.18),
    new THREE.Vector3(0.02, 0.22, 0.26),
    new THREE.Vector3(0, 0.34, 0.28)
]);
const body = new THREE.Mesh(new THREE.TubeGeometry(snakeCurve, 44, 0.036, 12, false), scaleMat);
group.add(body);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), scaleMat);
head.scale.set(0.95, 0.68, 1.35);
head.position.set(0, 0.35, 0.32);
group.add(head);
${isCobra ? `
const hood = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), bellyMat);
hood.scale.set(1.25, 1.45, 0.22);
hood.position.set(0, 0.28, 0.27);
group.add(hood);` : ''}

[-0.032, 0.032].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), eyeMat);
    eye.position.set(ex, 0.37, 0.355);
    group.add(eye);
});

const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.004, 0.08), tongueMat);
tongue.position.set(0, 0.335, 0.41);
group.add(tongue);

return group;`
            };
        }

        case 'knight': {
            const steelCol = pal.primary === '0x0284c7' ? '0x94a3b8' : pal.primary;
            const crestCol = pal.accent || '0xdc2626';
            const capeCol = pal.secondary === '0x1e293b' ? '0x991b1b' : pal.secondary;
            const noHelm = sem.isNegated('yelmo', 'casco', 'visera');
            const noPlume = noHelm || sem.isNegated('penacho', 'pluma', 'plumas');
            return {
                name: title || 'Caballero Medieval',
                icon: '🛡️',
                socket: socket || 'rightHand',
                explanation: `Caballero medieval con armadura completa de acero, coraza grabada, capa${noHelm ? '' : ', yelmo con visor'}${noPlume ? '' : ' y penacho'}`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "CaballeroMedieval";
const steelMat = new THREE.MeshStandardMaterial({ color: ${steelCol}, metalness: 0.88, roughness: 0.22 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.92, roughness: 0.18 });
const clothMat = new THREE.MeshStandardMaterial({ color: ${capeCol}, roughness: 0.85, side: THREE.DoubleSide });
const plumeMat = new THREE.MeshStandardMaterial({ color: ${crestCol}, roughness: 0.72 });
const slitMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 });

[-0.095, 0.095].forEach(lx => {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.055, 0.16), steelMat);
    boot.position.set(lx, 0.0275, 0.02);
    group.add(boot);
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.40, 12), steelMat);
    greave.position.set(lx, 0.255, 0);
    group.add(greave);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), trimMat);
    knee.position.set(lx, 0.29, 0.025);
    group.add(knee);
});

const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.34, 0.19), steelMat);
cuirass.position.set(0, 0.64, 0);
group.add(cuirass);

const belt = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.045, 0.20), trimMat);
belt.position.set(0, 0.50, 0);
group.add(belt);

const cape = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.015), clothMat);
cape.position.set(0, 0.52, -0.115);
cape.rotation.x = 0.08;
group.add(cape);

[-0.20, 0.20].forEach(ax => {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), steelMat);
    pauldron.position.set(ax, 0.78, 0);
    group.add(pauldron);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.30, 10), steelMat);
    arm.position.set(ax * 1.06, 0.61, 0.01);
    arm.rotation.z = ax > 0 ? -0.12 : 0.12;
    group.add(arm);
});

const head = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.102, 0.20, 16), steelMat);
head.position.set(0, 0.93, 0);
group.add(head);
${noHelm ? '' : `
const visor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.03), slitMat);
visor.position.set(0, 0.94, 0.092);
group.add(visor);`}
${noPlume ? '' : `
const plume = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.17), plumeMat);
plume.position.set(0, 1.06, -0.02);
group.add(plume);`}

return group;`
            };
        }

        case 'noticeboard': {
            const frameCol = pal.primary === '0x0284c7' ? '0x6b3a1e' : pal.primary;
            const isCork = sem.has('corcho', 'tablon', 'anuncio', 'anuncios', 'cartelera') || !sem.has('pizarra');
            const isWhiteboard = sem.has('pizarra') && sem.has('blanca', 'rotulador') && !sem.has('corcho');
            const boardCol = isCork ? '0xc68b54' : (isWhiteboard ? '0xf8fafc' : '0x1e4620');
            const hasPapers = !sem.isNegated('papel', 'papeles', 'nota', 'notas', 'anuncio', 'anuncios', 'cartel', 'hoja', 'hojas');
            const hasPins = hasPapers && !sem.isNegated('chincheta', 'chinchetas', 'pin', 'pines', 'alfiler');
            return {
                name: title || (isCork ? 'Tablón de Anuncios de Corcho' : (isWhiteboard ? 'Pizarra Blanca' : 'Pizarra')),
                icon: '📌',
                socket: socket || 'rightHand',
                explanation: `${isCork ? 'Tablón de anuncios de corcho' : (isWhiteboard ? 'Pizarra blanca' : 'Pizarra de aula')} con marco de madera biselado${hasPapers ? ', papeles y notas colgadas' : ''}${hasPins ? ' con chinchetas de colores' : ''}.`,
                code: `// ${title}
const group = new THREE.Group();
group.name = "TablonDeAnuncios";
const frameMat = new THREE.MeshStandardMaterial({ color: ${frameCol}, roughness: 0.72, metalness: 0.05 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.80 });
const boardMat = new THREE.MeshStandardMaterial({ color: ${boardCol}, roughness: ${isWhiteboard ? '0.25' : '0.93'}, metalness: 0.02 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 });

// Marco de madera apoyado en y >= 0 (ancho 0.86m, alto 0.62m)
const boardW = 0.86;
const boardH = 0.62;
const cy = boardH * 0.5;
const frameT = 0.042;
const frameD = 0.044;

const topBar = new THREE.Mesh(new THREE.BoxGeometry(boardW, frameT, frameD), frameMat);
topBar.position.set(0, boardH - frameT * 0.5, 0);
group.add(topBar);
const botBar = new THREE.Mesh(new THREE.BoxGeometry(boardW, frameT, frameD), frameMat);
botBar.position.set(0, frameT * 0.5, 0);
group.add(botBar);
[-boardW * 0.5 + frameT * 0.5, boardW * 0.5 - frameT * 0.5].forEach(fx => {
    const sideBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, boardH - frameT * 2, frameD), frameMat);
    sideBar.position.set(fx, cy, 0);
    group.add(sideBar);
});

// Repisa inferior integrada para tizas / notas
const lip = new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.72, 0.016, 0.048), trimMat);
lip.position.set(0, 0.026, 0.028);
group.add(lip);

// Superficie interior de corcho / pizarra
const panel = new THREE.Mesh(new THREE.BoxGeometry(boardW - frameT * 1.9, boardH - frameT * 1.9, 0.020), boardMat);
panel.position.set(0, cy, 0);
group.add(panel);
${hasPapers ? `
// Papeles, folletos y notas fijados sobre el corcho
const inkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
const notesSpec = [
    { x: -0.25, y: cy + 0.12, w: 0.15, h: 0.18, rot: -0.06, col: 0xf8fafc, pinCol: 0xef4444, z: 0.014 },
    { x: -0.02, y: cy + 0.10, w: 0.17, h: 0.21, rot: 0.04, col: 0xfef9c3, pinCol: 0x3b82f6, z: 0.016 },
    { x: 0.23, y: cy + 0.13, w: 0.14, h: 0.15, rot: -0.08, col: 0xfde047, pinCol: 0x10b981, z: 0.015 },
    { x: -0.22, y: cy - 0.11, w: 0.16, h: 0.14, rot: 0.07, col: 0xe0f2fe, pinCol: 0xf59e0b, z: 0.015 },
    { x: 0.04, y: cy - 0.12, w: 0.15, h: 0.14, rot: -0.04, col: 0xffe4e6, pinCol: 0xef4444, z: 0.017 },
    { x: 0.24, y: cy - 0.09, w: 0.16, h: 0.19, rot: 0.05, col: 0xf8fafc, pinCol: 0x8b5cf6, z: 0.014 }
];
notesSpec.forEach((n, idx) => {
    const paperGroup = new THREE.Group();
    paperGroup.position.set(n.x, n.y, n.z);
    paperGroup.rotation.z = n.rot;
    const pMat = new THREE.MeshStandardMaterial({ color: n.col, roughness: 0.78 });
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(n.w, n.h, 0.004), pMat);
    paperGroup.add(sheet);
    for (let ln = 0; ln < 3; ln++) {
        const lw = n.w * (ln === 2 ? 0.52 : 0.72);
        const lineMesh = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.009, 0.002), inkMat);
        lineMesh.position.set(-(n.w * 0.72 - lw) * 0.5, n.h * 0.18 - ln * 0.032, 0.003);
        paperGroup.add(lineMesh);
    }
    ${hasPins ? `
    const pinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.012, 6), metalMat);
    pinShaft.rotation.x = Math.PI * 0.5;
    pinShaft.position.set(0, n.h * 0.38, 0.008);
    paperGroup.add(pinShaft);
    const pinHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.011, 10, 8),
        new THREE.MeshStandardMaterial({ color: n.pinCol, roughness: 0.35 })
    );
    pinHead.position.set(0, n.h * 0.38, 0.016);
    paperGroup.add(pinHead);` : ''}
    group.add(paperGroup);
});` : ''}

return group;`
            };
        }

        case 'easel': {
            const woodCol = pal.primary === '0x0284c7' ? '0x7c4a2d' : pal.primary;
            return {
                name: title || 'Caballete de Madera',
                icon: '🖼️',
                socket: socket || 'rightHand',
                explanation: 'Caballete trípode de madera con patas inclinadas en A, pata trasera articulada, soporte superior y repisa frontal.',
                code: `// ${title}
const group = new THREE.Group();
group.name = "Caballete";
const woodMat = new THREE.MeshStandardMaterial({ color: ${woodCol}, roughness: 0.76, metalness: 0.04 });
const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.82 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.30 });

const addBeam = (p1, p2, w, d, mat) => {
    const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
    const dir = new THREE.Vector3().subVectors(v2, v1);
    const len = dir.length();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), mat);
    beam.position.copy(v1).add(v2).multiplyScalar(0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(beam);
};

// Tacos de apoyo en el suelo (minY = 0)
[[-0.27, 0.165], [0.27, 0.165], [0, -0.35]].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.056), darkWoodMat);
    foot.position.set(fx, 0.011, fz);
    group.add(foot);
});

// Dos patas frontales en A y pata trasera inclinada
addBeam([-0.27, 0.018, 0.165], [-0.055, 1.12, -0.022], 0.038, 0.036, woodMat);
addBeam([0.27, 0.018, 0.165], [0.055, 1.12, -0.022], 0.038, 0.036, woodMat);
addBeam([0, 0.018, -0.35], [0, 1.07, -0.045], 0.036, 0.034, woodMat);

// Travesaño superior, refuerzo medio y tirante trasero
const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.048, 0.052), darkWoodMat);
topBar.position.set(0, 1.09, -0.015);
group.add(topBar);
const midBrace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.036, 0.034), woodMat);
midBrace.position.set(0, 0.40, 0.095);
midBrace.rotation.x = -0.16;
group.add(midBrace);
addBeam([0, 0.39, 0.085], [0, 0.34, -0.23], 0.024, 0.024, darkWoodMat);

// Repisa frontal con labio para apoyar el tablón o lienzo
const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.036, 0.095), woodMat);
shelf.position.set(0, 0.42, 0.125);
shelf.rotation.x = -0.16;
group.add(shelf);
const shelfLip = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.042, 0.018), darkWoodMat);
shelfLip.position.set(0, 0.436, 0.168);
shelfLip.rotation.x = -0.16;
group.add(shelfLip);

// Bisagra metálica superior
const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 10), metalMat);
hinge.rotation.z = Math.PI * 0.5;
hinge.position.set(0, 1.06, -0.035);
group.add(hinge);

return group;`
            };
        }

        default:
            return null;
    }
}

/**
 * COMPOSITOR PARAMÉTRICO INTELIGENTE POR ATRIBUTOS FÍSICOS
 * Cuando ningún arquetipo exacto coincide ni tras la búsqueda online,
 * ensambla un modelo compuesto coherente con las pistas semánticas y físicas
 * extraídas del prompt y de Wikidata/Wikipedia/FreeDict/Wiktionary.
 */
export function buildAttributeComposedModel(sem, pal, socket, onlineResolution) {
    const title = capitalizeTitle(truncateTitleClean(sem.original, 48));
    const traits = onlineResolution?.traits || {};
    const hasScreen = traits.hasScreen || sem.has('pantalla', 'display', 'visor', 'digital', 'electronico', 'panel');
    const hasWheels = traits.hasWheels || sem.has('rueda', 'ruedas', 'vehiculo', 'movil', 'carro');
    const hasHandle = traits.hasHandle || sem.has('mango', 'asa', 'empunadura', 'agarradera');
    const hasBlade = traits.hasBlade || traits.isWeapon || sem.has('hoja', 'filo', 'arma', 'corte');
    const isContainer = traits.isContainer || sem.has('caja', 'contenedor', 'recipiente', 'envase', 'bolsa');
    const isFurniture = traits.isFurniture || sem.has('mueble', 'patas', 'soporte', 'estante');
    const isBotanical = traits.isBotanical || sem.has('planta', 'hoja', 'flor', 'organico', 'arbol');
    const isLight = traits.isLight || sem.has('luz', 'brillante', 'luminoso', 'faro', 'foco', 'neon');
    const isRound = traits.isRound || sem.has('esfera', 'redondo', 'bola', 'disco', 'anillo', 'circular');
    const isFlat = traits.isFlat || sem.has('plano', 'alfombra', 'manta', 'lona', 'tablero', 'placa', 'tapete', 'suelo', 'pista');
    const isPillar = sem.has('columna', 'pilar', 'pedestal', 'torre', 'poste', 'obelisco', 'monolito', 'totem', 'altar');
    const isArch = sem.has('arco', 'portal', 'marco', 'ventana', 'cuadro', 'verja', 'puerta');
    const isElongated = traits.isElongated || traits.isTool || sem.has('barra', 'tubo', 'vara', 'largo', 'herramienta');

    // Elegir perfil estructural según los rasgos detectados
    let profile = 'generic_artifact';
    if (hasWheels) profile = 'wheeled_device';
    else if (hasBlade || (isElongated && hasHandle)) profile = 'handled_tool';
    else if (hasScreen || traits.isElectronic) profile = 'electronic_device';
    else if (isContainer) profile = 'container_vessel';
    else if (isFurniture) profile = 'legged_furniture';
    else if (isBotanical) profile = 'botanical_form';
    else if (isFlat) profile = 'flat_mat';
    else if (isPillar) profile = 'column_pillar';
    else if (isArch) profile = 'arch_frame';
    else if (isRound) profile = 'spherical_orb';
    else if (isElongated) profile = 'elongated_instrument';

    const descMap = {
        wheeled_device: 'Chasis estructural con ejes, ruedas y detalle superior.',
        handled_tool: 'Utensilio con empuñadura ergonómica, cuello metálico y cabezal funcional.',
        electronic_device: 'Dispositivo electrónico con carcasa biselada, pantalla emisiva y controles.',
        container_vessel: 'Recipiente modular con base, cuerpo cilíndrico, aro superior y asa.',
        legged_furniture: 'Estructura de apoyo con tablero superior, refuerzos y cuatro patas.',
        botanical_form: 'Forma orgánica con base natural, tallo y corona vegetal.',
        flat_mat: 'Superficie horizontal extendida con marco perimetral y relieves.',
        column_pillar: 'Columna/pedestal escalonado con base firme y remate superior.',
        arch_frame: 'Estructura de marco/arco con pilares laterales y dintel superior.',
        spherical_orb: 'Cuerpo esférico compuesto con aros orbitales y núcleo.',
        elongated_instrument: 'Instrumento cilíndrico articulado con anillos de ajuste.',
        generic_artifact: 'Ensamblaje modular multipieza adaptado al prompt y paleta detectada.'
    };

    let codeBody = '';

    if (profile === 'wheeled_device') {
        codeBody = `
const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.36), mainMat);
chassis.position.set(0, 0.07, 0);
group.add(chassis);
const topDeck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.20), frameMat);
topDeck.position.set(0, 0.135, -0.02);
group.add(topDeck);
[[-0.12, 0.11], [0.12, 0.11], [-0.12, -0.11], [0.12, -0.11]].forEach(([x, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 18), darkMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.042, z);
    group.add(w);
});`;
    } else if (profile === 'handled_tool') {
        codeBody = `
const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.20, 16), darkMat);
grip.position.set(0, -0.02, 0);
group.add(grip);
const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.04, 16), frameMat);
collar.position.set(0, 0.10, 0);
group.add(collar);
const head = new THREE.Mesh(new THREE.BoxGeometry(${hasBlade ? '0.03, 0.32, 0.09' : '0.14, 0.09, 0.07'}), mainMat);
head.position.set(0, ${hasBlade ? '0.28' : '0.17'}, 0);
group.add(head);`;
    } else if (profile === 'electronic_device') {
        codeBody = `
const casing = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.15, 0.045), frameMat);
casing.position.set(0, 0.08, 0);
group.add(casing);
const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.10), coreMat);
screen.position.set(0, 0.09, 0.024);
group.add(screen);
[-0.05, 0, 0.05].forEach(x => {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 12), mainMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(x, 0.025, 0.024);
    group.add(btn);
});`;
    } else if (profile === 'container_vessel') {
        codeBody = `
const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.19, 24), mainMat);
body.position.set(0, 0.095, 0);
group.add(body);
const rim = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.009, 10, 24), frameMat);
rim.rotation.x = Math.PI / 2;
rim.position.set(0, 0.19, 0);
group.add(rim);
const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.03, 20), frameMat);
cap.position.set(0, 0.205, 0);
group.add(cap);`;
    } else if (profile === 'legged_furniture') {
        codeBody = `
const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.30), mainMat);
top.position.set(0, 0.28, 0);
group.add(top);
[[-0.19, -0.11], [0.19, -0.11], [-0.19, 0.11], [0.19, 0.11]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.28, 12), frameMat);
    leg.position.set(x, 0.14, z);
    group.add(leg);
});`;
    } else if (profile === 'botanical_form') {
        codeBody = `
const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.10, 18), frameMat);
base.position.set(0, 0.05, 0);
group.add(base);
const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.18, 12), darkMat);
stem.position.set(0, 0.16, 0);
group.add(stem);
const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 1), mainMat);
crown.position.set(0, 0.28, 0);
group.add(crown);`;
    } else if (profile === 'flat_mat') {
        codeBody = `
const matBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.022, 0.46), mainMat);
matBase.position.set(0, 0.011, 0);
group.add(matBase);
const trimTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.008, 0.36), frameMat);
trimTop.position.set(0, 0.024, 0);
group.add(trimTop);`;
    } else if (profile === 'column_pillar') {
        codeBody = `
const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), frameMat);
plinth.position.set(0, 0.03, 0);
group.add(plinth);
const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.44, 16), mainMat);
col.position.set(0, 0.28, 0);
group.add(col);
const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.28), frameMat);
cap.position.set(0, 0.525, 0);
group.add(cap);`;
    } else if (profile === 'arch_frame') {
        codeBody = `
[-0.18, 0.18].forEach(x => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.06), frameMat);
    post.position.set(x, 0.23, 0);
    group.add(post);
});
const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.075), mainMat);
lintel.position.set(0, 0.48, 0);
group.add(lintel);
const inset = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.38, 0.018), coreMat);
inset.position.set(0, 0.24, 0);
group.add(inset);`;
    } else if (profile === 'spherical_orb') {
        codeBody = `
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), mainMat);
orb.position.set(0, 0.12, 0);
group.add(orb);
const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.01, 10, 28), frameMat);
ring1.position.set(0, 0.12, 0);
ring1.rotation.x = Math.PI / 3;
group.add(ring1);
const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), coreMat);
core.position.set(0, 0.25, 0);
group.add(core);`;
    } else {
        codeBody = `
const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 16), frameMat);
base.position.set(0, 0.025, 0);
group.add(base);
const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 16), mainMat);
body.position.set(0, 0.16, 0);
group.add(body);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 10, 24), frameMat);
ring.rotation.x = Math.PI / 2;
ring.position.set(0, 0.22, 0);
group.add(ring);
const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 16), coreMat);
cap.position.set(0, 0.30, 0);
group.add(cap);`;
    }

    const extraLight = isLight
        ? `\nconst light = new THREE.PointLight(${pal.glow}, 1.3, 2.8);\nlight.position.set(0, 0.26, 0);\ngroup.add(light);`
        : '';

    return {
        name: title || 'Objeto Compuesto',
        icon: pickSmartIcon(sem.normalized, onlineResolution?.iconHintWord || '', profile),
        socket: socket || 'rightHand',
        explanation: descMap[profile],
        code: `// ${title} (Compositor Paramétrico: ${profile})
const group = new THREE.Group();
group.name = "ObjetoCompuesto";

const mainMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: ${pal.metal || 0.45}, roughness: ${pal.rough || 0.35} });
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, metalness: 0.78, roughness: 0.22 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8, metalness: 0.15 });
const coreMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.primary}, emissiveIntensity: ${isLight || hasScreen ? 1.15 : 0.45}, roughness: 0.15 });
${codeBody}${extraLight}

return group;`
    };
}

function pickSmartIcon(text, enHint, profile) {
    const combined = `${text} ${enHint}`.toLowerCase();
    if (combined.includes('key')) return '🔑';
    if (combined.includes('mug') || combined.includes('coffee')) return '☕';
    if (combined.includes('phone')) return '📱';
    if (combined.includes('car') || combined.includes('auto')) return '🚗';
    if (combined.includes('bike') || combined.includes('bicycle')) return '🚲';
    if (combined.includes('book')) return '📖';
    if (combined.includes('clock') || combined.includes('watch')) return '⏰';
    if (combined.includes('camera')) return '📷';
    if (combined.includes('guitar')) return '🎸';
    if (combined.includes('plant')) return '🪴';
    if (combined.includes('trophy')) return '🏆';
    if (profile === 'wheeled_device') return '🚗';
    if (profile === 'electronic_device') return '📟';
    if (profile === 'container_vessel') return '🏺';
    if (profile === 'legged_furniture') return '🪑';
    if (profile === 'botanical_form') return '🌿';
    if (profile === 'flat_mat') return '🧶';
    if (profile === 'column_pillar') return '🏛️';
    if (profile === 'arch_frame') return '🪞';
    if (profile === 'handled_tool') return '🛠️';
    return '✨';
}

function truncateTitleClean(str, maxLen = 48) {
    const clean = String(str || '').trim().replace(/\s+/g, ' ');
    if (clean.length <= maxLen) return clean;
    const sliced = clean.slice(0, maxLen);
    const lastSpace = sliced.lastIndexOf(' ');
    return (lastSpace >= Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced).trim();
}

function capitalizeTitle(str) {
    if (!str) return '';
    return str.split(' ')
        .filter(Boolean)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
}

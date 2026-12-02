/* ======================================================
   MONTESERIN ACADEMY - THREE.JS PROCEDURAL GENERATOR ENGINE
   Motor híbrido de síntesis semántica 3D Three.js en español.
   Arquitectura en 5 capas (Solo Dev PC):
   1. Analizador sintáctico de cláusulas en español + composición Box3 multi-objeto
   2. Diccionario local amplio (129 arquetipos) + tolerancia a erratas + palabras enseñadas
   3. Cascada semántica online en Español (Wikipedia ES + Wikidata ES + Wikcionario ES) + caché
   4. IA Semántica Local opcional (Transformers.js) para frases largas sin sustantivo
   5. Respaldo híbrido con Gemini API (/api/generate-3d) para objetos fuera de catálogo
      + Compositor paramétrico por atributos físicos r128
   ====================================================== */

import {
    analyzePromptSemantics,
    matchConceptLocally,
    matchCustomSpanishMapping,
    resolveSemanticTermOnline,
    parseSpanishPromptPlan
} from './semanticLexiconResolver.js';
import {
    buildExtendedConceptModel,
    buildAttributeComposedModel
} from './threeProceduralLibrary.js';
import {
    isLocalNeuralEnabled,
    matchConceptWithLocalNeural
} from './localSemanticEmbeddings.js';
import {
    isGeminiThreeEnabled,
    generateThreeCodeWithGemini
} from './threeCodeSandbox.js';

/**
 * Genera el prompt técnico listo para copiar y pegar en cualquier chat gratuito externo
 * (Gemini Web, ChatGPT, Claude, DeepSeek, etc.) respetando Three.js r128 y el formato del visor.
 */
export function buildThreeExternalChatPrompt(userDescription, suggestedSocket = 'rightHand') {
    const desc = String(userDescription || '').trim() || 'Objeto 3D personalizado';
    const socketDesc = {
        rightHand: 'mano derecha del personaje (agarre centrado cerca de 0,0,0)',
        leftHand: 'mano izquierda del personaje (agarre centrado cerca de 0,0,0)',
        back: 'espalda del personaje (centrado en 0,0,0)',
        head: 'cabeza del personaje (centrado en 0,0,0)'
    }[suggestedSocket] || 'mano derecha del personaje';

    return `Actúa como programador experto en Three.js (versión r128).
Necesito que generes ÚNICAMENTE código JavaScript puro para construir este objeto 3D:
"${desc}"

REGLAS OBLIGATORIAS (el código se ejecuta con \`new Function('THREE', code)\`):
1. NO uses \`import\`, \`export\`, \`require\`, ni crees \`scene\`, \`camera\` ni \`renderer\`.
2. Compatible estricto con Three.js r128 (NO uses \`CapsuleGeometry\` ni \`RoundedBoxGeometry\`; usa \`BoxGeometry\`, \`CylinderGeometry\`, \`SphereGeometry\`, \`TorusGeometry\`, \`ConeGeometry\`, \`OctahedronGeometry\`, \`TubeGeometry\`, \`LatheGeometry\`, \`ExtrudeGeometry\`, etc.).
3. Escala métrica realista entre 0.15m y 1.20m (y si va en mano/mochila/cabeza, pensado para acoplarse en: ${socketDesc}).
4. Compón cada objeto o escena multi-objeto como un \`THREE.Group()\` con entre 6 y 24 piezas bien proporcionadas, apoyadas sobre el suelo (\`y >= 0\`) si no es de mano, y materiales \`THREE.MeshStandardMaterial\` variados (\`color\`, \`metalness\`, \`roughness\`, \`emissive\` si lleva luz).
5. Termina SIEMPRE con \`return group;\`.
6. Responde SOLO con el bloque de código JavaScript limpio, sin explicaciones fuera de comentarios.`;
}

/**
 * Resuelve una única cláusula descriptiva a un modelo Three.js pasando por todas las capas.
 */
/**
 * Aplica materiales solicitados en el propio texto de la cláusula ("de cristal", "de oro", "de piedra", "de neón")
 * cuando el usuario no ha forzado manualmente otro acabado en la barra de herramientas.
 */
function applyClauseMaterialModifiers(built, sem, pal, conceptId, options = {}) {
    if (!built?.code || (options?.materialOverride && options.materialOverride !== 'auto')) {
        return built;
    }
    const norm = sem?.normalized || '';
    const matMatch = norm.match(/\bde\s+(cristal|vidrio|hielo|oro|bronce|cobre|plata|metal|acero|hierro|piedra|marmol|roca|madera|roble|pino|nogal|caoba|bambu|neon|fluor)\b/);
    const hasNeonWord = /\b(neon|fosforescente|fluor|cyberpunk)\b/.test(norm);
    const matKind = matMatch ? matMatch[1] : (hasNeonWord ? 'neon' : '');
    if (!matKind) return built;

    let snippet = '';
    const glowHex = pal?.partColors?.light || pal?.glow || pal?.primary || '0x38bdf8';
    const hasPartOverrides = Object.keys(pal?.partColors || {}).length > 0;
    const hasLightIntent = Boolean(pal?.partColors?.light) || /\b(luz|foco|encendida|encendido|brillo|llama|fuego|gema|rubi|zafiro|esmeralda)\b/.test(norm);

    if (['cristal', 'vidrio', 'hielo'].includes(matKind)) {
        // Evitar sobrescribir modelos con líquido o tablero de cristal intencional salvo acabado manual
        if (conceptId === 'desk' || conceptId === 'potion' || /transparent:\s*true/.test(built.code)) {
            return built;
        }
        snippet = `
// Material textual: cristal / vidrio
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.44;
        m.roughness = 0.06;
        m.metalness = 0.12;
        m.depthWrite = false;
        m.needsUpdate = true;
    });
});`;
    } else if (['madera', 'roble', 'pino', 'nogal', 'caoba', 'bambu'].includes(matKind)) {
        const WOOD_NATIVE_CONCEPTS = new Set([
            'desk', 'bookcase', 'barrel', 'chair', 'bed', 'door', 'boat', 'guitar',
            'bridge', 'bench', 'signpost', 'tree', 'palm_tree', 'crate', 'bow',
            'axe', 'hammer', 'pickaxe', 'shovel', 'torch', 'staff', 'fence', 'windmill',
            'noticeboard', 'easel'
        ]);
        if (WOOD_NATIVE_CONCEPTS.has(conceptId) || hasPartOverrides) {
            return built;
        }
        const woodHex = (matKind === 'nogal' || matKind === 'caoba') ? '0x4a2e1b' : (matKind === 'pino' ? '0xb48454' : '0x7c4a2d');
        snippet = `
// Material textual: madera (${matKind})
root.traverse((obj) => {
    ${hasLightIntent ? '' : 'if (obj.isLight) { obj.intensity = 0; return; }'}
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        if (!${hasLightIntent}) {
            if (m.emissive) m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
        }
        if (m.color && !m.map) m.color.setHex(${woodHex});
        m.metalness = 0.06;
        m.roughness = 0.80;
        m.needsUpdate = true;
    });
});`;
    } else if (['neon', 'fluor'].includes(matKind) && !sem.isNegated('luz', 'brillo', 'neon')) {
        snippet = `
// Material textual: neón emisivo
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        if (!m.emissive || m.emissive.getHex() === 0) {
            m.emissive = new THREE.Color(${glowHex});
            m.emissiveIntensity = 0.95;
            m.roughness = 0.22;
            m.needsUpdate = true;
        }
    });
});`;
    } else if (['oro', 'bronce', 'cobre', 'plata', 'metal', 'acero', 'hierro'].includes(matKind)) {
        const metalHexMap = {
            oro: '0xeab308',
            bronce: '0xb45309',
            cobre: '0xc2410c',
            plata: '0xcbd5e1',
            hierro: '0x334155',
            acero: '0x64748b',
            metal: '0x64748b'
        };
        const targetMetalHex = metalHexMap[matKind] || '0x64748b';
        const recolorBlock = hasPartOverrides ? '' : `
        if (!m.transparent && m.color && (!m.emissive || m.emissive.getHex() === 0)) {
            if (m.map) { m.map = null; }
            const hsl = {};
            m.color.getHSL(hsl);
            if (hsl.l > 0.10) {
                m.color.setHex(${targetMetalHex});
            }
        }`;
        snippet = `
// Material textual: acabado metálico (${matKind})
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        m.metalness = Math.max(m.metalness ?? 0, 0.88);
        m.roughness = Math.min(m.roughness ?? 0.5, 0.24);${recolorBlock}
        m.needsUpdate = true;
    });
});`;
    } else if (['piedra', 'marmol', 'roca'].includes(matKind)) {
        if (hasPartOverrides) return built;
        const stoneHex = matKind === 'marmol' ? '0xe2e8f0' : '0x78716c';
        snippet = `
// Material textual: piedra / mármol (${matKind})
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        if (!m.transparent && (!m.emissive || m.emissive.getHex() === 0)) {
            if (m.map) { m.map = null; }
            if (m.color) {
                const hsl = {};
                m.color.getHSL(hsl);
                if (hsl.l > 0.10) m.color.setHex(${stoneHex});
            }
            m.metalness = 0.04;
            m.roughness = 0.90;
            m.needsUpdate = true;
        }
    });
});`;
    }

    if (!snippet) return built;
    return {
        ...built,
        code: `// ${built.name || 'Modelo'} (${matKind})
const root = ${wrapCodeAsBuilderIIFE(built.code)};${snippet}
return root;`
    };
}

/**
 * Resuelve una única cláusula descriptiva a un modelo Three.js pasando por todas las capas.
 */
async function resolveSingleClause(clauseText, suggestedSocket, options = {}) {
    const sem = analyzePromptSemantics(clauseText);
    if (Array.isArray(options.clauseNegatedTerms) && options.clauseNegatedTerms.length > 0) {
        options.clauseNegatedTerms.forEach(w => sem.negatedSet.add(w));
    } else if (options.inheritedNegatedSet && options.inheritedNegatedSet.size > 0) {
        options.inheritedNegatedSet.forEach(w => sem.negatedSet.add(w));
    }
    const pal = detectPalette(sem, options);

    const finalize = (res) => ({
        ...res,
        built: applyClauseMaterialModifiers(res.built, sem, pal, res.conceptId, options)
    });

    // Capa 0: Palabra enseñada explícitamente por el usuario en F9
    const userMatch = matchCustomSpanishMapping(sem);
    if (userMatch) {
        const built = buildConceptById(userMatch.conceptId, sem, pal, suggestedSocket);
        if (built) {
            return finalize({
                built,
                sem,
                pal,
                conceptId: userMatch.conceptId,
                tier: 'user_taught',
                sourceLabel: `Aprendida por usuario ("${userMatch.matchedTerm}" → ${userMatch.label})`
            });
        }
    }

    // Capa 1: Diccionario local ampliado (exacto + morfológico + desambiguación)
    const exactLocal = matchConceptLocally(sem, { allowFuzzy: false });
    if (exactLocal) {
        const built = buildConceptById(exactLocal.conceptId, sem, pal, suggestedSocket);
        if (built) {
            return finalize({
                built,
                sem,
                pal,
                conceptId: exactLocal.conceptId,
                tier: 'local_template',
                sourceLabel: `Biblioteca local (${exactLocal.label})`
            });
        }
    }

    // Capa 1b: Tolerancia a erratas (Damerau-Levenshtein) antes de salir a red
    const fuzzyLocal = matchConceptLocally(sem, { allowFuzzy: true });
    if (fuzzyLocal?.isFuzzy) {
        const built = buildConceptById(fuzzyLocal.conceptId, sem, pal, suggestedSocket);
        if (built) {
            return finalize({
                built,
                sem,
                pal,
                conceptId: fuzzyLocal.conceptId,
                tier: 'fuzzy_local',
                sourceLabel: `Corrección automática (${fuzzyLocal.matchedTerm} → ${fuzzyLocal.label})`
            });
        }
    }

    // Capa 2: Cascada semántica online gratuita (Wikipedia ES + Wikidata ES 2-hop + Wikcionario ES + puente EN)
    const onlineRes = await resolveSemanticTermOnline(clauseText).catch(() => null);
    if (onlineRes?.matchedConceptId) {
        const built = buildConceptById(onlineRes.matchedConceptId, sem, pal, suggestedSocket);
        if (built) {
            const sourceText = onlineRes.fromCache
                ? `Caché aprendido → ${onlineRes.matchedConceptLabel}`
                : `${onlineRes.sources.join(' + ') || 'Semántica Online'} → ${onlineRes.matchedConceptLabel}`;
            return finalize({
                built: {
                    ...built,
                    name: capitalizeWords(truncateTitleClean(clauseText, 48)) || built.name,
                    explanation: `${built.explanation} (Identificado vía ${sourceText})`
                },
                sem,
                pal,
                conceptId: onlineRes.matchedConceptId,
                tier: 'online_semantic',
                sourceLabel: sourceText,
                onlineRes
            });
        }
    }

    // Capa 3 (Opcional): IA Semántica Local (Transformers.js) para frases largas sin nombrar sustantivo
    const useNeural = typeof options.useNeural === 'boolean' ? options.useNeural : isLocalNeuralEnabled();
    if (useNeural) {
        try {
            const neuralHit = await matchConceptWithLocalNeural(clauseText, options.onNeuralProgress);
            if (neuralHit?.conceptId) {
                const built = buildConceptById(neuralHit.conceptId, sem, pal, suggestedSocket);
                if (built) {
                    const pct = Math.round(neuralHit.similarity * 100);
                    return finalize({
                        built: {
                            ...built,
                            name: capitalizeWords(truncateTitleClean(clauseText, 48)) || built.name
                        },
                        sem,
                        pal,
                        conceptId: neuralHit.conceptId,
                        tier: 'neural_local',
                        sourceLabel: `IA Local Transformers.js (${pct}% → ${built.name})`
                    });
                }
            }
        } catch (err) {
            console.warn('[ThreeGen] IA Semántica Local falló silenciosamente:', err);
        }
    }

    // Capa 4: Compositor paramétrico por atributos físicos
    const composed = buildAttributeComposedModel(sem, pal, suggestedSocket, onlineRes);
    const compSource = onlineRes?.sources?.length
        ? `Compositor por rasgos (${onlineRes.sources.join(' + ')})`
        : 'Compositor paramétrico por atributos';

    return finalize({
        built: composed,
        sem,
        pal,
        conceptId: null,
        tier: 'attribute_composer',
        sourceLabel: compSource,
        onlineRes
    });
}

/**
 * Envuelve el cuerpo de código de un modelo (`const group = ... return group;`)
 * en una IIFE segura para componer múltiples sub-objetos mediante THREE.Box3.
 */
function wrapCodeAsBuilderIIFE(rawCode) {
    const clean = String(rawCode || '').trim();
    return `(() => {\n${clean}\n})()`;
}

/**
 * Aplica escala global, luz adicional, acabado manual (materialOverride) y centrado de pivote.
 */
function applyGlobalModifiersToCode(rawCode, plan, pal, options = {}) {
    const needsScale = Math.abs((plan?.scaleFactor || 1) - 1) > 0.01;
    const needsExtraLight = Boolean(plan?.hasLightClause) && !/new\s+THREE\.PointLight/.test(rawCode);
    const matMode = options?.materialOverride && options.materialOverride !== 'auto' ? options.materialOverride : '';
    const pivotMode = options?.pivotMode || 'auto';
    const socket = options?.suggestedSocket || '';
    const needsPivotCheck = pivotMode === 'center' || ((socket === 'head' || socket === 'back') && pivotMode !== 'floor');

    if (!needsScale && !needsExtraLight && !matMode && !needsPivotCheck) {
        return rawCode;
    }

    let inner = `${rawCode}`;
    if (needsExtraLight) {
        const lightHex = pal.partColors?.light || pal.glow || '0x4ade80';
        inner = inner.replace(
            /return\s+(\w+)\s*;?\s*$/,
            `\n// Luz ambiental solicitada en el prompt\nconst extraGlowLight = new THREE.PointLight(${lightHex}, 1.5, 3.0);\nextraGlowLight.position.set(0, 0.35, 0.12);\n$1.add(extraGlowLight);\nreturn $1;`
        );
    }

    const wrapNeeded = needsScale || Boolean(matMode) || needsPivotCheck;
    if (!wrapNeeded) return inner;

    const f = Number(plan?.scaleFactor || 1).toFixed(2);
    const glowHex = pal.glow || pal.primary || '0x38bdf8';

    let postLines = '';
    if (needsScale) {
        postLines += `\nroot.scale.setScalar(${f});`;
    }

    if (matMode === 'matte') {
        postLines += `
// Acabado manual: Mate
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        m.metalness = 0.06;
        m.roughness = 0.88;
        m.transparent = false;
        m.opacity = 1.0;
        m.needsUpdate = true;
    });
});`;
    } else if (matMode === 'metal') {
        postLines += `
// Acabado manual: Metálico Pulido
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        m.metalness = 0.92;
        m.roughness = 0.16;
        m.transparent = false;
        m.opacity = 1.0;
        m.needsUpdate = true;
    });
});`;
    } else if (matMode === 'glass') {
        postLines += `
// Acabado manual: Cristal Translúcido
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.44;
        m.roughness = 0.06;
        m.metalness = 0.12;
        m.depthWrite = false;
        m.needsUpdate = true;
    });
});`;
    } else if (matMode === 'neon') {
        postLines += `
// Acabado manual: Neón Emisivo
root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        m.emissive = new THREE.Color(${glowHex});
        m.emissiveIntensity = 1.05;
        m.roughness = 0.2;
        m.needsUpdate = true;
    });
});`;
    }

    if (needsPivotCheck) {
        const forceCenter = pivotMode === 'center' ? 'true' : 'false';
        postLines += `
// Normalización de pivote para acople natural
const pivGroup = new THREE.Group();
pivGroup.name = root.name || "ObjetoCentrado";
const pivBox = new THREE.Box3().setFromObject(root);
const pivCenter = new THREE.Vector3();
pivBox.getCenter(pivCenter);
if (${forceCenter} || pivCenter.length() > 0.14) {
    root.position.sub(pivCenter);
}
pivGroup.add(root);
return pivGroup;`;
    } else {
        postLines += `\nreturn root;`;
    }

    return `// ${plan?.original || 'Modelo 3D'}
const root = ${wrapCodeAsBuilderIIFE(inner)};${postLines}`;
}

/**
 * Compone un objeto base con uno o varios adjuntos espaciales usando medidas reales
 * `new THREE.Box3().setFromObject(...)` dentro del propio código Three.js generado.
 * Soporta: on_top, bottom, front, side, around (circular hacia el centro) e inside (interior).
 */
function composeMultiObjectThreeCode(baseRes, attachmentsRes, plan, fullPal, options = {}) {
    const baseCount = Math.max(1, Number(plan?.baseQuantity || 1));
    const isCrossedBase = baseRes.sem?.has('cruzado', 'cruzada', 'cruzados', 'cruzadas') || analyzePromptSemantics(plan?.original || '').has('cruzado', 'cruzada', 'cruzados', 'cruzadas');
    const attachmentNames = attachmentsRes
        .map(a => {
            const cleanLbl = String(a.label || a.clause || '').replace(/\b(en\s+la\s+mano|en\s+su\s+mano|en\s+mano)\b/gi, '').replace(/\s+/g, ' ').trim();
            return a.qty > 1 ? `${a.qty}× ${cleanLbl}` : cleanLbl;
        })
        .join(' + ');
    const baseIIFE = wrapCodeAsBuilderIIFE(baseRes.built.code);

    const blocks = [];
    let partIdx = 0;

    // Agrupar por relación espacial para distribuir múltiples piezas sin solaparse
    const onTopItems = [];
    const frontItems = [];
    const behindItems = [];
    const bottomItems = [];
    const sideLeftItems = [];
    const sideItems = [];
    const aroundItems = [];
    const insideItems = [];
    const handItems = [];
    const embeddedItems = [];
    const canopyItems = [];

    for (const item of attachmentsRes) {
        for (let q = 0; q < item.qty; q++) {
            const entry = { ...item, uid: partIdx++ };
            if (item.relation === 'front') frontItems.push(entry);
            else if (item.relation === 'behind') behindItems.push(entry);
            else if (item.relation === 'bottom') bottomItems.push(entry);
            else if (item.relation === 'side_left') sideLeftItems.push(entry);
            else if (item.relation === 'flank') {
                if (q % 2 === 0) sideLeftItems.push(entry);
                else sideItems.push(entry);
            }
            else if (item.relation === 'side' || item.relation === 'side_right') sideItems.push(entry);
            else if (item.relation === 'around') aroundItems.push(entry);
            else if (item.relation === 'inside') insideItems.push(entry);
            else if (item.relation === 'hand') handItems.push(entry);
            else if (item.relation === 'embedded') embeddedItems.push(entry);
            else if (item.relation === 'canopy') canopyItems.push(entry);
            else onTopItems.push(entry);
        }
    }

    const isSeatedBase = baseRes.conceptId === 'chair' || baseRes.conceptId === 'sofa';
    const isOpenBase = Boolean(
        baseRes.conceptId === 'crate' &&
        (baseRes.sem?.has('abierto', 'abierta', 'abiertos', 'abiertas') || baseRes.sem?.isNegated('tapa', 'cubierta', 'techo'))
    );
    const seatHeightRatio = baseRes.conceptId === 'sofa' ? 0.53 : 0.49;
    const SMALL_FRONT_MOUNT_CONCEPTS = new Set(['padlock', 'key', 'clock', 'compass', 'microphone', 'camera', 'gamepad', 'phone', 'glasses', 'bomb']);
    const FLAT_LAY_ON_TOP_CONCEPTS = new Set(['sword', 'axe', 'pickaxe', 'hammer', 'staff', 'wrench', 'screwdriver', 'magnifying_glass', 'flashlight']);

    const emitAttachmentSnippet = (item, idxInRel, totalInRel, placementMode) => {
        const varName = `att_${item.uid}`;
        const boxVar = `attBox_${item.uid}`;
        const sizeVar = `attSize_${item.uid}`;
        const centerVar = `attCenter_${item.uid}`;
        const attScale = Number(item.scaleFactor || 1);
        const attScaleSnippet = Math.abs(attScale - 1) > 0.02 ? `\n${varName}.scale.multiplyScalar(${attScale.toFixed(2)});` : '';
        const isClosedBookAtt = item.conceptId === 'book' && !/\babiert[oa]s?\b/i.test(String(item.clause || ''));
        const isEaselBoard = baseRes.conceptId === 'easel' && placementMode === 'on_top' && (item.conceptId === 'noticeboard' || item.conceptId === 'mirror' || item.conceptId === 'signpost' || item.conceptId === 'book');
        const shouldLayFlat = placementMode === 'on_top' && baseRes.conceptId !== 'robot' && baseRes.conceptId !== 'skeleton' && !isEaselBoard && (FLAT_LAY_ON_TOP_CONCEPTS.has(item.conceptId) || isClosedBookAtt);
        const preMeasureOrientSnippet = isEaselBoard
            ? `\n${varName}.rotation.set(-0.16, 0, 0);`
            : (shouldLayFlat
                ? `\n${varName}.rotation.set(${isClosedBookAtt ? '-Math.PI / 2, 0, 0.28' : 'Math.PI / 2, 0.42, 0'});`
                : (placementMode === 'embedded' ? `\n${varName}.rotation.set(0.08, 0.22, Math.PI);` : ''));
        const attIIFE = wrapCodeAsBuilderIIFE(item.built.code);
        const isSmallFrontMount = (placementMode === 'front' || placementMode === 'behind') && SMALL_FRONT_MOUNT_CONCEPTS.has(item.conceptId);

        // Coordenadas de rejilla 2D para >= 3 elementos encima (evita apiñamiento en una sola fila)
        let gridColSpread = totalInRel > 1 ? ((idxInRel / (totalInRel - 1)) - 0.5) * 0.58 : 0;
        let gridRowSpread = 0;
        let maxWFrac = isEaselBoard ? 1.48 : (totalInRel > 1 ? 0.42 : (attScale > 1.05 ? 0.78 : (shouldLayFlat ? 0.72 : 0.60)));
        let maxDFrac = isEaselBoard ? 0.90 : (attScale > 1.05 ? 0.85 : (shouldLayFlat ? 0.82 : 0.72));
        if (placementMode === 'on_top' && totalInRel >= 3) {
            const cols = Math.ceil(Math.sqrt(totalInRel));
            const rows = Math.ceil(totalInRel / cols);
            const col = idxInRel % cols;
            const row = Math.floor(idxInRel / cols);
            gridColSpread = cols > 1 ? ((col / (cols - 1)) - 0.5) * 0.58 : 0;
            gridRowSpread = rows > 1 ? ((row / (rows - 1)) - 0.5) * 0.50 : 0;
            maxWFrac = Math.max(0.24, 0.76 / cols);
            maxDFrac = Math.max(0.24, 0.74 / rows);
        }

        let autoScaleSnippet = '';
        if (placementMode === 'on_top') {
            autoScaleSnippet = `
const maxAllowedW_${item.uid} = Math.max(${isEaselBoard ? '0.55' : '0.12'}, baseSize.x * ${maxWFrac.toFixed(3)});
const maxAllowedD_${item.uid} = Math.max(${isEaselBoard ? '0.35' : '0.12'}, baseSize.z * ${maxDFrac.toFixed(3)});
if (${sizeVar}.x > maxAllowedW_${item.uid} || ${sizeVar}.z > maxAllowedD_${item.uid}) {
    const shrink_${item.uid} = Math.min(maxAllowedW_${item.uid} / Math.max(0.01, ${sizeVar}.x), maxAllowedD_${item.uid} / Math.max(0.01, ${sizeVar}.z));
    ${varName}.scale.multiplyScalar(shrink_${item.uid});
    ${boxVar}.setFromObject(${varName});
    ${boxVar}.getSize(${sizeVar});
    ${boxVar}.getCenter(${centerVar});
}`;
        } else if (placementMode === 'front' || placementMode === 'behind') {
            if (isSmallFrontMount) {
                autoScaleSnippet = `
const maxFrontW_${item.uid} = Math.max(0.10, baseSize.x * 0.34);
const maxFrontH_${item.uid} = Math.max(0.10, baseSize.y * 0.44);
if (${sizeVar}.x > maxFrontW_${item.uid} || ${sizeVar}.y > maxFrontH_${item.uid}) {
    const shrink_${item.uid} = Math.min(maxFrontW_${item.uid} / Math.max(0.01, ${sizeVar}.x), maxFrontH_${item.uid} / Math.max(0.01, ${sizeVar}.y));
    ${varName}.scale.multiplyScalar(shrink_${item.uid});
    ${boxVar}.setFromObject(${varName});
    ${boxVar}.getSize(${sizeVar});
    ${boxVar}.getCenter(${centerVar});
}`;
            } else {
                autoScaleSnippet = `
const maxGroundW_${item.uid} = Math.max(0.85, baseSize.x * 1.25);
if (${sizeVar}.x > maxGroundW_${item.uid}) {
    const shrink_${item.uid} = maxGroundW_${item.uid} / Math.max(0.01, ${sizeVar}.x);
    ${varName}.scale.multiplyScalar(shrink_${item.uid});
    ${boxVar}.setFromObject(${varName});
    ${boxVar}.getSize(${sizeVar});
    ${boxVar}.getCenter(${centerVar});
}`;
            }
        } else if (placementMode === 'hand') {
            const handHeightRatio = item.conceptId === 'shield' ? 0.44 : 0.72;
            autoScaleSnippet = `
const maxHandH_${item.uid} = Math.max(0.24, baseSize.y * ${handHeightRatio});
const curMaxDim_${item.uid} = Math.max(${sizeVar}.x, ${sizeVar}.y, ${sizeVar}.z, 0.01);
if (curMaxDim_${item.uid} > maxHandH_${item.uid}) {
    const shrink_${item.uid} = maxHandH_${item.uid} / curMaxDim_${item.uid};
    ${varName}.scale.multiplyScalar(shrink_${item.uid});
    ${boxVar}.setFromObject(${varName});
    ${boxVar}.getSize(${sizeVar});
    ${boxVar}.getCenter(${centerVar});
}`;
        } else if (placementMode === 'bottom') {
            autoScaleSnippet = `
const targetSpan_${item.uid} = Math.max(0.18, baseSize.x * 0.92);
if (${sizeVar}.x > 0.01 && Math.abs(${sizeVar}.x - targetSpan_${item.uid}) > 0.04) {
    const fitScale_${item.uid} = Math.min(1.4, Math.max(0.55, targetSpan_${item.uid} / ${sizeVar}.x));
    ${varName}.scale.multiplyScalar(fitScale_${item.uid});
    ${boxVar}.setFromObject(${varName});
    ${boxVar}.getSize(${sizeVar});
    ${boxVar}.getCenter(${centerVar});
}`;
        } else if (placementMode === 'inside') {
            autoScaleSnippet = `
const maxInX_${item.uid} = Math.max(0.08, baseSize.x * 0.56);
const maxInY_${item.uid} = Math.max(0.08, baseSize.y * 0.56);
const maxInZ_${item.uid} = Math.max(0.08, baseSize.z * 0.56);
const inFit_${item.uid} = Math.min(
    maxInX_${item.uid} / Math.max(0.01, ${sizeVar}.x),
    maxInY_${item.uid} / Math.max(0.01, ${sizeVar}.y),
    maxInZ_${item.uid} / Math.max(0.01, ${sizeVar}.z),
    1.0
);
if (inFit_${item.uid} < 0.98) {
    ${varName}.scale.multiplyScalar(inFit_${item.uid});
    ${boxVar}.setFromObject(${varName});
    ${boxVar}.getSize(${sizeVar});
    ${boxVar}.getCenter(${centerVar});
}`;
        } else if (placementMode === 'canopy') {
            autoScaleSnippet = `
const maxCanopyDim_${item.uid} = Math.max(0.06, baseSize.x * 0.14);
const curCanopyMax_${item.uid} = Math.max(${sizeVar}.x, ${sizeVar}.y, ${sizeVar}.z, 0.01);
if (curCanopyMax_${item.uid} > maxCanopyDim_${item.uid}) {
    ${varName}.scale.multiplyScalar(maxCanopyDim_${item.uid} / curCanopyMax_${item.uid});
    ${boxVar}.setFromObject(${varName});
    ${boxVar}.getSize(${sizeVar});
    ${boxVar}.getCenter(${centerVar});
}`;
        }

        const spreadFactor = totalInRel > 1 ? ((idxInRel / (totalInRel - 1)) - 0.5) * 0.54 : 0;

        if (placementMode === 'around') {
            const angleOffset = totalInRel === 4 ? (Math.PI / 4) : 0;
            blocks.push(`
// Adjunto: ${item.clause} (around ${idxInRel + 1}/${totalInRel})
const ${varName} = ${attIIFE};
const ${boxVar} = new THREE.Box3().setFromObject(${varName});
const ${sizeVar} = new THREE.Vector3();
const ${centerVar} = new THREE.Vector3();
${boxVar}.getSize(${sizeVar});
${boxVar}.getCenter(${centerVar});
const piv_${item.uid} = new THREE.Group();
const isRectBase_${item.uid} = Math.abs(baseSize.x - baseSize.z) > 0.22;
let ang_${item.uid} = (Math.PI * 2 * ${idxInRel}) / ${Math.max(1, totalInRel)} + ${angleOffset.toFixed(4)};
if (isRectBase_${item.uid} && (${totalInRel} === 2 || ${totalInRel} === 4)) {
    const orthoLongX = [Math.PI * 0.5, -Math.PI * 0.5, 0, Math.PI];
    const orthoLongZ = [0, Math.PI, Math.PI * 0.5, -Math.PI * 0.5];
    ang_${item.uid} = (baseSize.x >= baseSize.z ? orthoLongX : orthoLongZ)[${idxInRel} % 4];
}
const rx_${item.uid} = baseSize.x * 0.5 + Math.max(${sizeVar}.x, ${sizeVar}.z) * 0.52 + 0.10;
const rz_${item.uid} = baseSize.z * 0.5 + Math.max(${sizeVar}.x, ${sizeVar}.z) * 0.52 + 0.10;
const dx_${item.uid} = Math.cos(ang_${item.uid}) * rx_${item.uid};
const dz_${item.uid} = Math.sin(ang_${item.uid}) * rz_${item.uid};
${varName}.position.set(-${centerVar}.x, -${boxVar}.min.y, -${centerVar}.z);
piv_${item.uid}.add(${varName});
piv_${item.uid}.position.set(baseCenter.x + dx_${item.uid}, baseBox.min.y, baseCenter.z + dz_${item.uid});
piv_${item.uid}.rotation.y = Math.atan2(-dx_${item.uid}, -dz_${item.uid});
group.add(piv_${item.uid});`);
            return;
        }

        let positionSnippet = '';
        if (placementMode === 'on_top') {
            if (isEaselBoard) {
                positionSnippet = `
${varName}.position.set(
    baseCenter.x + baseSize.x * ${gridColSpread.toFixed(3)} - ${centerVar}.x,
    (baseBox.min.y + baseSize.y * 0.365) - ${boxVar}.min.y,
    baseCenter.z + baseSize.z * 0.26 - ${centerVar}.z
);`;
            } else {
                const supportTopExpr = isSeatedBase
                    ? `(baseBox.min.y + baseSize.y * ${seatHeightRatio.toFixed(2)})`
                    : `baseBox.max.y`;
                const zBiasExpr = isSeatedBase ? ` + baseSize.z * 0.10` : '';
                positionSnippet = `
${varName}.position.set(
    baseCenter.x + baseSize.x * ${gridColSpread.toFixed(3)} - ${centerVar}.x,
    ${supportTopExpr} - ${boxVar}.min.y - 0.002,
    baseCenter.z + baseSize.z * ${gridRowSpread.toFixed(3)}${zBiasExpr} - ${centerVar}.z
);`;
            }
        } else if (placementMode === 'front') {
            if (isSmallFrontMount) {
                positionSnippet = `
${varName}.position.set(
    baseCenter.x + baseSize.x * ${(spreadFactor * 0.6).toFixed(3)} - ${centerVar}.x,
    baseCenter.y - ${centerVar}.y,
    baseBox.max.z - ${boxVar}.min.z - 0.004
);`;
            } else {
                positionSnippet = `
${varName}.position.set(
    baseCenter.x + baseSize.x * ${(spreadFactor * 0.65).toFixed(3)} - ${centerVar}.x,
    baseBox.min.y - ${boxVar}.min.y,
    baseBox.max.z - ${boxVar}.min.z + 0.08
);`;
            }
        } else if (placementMode === 'behind') {
            if (isSmallFrontMount) {
                positionSnippet = `
${varName}.position.set(
    baseCenter.x + baseSize.x * ${(spreadFactor * 0.6).toFixed(3)} - ${centerVar}.x,
    baseCenter.y - ${centerVar}.y,
    baseBox.min.z - ${boxVar}.max.z + 0.004
);`;
            } else {
                positionSnippet = `
${varName}.position.set(
    baseCenter.x + baseSize.x * ${(spreadFactor * 0.65).toFixed(3)} - ${centerVar}.x,
    baseBox.min.y - ${boxVar}.min.y,
    baseBox.min.z - ${boxVar}.max.z - 0.08
);`;
            }
        } else if (placementMode === 'hand') {
            const handSide = item.handSide === 'left'
                ? -1
                : (item.handSide === 'right' ? 1 : (idxInRel % 2 === 0 ? 1 : -1));
            const isShieldHand = item.conceptId === 'shield';
            positionSnippet = isShieldHand ? `
const handGrp_${item.uid} = new THREE.Group();
${varName}.position.set(-${centerVar}.x, -${centerVar}.y, -${centerVar}.z);
handGrp_${item.uid}.add(${varName});
handGrp_${item.uid}.rotation.set(0, ${handSide > 0 ? '-0.55' : '0.55'}, 0);
handGrp_${item.uid}.position.set(
    baseCenter.x + ${handSide} * (baseSize.x * 0.48),
    baseBox.min.y + baseSize.y * 0.48,
    baseCenter.z + baseSize.z * 0.24
);
group.add(handGrp_${item.uid});` : `
const handGrp_${item.uid} = new THREE.Group();
${varName}.position.set(-${centerVar}.x, -${boxVar}.min.y - ${sizeVar}.y * 0.18, -${centerVar}.z);
handGrp_${item.uid}.add(${varName});
handGrp_${item.uid}.rotation.set(0.55, 0, ${handSide > 0 ? '-0.18' : '0.18'});
handGrp_${item.uid}.position.set(
    baseCenter.x + ${handSide} * (baseSize.x * 0.44),
    baseBox.min.y + baseSize.y * 0.45,
    baseCenter.z + baseSize.z * 0.18
);
group.add(handGrp_${item.uid});`;
        } else if (placementMode === 'embedded') {
            positionSnippet = `
const embTargetY_${item.uid} = Math.max(baseBox.min.y + 0.04, baseBox.max.y - ${sizeVar}.y * 0.36);
${varName}.position.set(
    baseCenter.x - ${centerVar}.x,
    embTargetY_${item.uid} - ${boxVar}.min.y,
    baseCenter.z - ${centerVar}.z
);`;
        } else if (placementMode === 'bottom') {
            positionSnippet = `
const wheelLift_${item.uid} = Math.max(0.01, ${sizeVar}.y);
baseObj.position.y += wheelLift_${item.uid};
baseBox.setFromObject(baseObj);
baseBox.getCenter(baseCenter);
${varName}.position.set(
    baseCenter.x - ${centerVar}.x,
    baseBox.min.y - ${boxVar}.max.y + 0.012,
    baseCenter.z - ${centerVar}.z
);`;
        } else if (placementMode === 'inside') {
            const insideTargetY = isOpenBase ? `(baseBox.min.y + baseSize.y * 0.42)` : `baseCenter.y`;
            positionSnippet = `
${varName}.position.set(
    baseCenter.x + baseSize.x * ${(spreadFactor * 0.4).toFixed(3)} - ${centerVar}.x,
    ${insideTargetY} - ${centerVar}.y,
    baseCenter.z - ${centerVar}.z
);`;
        } else if (placementMode === 'canopy') {
            const ang = (idxInRel * 2.39996);
            const hFrac = 0.50 + ((idxInRel % 3) * 0.11);
            const rFrac = 0.25 - ((idxInRel % 3) * 0.04);
            positionSnippet = `
${varName}.position.set(
    baseCenter.x + Math.cos(${ang.toFixed(4)}) * (baseSize.x * ${rFrac.toFixed(3)}) - ${centerVar}.x,
    baseBox.min.y + baseSize.y * ${hFrac.toFixed(3)} - ${centerVar}.y,
    baseCenter.z + Math.sin(${ang.toFixed(4)}) * (baseSize.z * ${rFrac.toFixed(3)}) - ${centerVar}.z
);`;
        } else if (placementMode === 'side_left') {
            positionSnippet = `
${varName}.position.set(
    curLeftCursorX - ${boxVar}.max.x,
    baseBox.min.y - ${boxVar}.min.y,
    baseCenter.z - ${centerVar}.z
);
curLeftCursorX -= ${sizeVar}.x + 0.08;`;
        } else {
            positionSnippet = `
${varName}.position.set(
    curSideCursorX - ${boxVar}.min.x,
    baseBox.min.y - ${boxVar}.min.y,
    baseCenter.z - ${centerVar}.z
);
curSideCursorX += ${sizeVar}.x + 0.08;`;
        }

        if (placementMode === 'hand') {
            blocks.push(`
// Adjunto en mano: ${item.clause}
const ${varName} = ${attIIFE};${attScaleSnippet}${preMeasureOrientSnippet}
const ${boxVar} = new THREE.Box3().setFromObject(${varName});
const ${sizeVar} = new THREE.Vector3();
const ${centerVar} = new THREE.Vector3();
${boxVar}.getSize(${sizeVar});
${boxVar}.getCenter(${centerVar});${autoScaleSnippet}${positionSnippet}`);
        } else {
            blocks.push(`
// Adjunto: ${item.clause} (${placementMode})
const ${varName} = ${attIIFE};${attScaleSnippet}${preMeasureOrientSnippet}
const ${boxVar} = new THREE.Box3().setFromObject(${varName});
const ${sizeVar} = new THREE.Vector3();
const ${centerVar} = new THREE.Vector3();
${boxVar}.getSize(${sizeVar});
${boxVar}.getCenter(${centerVar});${autoScaleSnippet}${positionSnippet}
group.add(${varName});`);
        }
    };

    // Orden importante: primero 'bottom' (eleva el baseObj), luego 'inside', 'embedded', 'hand', 'canopy', 'on_top', 'front', 'behind', 'side_left', 'side', 'around'
    bottomItems.forEach((it, i) => emitAttachmentSnippet(it, i, bottomItems.length, 'bottom'));
    insideItems.forEach((it, i) => emitAttachmentSnippet(it, i, insideItems.length, 'inside'));
    embeddedItems.forEach((it, i) => emitAttachmentSnippet(it, i, embeddedItems.length, 'embedded'));
    handItems.forEach((it, i) => emitAttachmentSnippet(it, i, handItems.length, 'hand'));
    canopyItems.forEach((it, i) => emitAttachmentSnippet(it, i, canopyItems.length, 'canopy'));
    onTopItems.forEach((it, i) => emitAttachmentSnippet(it, i, onTopItems.length, 'on_top'));
    frontItems.forEach((it, i) => emitAttachmentSnippet(it, i, frontItems.length, 'front'));
    behindItems.forEach((it, i) => emitAttachmentSnippet(it, i, behindItems.length, 'behind'));
    sideLeftItems.forEach((it, i) => emitAttachmentSnippet(it, i, sideLeftItems.length, 'side_left'));
    sideItems.forEach((it, i) => emitAttachmentSnippet(it, i, sideItems.length, 'side'));
    aroundItems.forEach((it, i) => emitAttachmentSnippet(it, i, aroundItems.length, 'around'));

    const translucentInsideSnippet = (insideItems.length > 0 && !isOpenBase) ? `
// Contenedor semitransparente para visibilizar el objeto interior
baseObj.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
        if (!m.emissive || m.emissive.getHex() === 0) {
            m.transparent = true;
            m.opacity = Math.min(m.opacity ?? 1, 0.36);
            m.depthWrite = false;
            m.needsUpdate = true;
        }
    });
});` : '';

    const isStackedBase = plan?.baseLayout === 'stack';
    const extraBaseCountSnippet = baseCount > 1 ? (
        isCrossedBase && baseCount === 2 ? `
// Dos copias cruzadas de ${baseRes.built.name}
baseObj.rotation.z = 0.44;
baseObj.position.x = -0.06;
const baseExtra_1 = ${baseIIFE};
baseExtra_1.rotation.z = -0.44;
baseExtra_1.position.x = 0.06;
group.add(baseExtra_1);` : (isStackedBase ? `
// Apilado vertical / pirámide de ${baseCount}× ${baseRes.built.name}
if (${baseCount} === 2) {
    const stackTop_1 = ${baseIIFE};
    stackTop_1.position.y += baseSize.y - 0.004;
    group.add(stackTop_1);
} else {
    const bCols = Math.ceil(${baseCount} / 2);
    const bGapS = baseSize.x + 0.04;
    baseObj.position.x -= ((bCols - 1) * bGapS) * 0.5;
    let placed = 1;
    for (let c = 1; c < bCols && placed < ${baseCount}; c++, placed++) {
        const extraB = ${baseIIFE};
        extraB.position.x = baseObj.position.x + c * bGapS;
        group.add(extraB);
    }
    const topCount = ${baseCount} - placed;
    for (let t = 0; t < topCount; t++) {
        const extraTop = ${baseIIFE};
        extraTop.position.x = (t - (topCount - 1) * 0.5) * bGapS;
        extraTop.position.y += baseSize.y - 0.006;
        group.add(extraTop);
    }
}` : `
// Réplicas adicionales del objeto base (${baseCount}×)
const bGap = Math.max(0.10, baseSize.x + 0.12);
const bStart = -((${baseCount} - 1) * bGap) * 0.5;
baseObj.position.x += bStart;
for (let bi = 1; bi < ${baseCount}; bi++) {
    const extraBase = ${baseIIFE};
    extraBase.position.x += bStart + bi * bGap;
    group.add(extraBase);
}`)
    ) : '';

    const baseScale = Number(plan?.baseScaleFactor || 1);
    const baseScaleSnippet = Math.abs(baseScale - 1) > 0.02 ? `\nbaseObj.scale.multiplyScalar(${baseScale.toFixed(2)});` : '';

    let compositeCode = `// ${capitalizeWords(truncateTitleClean(plan.original, 48))} (Composición Espacial Box3)
const group = new THREE.Group();
group.name = "EscenaCompuesta";

// 1. Modelo base
const baseObj = ${baseIIFE};${baseScaleSnippet}
group.add(baseObj);${translucentInsideSnippet}

const baseBox = new THREE.Box3().setFromObject(baseObj);
const baseSize = new THREE.Vector3();
const baseCenter = new THREE.Vector3();
baseBox.getSize(baseSize);
baseBox.getCenter(baseCenter);${extraBaseCountSnippet}
const baseBoxFull = new THREE.Box3().setFromObject(group);
baseBoxFull.getSize(baseSize);
baseBoxFull.getCenter(baseCenter);
let curLeftCursorX = baseBoxFull.min.x - 0.08;
let curSideCursorX = baseBoxFull.max.x + 0.08;
${blocks.join('\n')}

return group;`;

    compositeCode = applyGlobalModifiersToCode(compositeCode, plan, fullPal, {
        ...options,
        suggestedSocket: options.suggestedSocket || baseRes.built.socket
    });

    const basePrefix = baseCount > 1 ? `${baseCount}× ${baseRes.built.name}` : baseRes.built.name;
    const expDesc = attachmentNames
        ? `${basePrefix} combinado con ${attachmentNames}`
        : `${baseCount}× ${baseRes.built.name}${isCrossedBase ? ' cruzados' : ' agrupados'}`;

    return {
        name: capitalizeWords(truncateTitleClean(plan.original, 48)) || `${baseRes.built.name} Compuesto`,
        icon: baseRes.built.icon || '🧩',
        socket: baseRes.built.socket || 'rightHand',
        explanation: `Composición espacial automática (Box3): ${expDesc}.`,
        code: compositeCode
    };
}

/**
 * Genera código Three.js procedural a partir de un texto descriptivo (prompt)
 * soportando cláusulas compuestas, relaciones espaciales, erratas, palabras enseñadas,
 * cascada online en español, IA neuronal local (Transformers.js) y respaldo híbrido Gemini API.
 */
export async function generateThreeModelFromPrompt(prompt, suggestedSocket = 'rightHand', options = {}) {
    const cleanPrompt = (prompt || '').trim();
    if (!cleanPrompt) {
        throw new Error('Por favor ingresa una descripción o prompt para el modelo 3D.');
    }

    const plan = parseSpanishPromptPlan(cleanPrompt);
    const fullSem = analyzePromptSemantics(cleanPrompt);
    const fullPal = detectPalette(fullSem, options);
    const useGemini = typeof options.useGemini === 'boolean'
        ? options.useGemini
        : (options.allowGemini === false ? false : isGeminiThreeEnabled());

    const baseClauseOpts = plan.baseNegatedTerms?.length
        ? { ...options, clauseNegatedTerms: plan.baseNegatedTerms }
        : options;

    // Resolver objeto base
    const baseRes = await resolveSingleClause(plan.baseClause, suggestedSocket, baseClauseOpts);

    // Si hay objetos secundarios acoplados o cantidad múltiple en la base ("dos espadas cruzadas")
    if (plan.attachments.length > 0 || (plan.baseQuantity || 1) > 1) {
        const attachmentsRes = [];
        for (const att of plan.attachments) {
            const attOpts = att.negatedTerms?.length
                ? { ...options, clauseNegatedTerms: att.negatedTerms }
                : options;
            const res = await resolveSingleClause(att.clause, suggestedSocket, attOpts);
            attachmentsRes.push({
                ...res,
                conceptId: att.conceptId || res.conceptId,
                clause: att.clause,
                label: res.built.name || att.label,
                relation: att.relation,
                handSide: att.handSide || null,
                scaleFactor: att.scaleFactor || 1.0,
                qty: att.quantity
            });
        }

        const compositeBuilt = composeMultiObjectThreeCode(baseRes, attachmentsRes, plan, fullPal, {
            ...options,
            suggestedSocket
        });
        const cleanAttSummary = attachmentsRes
            .map(a => {
                const lbl = String(a.label || '').replace(/\b(en\s+la\s+mano|en\s+su\s+mano|en\s+mano)\b/gi, '').replace(/\s+/g, ' ').trim();
                return a.qty > 1 ? `${a.qty}× ${lbl}` : lbl;
            })
            .filter(Boolean)
            .join(' + ');
        const baseLbl = (plan.baseQuantity || 1) > 1 ? `${plan.baseQuantity}× ${baseRes.built.name}` : baseRes.built.name;
        return {
            ...compositeBuilt,
            resolutionMeta: {
                tier: 'multi_composite',
                sourceLabel: `Composición Box3: ${baseLbl}${cleanAttSummary ? ' + ' + cleanAttSummary : ''}`,
                matchedConcept: compositeBuilt.name
            }
        };
    }

    // Capa híbrida 4b: Síntesis con Gemini API (/api/generate-3d) cuando no hubo plantilla exacta o se fuerza Gemini
    const shouldUseGemini = options.allowGemini !== false && (
        Boolean(options.forceGemini) ||
        (useGemini && baseRes.tier === 'attribute_composer')
    );
    if (shouldUseGemini) {
        const geminiRes = await generateThreeCodeWithGemini(cleanPrompt, suggestedSocket, {
            onProgress: options.onGeminiProgress
        });
        if (geminiRes?.code) {
            const modCode = applyGlobalModifiersToCode(geminiRes.code, plan, fullPal, {
                ...options,
                suggestedSocket
            });
            const displayTitle = geminiRes.name || capitalizeWords(truncateTitleClean(cleanPrompt, 48));
            return {
                name: displayTitle,
                icon: geminiRes.icon || pickIconForPrompt(fullSem.normalized),
                socket: geminiRes.socket || suggestedSocket || 'rightHand',
                explanation: geminiRes.explanation || `Modelo generado con IA Gemini (${geminiRes.model}) en r128.`,
                code: modCode,
                resolutionMeta: {
                    tier: 'gemini_api',
                    sourceLabel: `IA Gemini (${geminiRes.model || 'gemini-4-hydrogen'})`,
                    matchedConcept: displayTitle
                }
            };
        }
    }

    // Objeto simple (con modificadores de escala, luz, acabado manual o centrado de pivote)
    const finalCode = applyGlobalModifiersToCode(baseRes.built.code, plan, fullPal, {
        ...options,
        suggestedSocket: options.suggestedSocket || baseRes.built.socket
    });
    return {
        ...baseRes.built,
        code: finalCode,
        resolutionMeta: {
            tier: baseRes.tier,
            sourceLabel: baseRes.sourceLabel,
            matchedConcept: baseRes.built.name,
            resolvedLabelEs: baseRes.onlineRes?.resolvedLabelEs,
            resolvedEn: baseRes.onlineRes?.resolvedEn
        }
    };
}

/* ======================================================
   DESPACHADOR UNIFICADO DE ARQUETIPOS 3D (90 MODELOS)
   ====================================================== */

function buildConceptById(conceptId, sem, pal, preferredSocket) {
    // 1. Intentar primero el catálogo extendido (objetos cotidianos, electrónica, cocina, vehículos, música, etc.)
    const extended = buildExtendedConceptModel(conceptId, sem, pal, preferredSocket);
    if (extended) return extended;

    // 2. Arquetipos clásicos de alta fidelidad ya implementados en este módulo
    switch (conceptId) {
        case 'metal_detector':
            return buildMetalDetectorModel(sem, pal, preferredSocket);
        case 'butterfly_net':
            return buildButterflyNetModel(sem, pal, preferredSocket);
        case 'scissors':
            return buildScissorsModel(sem, pal, preferredSocket);
        case 'flashlight':
            return buildFlashlightModel(sem, pal, preferredSocket);
        case 'wrench':
            return buildWrenchModel(sem, pal, preferredSocket);
        case 'screwdriver':
            return buildScrewdriverModel(sem, pal, preferredSocket);
        case 'magnifying_glass':
            return buildMagnifyingGlassModel(sem, pal, preferredSocket);
        case 'hammer':
            return buildAxeOrHammerModel(
                (sem.normalized.includes('martillo') || sem.normalized.includes('maz')) ? sem.normalized : `martillo ${sem.normalized}`,
                pal,
                preferredSocket
            );
        case 'axe':
            return buildAxeOrHammerModel(
                (sem.normalized.includes('hacha') || sem.normalized.includes('hachuela') || sem.normalized.includes('destral')) ? sem.normalized : `hacha ${sem.normalized}`,
                pal,
                preferredSocket
            );
        case 'pickaxe':
            return buildAxeOrHammerModel(
                (sem.normalized.includes('pico') || sem.normalized.includes('piqueta')) ? sem.normalized : `pico ${sem.normalized}`,
                pal,
                preferredSocket
            );
        case 'desk':
            return buildDeskOrTableModel(sem, pal, preferredSocket);
        case 'chair':
            return buildChairModel(sem, pal, preferredSocket);
        case 'bookcase':
            return buildBookcaseModel(sem, pal, preferredSocket);
        case 'bed':
            return buildBedModel(sem, pal, preferredSocket);
        case 'laptop':
            return buildLaptopModel(sem, pal, preferredSocket);
        case 'desktop_pc':
            return buildDesktopPcOrServerModel(sem, pal, preferredSocket);
        case 'monitor':
            return buildMonitorModel(sem, pal, preferredSocket);
        case 'drone':
            return buildDroneModel(sem, pal, preferredSocket);
        case 'antenna':
            return buildAntennaModel(sem, pal, preferredSocket);
        case 'barrel':
            return buildBarrelModel(sem, pal, preferredSocket);
        case 'crate':
            return buildCrateOrChestModel(sem, pal, preferredSocket);
        case 'can':
            return buildPotionOrBottleModel(analyzePromptSemantics(`lata ${sem.normalized}`), pal, preferredSocket);
        case 'potion':
            return buildPotionModel(sem.normalized, pal, preferredSocket);
        case 'streetlight':
            return buildStreetlightModel(sem, pal, preferredSocket);
        case 'lamp':
            return buildLampModel(sem, pal, preferredSocket);
        case 'signpost':
            return buildSignpostModel(sem, pal, preferredSocket);
        case 'door':
            return buildDoorModel(sem, pal, preferredSocket);
        case 'tree':
            return buildTreeModel(sem, pal, preferredSocket);
        case 'rock':
            return buildRockModel(sem, pal, preferredSocket);
        case 'campfire':
            return buildCampfireModel(sem, pal, preferredSocket);
        case 'sword':
            return buildSwordModel(sem, pal, preferredSocket);
        case 'shield':
            return buildShieldModel(sem.normalized, pal, preferredSocket);
        case 'torch':
            return buildTorchModel(sem, pal, preferredSocket);
        case 'staff':
            return buildStaffModel(sem, pal, preferredSocket);
        case 'radio':
            return buildRadioModel(sem.normalized, pal, preferredSocket);
        case 'backpack':
            return buildBackpackModel(sem.normalized, pal, preferredSocket);
        case 'crown':
            return buildHelmetOrHatModel(sem.normalized.startsWith('corona') ? sem.normalized : `corona ${sem.normalized}`, pal, preferredSocket);
        case 'helmet':
            return buildHelmetOrHatModel(sem.normalized.startsWith('casco') ? sem.normalized : `casco ${sem.normalized}`, pal, preferredSocket);
        default:
            return null;
    }
}


/* ======================================================
   DETECCIÓN DE PALETAS DE COLOR, MATERIALES Y ESTILOS
   ====================================================== */

export const SPANISH_COLOR_PALETTES = [
    { keys: ['azul', 'azulado', 'azulada', 'azulados', 'azuladas', 'azules', 'celeste', 'celestes', 'turquesa', 'marino', 'cian', 'cobalto', 'zafiro'], hex: '0x2563eb', glow: '0x38bdf8' },
    { keys: ['rojo', 'roja', 'rojos', 'rojas', 'rojizo', 'rojiza', 'rojizos', 'rojizas', 'carmesi', 'rubi', 'granate', 'escarlata', 'fuego', 'sangre'], hex: '0xdc2626', glow: '0xef4444' },
    { keys: ['verde', 'verdes', 'verdoso', 'verdosa', 'verdosos', 'verdosas', 'esmeralda', 'lima', 'oliva', 'musgo', 'menta'], hex: '0x16a34a', glow: '0x4ade80' },
    { keys: ['amarillo', 'amarilla', 'amarillos', 'amarillas', 'amarillento', 'amarillenta', 'oro', 'dorado', 'dorada', 'dorados', 'doradas', 'ambar'], hex: '0xeab308', glow: '0xfde047' },
    { keys: ['naranja', 'naranjas', 'anaranjado', 'anaranjada', 'anaranjados', 'anaranjadas', 'coral'], hex: '0xea580c', glow: '0xfb923c' },
    { keys: ['morado', 'morada', 'morados', 'moradas', 'purpura', 'purpuras', 'violeta', 'violetas', 'lila', 'lilas', 'magenta'], hex: '0x9333ea', glow: '0xc084fc' },
    { keys: ['negro', 'negra', 'negros', 'negras', 'negruzco', 'negruzca', 'oscuro', 'oscura', 'oscuros', 'oscuras', 'carbon', 'azabache'], hex: '0x18181b', glow: '0x52525b' },
    { keys: ['blanco', 'blanca', 'blancos', 'blancas', 'blanquecino', 'blanquecina', 'marfil', 'nieve'], hex: '0xf8fafc', glow: '0xffffff' },
    { keys: ['gris', 'grises', 'plateado', 'plateada', 'plateados', 'plateadas', 'plata', 'acero', 'plomo', 'cromo', 'cromado', 'cromada', 'titanio'], hex: '0x94a3b8', glow: '0xcbd5e1' },
    { keys: ['rosa', 'rosas', 'rosado', 'rosada', 'rosados', 'rosadas', 'fucsia'], hex: '0xec4899', glow: '0xf472b6' },
    { keys: ['marron', 'marrones', 'cafe', 'castano', 'castana', 'chocolate', 'bronce', 'cobre', 'terracota'], hex: '0x7c4a2d', glow: '0xd97706' },
    { keys: ['beige', 'crema', 'arena', 'vainilla'], hex: '0xe7d8c1', glow: '0xfef3c7' }
];

function tokenizePlainWords(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);
}

/**
 * Extrae un color específico asociado a ciertas partes o palabras clave dentro del prompt
 * usando coincidencia exacta por palabra (sin falsos positivos de subcadenas).
 */
function extractColorForKeywords(text, keywords, fallback) {
    if (!text) return fallback;
    const kwSet = new Set(keywords.map(k => tokenizePlainWords(k)[0]).filter(Boolean));
    const lowerNorm = String(text)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    // Buscar únicamente dentro de cada cláusula delimitada por conectores (evita sangrado cruzado entre piezas)
    const clauses = lowerNorm.split(/(?:,|\.|\by\b|\bcon\b|\bpero\b|\bque\b|\bdonde\b)/);
    for (const clause of clauses) {
        const words = tokenizePlainWords(clause);
        for (let i = 0; i < words.length; i++) {
            if (!kwSet.has(words[i])) continue;
            const winSet = new Set(
                words.length <= 7
                    ? words
                    : words.slice(Math.max(0, i - 4), Math.min(words.length, i + 6))
            );
            for (const c of SPANISH_COLOR_PALETTES) {
                if (c.keys.some(k => winSet.has(k))) {
                    return c;
                }
            }
        }
    }
    return fallback;
}

const VARIANT_PALETTES = [
    { primary: '0x0284c7', secondary: '0x1e293b', accent: '0xd4af37', glow: '0x38bdf8', metal: 0.5, rough: 0.35 },
    { primary: '0x0f766e', secondary: '0x134e4a', accent: '0xf59e0b', glow: '0x2dd4bf', metal: 0.45, rough: 0.3 },
    { primary: '0x7c3aed', secondary: '0x1e1b4b', accent: '0xe2e8f0', glow: '0xa78bfa', metal: 0.55, rough: 0.25 },
    { primary: '0xb45309', secondary: '0x292524', accent: '0xfde047', glow: '0xf59e0b', metal: 0.6, rough: 0.35 },
    { primary: '0xbe123c', secondary: '0x1f2937', accent: '0xfbbf24', glow: '0xfb7185', metal: 0.4, rough: 0.3 }
];

function detectPalette(sem, options = {}) {
    const raw = sem.original || sem.normalized;
    const tipCol = extractColorForKeywords(raw, ['punta', 'filo', 'cabeza', 'cabezal'], null);
    const bladeCol = extractColorForKeywords(raw, ['hoja', 'espada', 'cuchilla'], null);
    const guardCol = extractColorForKeywords(raw, ['guarda', 'borde', 'ribete', 'marco', 'aro'], null);
    const hiltCol = extractColorForKeywords(raw, ['empunadura', 'mango', 'asa'], null);
    const lightCol = extractColorForKeywords(raw, ['luz', 'brillo', 'energia', 'resplandor'], null);
    const eyeCol = extractColorForKeywords(raw, ['ojo', 'ojos', 'visor', 'visera', 'pupila'], null);
    const seatCol = extractColorForKeywords(raw, ['asiento', 'cojin', 'almohada'], null);
    const backCol = extractColorForKeywords(raw, ['respaldo'], null);
    const shadeCol = extractColorForKeywords(raw, ['pantalla', 'tulipa'], null);
    const roofCol = extractColorForKeywords(raw, ['tejado', 'techo', 'techado', 'cupula'], null);
    const stripeCol = extractColorForKeywords(raw, ['raya', 'rayas', 'franja', 'franjas'], null);
    const gemCol = extractColorForKeywords(raw, ['gema', 'gemas', 'diamante', 'rubi', 'zafiro', 'esmeralda', 'joya', 'joyas'], null);
    const doorCol = extractColorForKeywords(raw, ['puerta', 'puertas', 'porton'], null);

    const partColors = {
        ...(tipCol ? { tip: tipCol.hex } : {}),
        ...(bladeCol ? { blade: bladeCol.hex } : {}),
        ...(guardCol ? { guard: guardCol.hex, rim: guardCol.hex } : {}),
        ...(hiltCol ? { hilt: hiltCol.hex } : {}),
        ...(lightCol ? { light: lightCol.glow || lightCol.hex } : {}),
        ...(eyeCol ? { eyes: eyeCol.glow || eyeCol.hex } : {}),
        ...(seatCol ? { seat: seatCol.hex } : {}),
        ...(backCol ? { back: backCol.hex } : {}),
        ...(shadeCol ? { shade: shadeCol.hex } : {}),
        ...(roofCol ? { roof: roofCol.hex } : {}),
        ...(stripeCol ? { stripes: stripeCol.hex } : {}),
        ...(gemCol ? { gem: gemCol.hex } : {}),
        ...(doorCol ? { door: doorCol.hex } : {})
    };

    const isChrome = sem.has('cromo', 'cromado', 'plata', 'plateado', 'plateada', 'acero brillante', 'metalico');
    const isGold = sem.has('oro', 'dorado', 'dorada', 'aureo', 'doradas');
    const isBronze = sem.has('bronce', 'cobre', 'cobrizo');
    const isWood = sem.has('madera', 'roble', 'pino', 'caoba', 'nogal', 'rustico');
    const isNeonGamer = sem.has('gamer', 'gaming', 'cyberpunk', 'neon', 'rgb', 'futurista');

    const firstClause = (sem.normalized || '').split(/\bcon\b/)[0] || sem.normalized;
    const firstWords = new Set(firstClause.split(/\s+/).filter(Boolean));
    const firstSemHas = (...words) => words.some(w => (w.includes(' ') ? firstClause.includes(w) : firstWords.has(w)));

    const PART_SPECIFIC_KW = new Set([
        'ojo', 'ojos', 'visor', 'visera', 'pupila', 'tejado', 'techo', 'techado', 'cupula',
        'raya', 'rayas', 'franja', 'franjas', 'luz', 'brillo', 'energia', 'resplandor',
        'punta', 'filo', 'guarda', 'empunadura', 'mango', 'asa', 'borde', 'ribete',
        'asiento', 'cojin', 'almohada', 'almohadas', 'respaldo', 'pantalla', 'tulipa',
        'gema', 'gemas', 'diamante', 'rubi', 'zafiro', 'esmeralda', 'joya', 'joyas',
        'puerta', 'puertas', 'porton'
    ]);
    const bodyClauses = (sem.normalized || '')
        .split(/(?:\bcon\b|\by\b|,)/)
        .filter((cl, idx) => idx === 0 || !tokenizePlainWords(cl).some(w => PART_SPECIFIC_KW.has(w)));
    const bodyText = bodyClauses.join(' ').trim() || firstClause;
    const bodyWords = new Set(tokenizePlainWords(bodyText));
    const matchTone = (keys) => firstSemHas(...keys) || keys.some(w => (w.includes(' ') ? bodyText.includes(w) : bodyWords.has(w)));

    const variantIdx = Math.max(0, Number(options?.variantIndex || 0)) % VARIANT_PALETTES.length;
    const variantBase = VARIANT_PALETTES[variantIdx];

    const applyVariantIfRequested = (basePal) => {
        const overrideGlow = gemCol?.glow || gemCol?.hex || eyeCol?.glow || eyeCol?.hex || lightCol?.glow;
        const withEyeGlow = overrideGlow ? { ...basePal, glow: overrideGlow } : basePal;
        if (variantIdx === 0) return withEyeGlow;
        // Rotar acento / metal / brillo de forma armónica sin perder el color principal pedido
        const accents = ['0xd4af37', '0xe2e8f0', '0x38bdf8', '0xf59e0b', '0xa855f7'];
        const glows = ['0x38bdf8', '0x4ade80', '0xfbbf24', '0xc084fc', '0xfb7185'];
        return {
            ...withEyeGlow,
            accent: accents[variantIdx % accents.length],
            glow: overrideGlow || glows[variantIdx % glows.length],
            rough: Math.max(0.08, Math.min(0.9, (withEyeGlow.rough ?? 0.35) + (variantIdx % 2 === 0 ? -0.08 : 0.12)))
        };
    };

    if (firstSemHas('azul', 'azulado', 'azulada', 'azules', 'celeste', 'turquesa', 'cian', 'zafiro')) {
        return applyVariantIfRequested({
            primary: '0x2563eb',
            secondary: '0x1e293b',
            accent: isGold ? '0xf59e0b' : '0x38bdf8',
            glow: lightCol?.glow || '0x60a5fa',
            metal: isChrome ? 0.85 : 0.45,
            rough: 0.25,
            partColors
        });
    }
    if (firstSemHas('rojo', 'roja', 'rojos', 'rojas', 'rojizo', 'rojiza', 'carmesi', 'rubi', 'granate', 'escarlata')) {
        return applyVariantIfRequested({
            primary: '0xdc2626',
            secondary: isWood ? '0x5c3a21' : '0x1f2937',
            accent: isGold ? '0xf59e0b' : '0xffffff',
            glow: lightCol?.glow || '0xef4444',
            metal: isChrome ? 0.85 : 0.25,
            rough: isChrome ? 0.12 : 0.45,
            partColors
        });
    }
    if (firstSemHas('verde', 'verdes', 'verdoso', 'verdosa', 'esmeralda', 'musgo', 'lima')) {
        return applyVariantIfRequested({
            primary: '0x16a34a',
            secondary: isWood ? '0x4a2e18' : '0x111827',
            accent: '0x4ade80',
            glow: lightCol?.glow || '0x22c55e',
            metal: isChrome ? 0.8 : 0.2,
            rough: 0.4,
            partColors
        });
    }
    if (firstSemHas('amarillo', 'amarilla', 'amarillos', 'amarillas', 'amarillento', 'amarillenta', 'oro', 'dorado', 'dorada', 'dorados', 'doradas', 'ambar')) {
        return applyVariantIfRequested({
            primary: '0xeab308',
            secondary: '0x422006',
            accent: '0xfef08a',
            glow: lightCol?.glow || '0xfde047',
            metal: isGold ? 0.9 : 0.3,
            rough: 0.25,
            partColors
        });
    }
    if (firstSemHas('naranja', 'naranjas', 'anaranjado', 'anaranjada', 'anaranjados', 'anaranjadas', 'coral')) {
        return applyVariantIfRequested({
            primary: '0xea580c',
            secondary: '0x292524',
            accent: '0xfb923c',
            glow: lightCol?.glow || '0xf97316',
            metal: 0.35,
            rough: 0.3,
            partColors
        });
    }
    if (firstSemHas('morado', 'morada', 'morados', 'moradas', 'violeta', 'violetas', 'purpura', 'purpuras', 'amatista', 'lila', 'lilas', 'magenta')) {
        return applyVariantIfRequested({
            primary: '0x9333ea',
            secondary: '0x18181b',
            accent: '0xc084fc',
            glow: lightCol?.glow || '0xa855f7',
            metal: 0.35,
            rough: 0.3,
            partColors
        });
    }
    if (firstSemHas('blanco', 'blanca', 'blancos', 'blancas', 'blanquecino', 'blanquecina', 'marfil', 'nieve')) {
        return applyVariantIfRequested({
            primary: '0xf8fafc',
            secondary: '0xe2e8f0',
            accent: isChrome ? '0x94a3b8' : (isGold ? '0xd4af37' : '0x38bdf8'),
            glow: lightCol?.glow || '0xffffff',
            metal: isChrome ? 0.8 : 0.15,
            rough: 0.25,
            partColors
        });
    }
    if (firstSemHas('negro', 'negra', 'negros', 'negras', 'negruzco', 'negruzca', 'oscuro', 'oscura', 'carbon', 'azabache')) {
        return applyVariantIfRequested({
            primary: '0x18181b',
            secondary: '0x27272a',
            accent: isNeonGamer ? '0x06b6d4' : (isGold ? '0xf59e0b' : '0x71717a'),
            glow: lightCol?.glow || (isNeonGamer ? '0x22d3ee' : '0x3f3f46'),
            metal: 0.4,
            rough: 0.35,
            partColors
        });
    }
    if (firstSemHas('rosa', 'rosas', 'rosado', 'rosada', 'rosados', 'rosadas', 'fucsia')) {
        return applyVariantIfRequested({
            primary: '0xec4899',
            secondary: '0x831843',
            accent: isGold ? '0xfbbf24' : '0xf9a8d4',
            glow: lightCol?.glow || '0xf472b6',
            metal: isChrome ? 0.7 : 0.25,
            rough: 0.3,
            partColors
        });
    }
    if (firstSemHas('marron', 'marrones', 'cafe', 'castano', 'castana', 'chocolate', 'bronce', 'cobre', 'cobrizo', 'terracota')) {
        return applyVariantIfRequested({
            primary: isBronze ? '0xb45309' : '0x7c4a2d',
            secondary: '0x3b2314',
            accent: isGold ? '0xfbbf24' : '0xd97706',
            glow: lightCol?.glow || '0xf59e0b',
            metal: isBronze ? 0.82 : 0.15,
            rough: isBronze ? 0.26 : 0.7,
            partColors
        });
    }
    if (firstSemHas('gris', 'grises', 'ceniza', 'pizarra', 'plomo', 'titanio', 'acero', 'plata', 'plateado', 'plateada', 'plateados', 'plateadas', 'cromo', 'cromado', 'cromada')) {
        const isSilver = firstSemHas('plata', 'plateado', 'plateada', 'plateados', 'plateadas', 'cromo', 'cromado', 'cromada');
        return applyVariantIfRequested({
            primary: isSilver ? '0xcbd5e1' : '0x64748b',
            secondary: '0x334155',
            accent: isGold ? '0xf59e0b' : '0xcbd5e1',
            glow: lightCol?.glow || (isSilver ? '0xe2e8f0' : '0x94a3b8'),
            metal: isChrome ? 0.90 : 0.55,
            rough: isSilver ? 0.20 : 0.32,
            partColors
        });
    }
    if (firstSemHas('beige', 'crema', 'arena', 'vainilla')) {
        return applyVariantIfRequested({
            primary: '0xe7d8c1',
            secondary: '0x92785b',
            accent: isGold ? '0xd97706' : '0xfef3c7',
            glow: lightCol?.glow || '0xfde68a',
            metal: 0.1,
            rough: 0.65,
            partColors
        });
    }

    if (matchTone(['azul', 'azulado', 'azulada', 'azulados', 'azuladas', 'azules', 'celeste', 'celestes', 'turquesa', 'marino', 'cian', 'cobalto', 'zafiro'])) {
        return applyVariantIfRequested({
            primary: '0x2563eb',
            secondary: '0x1e293b',
            accent: isGold ? '0xf59e0b' : '0x38bdf8',
            glow: lightCol?.glow || '0x60a5fa',
            metal: isChrome ? 0.85 : 0.45,
            rough: 0.25,
            partColors
        });
    }
    if (matchTone(['rojo', 'roja', 'rojos', 'rojas', 'rojizo', 'rojiza', 'rojizos', 'rojizas', 'carmesi', 'rubi', 'fuego', 'sangre', 'lava', 'granate', 'escarlata'])) {
        return applyVariantIfRequested({
            primary: '0xdc2626',
            secondary: isWood ? '0x5c3a21' : '0x1f2937',
            accent: isGold ? '0xf59e0b' : '0xffffff',
            glow: lightCol?.glow || '0xef4444',
            metal: isChrome ? 0.85 : 0.25,
            rough: isChrome ? 0.12 : 0.45,
            partColors
        });
    }
    if (matchTone(['verde', 'verdes', 'verdoso', 'verdosa', 'verdosos', 'verdosas', 'esmeralda', 'toxico', 'radiactivo', 'musgo', 'planta', 'lima'])) {
        return applyVariantIfRequested({
            primary: '0x16a34a',
            secondary: isWood ? '0x4a2e18' : '0x111827',
            accent: '0x4ade80',
            glow: lightCol?.glow || '0x22c55e',
            metal: isChrome ? 0.8 : 0.2,
            rough: 0.4,
            partColors
        });
    }
    if (matchTone(['amarillo', 'amarilla', 'amarillos', 'amarillas', 'amarillento', 'amarillenta', 'oro', 'dorado', 'dorada', 'dorados', 'doradas', 'ambar'])) {
        return applyVariantIfRequested({
            primary: '0xeab308',
            secondary: '0x422006',
            accent: '0xfef08a',
            glow: lightCol?.glow || '0xfde047',
            metal: isGold ? 0.9 : 0.3,
            rough: 0.25,
            partColors
        });
    }
    if (matchTone(['naranja', 'naranjas', 'anaranjado', 'anaranjada', 'anaranjados', 'anaranjadas', 'coral'])) {
        return applyVariantIfRequested({
            primary: '0xea580c',
            secondary: '0x292524',
            accent: '0xfb923c',
            glow: lightCol?.glow || '0xf97316',
            metal: 0.35,
            rough: 0.3,
            partColors
        });
    }
    if (matchTone(['morado', 'morada', 'morados', 'moradas', 'violeta', 'violetas', 'purpura', 'purpuras', 'arcano', 'magico', 'magica', 'amatista', 'lila', 'lilas', 'magenta'])) {
        return applyVariantIfRequested({
            primary: '0x9333ea',
            secondary: '0x18181b',
            accent: '0xc084fc',
            glow: lightCol?.glow || '0xa855f7',
            metal: 0.35,
            rough: 0.3,
            partColors
        });
    }
    if (matchTone(['negro', 'negra', 'negros', 'negras', 'negruzco', 'negruzca', 'oscuro', 'oscura', 'sombra', 'tactico', 'carbon', 'azabache'])) {
        return applyVariantIfRequested({
            primary: '0x18181b',
            secondary: '0x27272a',
            accent: isNeonGamer ? '0x06b6d4' : (isGold ? '0xf59e0b' : '0x71717a'),
            glow: lightCol?.glow || (isNeonGamer ? '0x22d3ee' : '0x3f3f46'),
            metal: 0.4,
            rough: 0.35,
            partColors
        });
    }
    if (matchTone(['blanco', 'blanca', 'blancos', 'blancas', 'blanquecino', 'blanquecina', 'nieve', 'puro', 'marfil', 'minimalista'])) {
        return applyVariantIfRequested({
            primary: '0xf8fafc',
            secondary: '0xe2e8f0',
            accent: isChrome ? '0x94a3b8' : '0x38bdf8',
            glow: lightCol?.glow || '0xffffff',
            metal: isChrome ? 0.8 : 0.15,
            rough: 0.25,
            partColors
        });
    }
    if (matchTone(['rosa', 'rosas', 'rosado', 'rosada', 'rosados', 'rosadas', 'fucsia'])) {
        return applyVariantIfRequested({
            primary: '0xec4899',
            secondary: '0x831843',
            accent: isGold ? '0xfbbf24' : '0xf9a8d4',
            glow: lightCol?.glow || '0xf472b6',
            metal: isChrome ? 0.7 : 0.25,
            rough: 0.3,
            partColors
        });
    }
    if (matchTone(['marron', 'marrones', 'cafe', 'castano', 'castana', 'chocolate', 'bronce', 'cobre', 'cobrizo', 'terracota'])) {
        return applyVariantIfRequested({
            primary: isBronze ? '0xb45309' : '0x7c4a2d',
            secondary: '0x3b2314',
            accent: isGold ? '0xfbbf24' : '0xd97706',
            glow: lightCol?.glow || '0xf59e0b',
            metal: isBronze ? 0.82 : 0.15,
            rough: isBronze ? 0.26 : 0.7,
            partColors
        });
    }
    if (matchTone(['gris', 'grises', 'ceniza', 'pizarra', 'plomo', 'titanio', 'acero'])) {
        return applyVariantIfRequested({
            primary: '0x64748b',
            secondary: '0x334155',
            accent: isGold ? '0xf59e0b' : '0xcbd5e1',
            glow: lightCol?.glow || '0x94a3b8',
            metal: isChrome ? 0.85 : 0.55,
            rough: 0.32,
            partColors
        });
    }
    if (matchTone(['beige', 'crema', 'arena', 'vainilla'])) {
        return applyVariantIfRequested({
            primary: '0xe7d8c1',
            secondary: '0x92785b',
            accent: isGold ? '0xd97706' : '0xfef3c7',
            glow: lightCol?.glow || '0xfde68a',
            metal: 0.1,
            rough: 0.65,
            partColors
        });
    }
    if (isWood) {
        const woodTones = ['0x6e4726', '0x7c4a2d', '0x5c3a21', '0x855836', '0x4a2e18'];
        return applyVariantIfRequested({
            primary: woodTones[variantIdx % woodTones.length],
            secondary: '0x422a16',
            accent: isChrome ? '0xe2e8f0' : (isGold ? '0xd97706' : '0x292524'),
            glow: lightCol?.glow || '0xa16207',
            metal: 0.1,
            rough: 0.75,
            partColors
        });
    }
    if (isChrome) {
        return applyVariantIfRequested({
            primary: '0xf1f5f9',
            secondary: '0x334155',
            accent: '0x64748b',
            glow: lightCol?.glow || '0x94a3b8',
            metal: 0.88,
            rough: 0.1,
            partColors
        });
    }
    if (isGold) {
        return applyVariantIfRequested({
            primary: '0xf59e0b',
            secondary: '0x78350f',
            accent: '0xfef08a',
            glow: lightCol?.glow || '0xfbbf24',
            metal: 0.9,
            rough: 0.18,
            partColors
        });
    }

    return applyVariantIfRequested({
        ...variantBase,
        glow: eyeCol?.glow || eyeCol?.hex || lightCol?.glow || variantBase.glow,
        partColors
    });
}

/* ======================================================
   BUILDERS PROCEDURALES ESPECÍFICOS (THREE.JS)
   ====================================================== */

/**
 * 1. DETECTOR DE METALES (Con mástil, plato sensor, panel y soporte)
 * Soporta ensamblaje con mochila o modelo compacto de barra única en mano.
 */
function buildMetalDetectorModel(sem, pal, socket) {
    // Si el usuario especifica "una mano", "una sola mano", "una sola barra", "salo barra" (tolerancia a typo)
    // desactiva la mochila aunque aparezca alguna otra mención
    const explicitSoloBarra = sem.has(
        'una sola barra', 'sola barra', 'salo barra', 'solo barra', 'una barra', 
        'una mano', 'una sola mano', 'mano sola', 'sin mochila', 'de mano', 'solo mano'
    );
    const hasBackpack = !explicitSoloBarra && sem.has('mochila', 'bolsa', 'arnes', 'petate', 'mochila con detector', 'detector con mochila');

    // Detección contextual de color para estructura / mástil
    const structColor = extractColorForKeywords(
        sem.original || sem.normalized,
        ['estructura', 'mastil', 'barra', 'cuerpo', 'chasis', 'mango', 'tubo', 'vara', 'empunadura'],
        { hex: pal.primary !== '0x0284c7' ? pal.primary : '0x2563eb', glow: '0x38bdf8' }
    );

    // Detección contextual de color para el plato / círculo detector del suelo
    const coilColor = extractColorForKeywords(
        sem.original || sem.normalized,
        ['circulo', 'plato', 'bobina', 'disco', 'sensor', 'cabezal', 'suelo', 'escaneo', 'escanea', 'circulo detector'],
        { hex: pal.secondary !== '0x1e293b' ? pal.secondary : '0xdc2626', glow: '0xef4444' }
    );

    const accentColor = pal.accent || '0xd4af37';
    const screenGlow = structColor.glow || pal.glow;

    let code = `// Detector de Metales Ergonómico
const group = new THREE.Group();
group.name = "DetectorDeMetales";

// Materiales de alta fidelidad con soporte de colores personalizados
const shaftMat = new THREE.MeshStandardMaterial({ color: ${structColor.hex}, metalness: 0.85, roughness: 0.25 });
const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
const accentMat = new THREE.MeshStandardMaterial({ color: ${accentColor}, metalness: 0.4, roughness: 0.3 });
const screenMat = new THREE.MeshStandardMaterial({ color: ${screenGlow}, emissive: ${structColor.hex}, emissiveIntensity: 1.2, roughness: 0.1 });
const coilMat = new THREE.MeshStandardMaterial({ color: ${coilColor.hex}, metalness: 0.65, roughness: 0.3, emissive: ${coilColor.hex}, emissiveIntensity: 0.25 });

// 1. Mástil telescópico central con inclinación ergonómica
const shaftGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.95, 16);
const shaft = new THREE.Mesh(shaftGeo, shaftMat);
shaft.position.set(0, 0.15, -0.15);
shaft.rotation.x = 0.28; // Inclinación hacia adelante
group.add(shaft);

// 2. Empuñadura ergonómica de goma
const gripGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.18, 16);
const grip = new THREE.Mesh(gripGeo, rubberMat);
grip.position.set(0, 0.32, -0.09);
grip.rotation.x = 0.28;
group.add(grip);

// 3. Apoyabrazos en 'U' (codo / antebrazo)
const cuffGeo = new THREE.TorusGeometry(0.065, 0.014, 12, 24, Math.PI);
const cuff = new THREE.Mesh(cuffGeo, shaftMat);
cuff.position.set(0, 0.46, -0.04);
cuff.rotation.x = Math.PI / 2 + 0.28;
group.add(cuff);

// 4. Caja de control con pantalla y botonera
const boxGeo = new THREE.BoxGeometry(0.09, 0.12, 0.07);
const controlBox = new THREE.Mesh(boxGeo, accentMat);
controlBox.position.set(0, 0.24, -0.14);
controlBox.rotation.x = 0.28;
group.add(controlBox);

// Pantalla LCD digital emisiva
const screenGeo = new THREE.PlaneGeometry(0.065, 0.05);
const screen = new THREE.Mesh(screenGeo, screenMat);
screen.position.set(0, 0.25, -0.10);
screen.rotation.x = 0.28;
group.add(screen);

// Diales de ajuste
const dialGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.01, 12);
const dial1 = new THREE.Mesh(dialGeo, rubberMat);
dial1.position.set(-0.025, 0.20, -0.11);
dial1.rotation.x = Math.PI / 2 + 0.28;
group.add(dial1);
const dial2 = new THREE.Mesh(dialGeo, rubberMat);
dial2.position.set(0.025, 0.20, -0.11);
dial2.rotation.x = Math.PI / 2 + 0.28;
group.add(dial2);

// 5. Rótula inferior y Bobina / Plato sensor de búsqueda
const jointGeo = new THREE.SphereGeometry(0.024, 12, 12);
const joint = new THREE.Mesh(jointGeo, rubberMat);
joint.position.set(0, -0.28, -0.29);
group.add(joint);

// Bobina de búsqueda circular (Search Coil)
const coilRingGeo = new THREE.TorusGeometry(0.14, 0.018, 16, 32);
const coilRing = new THREE.Mesh(coilRingGeo, coilMat);
coilRing.position.set(0, -0.30, -0.29);
coilRing.rotation.x = Math.PI / 2; // Paralelo al suelo
group.add(coilRing);

// Rayos o brazos del plato sensor
const crossGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8);
const crossX = new THREE.Mesh(crossGeo, coilMat);
crossX.position.set(0, -0.30, -0.29);
crossX.rotation.z = Math.PI / 2;
group.add(crossX);
const crossZ = new THREE.Mesh(crossGeo, coilMat);
crossZ.position.set(0, -0.30, -0.29);
crossZ.rotation.x = Math.PI / 2;
group.add(crossZ);
`;

    if (hasBackpack) {
        code += `
// 6. Mochila de expedición acoplada
const bagMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.85 });
const strapMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

const packBodyGeo = new THREE.BoxGeometry(0.24, 0.34, 0.16);
const packBody = new THREE.Mesh(packBodyGeo, bagMat);
packBody.position.set(0, 0.15, 0.28);
group.add(packBody);

// Bolsillo exterior de la mochila
const pocketGeo = new THREE.BoxGeometry(0.18, 0.16, 0.08);
const pocket = new THREE.Mesh(pocketGeo, accentMat);
pocket.position.set(0, 0.10, 0.39);
group.add(pocket);

// Cable espiral que conecta la mochila con la caja del detector
const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.10, 0.30),
    new THREE.Vector3(0.12, 0.05, 0.15),
    new THREE.Vector3(0.06, 0.15, -0.05),
    new THREE.Vector3(0, 0.20, -0.14)
]);
const cableGeo = new THREE.TubeGeometry(cableCurve, 20, 0.008, 8, false);
const cable = new THREE.Mesh(cableGeo, rubberMat);
group.add(cable);
`;
    }

    code += `\nreturn group;`;

    return {
        name: hasBackpack ? 'Detector con Mochila' : 'Detector de Metales',
        icon: '📡',
        socket: hasBackpack ? 'back' : (socket || 'rightHand'),
        explanation: 'Detector de metales ergonómico con plato de inducción, mástil regulable, pantalla LCD' + (hasBackpack ? ' y mochila de batería conectada.' : '.'),
        code
    };
}

/**
 * 2. CAZAMARIPOSAS (Mango largo, aro superior y red cónica semitransparente)
 */
function buildButterflyNetModel(sem, pal, socket) {
    const isMetalHandle = sem.has('aluminio', 'metal', 'acero', 'plata');
    const handleColor = isMetalHandle ? '0x94a3b8' : '0xa16207';

    const code = `// Cazamariposas con Red de Malla
const group = new THREE.Group();
group.name = "Cazamariposas";

// Materiales
const handleMat = new THREE.MeshStandardMaterial({ 
    color: ${handleColor}, 
    roughness: ${isMetalHandle ? '0.2' : '0.7'}, 
    metalness: ${isMetalHandle ? '0.85' : '0.05'} 
});
const rimMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9, roughness: 0.2 });
const gripMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
const netMat = new THREE.MeshStandardMaterial({ 
    color: ${pal.primary}, 
    wireframe: true, 
    transparent: true, 
    opacity: 0.75, 
    roughness: 0.8 
});

// 1. Mango largo esbelto
const handleGeo = new THREE.CylinderGeometry(0.012, 0.014, 1.10, 16);
const handle = new THREE.Mesh(handleGeo, handleMat);
handle.position.set(0, 0.10, 0);
group.add(handle);

// Empuñadura en la base
const gripGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.22, 16);
const grip = new THREE.Mesh(gripGeo, gripMat);
grip.position.set(0, -0.38, 0);
group.add(grip);

// Tapa inferior del mango
const capGeo = new THREE.SphereGeometry(0.018, 12, 12);
const cap = new THREE.Mesh(capGeo, rimMat);
cap.position.set(0, -0.49, 0);
group.add(cap);

// 2. Aro metálico superior (Hoop)
const rimGeo = new THREE.TorusGeometry(0.18, 0.012, 16, 32);
const rim = new THREE.Mesh(rimGeo, rimMat);
rim.position.set(0, 0.65, -0.06);
rim.rotation.x = Math.PI / 2 + 0.25;
group.add(rim);

// Conector de fijación entre aro y mástil
const collarGeo = new THREE.CylinderGeometry(0.02, 0.018, 0.06, 16);
const collar = new THREE.Mesh(collarGeo, rimMat);
collar.position.set(0, 0.62, 0);
group.add(collar);

// 3. Bolsa cónica de red de tela (colgando con gracia)
const netGeo = new THREE.ConeGeometry(0.18, 0.45, 24, 12, true);
const net = new THREE.Mesh(netGeo, netMat);
net.position.set(0, 0.48, -0.20);
net.rotation.x = -Math.PI / 2 + 0.35;
group.add(net);

// Suavizado interior de la red
const innerNetGeo = new THREE.SphereGeometry(0.07, 12, 12);
const innerNet = new THREE.Mesh(innerNetGeo, new THREE.MeshStandardMaterial({
    color: ${pal.glow},
    transparent: true,
    opacity: 0.25
}));
innerNet.position.set(0, 0.38, -0.32);
group.add(innerNet);

return group;`;

    return {
        name: 'Cazamariposas',
        icon: '🦋',
        socket: socket || 'rightHand',
        explanation: 'Cazamariposas con mango alargado, aro metálico y red de malla traslúcida flexible.',
        code
    };
}

/**
 * 3. TIJERAS (Dos hojas afiladas cruzadas, eje pivotante y ojetes ergonómicos)
 */
function buildScissorsModel(sem, pal, socket) {
    const code = `// Tijeras de Precisión
const group = new THREE.Group();
group.name = "Tijeras";

// Materiales
const steelMat = new THREE.MeshStandardMaterial({ 
    color: 0xf8fafc, 
    metalness: 0.95, 
    roughness: 0.08 
});
const pivotMat = new THREE.MeshStandardMaterial({ 
    color: 0xd4af37, 
    metalness: 0.9, 
    roughness: 0.2 
});
const handleColor = ${pal.primary};
const handleMat = new THREE.MeshStandardMaterial({ 
    color: handleColor, 
    roughness: 0.3, 
    metalness: 0.2 
});

// Eje o tornillo central pivotante
const pinGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.025, 16);
const pin = new THREE.Mesh(pinGeo, pivotMat);
pin.rotation.x = Math.PI / 2;
group.add(pin);

// --- HOJA Y ANILLA 1 (Inclinada a la izquierda) ---
const blade1Group = new THREE.Group();

// Hoja 1 afilada
const blade1Geo = new THREE.BoxGeometry(0.016, 0.22, 0.005);
const blade1 = new THREE.Mesh(blade1Geo, steelMat);
blade1.position.set(0, 0.10, 0);
blade1Group.add(blade1);

// Filo biselado
const tip1Geo = new THREE.ConeGeometry(0.016, 0.05, 4);
const tip1 = new THREE.Mesh(tip1Geo, steelMat);
tip1.position.set(0, 0.23, 0);
tip1.rotation.y = Math.PI / 4;
blade1Group.add(tip1);

// Anilla de agarre 1
const loop1Geo = new THREE.TorusGeometry(0.045, 0.010, 16, 24);
const loop1 = new THREE.Mesh(loop1Geo, handleMat);
loop1.position.set(-0.035, -0.10, 0);
blade1Group.add(loop1);

// Vástago de conexión hacia la anilla
const stem1Geo = new THREE.CylinderGeometry(0.008, 0.010, 0.10, 8);
const stem1 = new THREE.Mesh(stem1Geo, handleMat);
stem1.position.set(-0.018, -0.05, 0);
stem1.rotation.z = 0.25;
blade1Group.add(stem1);

blade1Group.rotation.z = 0.22; // Ángulo de apertura
group.add(blade1Group);

// --- HOJA Y ANILLA 2 (Inclinada a la derecha) ---
const blade2Group = new THREE.Group();

const blade2 = new THREE.Mesh(blade1Geo, steelMat);
blade2.position.set(0, 0.10, 0.006);
blade2Group.add(blade2);

const tip2 = new THREE.Mesh(tip1Geo, steelMat);
tip2.position.set(0, 0.23, 0.006);
tip2.rotation.y = Math.PI / 4;
blade2Group.add(tip2);

const loop2 = new THREE.Mesh(loop1Geo, handleMat);
loop2.position.set(0.035, -0.10, 0.006);
blade2Group.add(loop2);

const stem2 = new THREE.Mesh(stem1Geo, handleMat);
stem2.position.set(0.018, -0.05, 0.006);
stem2.rotation.z = -0.25;
blade2Group.add(stem2);

blade2Group.rotation.z = -0.22; // Ángulo de apertura simétrico
group.add(blade2Group);

return group;`;

    return {
        name: 'Tijeras',
        icon: '✂️',
        socket: socket || 'rightHand',
        explanation: 'Tijeras de acero inoxidable pulido con doble hoja afilada cruzada y mangos ergonómicos.',
        code
    };
}

/**
 * 4. ORDENADOR PORTÁTIL / LAPTOP
 */
function buildLaptopModel(sem, pal, socket) {
    const isGaming = sem.has('gamer', 'gaming', 'rgb', 'potente');
    const isClosed = sem.has('cerrado', 'cerrada', 'cerrados', 'cerradas', 'plegado', 'plegada');
    const bodyColor = isGaming ? '0x0f172a' : (pal.primary !== '0x0284c7' ? pal.primary : '0x334155');
    const screenColor = pal.glow;

    const code = `// Ordenador Portátil Ultra Slim (${isClosed ? 'Cerrado' : 'Con UI Procedural'})
const group = new THREE.Group();
group.name = "${isClosed ? 'PortatilCerrado' : 'OrdenadorPortatil'}";

let screenTex = null;
if (!${isClosed} && typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 160;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#09111e';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('ACADEMY STUDIO 3D // v4', 8, 12);
    // Líneas de código simuladas y ventana 3D
    const cols = ['#4ade80', '#38bdf8', '#fbbf24', '#c084fc'];
    for (let i = 0; i < 8; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(10, 28 + i * 13, 35 + ((i * 29) % 70), 6);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(142, 28, 100, 96);
    ctx.beginPath();
    ctx.arc(192, 76, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 142, 256, 18);
    screenTex = new THREE.CanvasTexture(cv);
}

// Materiales
const chassisMat = new THREE.MeshStandardMaterial({ color: ${bodyColor}, metalness: 0.8, roughness: 0.25 });
const keyboardMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.8 });
const screenMat = new THREE.MeshStandardMaterial({ 
    color: ${isClosed} ? 0x09111e : (screenTex ? 0xffffff : ${screenColor}),
    map: ${isClosed} ? null : screenTex,
    emissive: ${isClosed} ? 0x000000 : ${pal.primary}, 
    emissiveMap: ${isClosed} ? null : screenTex,
    emissiveIntensity: ${isClosed} ? 0 : 0.85, 
    roughness: 0.12 
});
const hingeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.1 });

// 1. Base del chasis inferior
const baseGeo = new THREE.BoxGeometry(0.38, 0.018, 0.26);
const base = new THREE.Mesh(baseGeo, chassisMat);
base.position.set(0, 0.009, 0);
group.add(base);

// Zona del teclado (rehundido)
const kbGeo = new THREE.BoxGeometry(0.32, 0.004, 0.14);
const keyboard = new THREE.Mesh(kbGeo, keyboardMat);
keyboard.position.set(0, 0.019, -0.02);
group.add(keyboard);

// Trackpad
const padGeo = new THREE.BoxGeometry(0.12, 0.002, 0.07);
const pad = new THREE.Mesh(padGeo, chassisMat);
pad.position.set(0, 0.019, 0.08);
group.add(pad);

// 2. Bisagra cilíndrica
const hingeGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.34, 16);
const hinge = new THREE.Mesh(hingeGeo, hingeMat);
hinge.position.set(0, 0.018, -0.13);
hinge.rotation.z = Math.PI / 2;
group.add(hinge);

// 3. Tapa con pantalla (${isClosed ? 'cerrada sobre la base' : 'abierta en ángulo de ~115 grados'})
const lidGroup = new THREE.Group();
lidGroup.position.set(0, ${isClosed ? '0.025' : '0.018'}, -0.13);
lidGroup.rotation.x = ${isClosed ? '0' : '-1.95'};

// Chasis de la tapa
const lidGeo = new THREE.BoxGeometry(0.38, 0.012, 0.26);
const lid = new THREE.Mesh(lidGeo, chassisMat);
lid.position.set(0, 0, 0.13);
lidGroup.add(lid);

// Panel de pantalla
const screenGeo = new THREE.PlaneGeometry(0.34, 0.22);
const screen = new THREE.Mesh(screenGeo, screenMat);
screen.position.set(0, ${isClosed ? '-0.0065' : '0.007'}, 0.13);
screen.rotation.x = ${isClosed ? 'Math.PI / 2' : '-Math.PI / 2'};
lidGroup.add(screen);

group.add(lidGroup);
${isClosed ? '' : `
// Luz emitida por la pantalla
const light = new THREE.PointLight(${screenColor}, 1.2, 2.5);
light.position.set(0, 0.15, -0.05);
group.add(light);`}

return group;`;

    return {
        name: isClosed ? 'Portátil Cerrado' : (isGaming ? 'Portátil Gaming RGB' : 'Ordenador Portátil'),
        icon: '💻',
        socket: socket || 'rightHand',
        explanation: isClosed
            ? 'Portátil cerrado con bisagra sellada, chasis metálico estilizado y pantalla apagada.'
            : 'Portátil estilizado con chasis metálico, teclado empotrado, pantalla UI CanvasTexture y trackpad.',
        code
    };
}

/**
 * 5. MESA / ESCRITORIO (Con soporte de objetos compuestos y veta de madera CanvasTexture)
 */
function buildDeskOrTableModel(sem, pal, socket) {
    const hasLaptop = sem.has('portatil', 'laptop', 'ordenador', 'compu', 'pantalla');
    const hasLamp = sem.has('lampara', 'flexo', 'luz');
    const isGlass = sem.has('cristal', 'vidrio', 'transparente');
    const isRound = sem.has('redondo', 'redonda', 'circular');
    const noLegs = sem.isNegated('pata', 'patas', 'soporte', 'base');
    const topColorHex = isGlass
        ? (pal.primary !== '0x0284c7' ? pal.primary : '0xdbeafe')
        : (pal.primary !== '0x0284c7' ? pal.primary : '0x6e4726');

    let code = `// Mesa / Escritorio Modular
const group = new THREE.Group();
group.name = "MesaEscritorio";

let woodTex = null;
if (!${isGlass ? 'true' : 'false'} && typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 3) {
        const shade = 215 + Math.floor(Math.sin(y * 0.28) * 18);
        ctx.fillStyle = \`rgb(\${shade},\${shade - 8},\${shade - 16})\`;
        ctx.fillRect(0, y, 256, 2);
    }
    woodTex = new THREE.CanvasTexture(cv);
}

// Materiales
const topMat = new THREE.MeshStandardMaterial({ 
    color: ${topColorHex}, 
    map: woodTex,
    roughness: ${isGlass ? '0.06' : '0.6'}, 
    metalness: ${isGlass ? '0.15' : '0.1'},
    transparent: ${isGlass ? 'true' : 'false'},
    opacity: ${isGlass ? '0.42' : '1.0'},
    depthWrite: ${isGlass ? 'false' : 'true'}
});
const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.2 });

${isRound ? `// 1. Tablero redondo
const topGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.05, 32);
const top = new THREE.Mesh(topGeo, topMat);
top.position.set(0, 0.72, 0);
group.add(top);

// 2. Patas radiales
const legGeo = new THREE.CylinderGeometry(0.024, 0.022, 0.70, 16);
const offsets = [
    [-0.30, 0.35, -0.30],
    [0.30, 0.35, -0.30],
    [-0.30, 0.35, 0.30],
    [0.30, 0.35, 0.30]
];` : `// 1. Tablero principal
const topGeo = new THREE.BoxGeometry(1.20, 0.05, 0.65);
const top = new THREE.Mesh(topGeo, topMat);
top.position.set(0, 0.72, 0);
group.add(top);

// 2. Cuatro patas metálicas resistentes
const legGeo = new THREE.CylinderGeometry(0.024, 0.022, 0.70, 16);
const offsets = [
    [-0.52, 0.35, -0.26],
    [0.52, 0.35, -0.26],
    [-0.52, 0.35, 0.26],
    [0.52, 0.35, 0.26]
];`}
${noLegs ? '// Sin patas por negación explícita' : `offsets.forEach(([x, y, z]) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(x, y, z);
    group.add(leg);
    // Taco de goma en la base
    const footGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.02, 12);
    const foot = new THREE.Mesh(footGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
    foot.position.set(x, 0.01, z);
    group.add(foot);
});`}
`;

    if (hasLaptop) {
        code += `
// 3. Portátil integrado ampliado sobre el escritorio
const lapChassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.15 });
const lapKeyboardMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 });
const lapScreenMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.primary}, emissiveIntensity: 1.2 });

// Base del portátil ampliada
const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.024, 0.40), lapChassisMat);
lapBase.position.set(0, 0.757, 0.05);
group.add(lapBase);

// Teclado integrado
const lapKeyboard = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.004, 0.17), lapKeyboardMat);
lapKeyboard.position.set(0, 0.771, 0.00);
group.add(lapKeyboard);

// Tapa y pantalla abierta ampliada
const lapLidGroup = new THREE.Group();
lapLidGroup.position.set(0, 0.769, -0.15);
lapLidGroup.rotation.x = -1.90;

const lapLid = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.016, 0.40), lapChassisMat);
lapLid.position.set(0, 0, 0.20);
lapLidGroup.add(lapLid);

const lapScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), lapScreenMat);
lapScreen.position.set(0, 0.009, 0.20);
lapScreen.rotation.x = -Math.PI / 2;
lapLidGroup.add(lapScreen);

const lapScreenInner = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), lapScreenMat);
lapScreenInner.position.set(0, -0.009, 0.20);
lapScreenInner.rotation.x = Math.PI / 2;
lapLidGroup.add(lapScreenInner);

group.add(lapLidGroup);

// Luz del portátil iluminando el escritorio
const lapLight = new THREE.PointLight(${pal.glow}, 1.15, 2.2);
lapLight.position.set(0, 0.98, 0.02);
group.add(lapLight);
`;
    }

    if (hasLamp) {
        code += `
// 4. Flexo / Lámpara de escritorio
const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 16), legMat);
lampBase.position.set(0.42, 0.75, -0.15);
group.add(lampBase);

const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.35, 8), legMat);
lampArm.position.set(0.42, 0.92, -0.15);
lampArm.rotation.z = -0.20;
group.add(lampArm);

const shadeMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.5, roughness: 0.3 });
const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.10, 16, 1, true), shadeMat);
lampShade.position.set(0.36, 1.05, -0.15);
lampShade.rotation.z = Math.PI / 4;
group.add(lampShade);

const lampLight = new THREE.PointLight(0xffedd5, 1.5, 3.0);
lampLight.position.set(0.34, 1.02, -0.15);
group.add(lampLight);
`;
    }

    code += `\nreturn group;`;

    return {
        name: hasLaptop ? 'Escritorio con Portátil' : 'Mesa de Trabajo',
        icon: '🪑',
        socket: socket || 'rightHand',
        explanation: 'Mesa robusta con tablero amplio, patas metálicas reforzadas' + (hasLaptop ? ' y ordenador portátil abierto.' : '.'),
        code
    };
}

/**
 * 6. SILLA / SILLÓN / SILLA GAMER
 */
function buildChairModel(sem, pal, socket) {
    const isThrone = sem.has('trono', 'real', 'rey', 'reina', 'monarca', 'imperial');
    const isGaming = !isThrone && sem.has('gamer', 'gaming', 'oficina');
    const noBack = !isThrone && sem.isNegated('respaldo', 'espalda', 'apoyo');
    const noArms = noBack || sem.isNegated('brazo', 'brazos', 'reposabrazos', 'apoyabrazos');

    if (isThrone) {
        const throneMetal = pal.primary === '0x0284c7' ? '0xd4af37' : pal.primary;
        const velvetCol = pal.primary === '0xdc2626' || pal.primary === '0x9333ea' ? pal.primary : '0x991b1b';
        const trimCol = pal.accent || '0xfbbf24';
        const throneCode = `// Trono Real Ornamentado
const group = new THREE.Group();
group.name = "TronoReal";

const frameMat = new THREE.MeshStandardMaterial({ color: ${throneMetal}, metalness: 0.86, roughness: 0.24 });
const trimMat = new THREE.MeshStandardMaterial({ color: ${trimCol}, metalness: 0.92, roughness: 0.18 });
const velvetMat = new THREE.MeshStandardMaterial({ color: ${velvetCol}, roughness: 0.85, metalness: 0.05 });

// Pedestal inferior escalonado y patas talladas
const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.62), frameMat);
plinth.position.set(0, 0.06, 0);
group.add(plinth);

[[-0.26, -0.22], [0.26, -0.22], [-0.26, 0.22], [0.26, 0.22]].forEach(([lx, lz]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 12), frameMat);
    pillar.position.set(lx, 0.28, lz);
    group.add(pillar);
});

// Asiento y cojín de terciopelo
const seatFrame = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.08, 0.54), frameMat);
seatFrame.position.set(0, 0.45, 0);
group.add(seatFrame);

const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.07, 0.46), velvetMat);
cushion.position.set(0, 0.52, 0.02);
group.add(cushion);

// Respaldo alto real con tapizado y pináculos
const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.92, 0.08), frameMat);
backFrame.position.set(0, 0.92, -0.24);
group.add(backFrame);

const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.04), velvetMat);
backPad.position.set(0, 0.92, -0.20);
group.add(backPad);

const crownArch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16, 1, false, 0, Math.PI), trimMat);
crownArch.rotation.z = Math.PI / 2;
crownArch.rotation.y = Math.PI / 2;
crownArch.position.set(0, 1.38, -0.24);
group.add(crownArch);

[-0.28, 0, 0.28].forEach((fx, idx) => {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(idx === 1 ? 0.055 : 0.038, idx === 1 ? 0.18 : 0.13, 8), trimMat);
    spire.position.set(fx, idx === 1 ? 1.62 : 1.44, -0.24);
    group.add(spire);
});
${noArms ? '' : `
// Brazos reales con remates frontales
[-0.27, 0.27].forEach(ax => {
    const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.50), frameMat);
    armBar.position.set(ax, 0.68, 0.01);
    group.add(armBar);
    const armFront = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.22, 12), frameMat);
    armFront.position.set(ax, 0.56, 0.22);
    group.add(armFront);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), trimMat);
    finial.position.set(ax, 0.73, 0.24);
    group.add(finial);
});`}

return group;`;
        return {
            name: 'Trono Real',
            icon: '👑',
            socket: socket || 'rightHand',
            explanation: 'Trono real ornamentado con zócalo escalonado, cojín de terciopelo, respaldo coronado con pináculos y reposabrazos dorados.',
            code: throneCode
        };
    }

    const isWoodChair = !isGaming && sem.has('madera', 'roble', 'pino', 'nogal', 'caoba');
    const woodTone = sem.has('nogal', 'caoba') ? '0x4a2e1b' : (sem.has('pino') ? '0xb48454' : '0x7c4a2d');
    const defaultSeat = isWoodChair ? woodTone : (isGaming || pal.primary !== '0x0284c7' ? pal.primary : (pal.secondary || '0x422a16'));
    const seatColor = pal.partColors?.seat || defaultSeat;
    const backColor = pal.partColors?.back || (isWoodChair ? (pal.primary !== '0x0284c7' && !pal.partColors?.seat ? pal.primary : woodTone) : seatColor);
    const frameColor = isWoodChair ? (pal.secondary !== '0x1e293b' ? pal.secondary : '0x5c3a21') : '0x1e293b';

    const code = `// ${noBack ? 'Taburete' : (isWoodChair ? 'Silla de Madera' : 'Silla Ergonómica')}
const group = new THREE.Group();
group.name = "Silla";

// Materiales
const cushionMat = new THREE.MeshStandardMaterial({ color: ${seatColor}, roughness: 0.65, metalness: 0.08 });
const backMat = new THREE.MeshStandardMaterial({ color: ${backColor}, roughness: ${isWoodChair ? '0.78' : '0.65'}, metalness: ${isWoodChair ? '0.06' : '0.1'} });
const frameMat = new THREE.MeshStandardMaterial({ color: ${frameColor}, metalness: ${isWoodChair ? '0.08' : '0.85'}, roughness: ${isWoodChair ? '0.78' : '0.2'} });

// 1. Asiento acolchado${isWoodChair ? ' y marco de madera' : ''}
${isWoodChair ? `const seatFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.46), frameMat);
seatFrame.position.set(0, 0.44, 0);
group.add(seatFrame);
const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.42), cushionMat);
seat.position.set(0, 0.485, 0.01);
group.add(seat);` : `const seatGeo = new THREE.BoxGeometry(0.48, 0.08, 0.46);
const seat = new THREE.Mesh(seatGeo, cushionMat);
seat.position.set(0, 0.46, 0);
group.add(seat);`}
${noBack ? '' : `
// 2. Respaldo ergonómico
const backGeo = new THREE.BoxGeometry(0.44, 0.56, 0.07);
const back = new THREE.Mesh(backGeo, backMat);
back.position.set(0, 0.74, -0.20);
back.rotation.x = -0.08;
group.add(back);
`}
${isWoodChair ? `// 3. Cuatro patas clásicas de madera
[[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 10), frameMat);
    leg.position.set(lx, 0.22, lz);
    group.add(leg);
});` : `// 3. Pistón central y base en estrella de 5 radios
const pistonGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.38, 16);
const piston = new THREE.Mesh(pistonGeo, frameMat);
piston.position.set(0, 0.22, 0);
group.add(piston);

const starGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8);
for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const arm = new THREE.Mesh(starGeo, frameMat);
    arm.position.set(Math.cos(angle) * 0.18, 0.04, Math.sin(angle) * 0.18);
    arm.rotation.y = angle;
    arm.rotation.z = Math.PI / 2;
    group.add(arm);
}`}
${noArms ? '' : `
// 5. Reposabrazos
const armGeo = new THREE.BoxGeometry(0.06, 0.03, 0.32);
const armL = new THREE.Mesh(armGeo, frameMat);
armL.position.set(-0.25, 0.58, 0);
group.add(armL);
const armR = new THREE.Mesh(armGeo, frameMat);
armR.position.set(0.25, 0.58, 0);
group.add(armR);
`}
return group;`;

    return {
        name: noBack ? 'Taburete' : (isGaming ? 'Silla Gamer' : (isWoodChair ? 'Silla de Madera' : 'Silla')),
        icon: '🪑',
        socket: socket || 'rightHand',
        explanation: noBack
            ? 'Taburete con asiento acolchado y soporte estructural.'
            : 'Silla con respaldo ergonómico, asiento diferenciado y patas de apoyo.',
        code
    };
}

/**
 * 7. ESTANTERÍA / LIBRERÍA (Con libros alineados de colores)
 */
function buildBookcaseModel(sem, pal, socket) {
    const noBooks = sem.isNegated('libro', 'libros', 'tomo', 'tomos', 'volumen', 'volumenes');
    const woodHex = pal.primary !== '0x0284c7' ? pal.primary : '0x5c3a21';
    const code = `// Estantería de Madera${noBooks ? ' Vacía' : ' con Libros'}
const group = new THREE.Group();
group.name = "Estanteria";

const woodMat = new THREE.MeshStandardMaterial({ color: ${woodHex}, roughness: 0.75 });
const bookColors = [0xdc2626, 0x2563eb, 0x16a34a, 0xd97706, 0x7c3aed];

// Estructura: dos paneles verticales y panel trasero
const sideGeo = new THREE.BoxGeometry(0.04, 1.40, 0.34);
const leftSide = new THREE.Mesh(sideGeo, woodMat);
leftSide.position.set(-0.45, 0.70, 0);
group.add(leftSide);

const rightSide = new THREE.Mesh(sideGeo, woodMat);
rightSide.position.set(0.45, 0.70, 0);
group.add(rightSide);

const backGeo = new THREE.BoxGeometry(0.94, 1.40, 0.02);
const back = new THREE.Mesh(backGeo, woodMat);
back.position.set(0, 0.70, -0.16);
group.add(back);

// Baldas horizontales (4 niveles)
const shelfGeo = new THREE.BoxGeometry(0.88, 0.035, 0.32);
const shelfHeights = [0.05, 0.45, 0.85, 1.25, 1.40];
shelfHeights.forEach(h => {
    const shelf = new THREE.Mesh(shelfGeo, woodMat);
    shelf.position.set(0, h, 0);
    group.add(shelf);
});
${noBooks ? '' : `
// Libros en las baldas intermedias
[0.45, 0.85].forEach((h, level) => {
    for (let i = 0; i < 6; i++) {
        const col = bookColors[(i + level * 2) % bookColors.length];
        const bookMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 });
        const bWidth = 0.04 + (i % 3) * 0.01;
        const bHeight = 0.22 + (i % 2) * 0.04;
        const bookGeo = new THREE.BoxGeometry(bWidth, bHeight, 0.20);
        const book = new THREE.Mesh(bookGeo, bookMat);
        book.position.set(-0.35 + i * 0.065, h + bHeight / 2 + 0.018, 0.02);
        group.add(book);
    }
});`}

return group;`;

    return {
        name: 'Estantería con Libros',
        icon: '📚',
        socket: socket || 'rightHand',
        explanation: 'Estantería de madera maciza con cuatro niveles y volúmenes de libros organizados.',
        code
    };
}

/**
 * 8. PC SOBREMESA / TORRE / SERVIDOR RACK
 */
function buildDesktopPcOrServerModel(sem, pal, socket) {
    const isRack = sem.has('rack', 'servidor', 'mainframe');
    const code = isRack ? `// Servidor en Rack
const group = new THREE.Group();
group.name = "ServidorRack";

const rackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.9, roughness: 0.2 });
const unitMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.3 });
const ledGreen = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.5 });
const ledAmber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.5 });

// Chasis del rack
const frameGeo = new THREE.BoxGeometry(0.55, 1.20, 0.50);
const frame = new THREE.Mesh(frameGeo, rackMat);
frame.position.set(0, 0.60, 0);
group.add(frame);

// 6 bahías de servidor apiladas
for (let i = 0; i < 6; i++) {
    const y = 0.18 + i * 0.17;
    const unitGeo = new THREE.BoxGeometry(0.50, 0.14, 0.48);
    const unit = new THREE.Mesh(unitGeo, unitMat);
    unit.position.set(0, y, 0.02);
    group.add(unit);

    // Luces de actividad LED
    const led1 = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), ledGreen);
    led1.position.set(-0.20, y, 0.26);
    group.add(led1);
    const led2 = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), ledAmber);
    led2.position.set(-0.17, y, 0.26);
    group.add(led2);
}

const rackLight = new THREE.PointLight(0x22c55e, 0.8, 2.0);
rackLight.position.set(0, 0.60, 0.30);
group.add(rackLight);

return group;` : `// Torre de Ordenador Gaming
const group = new THREE.Group();
group.name = "TorrePCGaming";

const caseMat = new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.85, roughness: 0.25 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, transparent: true, opacity: 0.45, roughness: 0.05 });
const rgbMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.primary}, emissiveIntensity: 1.4 });

// Chasis principal de la torre
const caseGeo = new THREE.BoxGeometry(0.22, 0.46, 0.44);
const pcCase = new THREE.Mesh(caseGeo, caseMat);
pcCase.position.set(0, 0.23, 0);
group.add(pcCase);

// Panel lateral de cristal templado
const glassGeo = new THREE.PlaneGeometry(0.40, 0.42);
const glass = new THREE.Mesh(glassGeo, glassMat);
glass.position.set(0.112, 0.23, 0);
glass.rotation.y = Math.PI / 2;
group.add(glass);

// Ventiladores frontales RGB (3 anillos circulares)
for (let i = 0; i < 3; i++) {
    const fanGeo = new THREE.TorusGeometry(0.045, 0.008, 12, 24);
    const fan = new THREE.Mesh(fanGeo, rgbMat);
    fan.position.set(0, 0.12 + i * 0.11, 0.222);
    group.add(fan);
}

// Luz interior de la torre
const pcLight = new THREE.PointLight(${pal.glow}, 1.2, 2.0);
pcLight.position.set(0, 0.23, 0);
group.add(pcLight);

return group;`;

    return {
        name: isRack ? 'Servidor Rack de Datos' : 'Torre de Ordenador',
        icon: isRack ? '🗄️' : '🖥️',
        socket: socket || 'rightHand',
        explanation: isRack ? 'Unidad de servidor profesional en rack con bahías extraíbles e indicadores LED.' : 'Torre de ordenador gaming con lateral de cristal y ventiladores frontales iluminados.',
        code
    };
}

/**
 * 9. MONITOR / PANTALLA
 */
function buildMonitorModel(sem, pal, socket) {
    const isUltraWide = sem.has('ultrawide', 'panoramica', 'curvo');
    const width = isUltraWide ? 0.72 : 0.52;

    const code = `// Monitor de Alta Resolución
const group = new THREE.Group();
group.name = "MonitorDisplay";

const frameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.8, roughness: 0.3 });
const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9, roughness: 0.15 });
const displayMat = new THREE.MeshStandardMaterial({ 
    color: ${pal.glow}, 
    emissive: ${pal.primary}, 
    emissiveIntensity: 1.15, 
    roughness: 0.08 
});

// Marco del panel
const panelGeo = new THREE.BoxGeometry(${width}, 0.32, 0.025);
const panel = new THREE.Mesh(panelGeo, frameMat);
panel.position.set(0, 0.34, 0);
group.add(panel);

// Pantalla activa emisiva
const screenGeo = new THREE.PlaneGeometry(${width - 0.03}, 0.29);
const screen = new THREE.Mesh(screenGeo, displayMat);
screen.position.set(0, 0.34, 0.013);
group.add(screen);

// Soporte vertical
const standGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.26, 16);
const stand = new THREE.Mesh(standGeo, standMat);
stand.position.set(0, 0.16, -0.04);
group.add(stand);

// Base de apoyo en 'V' o rectangular
const baseGeo = new THREE.BoxGeometry(0.24, 0.014, 0.18);
const base = new THREE.Mesh(baseGeo, standMat);
base.position.set(0, 0.01, 0.02);
group.add(base);

const light = new THREE.PointLight(${pal.glow}, 1.0, 2.0);
light.position.set(0, 0.34, 0.15);
group.add(light);

return group;`;

    return {
        name: isUltraWide ? 'Monitor Panorámico Ultrawide' : 'Monitor de Pantalla',
        icon: '🖥️',
        socket: socket || 'rightHand',
        explanation: 'Monitor estilizado con marco extrafino, pie metálico y pantalla digital luminosa.',
        code
    };
}

/**
 * 10. DRON / ROBOT
 */
function buildDroneModel(sem, pal, socket) {
    const code = `// Dron Cuadricóptero Táctico
const group = new THREE.Group();
group.name = "DronCuadricoptero";

const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
const rotorMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.9, roughness: 0.15 });
const sensorMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.primary}, emissiveIntensity: 1.5 });

// Chasis aerodinámico central
const coreGeo = new THREE.SphereGeometry(0.09, 16, 12);
coreGeo.scale(1.2, 0.5, 1.2);
const core = new THREE.Mesh(coreGeo, bodyMat);
core.position.set(0, 0.12, 0);
group.add(core);

// Cámara frontal / sensor gimbal
const camGeo = new THREE.SphereGeometry(0.035, 12, 12);
const cam = new THREE.Mesh(camGeo, sensorMat);
cam.position.set(0, 0.10, 0.11);
group.add(cam);

// 4 brazos con motores y hélices
const armOffsets = [
    [0.15, 0.12, 0.15],
    [-0.15, 0.12, 0.15],
    [0.15, 0.12, -0.15],
    [-0.15, 0.12, -0.15]
];

armOffsets.forEach(([x, y, z]) => {
    // Brazo de fibra
    const armGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8);
    const arm = new THREE.Mesh(armGeo, bodyMat);
    arm.position.set(x / 2, y, z / 2);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, 0, z).normalize());
    group.add(arm);

    // Motor pod
    const podGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.035, 12);
    const pod = new THREE.Mesh(podGeo, bodyMat);
    pod.position.set(x, y + 0.01, z);
    group.add(pod);

    // Hélice
    const bladeGeo = new THREE.BoxGeometry(0.14, 0.004, 0.016);
    const blade = new THREE.Mesh(bladeGeo, rotorMat);
    blade.position.set(x, y + 0.03, z);
    blade.rotation.y = Math.PI / 4;
    group.add(blade);
});

// Luz de posición
const navLight = new THREE.PointLight(${pal.glow}, 1.2, 2.5);
navLight.position.set(0, 0.16, 0);
group.add(navLight);

return group;`;

    return {
        name: 'Dron Cuadricóptero',
        icon: '🛸',
        socket: socket || 'rightHand',
        explanation: 'Dron cuadricóptero con cuatro brazos de sustentación, rotor helicoidal y sensor frontal óptico.',
        code
    };
}

/**
 * 11. ANTENA / RADAR / PARABÓLICA
 */
function buildAntennaModel(sem, pal, socket) {
    const code = `// Antena Parabólica / Radar
const group = new THREE.Group();
group.name = "AntenaParabolica";

const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.2 });
const dishMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.4, roughness: 0.3 });
const glowMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.primary}, emissiveIntensity: 1.2 });

// Trípode de base
const baseGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.45, 12);
const pole = new THREE.Mesh(baseGeo, steelMat);
pole.position.set(0, 0.22, 0);
group.add(pole);

for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.30, 8), steelMat);
    leg.position.set(Math.cos(angle) * 0.12, 0.10, Math.sin(angle) * 0.12);
    leg.rotation.y = angle;
    leg.rotation.z = 0.55;
    group.add(leg);
}

// Plato parabólico
const dishGeo = new THREE.SphereGeometry(0.24, 24, 16, 0, Math.PI * 2, 0, Math.PI / 3);
const dish = new THREE.Mesh(dishGeo, dishMat);
dish.position.set(0, 0.46, 0);
dish.rotation.x = Math.PI / 4;
group.add(dish);

// Alimentador focal central
const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.018, 0.16, 12), glowMat);
horn.position.set(0, 0.54, 0.10);
horn.rotation.x = -Math.PI / 4;
group.add(horn);

return group;`;

    return {
        name: 'Antena Parabólica',
        icon: '📡',
        socket: socket || 'rightHand',
        explanation: 'Antena de telecomunicaciones con plato receptor parabólico, mástil articulado y captador focal.',
        code
    };
}

/**
 * 12. FAROLA DE CALLE / PARQUE
 */
function buildStreetlightModel(sem, pal, socket) {
    const noLight = sem.isNegated('luz', 'brillo', 'foco', 'bombilla', 'energia', 'encendida', 'encendido') || sem.has('apagada', 'apagado', 'apagadas', 'apagados', 'extinguida', 'extinguido');
    const code = `// Farola Urbana de Iluminación
const group = new THREE.Group();
group.name = "FarolaUrbana";

const ironMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0x1f2937'}, metalness: 0.85, roughness: 0.3 });
const glassMat = new THREE.MeshStandardMaterial({ 
    color: ${noLight ? '0xcbd5e1' : '0xffedd5'}, 
    emissive: ${noLight ? '0x000000' : (pal.partColors?.light || '0xf59e0b')}, 
    emissiveIntensity: ${noLight ? 0 : 1.4}, 
    transparent: true, 
    opacity: ${noLight ? 0.65 : 0.85} 
});

// Pedestal de forja en el suelo
const baseGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.20, 16);
const base = new THREE.Mesh(baseGeo, ironMat);
base.position.set(0, 0.10, 0);
group.add(base);

// Poste esbelto vertical
const poleGeo = new THREE.CylinderGeometry(0.03, 0.045, 1.40, 16);
const pole = new THREE.Mesh(poleGeo, ironMat);
pole.position.set(0, 0.85, 0);
group.add(pole);

// Brazo curvado superior
const armGeo = new THREE.TorusGeometry(0.18, 0.022, 12, 24, Math.PI / 1.5);
const arm = new THREE.Mesh(armGeo, ironMat);
arm.position.set(0.12, 1.55, 0);
arm.rotation.z = -0.5;
group.add(arm);

// Farol / Linterna con cristal
const lanternGeo = new THREE.CylinderGeometry(0.08, 0.05, 0.18, 6);
const lantern = new THREE.Mesh(lanternGeo, glassMat);
lantern.position.set(0.24, 1.52, 0);
group.add(lantern);

// Cubierta del farol
const capGeo = new THREE.ConeGeometry(0.11, 0.08, 6);
const cap = new THREE.Mesh(capGeo, ironMat);
cap.position.set(0.24, 1.63, 0);
group.add(cap);
${noLight ? '' : `
// Luz cálida omnidireccional
const light = new THREE.PointLight(${pal.partColors?.light || '0xf59e0b'}, 2.0, 6.0);
light.position.set(0.24, 1.52, 0);
group.add(light);`}

return group;`;

    return {
        name: noLight ? 'Farola Apagada' : 'Farola Urbana',
        icon: '🏮',
        socket: socket || 'rightHand',
        explanation: noLight
            ? 'Farola clásica de forja con brazo decorativo superior y farol apagado.'
            : 'Farola clásica de forja con brazo decorativo superior y farol luminoso cálido.',
        code
    };
}

/**
 * 13. LÁMPARA / FLEXO
 */
function buildLampModel(sem, pal, socket) {
    const noLight = sem.isNegated('luz', 'brillo', 'foco', 'bombilla', 'energia', 'encendida') || sem.has('apagada', 'apagado');
    const code = `// Lámpara de Mesa / Flexo (Con LatheGeometry)
const group = new THREE.Group();
group.name = "LamparaFlexo";

const metalMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.72, roughness: 0.22 });
const glowMat = new THREE.MeshStandardMaterial({ color: ${noLight ? '0xe2e8f0' : '0xffedd5'}, emissive: ${noLight ? '0x000000' : (pal.partColors?.light || '0xfbbf24')}, emissiveIntensity: ${noLight ? 0 : 1.6}, transparent: ${noLight ? 'true' : 'false'}, opacity: ${noLight ? '0.72' : '1.0'} });

// Base escalonada torneada
const basePts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.115, 0.000),
    new THREE.Vector2(0.110, 0.016),
    new THREE.Vector2(0.075, 0.028),
    new THREE.Vector2(0.025, 0.036),
    new THREE.Vector2(0.001, 0.036)
];
const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 28), metalMat);
group.add(base);

// Brazo articulado inferior y superior
const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 12), metalMat);
arm1.position.set(0, 0.16, 0.035);
arm1.rotation.x = -0.35;
group.add(arm1);

const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 12), metalMat);
arm2.position.set(0, 0.33, -0.04);
arm2.rotation.x = 0.55;
group.add(arm2);

// Campana reflectora torneada con perfil acampanado suave
const shadePts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.026, 0.000),
    new THREE.Vector2(0.042, 0.040),
    new THREE.Vector2(0.078, 0.095),
    new THREE.Vector2(0.112, 0.135),
    new THREE.Vector2(0.105, 0.138),
    new THREE.Vector2(0.070, 0.095),
    new THREE.Vector2(0.034, 0.040),
    new THREE.Vector2(0.001, 0.010)
];
const shade = new THREE.Mesh(new THREE.LatheGeometry(shadePts, 28), ${pal.partColors?.shade ? `new THREE.MeshStandardMaterial({ color: ${pal.partColors.shade}, metalness: 0.45, roughness: 0.35 })` : 'metalMat'});
shade.position.set(0, 0.44, 0.03);
shade.rotation.x = Math.PI * 0.72;
group.add(shade);

// Bombilla incandescente
const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 16), glowMat);
bulb.position.set(0, 0.37, 0.08);
group.add(bulb);
${noLight ? '' : `
const light = new THREE.PointLight(${pal.partColors?.light || '0xffedd5'}, 1.8, 3.5);
light.position.set(0, 0.37, 0.08);
group.add(light);`}

return group;`;

    return {
        name: noLight ? 'Lámpara Apagada' : 'Lámpara Flexo',
        icon: '💡',
        socket: socket || 'rightHand',
        explanation: noLight
            ? 'Flexo de diseño articulado con base y campana torneadas con LatheGeometry (apagada).'
            : 'Flexo de diseño articulado con base y campana torneadas con LatheGeometry y bombilla luminosa.',
        code
    };
}

/**
 * 14. BARRIL / BIDÓN (Abombado con LatheGeometry)
 */
function buildBarrelModel(sem, pal, socket) {
    const isOilDrum = sem.has('petroleo', 'aceite', 'metalico', 'toxico');
    const color = pal.primary !== '0x0284c7' ? pal.primary : (isOilDrum ? '0x1e3a8a' : '0x6e4726');

    const code = `// Barril / Tonel Abombado (LatheGeometry)
const group = new THREE.Group();
group.name = "Barril";

const bodyMat = new THREE.MeshStandardMaterial({ 
    color: ${color}, 
    roughness: ${isOilDrum ? '0.35' : '0.78'}, 
    metalness: ${isOilDrum ? '0.75' : '0.1'} 
});
const hoopMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.9, roughness: 0.25 });

// Cuerpo abombado de perfil torneado
const barrelPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.205, 0.000),
    new THREE.Vector2(0.242, 0.140),
    new THREE.Vector2(0.262, 0.325),
    new THREE.Vector2(0.242, 0.510),
    new THREE.Vector2(0.205, 0.650),
    new THREE.Vector2(0.188, 0.650),
    new THREE.Vector2(0.188, 0.625),
    new THREE.Vector2(0.001, 0.625)
];
const barrel = new THREE.Mesh(new THREE.LatheGeometry(barrelPts, 32), bodyMat);
group.add(barrel);

// Flejes metálicos ajustados al contorno curvo
const hoopSpecs = [
    { y: 0.08, r: 0.228 },
    { y: 0.24, r: 0.256 },
    { y: 0.41, r: 0.256 },
    { y: 0.57, r: 0.228 }
];
hoopSpecs.forEach(({ y, r }) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 12, 32), hoopMat);
    ring.position.set(0, y, 0);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
});

return group;`;

    return {
        name: isOilDrum ? 'Bidón de Combustible' : 'Barril de Madera',
        icon: '🛢️',
        socket: socket || 'rightHand',
        explanation: 'Barril abombado torneado con LatheGeometry y flejes metálicos de sujeción ajustados al perfil.',
        code
    };
}

/**
 * 15. CAJA / COFRE / BAÚL
 */
function buildCrateOrChestModel(sem, pal, socket) {
    const isChest = sem.has('cofre', 'baul', 'arcon', 'tesoro');
    const noLid = sem.isNegated('tapa', 'cubierta', 'techo');
    const isOpen = sem.has('abierto', 'abierta', 'abiertos', 'abiertas') || noLid;
    const noLock = sem.isNegated('candado', 'cerrojo', 'cerradura') || noLid;

    const code = isChest ? (isOpen ? `// Cofre del Tesoro ${noLid ? 'Sin Tapa' : 'Abierto'}
const group = new THREE.Group();
group.name = "${noLid ? 'CofreSinTapa' : 'CofreAbierto'}";

const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
const innerMat = new THREE.MeshStandardMaterial({ color: 0x2b170b, roughness: 0.9 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 });

// Paredes huecas del cofre abierto
const bottomFloor = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.04, 0.34), woodMat);
bottomFloor.position.set(0, 0.02, 0);
group.add(bottomFloor);

[[-0.23, 0, 0.04, 0.28, 0.34], [0.23, 0, 0.04, 0.28, 0.34]].forEach(([x, z, w, h, d]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    wall.position.set(x, 0.16, z);
    group.add(wall);
});
[[0, 0.15, 0.46, 0.28, 0.04], [0, -0.15, 0.46, 0.28, 0.04]].forEach(([x, z, w, h, d]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    wall.position.set(x, 0.16, z);
    group.add(wall);
});
const innerLin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.26), innerMat);
innerLin.position.set(0, 0.045, 0);
group.add(innerLin);
${noLid ? '' : `
// Tapa basculada sobre bisagra trasera
const lidHinge = new THREE.Group();
lidHinge.position.set(0, 0.30, -0.17);
const lidGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.50, 16, 1, false, 0, Math.PI);
const lid = new THREE.Mesh(lidGeo, woodMat);
lid.position.set(0, 0, 0.17);
lid.rotation.z = Math.PI / 2;
lid.rotation.x = -Math.PI / 2;
lidHinge.add(lid);
lidHinge.rotation.x = -1.35;
group.add(lidHinge);`}
${noLock ? '' : `
const lock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.03), goldMat);
lock.position.set(0, 0.24, 0.18);
group.add(lock);`}

return group;` : `// Cofre del Tesoro${noLock ? ' (Sin Candado)' : ' con Cerrojo'}
const group = new THREE.Group();
group.name = "CofreTesoro";

const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 });

// Cuerpo inferior del cofre
const bodyGeo = new THREE.BoxGeometry(0.50, 0.30, 0.34);
const body = new THREE.Mesh(bodyGeo, woodMat);
body.position.set(0, 0.15, 0);
group.add(body);

// Tapa abovedada semicilíndrica
const lidGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.50, 16, 1, false, 0, Math.PI);
const lid = new THREE.Mesh(lidGeo, woodMat);
lid.position.set(0, 0.30, 0);
lid.rotation.z = Math.PI / 2;
lid.rotation.x = -Math.PI / 2;
group.add(lid);
${noLock ? '' : `
// Cerrojo frontal de oro
const lockGeo = new THREE.BoxGeometry(0.06, 0.08, 0.03);
const lock = new THREE.Mesh(lockGeo, goldMat);
lock.position.set(0, 0.25, 0.18);
group.add(lock);
`}
return group;`) : (isOpen ? `// Caja de Madera Abierta
const group = new THREE.Group();
group.name = "CajaAbierta";

const woodMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0x78512e'}, roughness: 0.85 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.8, roughness: 0.3 });

const floor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.44), woodMat);
floor.position.set(0, 0.02, 0);
group.add(floor);
[-0.20, 0.20].forEach(pos => {
    const wX = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.40, 0.44), woodMat);
    wX.position.set(pos, 0.24, 0);
    group.add(wX);
    const wZ = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.40, 0.04), woodMat);
    wZ.position.set(0, 0.24, pos);
    group.add(wZ);
});
const brace1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.015), trimMat);
brace1.position.set(0, 0.22, 0.225);
brace1.rotation.z = Math.PI / 4;
group.add(brace1);

return group;` : `// Caja de Madera Reforzada
const group = new THREE.Group();
group.name = "CajaMadera";

const woodMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0x78512e'}, roughness: 0.85 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.8, roughness: 0.3 });

// Cubo principal
const boxGeo = new THREE.BoxGeometry(0.44, 0.44, 0.44);
const box = new THREE.Mesh(boxGeo, woodMat);
box.position.set(0, 0.22, 0);
group.add(box);

// Listones diagonales de refuerzo
const braceGeo = new THREE.BoxGeometry(0.48, 0.04, 0.015);
const brace1 = new THREE.Mesh(braceGeo, trimMat);
brace1.position.set(0, 0.22, 0.225);
brace1.rotation.z = Math.PI / 4;
group.add(brace1);

return group;`);

    return {
        name: isChest ? (isOpen ? 'Cofre Abierto' : 'Cofre de Aventuras') : (isOpen ? 'Caja Abierta' : 'Caja de Suministros'),
        icon: isChest ? '🪙' : '📦',
        socket: socket || 'rightHand',
        explanation: isChest
            ? (isOpen ? 'Cofre abierto con tapa abovedada articulada hacia atrás y cavidad interior.' : 'Cofre con tapa curva abovedada, herrajes protectores y cerradura dorada.')
            : 'Caja de transporte con travesaños diagonales de protección en las caras.',
        code
    };
}

/**
 * 16. HERRAMIENTAS MANUALES (LINTERNA, LLAVE INGLESA, DESTORNILLADOR, LUPA)
 */
function buildFlashlightModel(sem, pal, socket) {
    const noLight = sem.isNegated('luz', 'brillo', 'foco', 'haz', 'energia', 'encendida', 'encendido') || sem.has('apagada', 'apagado', 'apagadas', 'apagados');
    const code = `// Linterna Táctica
const group = new THREE.Group();
group.name = "LinternaTactica";

const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.85, roughness: 0.3 });
const gripMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.8 });
const lensMat = new THREE.MeshStandardMaterial({ color: ${noLight ? '0x94a3b8' : '0xffffff'}, emissive: ${noLight ? '0x000000' : (pal.partColors?.light || '0xf8fafc')}, emissiveIntensity: ${noLight ? 0 : 1.8} });

// Tubo principal
const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 16), bodyMat);
tube.position.set(0, 0.13, 0);
group.add(tube);

// Empuñadura moleteada
const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 16), gripMat);
grip.position.set(0, 0.10, 0);
group.add(grip);

// Cabezal biselado
const head = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.026, 0.08, 16), bodyMat);
head.position.set(0, 0.28, 0);
group.add(head);

// Lente frontal emisiva
const lens = new THREE.Mesh(new THREE.CircleGeometry(0.038, 16), lensMat);
lens.position.set(0, 0.321, 0);
lens.rotation.x = -Math.PI / 2;
group.add(lens);
${noLight ? '' : `
// Foco de luz
const light = new THREE.PointLight(${pal.partColors?.light || '0xffffff'}, 2.0, 5.0);
light.position.set(0, 0.35, 0);
group.add(light);`}

return group;`;

    return {
        name: noLight ? 'Linterna Apagada' : 'Linterna Táctica',
        icon: '🔦',
        socket: socket || 'rightHand',
        explanation: noLight
            ? 'Linterna de mano con cuerpo cilíndrico estriado y lente apagada.'
            : 'Linterna de mano con cuerpo cilíndrico estriado, cabezal reflector y haz luminoso frontal.',
        code
    };
}

function buildWrenchModel(sem, pal, socket) {
    const code = `// Llave Inglesa Ajustable
const group = new THREE.Group();
group.name = "LlaveInglesa";

const steelMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0xd1d5db'}, metalness: 0.92, roughness: 0.12 });
const dialMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.8, roughness: 0.4 });

// Mango
const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.32, 0.015), steelMat);
handle.position.set(0, 0.16, 0);
group.add(handle);

// Cabezal fijo
const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.025), steelMat);
head.position.set(0, 0.34, 0);
group.add(head);

// Mordaza fija y móvil
const jaw1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.02), steelMat);
jaw1.position.set(-0.03, 0.39, 0);
group.add(jaw1);

const jaw2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.02), steelMat);
jaw2.position.set(0.03, 0.39, 0);
group.add(jaw2);

// Rosca sin fin de ajuste
const worm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.04, 12), dialMat);
worm.position.set(0, 0.32, 0.01);
worm.rotation.z = Math.PI / 2;
group.add(worm);

return group;`;

    return {
        name: 'Llave Inglesa',
        icon: '🔧',
        socket: socket || 'rightHand',
        explanation: 'Llave de acero forjado con mordaza regulable y tornillo sin fin central.',
        code
    };
}

function buildScrewdriverModel(sem, pal, socket) {
    const code = `// Destornillador Ergonómico
const group = new THREE.Group();
group.name = "Destornillador";

const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.1 });
const gripMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.4 });
const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });

// Mango ergonómico estriado
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.16, 12), gripMat);
handle.position.set(0, 0.08, 0);
group.add(handle);

// Bandas antideslizantes
for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.004, 8, 16), rubberMat);
    rib.position.set(0, 0.03 + i * 0.035, 0);
    rib.rotation.x = Math.PI / 2;
    group.add(rib);
}

// Vástago de acero
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.20, 12), steelMat);
shaft.position.set(0, 0.24, 0);
group.add(shaft);

// Punta de atornillado
const tip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.025, 0.003), steelMat);
tip.position.set(0, 0.34, 0);
group.add(tip);

return group;`;

    return {
        name: 'Destornillador',
        icon: '🪛',
        socket: socket || 'rightHand',
        explanation: 'Destornillador de precisión con mango bimateria texturizado y punta de acero cromado.',
        code
    };
}

function buildMagnifyingGlassModel(sem, pal, socket) {
    const code = `// Lupa de Aumento
const group = new THREE.Group();
group.name = "LupaAumento";

const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0xd4af37'}, metalness: 0.85, roughness: 0.2 });
const handleMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 });
const lensMat = new THREE.MeshPhysicalMaterial({ 
    color: 0xffffff, 
    transparent: true, 
    opacity: 0.45, 
    roughness: 0.05, 
    transmission: 0.9 
});

// Mango
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.20, 16), handleMat);
handle.position.set(0, 0.10, 0);
group.add(handle);

// Aro de la lente
const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 16, 32), frameMat);
rim.position.set(0, 0.32, 0);
group.add(rim);

// Cristal de aumento
const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.01, 24), lensMat);
lens.position.set(0, 0.32, 0);
group.add(lens);

return group;`;

    return {
        name: 'Lupa de Mano',
        icon: '🔍',
        socket: socket || 'rightHand',
        explanation: 'Lupa con montura dorada, lente convexa de cristal transparente y mango de madera.',
        code
    };
}

/**
 * 17. ELEMENTOS DE NATURALEZA (ÁRBOL, ROCA, HOGUERA)
 */
function buildTreeModel(sem, pal, socket) {
    const noLeaves = sem.isNegated('hoja', 'hojas', 'copa', 'follaje');
    const code = `// ${noLeaves ? 'Árbol Seco Sin Hojas' : 'Árbol Frondoso'}
const group = new THREE.Group();
group.name = "${noLeaves ? 'ArbolSeco' : 'ArbolFrondoso'}";

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });

// Tronco
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.70, 12), trunkMat);
trunk.position.set(0, 0.35, 0);
group.add(trunk);

${noLeaves ? `// Ramas desnudas (prompt "sin hojas")
[
    { x: -0.14, y: 0.82, z: 0.04, rz: 0.62, rx: 0.15 },
    { x: 0.15, y: 0.86, z: -0.05, rz: -0.58, rx: -0.18 },
    { x: 0.02, y: 0.92, z: 0.14, rz: 0.12, rx: 0.62 }
].forEach(b => {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.045, 0.42, 8), trunkMat);
    branch.position.set(b.x, b.y, b.z);
    branch.rotation.set(b.rx, 0, b.rz);
    group.add(branch);
});` : `// Tres niveles de copa esférica
const foliageLevels = [
    { y: 0.75, r: 0.36 },
    { y: 0.98, r: 0.28 },
    { y: 1.18, r: 0.20 }
];
foliageLevels.forEach(({ y, r }) => {
    const fol = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), foliageMat);
    fol.position.set(0, y, 0);
    group.add(fol);
});`}

return group;`;

    return {
        name: noLeaves ? 'Árbol Seco' : 'Árbol',
        icon: noLeaves ? '🪵' : '🌳',
        socket: socket || 'rightHand',
        explanation: noLeaves
            ? 'Tronco arbóreo con ramas desnudas sin follaje.'
            : 'Árbol orgánico con tronco leñoso cónico y copa de follaje escalonada.',
        code
    };
}

function buildRockModel(sem, pal, socket) {
    const rockHex = pal.primary !== '0x0284c7' ? pal.primary : '0x64748b';
    const subHex = pal.secondary !== '0x1e293b' ? pal.secondary : '0x475569';
    const code = `// Roca Mineral Facetada
const group = new THREE.Group();
group.name = "RocaMineral";

const rockMat = new THREE.MeshStandardMaterial({ color: ${rockHex}, roughness: 0.88, metalness: 0.08, flatShading: true });
const subMat = new THREE.MeshStandardMaterial({ color: ${subHex}, roughness: 0.92, metalness: 0.05, flatShading: true });

const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockMat);
mainRock.scale.set(1.25, 0.78, 1.05);
mainRock.rotation.set(0.18, 0.45, -0.12);
mainRock.position.set(0, 0.39, 0);
group.add(mainRock);

const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), subMat);
sideRock.scale.set(1.15, 0.72, 0.95);
sideRock.rotation.set(-0.22, 1.1, 0.15);
sideRock.position.set(-0.34, 0.20, 0.18);
group.add(sideRock);

const backRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), subMat);
backRock.scale.set(1.05, 0.85, 1.10);
backRock.rotation.set(0.30, -0.6, 0.20);
backRock.position.set(0.28, 0.29, -0.20);
group.add(backRock);

return group;`;

    return {
        name: 'Roca',
        icon: '🪨',
        socket: socket || 'rightHand',
        explanation: 'Roca natural esculpida en grupo de bloques facetados irregulares con sombreado plano.',
        code
    };
}

function buildCampfireModel(sem, pal, socket) {
    const noFire = sem.isNegated('fuego', 'llama', 'llamas', 'luz', 'brillo', 'brasas', 'encendida', 'encendido') || sem.has('apagada', 'apagado', 'apagadas', 'apagados', 'extinguida', 'extinguido');
    const code = `// Hoguera ${noFire ? 'Apagada con Cenizas' : 'con Brasas Encendidas'}
const group = new THREE.Group();
group.name = "HogueraCampamento";

const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
const logMat = new THREE.MeshStandardMaterial({ color: ${noFire ? '0x1c1917' : '0x3f2314'}, roughness: 0.92 });
const ashMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 });
const fireMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xef4444, emissiveIntensity: 2.0 });

// Círculo de piedras en la base
for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), stoneMat);
    stone.position.set(Math.cos(angle) * 0.22, 0.05, Math.sin(angle) * 0.22);
    group.add(stone);
}

// Leños cruzados apoyados sobre el suelo (minY >= 0)
for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 4;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), logMat);
    log.position.set(0, 0.052 + (i % 2) * 0.014, 0);
    log.rotation.y = angle;
    log.rotation.z = Math.PI / 2 - 0.10;
    group.add(log);
}
${noFire ? `
const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.03, 12), ashMat);
ash.position.set(0, 0.015, 0);
group.add(ash);` : `
// Llama central estilizada
const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 8), fireMat);
flame.position.set(0, 0.20, 0);
group.add(flame);

const fireLight = new THREE.PointLight(0xf97316, 2.5, 4.0);
fireLight.position.set(0, 0.25, 0);
group.add(fireLight);`}

return group;`;

    return {
        name: noFire ? 'Hoguera Apagada' : 'Hoguera de Campamento',
        icon: '🔥',
        socket: socket || 'rightHand',
        explanation: noFire
            ? 'Hoguera apagada con círculo perimetral de piedras, leños carbonizados y ceniza fría.'
            : 'Hoguera con círculo perimetral de piedras, leños de madera y llama luminosa parpadeante.',
        code
    };
}

/**
 * 18. CARTELES, PUERTAS Y ENTORNO
 */
function buildSignpostModel(sem, pal, socket) {
    const signColor = pal.primary !== '0x0284c7' ? pal.primary : '0x92400e';
    const code = `// Poste con Carteles Indicadores
const group = new THREE.Group();
group.name = "PosteIndicador";

const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
const signMat = new THREE.MeshStandardMaterial({ color: ${signColor}, roughness: 0.65 });

// Poste vertical con remate superior
const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 1.20, 12), woodMat);
post.position.set(0, 0.60, 0);
group.add(post);

const cap = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.06, 8), woodMat);
cap.position.set(0, 1.23, 0);
group.add(cap);

// Dos flechas indicadoras en diferentes direcciones
const arrow1 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.10, 0.025), signMat);
arrow1.position.set(0.12, 0.96, 0);
arrow1.rotation.y = 0.2;
group.add(arrow1);

const arrow2 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.10, 0.025), signMat);
arrow2.position.set(-0.12, 0.78, 0);
arrow2.rotation.y = -0.4;
group.add(arrow2);

return group;`;

    return {
        name: 'Poste con Señales',
        icon: '🪧',
        socket: socket || 'rightHand',
        explanation: 'Poste rústico con dos flechas indicadoras de camino personalizables.',
        code
    };
}

function buildDoorModel(sem, pal, socket) {
    const isOpen = sem.has('abierto', 'abierta', 'abiertos', 'abiertas');
    const isDouble = sem.has('doble', 'dobles', 'porton', 'portones');
    const leafCol = pal.primary !== '0x0284c7' ? pal.primary : '0x5c3a21';
    const frameCol = pal.secondary || '0x3f2314';

    let code = '';
    if (isDouble) {
        code = `// Puerta Doble ${isOpen ? 'Abierta' : 'Cerrada'} con Marco Simétrico
const group = new THREE.Group();
group.name = "${isOpen ? 'PuertaDobleAbierta' : 'PuertaDoble'}";

const frameMat = new THREE.MeshStandardMaterial({ color: ${frameCol}, roughness: 0.78 });
const woodMat = new THREE.MeshStandardMaterial({ color: ${leafCol}, roughness: 0.75 });
const brassMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.9, roughness: 0.2 });

// Marco amplio para doble hoja
[-0.64, 0.64].forEach(x => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.46, 0.10), frameMat);
    jamb.position.set(x, 0.73, 0);
    group.add(jamb);
});
const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.10), frameMat);
lintel.position.set(0, 1.42, 0);
group.add(lintel);

// Hoja izquierda y derecha articuladas
const leftHinge = new THREE.Group();
leftHinge.position.set(-0.60, 0, 0);
const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.59, 1.36, 0.045), woodMat);
leftLeaf.position.set(0.295, 0.70, 0);
leftHinge.add(leftLeaf);
const leftHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.09, 12), brassMat);
leftHandle.position.set(0.52, 0.70, 0.045);
leftHandle.rotation.z = Math.PI / 2;
leftHinge.add(leftHandle);
leftHinge.rotation.y = ${isOpen ? '1.05' : '0'};
group.add(leftHinge);

const rightHinge = new THREE.Group();
rightHinge.position.set(0.60, 0, 0);
const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.59, 1.36, 0.045), woodMat);
rightLeaf.position.set(-0.295, 0.70, 0);
rightHinge.add(rightLeaf);
const rightHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.09, 12), brassMat);
rightHandle.position.set(-0.52, 0.70, 0.045);
rightHandle.rotation.z = Math.PI / 2;
rightHinge.add(rightHandle);
rightHinge.rotation.y = ${isOpen ? '-1.05' : '0'};
group.add(rightHinge);

return group;`;
    } else if (isOpen) {
        code = `// Puerta Abierta con Marco Hueco
const group = new THREE.Group();
group.name = "PuertaAbierta";

const frameMat = new THREE.MeshStandardMaterial({ color: ${frameCol}, roughness: 0.78 });
const woodMat = new THREE.MeshStandardMaterial({ color: ${leafCol}, roughness: 0.75 });
const brassMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.9, roughness: 0.2 });

// Marco hueco (jambas laterales + dintel)
[-0.35, 0.35].forEach(x => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.44, 0.08), frameMat);
    jamb.position.set(x, 0.72, 0);
    group.add(jamb);
});
const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.08), frameMat);
lintel.position.set(0, 1.41, 0);
group.add(lintel);

// Hoja girada sobre bisagra izquierda
const hinge = new THREE.Group();
hinge.position.set(-0.32, 0, 0);
const door = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.36, 0.04), woodMat);
door.position.set(0.32, 0.70, 0);
hinge.add(door);

const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 12), brassMat);
handle.position.set(0.56, 0.70, 0.04);
handle.rotation.z = Math.PI / 2;
hinge.add(handle);

hinge.rotation.y = 1.05;
group.add(hinge);

return group;`;
    } else {
        code = `// Puerta con Marco y Picaporte
const group = new THREE.Group();
group.name = "PuertaMadera";

const woodMat = new THREE.MeshStandardMaterial({ color: ${leafCol}, roughness: 0.75 });
const brassMat = new THREE.MeshStandardMaterial({ color: ${pal.accent || '0xd4af37'}, metalness: 0.9, roughness: 0.2 });

// Marco exterior
const frame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.44, 0.08), new THREE.MeshStandardMaterial({ color: ${frameCol} }));
frame.position.set(0, 0.72, 0);
group.add(frame);

// Hoja de la puerta
const door = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.36, 0.04), woodMat);
door.position.set(0, 0.72, 0.01);
group.add(door);

// Picaporte de latón
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 12), brassMat);
handle.position.set(0.24, 0.72, 0.05);
handle.rotation.z = Math.PI / 2;
group.add(handle);

return group;`;
    }

    return {
        name: isDouble ? (isOpen ? 'Puerta Doble Abierta' : 'Puerta Doble') : (isOpen ? 'Puerta Abierta' : 'Puerta'),
        icon: '🚪',
        socket: socket || 'rightHand',
        explanation: isDouble
            ? 'Puerta doble monumental con marco amplio, dos hojas simétricas y picaportes de latón.'
            : (isOpen
                ? 'Puerta de madera con marco hueco y hoja abierta girada sobre su bisagra.'
                : 'Puerta de madera enmarcada con picaporte dorado de latón pulido.'),
        code
    };
}

function buildBedModel(sem, pal, socket) {
    const isDouble = sem.has('doble', 'matrimonio', 'grande', 'king', 'queen');
    const noHeadboard = sem.isNegated('cabecero', 'respaldo');
    const noPillows = sem.isNegated('almohada', 'almohadas', 'cojin', 'cojines');
    const noBlanket = sem.isNegated('manta', 'edredon', 'colcha', 'sabana', 'sabanas');
    const twoPillows = !noPillows && (isDouble || (sem.has('dos') && sem.has('almohada', 'almohadas')));
    const bedWidth = isDouble ? 1.16 : 0.70;
    const code = `// ${isDouble ? 'Cama Doble' : 'Cama'}
const group = new THREE.Group();
group.name = "${isDouble ? 'CamaDoble' : 'Cama'}";

const frameMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 });
const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
const blanketMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.6 });
${noHeadboard ? '' : `
// Cabecero
const headboard = new THREE.Mesh(new THREE.BoxGeometry(${bedWidth.toFixed(2)}, 0.55, 0.06), frameMat);
headboard.position.set(0, 0.35, -0.65);
group.add(headboard);`}

// Estructura y colchón
const bed = new THREE.Mesh(new THREE.BoxGeometry(${(bedWidth - 0.02).toFixed(2)}, 0.25, 1.30), mattressMat);
bed.position.set(0, 0.16, 0);
group.add(bed);
${noBlanket ? '' : `
// Manta / edredón
const blanket = new THREE.Mesh(new THREE.BoxGeometry(${(bedWidth - 0.01).toFixed(2)}, 0.05, 0.85), blanketMat);
blanket.position.set(0, 0.28, 0.20);
group.add(blanket);`}
${noPillows ? '' : (twoPillows ? `
// Almohadas dobles
const pSpan = ${(bedWidth * 0.24).toFixed(3)};
[-pSpan, pSpan].forEach(px => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(${(bedWidth * 0.38).toFixed(3)}, 0.08, 0.24), mattressMat);
    pillow.position.set(px, 0.32, -0.45);
    group.add(pillow);
});` : `
// Almohada
const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.24), mattressMat);
pillow.position.set(0, 0.32, -0.45);
group.add(pillow);`)}

return group;`;

    return {
        name: isDouble ? 'Cama Doble' : 'Cama',
        icon: '🛏️',
        socket: socket || 'rightHand',
        explanation: `${isDouble ? 'Cama doble' : 'Cama individual'}${noHeadboard ? '' : ' con cabecero'}${noPillows ? '' : (twoPillows ? ', dos almohadas' : ', almohada')}${noBlanket ? '' : ' y edredón'}.`,
        code
    };
}

function buildPotionOrBottleModel(sem, pal, socket) {
    const isDrink = sem.has('birra', 'lata', 'taza', 'vaso');

    if (isDrink) {
        return {
            name: 'Bebida / Lata',
            icon: '🥤',
            socket: socket || 'rightHand',
            explanation: 'Lata metálica de bebida con anillo superior de apertura.',
            code: `// Lata de Bebida
const group = new THREE.Group();
group.name = "LataBebida";

const canMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, metalness: 0.85, roughness: 0.2 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.95, roughness: 0.1 });

const can = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 24), canMat);
can.position.set(0, 0.08, 0);
group.add(can);

const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.005, 12, 24), rimMat);
topRim.position.set(0, 0.16, 0);
topRim.rotation.x = Math.PI / 2;
group.add(topRim);

return group;`
        };
    }

    return buildPotionModel(sem.normalized, pal, socket);
}

/* ======================================================
   BUILDERS PROCEDURALES CLÁSICOS (EQUIPO DE AVENTURA)
   ====================================================== */

function buildSwordModel(semOrText, pal, socket) {
    const semCheck = (semOrText && typeof semOrText === 'object' && typeof semOrText.isNegated === 'function')
        ? semOrText
        : analyzePromptSemantics(semOrText);
    const text = semCheck.normalized || '';
    const noLight = semCheck.isNegated('luz', 'brillo', 'foco', 'iluminacion');
    const isFire = semCheck.has('fuego', 'llamas', 'llama', 'ignea', 'infierno', 'ardiente');
    const isIce = !isFire && semCheck.has('hielo', 'helado', 'helada', 'glaciar', 'escarcha', 'congelado', 'congelada');
    const bladeHex = pal.partColors?.blade || (isFire ? '0xfb923c' : (isIce ? '0x7dd3fc' : pal.glow));
    const tipHex = pal.partColors?.tip || bladeHex;
    const guardHex = pal.partColors?.guard || pal.accent;
    const hiltHex = pal.partColors?.hilt || pal.secondary;
    const lightHex = pal.partColors?.light || (isFire ? '0xf97316' : (isIce ? '0x38bdf8' : pal.glow));
    const tipIsGold = tipHex === '0xeab308' || tipHex === '0xf59e0b';

    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: isFire ? '🔥' : (isIce ? '❄️' : '⚔️'),
        socket: socket || 'rightHand',
        explanation: isFire
            ? 'Espada flamígera envuelta en lenguas de fuego y brasas incandescentes.'
            : (isIce
                ? 'Espada glacial forjada con púas de hielo cristalino y núcleo helado.'
                : 'Espada de combate con empuñadura forjada, guarda protectora y hoja afilada personalizable.'),
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "EspadaGenerada";

const bladeMat = new THREE.MeshStandardMaterial({ color: ${noLight ? '0xcbd5e1' : bladeHex}, emissive: ${noLight ? '0x000000' : (isFire ? '0xdc2626' : (isIce ? '0x0284c7' : pal.primary))}, emissiveIntensity: ${noLight ? 0 : (isFire || isIce ? 1.45 : 1.25)}, metalness: ${noLight ? 0.92 : (isIce ? 0.3 : 0.45)}, roughness: 0.18 });
const tipMat = new THREE.MeshStandardMaterial({ color: ${tipHex}, emissive: ${noLight ? '0x000000' : (tipIsGold ? '0x78350f' : tipHex)}, emissiveIntensity: ${noLight ? 0 : (tipIsGold ? 0.35 : 1.1)}, metalness: ${tipIsGold ? 0.94 : 0.5}, roughness: 0.15 });
const gripMat = new THREE.MeshStandardMaterial({ color: ${hiltHex}, roughness: 0.65 });
const goldMat = new THREE.MeshStandardMaterial({ color: ${guardHex}, metalness: 0.9, roughness: 0.2 });

const bladeGeo = new THREE.BoxGeometry(0.045, 0.78, 0.015);
const blade = new THREE.Mesh(bladeGeo, bladeMat);
blade.position.set(0, 0.44, 0);
group.add(blade);

const tipGeo = new THREE.ConeGeometry(0.038, 0.13, 4);
const tip = new THREE.Mesh(tipGeo, tipMat);
tip.position.set(0, 0.895, 0);
tip.rotation.y = Math.PI / 4;
group.add(tip);

const guardGeo = new THREE.BoxGeometry(0.24, 0.032, 0.042);
const guard = new THREE.Mesh(guardGeo, goldMat);
guard.position.set(0, 0.05, 0);
group.add(guard);

const hiltGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.18, 16);
const hilt = new THREE.Mesh(hiltGeo, gripMat);
hilt.position.set(0, -0.06, 0);
group.add(hilt);

const pommelGeo = new THREE.SphereGeometry(0.032, 16, 16);
const pommel = new THREE.Mesh(pommelGeo, goldMat);
pommel.position.set(0, -0.17, 0);
group.add(pommel);
${isFire ? `
// Lenguas de fuego y brasas en la hoja
const flameBladeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf97316, emissiveIntensity: 1.9, transparent: true, opacity: 0.88 });
for (let fi = 0; fi < 6; fi++) {
    const side = fi % 2 === 0 ? 1 : -1;
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.11, 5), flameBladeMat);
    tongue.position.set(side * 0.034, 0.18 + fi * 0.11, 0);
    tongue.rotation.z = side * -0.45;
    group.add(tongue);
}` : ''}
${isIce ? `
// Cristales de hielo y escarcha sobre la hoja
const frostMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.1, transparent: true, opacity: 0.84, roughness: 0.08 });
for (let ii = 0; ii < 6; ii++) {
    const side = ii % 2 === 0 ? 1 : -1;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 4), frostMat);
    shard.position.set(side * 0.036, 0.17 + ii * 0.11, 0);
    shard.rotation.z = side * -0.78;
    group.add(shard);
}` : ''}
${noLight ? '' : `
const light = new THREE.PointLight(${lightHex}, 1.4, 2.8);
light.position.set(0, 0.45, 0.08);
group.add(light);`}

return group;`
    };
}

function buildAxeOrHammerModel(text, pal, socket) {
    const isPickaxe = /\b(pico|piqueta)\b/.test(text);
    const isHammer = !isPickaxe && (text.includes('martillo') || text.includes('maz'));
    const steelHex = pal.primary !== '0x0284c7' ? pal.primary : '0xb0bec5';
    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: isPickaxe ? '⛏️' : (isHammer ? '🔨' : '🪓'),
        socket: socket || 'rightHand',
        explanation: isPickaxe
            ? 'Pico de minero forjado con cabeza curva simétrica de doble punta en acero y mango de madera.'
            : (isHammer
                ? 'Martillo pesado con cabeza biselada de acero forjado y mango anatómico.'
                : 'Hacha forjada con hoja curva biselada mediante ExtrudeGeometry y mango reforzado.'),
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "${isPickaxe ? 'PicoMinero' : 'ArmaContundente'}";

const metalMat = new THREE.MeshStandardMaterial({ color: ${steelHex}, metalness: 0.9, roughness: 0.2 });
const goldMat = new THREE.MeshStandardMaterial({ color: ${pal.accent}, metalness: 0.9, roughness: 0.2 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.7 });

const handleGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.75, 16);
const handle = new THREE.Mesh(handleGeo, woodMat);
handle.position.set(0, 0.20, 0);
group.add(handle);

const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), goldMat);
pommel.position.set(0, -0.18, 0);
group.add(pommel);

${isPickaxe ? `
const collar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.085, 0.068), goldMat);
collar.position.set(0, 0.54, 0);
group.add(collar);

const pickShape = new THREE.Shape();
pickShape.moveTo(-0.26, 0.45);
pickShape.quadraticCurveTo(-0.14, 0.57, 0, 0.575);
pickShape.quadraticCurveTo(0.14, 0.57, 0.26, 0.45);
pickShape.quadraticCurveTo(0.13, 0.515, 0, 0.515);
pickShape.quadraticCurveTo(-0.13, 0.515, -0.26, 0.45);
pickShape.closePath();

const pickGeo = new THREE.ExtrudeGeometry(pickShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 2
});
pickGeo.translate(0, 0, -0.013);
const pickHead = new THREE.Mesh(pickGeo, metalMat);
group.add(pickHead);
` : (isHammer ? `
const headGeo = new THREE.BoxGeometry(0.18, 0.12, 0.12);
const head = new THREE.Mesh(headGeo, metalMat);
head.position.set(0, 0.54, 0);
group.add(head);

const trimGeo = new THREE.BoxGeometry(0.20, 0.14, 0.04);
const trim = new THREE.Mesh(trimGeo, goldMat);
trim.position.set(0, 0.54, 0);
group.add(trim);
` : `
const bladeShape = new THREE.Shape();
bladeShape.moveTo(0.01, 0.45);
bladeShape.quadraticCurveTo(0.11, 0.48, 0.18, 0.40);
bladeShape.quadraticCurveTo(0.24, 0.52, 0.19, 0.64);
bladeShape.quadraticCurveTo(0.11, 0.57, 0.01, 0.58);
bladeShape.closePath();

const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2
});
bladeGeo.translate(0, 0, -0.008);
const blade = new THREE.Mesh(bladeGeo, metalMat);
group.add(blade);

const spineGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.16, 14);
const spine = new THREE.Mesh(spineGeo, goldMat);
spine.position.set(0, 0.52, 0);
group.add(spine);
`)}

return group;`
    };
}

function buildShieldModel(text, pal, socket) {
    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: '🛡️',
        socket: socket || 'leftHand',
        explanation: 'Escudo protector abombado con LatheGeometry, umbo central reforzado y bordura metálica.',
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "EscudoGenerado";

const shieldMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.35, metalness: 0.5 });
const rimMat = new THREE.MeshStandardMaterial({ color: ${pal.accent}, metalness: 0.9, roughness: 0.2 });
const handleMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 });

// Cuerpo abombado convexo con LatheGeometry
const domePts = [
    new THREE.Vector2(0.001, 0.055),
    new THREE.Vector2(0.120, 0.048),
    new THREE.Vector2(0.240, 0.028),
    new THREE.Vector2(0.320, 0.002),
    new THREE.Vector2(0.312, -0.022),
    new THREE.Vector2(0.180, 0.002),
    new THREE.Vector2(0.001, 0.020)
];
const plateGeo = new THREE.LatheGeometry(domePts, 32);
const plate = new THREE.Mesh(plateGeo, shieldMat);
plate.rotation.x = Math.PI / 2;
group.add(plate);

const rimGeo = new THREE.TorusGeometry(0.32, 0.024, 16, 36);
const rim = new THREE.Mesh(rimGeo, rimMat);
rim.position.set(0, 0, -0.005);
group.add(rim);

const bossGeo = new THREE.SphereGeometry(0.085, 18, 18);
const boss = new THREE.Mesh(bossGeo, rimMat);
boss.position.set(0, 0, 0.042);
boss.scale.set(1, 1, 0.65);
group.add(boss);

const strapGeo = new THREE.TorusGeometry(0.10, 0.015, 8, 16, Math.PI);
const strap = new THREE.Mesh(strapGeo, handleMat);
strap.position.set(0, 0, -0.035);
group.add(strap);

return group;`
    };
}

function buildTorchModel(semOrText, pal, socket) {
    const semCheck = (semOrText && typeof semOrText === 'object' && typeof semOrText.isNegated === 'function')
        ? semOrText
        : analyzePromptSemantics(semOrText);
    const text = semCheck.normalized || '';
    const noFire = semCheck.isNegated('fuego', 'llama', 'llamas', 'luz', 'brillo') || semCheck.has('apagada', 'apagado');

    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: '🏮',
        socket: socket || 'rightHand',
        explanation: noFire
            ? 'Antorcha torneada con LatheGeometry y cazoleta metálica (apagada).'
            : 'Antorcha torneada con LatheGeometry, cazoleta metálica acampanada y llama luminosa.',
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "AntorchaGenerada";

const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72 });
const brassMat = new THREE.MeshStandardMaterial({ color: ${pal.accent}, metalness: 0.85, roughness: 0.22 });
const flameMat = new THREE.MeshStandardMaterial({ color: 0xff6600, emissive: ${pal.partColors?.light || '0xff4400'}, emissiveIntensity: 2.2, roughness: 0.1 });

const handlePts = [
    new THREE.Vector2(0.001, -0.22),
    new THREE.Vector2(0.026, -0.20),
    new THREE.Vector2(0.019, -0.05),
    new THREE.Vector2(0.024, 0.20),
    new THREE.Vector2(0.032, 0.36),
    new THREE.Vector2(0.001, 0.37)
];
const stick = new THREE.Mesh(new THREE.LatheGeometry(handlePts, 20), woodMat);
group.add(stick);

const bowlPts = [
    new THREE.Vector2(0.024, 0.36),
    new THREE.Vector2(0.034, 0.38),
    new THREE.Vector2(0.072, 0.46),
    new THREE.Vector2(0.078, 0.48),
    new THREE.Vector2(0.065, 0.48),
    new THREE.Vector2(0.001, 0.40)
];
const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 24), brassMat);
group.add(bowl);
${noFire ? '' : `
const flame = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.18, 14), flameMat);
flame.position.set(0, 0.54, 0);
group.add(flame);

const light = new THREE.PointLight(${pal.partColors?.light || '0xff7700'}, 2.0, 4.0);
light.position.set(0, 0.55, 0);
group.add(light);`}

return group;`
    };
}

function buildStaffModel(semOrText, pal, socket) {
    const semCheck = (semOrText && typeof semOrText === 'object' && typeof semOrText.isNegated === 'function')
        ? semOrText
        : analyzePromptSemantics(semOrText);
    const text = semCheck.normalized || '';
    const noOrb = semCheck.isNegated('orbe', 'cristal', 'esfera', 'gema');
    const noLight = noOrb || semCheck.isNegated('luz', 'brillo', 'energia', 'magia') || semCheck.has('apagado', 'apagada');

    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: '🔮',
        socket: socket || 'rightHand',
        explanation: noOrb
            ? 'Vara torneada con LatheGeometry y engaste metálico superior sin orbe.'
            : (noLight ? 'Báculo torneado con LatheGeometry y orbe de cristal apagado.' : 'Báculo arcano torneado con LatheGeometry, engaste rúnico y orbe de cristal reluciente.'),
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "BaculoArcano";

const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.68 });
const goldMat = new THREE.MeshStandardMaterial({ color: ${pal.accent}, metalness: 0.9, roughness: 0.18 });
const orbMat = new THREE.MeshStandardMaterial({ color: ${noLight ? '0x94a3b8' : pal.glow}, emissive: ${noLight ? '0x000000' : (pal.partColors?.light || pal.primary)}, emissiveIntensity: ${noLight ? 0 : 1.8}, roughness: 0.1, transparent: ${noLight ? 'true' : 'false'}, opacity: ${noLight ? '0.65' : '1.0'} });

const shaftPts = [
    new THREE.Vector2(0.001, -0.18),
    new THREE.Vector2(0.028, -0.15),
    new THREE.Vector2(0.020, 0.15),
    new THREE.Vector2(0.023, 0.65),
    new THREE.Vector2(0.035, 0.92),
    new THREE.Vector2(0.052, 0.97),
    new THREE.Vector2(0.001, 0.98)
];
const shaft = new THREE.Mesh(new THREE.LatheGeometry(shaftPts, 22), woodMat);
group.add(shaft);

const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.015, 12, 26), goldMat);
cradle.position.set(0, 1.02, 0);
cradle.rotation.x = Math.PI / 2;
group.add(cradle);
${noOrb ? '' : `
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 24), orbMat);
orb.position.set(0, 1.07, 0);
group.add(orb);`}${noLight ? '' : `

const light = new THREE.PointLight(${pal.partColors?.light || pal.glow}, 1.5, 3.0);
light.position.set(0, 1.07, 0);
group.add(light);`}

return group;`
    };
}

function buildRadioModel(text, pal, socket) {
    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: '📻',
        socket: socket || 'back',
        explanation: 'Dispositivo transceptor militar con antena telescópica flexible, altavoz de rejilla y diales analógicos.',
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "RadioTransceptor";

const bodyMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, roughness: 0.4, metalness: 0.6 });
const screenMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.primary}, emissiveIntensity: 1.2, roughness: 0.2 });
const knobMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
const antennaMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.1 });

const boxGeo = new THREE.BoxGeometry(0.18, 0.26, 0.10);
const box = new THREE.Mesh(boxGeo, bodyMat);
group.add(box);

const screenGeo = new THREE.PlaneGeometry(0.12, 0.08);
const screen = new THREE.Mesh(screenGeo, screenMat);
screen.position.set(0, 0.05, 0.051);
group.add(screen);

const knobGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 16);
const knob1 = new THREE.Mesh(knobGeo, knobMat);
knob1.position.set(-0.04, -0.06, 0.052);
knob1.rotation.x = Math.PI / 2;
group.add(knob1);

const knob2 = new THREE.Mesh(knobGeo, knobMat);
knob2.position.set(0.04, -0.06, 0.052);
knob2.rotation.x = Math.PI / 2;
group.add(knob2);

const antGeo = new THREE.CylinderGeometry(0.005, 0.008, 0.45, 12);
const ant = new THREE.Mesh(antGeo, antennaMat);
ant.position.set(0.06, 0.32, 0);
group.add(ant);

return group;`
    };
}

function buildBackpackModel(text, pal, socket) {
    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: '🎒',
        socket: socket || 'back',
        explanation: 'Mochila técnica de supervivencia con múltiples compartimentos, correas reforzadas y hebillas doradas.',
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "MochilaSupervivencia";

const fabricMat = new THREE.MeshStandardMaterial({ color: ${pal.primary}, roughness: 0.85 });
const strapMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, roughness: 0.9 });
const buckleMat = new THREE.MeshStandardMaterial({ color: ${pal.accent}, metalness: 0.9, roughness: 0.2 });

const mainGeo = new THREE.BoxGeometry(0.28, 0.38, 0.18);
const mainBody = new THREE.Mesh(mainGeo, fabricMat);
group.add(mainBody);

const pocketGeo = new THREE.BoxGeometry(0.20, 0.18, 0.08);
const pocket = new THREE.Mesh(pocketGeo, fabricMat);
pocket.position.set(0, -0.06, 0.12);
group.add(pocket);

const rollGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.32, 16);
const bedroll = new THREE.Mesh(rollGeo, strapMat);
bedroll.position.set(0, 0.22, 0);
bedroll.rotation.z = Math.PI / 2;
group.add(bedroll);

const strapGeo = new THREE.BoxGeometry(0.04, 0.36, 0.015);
const strapL = new THREE.Mesh(strapGeo, strapMat);
strapL.position.set(-0.09, 0, -0.095);
group.add(strapL);

const strapR = new THREE.Mesh(strapGeo, strapMat);
strapR.position.set(0.09, 0, -0.095);
group.add(strapR);

return group;`
    };
}

function buildPotionModel(text, pal, socket) {
    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: '🧪',
        socket: socket || 'rightHand',
        explanation: 'Frasco / botella de curva continua con LatheGeometry, líquido brillante interior y tapón de corcho.',
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "PocionAlquimica";

const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45, roughness: 0.08, metalness: 0.1 });
const liquidMat = new THREE.MeshStandardMaterial({ color: ${pal.glow}, emissive: ${pal.primary}, emissiveIntensity: 1.25, roughness: 0.18 });
const corkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });

const flaskPts = [
    new THREE.Vector2(0.001, 0.000),
    new THREE.Vector2(0.065, 0.000),
    new THREE.Vector2(0.105, 0.035),
    new THREE.Vector2(0.112, 0.085),
    new THREE.Vector2(0.085, 0.135),
    new THREE.Vector2(0.034, 0.165),
    new THREE.Vector2(0.032, 0.215),
    new THREE.Vector2(0.044, 0.226),
    new THREE.Vector2(0.030, 0.226),
    new THREE.Vector2(0.001, 0.218)
];
const flask = new THREE.Mesh(new THREE.LatheGeometry(flaskPts, 32), glassMat);
group.add(flask);

const liquidPts = [
    new THREE.Vector2(0.001, 0.008),
    new THREE.Vector2(0.060, 0.008),
    new THREE.Vector2(0.096, 0.038),
    new THREE.Vector2(0.102, 0.082),
    new THREE.Vector2(0.082, 0.122),
    new THREE.Vector2(0.001, 0.122)
];
const liquid = new THREE.Mesh(new THREE.LatheGeometry(liquidPts, 28), liquidMat);
group.add(liquid);

const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.025, 0.042, 18), corkMat);
cork.position.set(0, 0.236, 0);
group.add(cork);

const light = new THREE.PointLight(${pal.partColors?.light || pal.glow}, 1.0, 2.2);
light.position.set(0, 0.09, 0);
group.add(light);

return group;`
    };
}

function buildHelmetOrHatModel(text, pal, socket) {
    const isCrown = text.includes('corona') || text.includes('tiara');
    const crownBaseHex = pal.primary !== '0x0284c7' ? pal.primary : (pal.accent || '0xeab308');
    const crownGemHex = pal.partColors?.gem || pal.glow || pal.primary;
    return {
        name: capitalizeWords(truncateTitleClean(text, 48)),
        icon: isCrown ? '👑' : '🪖',
        socket: socket || 'head',
        explanation: isCrown ? 'Corona imperial con puntas metálicas y engaste de gemas resplandecientes.' : 'Casco de combate reforzado con visor frontal y protección lateral.',
        code: `// ${capitalizeWords(truncateTitleClean(text, 48))}
const group = new THREE.Group();
group.name = "PrendaCabeza";

const goldMat = new THREE.MeshStandardMaterial({ color: ${crownBaseHex}, metalness: 0.95, roughness: 0.15 });
const gemMat = new THREE.MeshStandardMaterial({ color: ${crownGemHex}, emissive: ${crownGemHex}, emissiveIntensity: 1.45, roughness: 0.1 });
const metalMat = new THREE.MeshStandardMaterial({ color: ${pal.primary !== '0x0284c7' ? pal.primary : '0x475569'}, metalness: 0.85, roughness: 0.25 });

${isCrown ? `
const baseGeo = new THREE.CylinderGeometry(0.16, 0.15, 0.08, 24, 1, true);
const base = new THREE.Mesh(baseGeo, goldMat);
group.add(base);

for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    const spikeGeo = new THREE.ConeGeometry(0.03, 0.10, 4);
    const spike = new THREE.Mesh(spikeGeo, goldMat);
    spike.position.set(Math.cos(angle) * 0.155, 0.08, Math.sin(angle) * 0.155);
    group.add(spike);

    const gemGeo = new THREE.SphereGeometry(0.016, 12, 12);
    const gem = new THREE.Mesh(gemGeo, gemMat);
    gem.position.set(Math.cos(angle) * 0.158, 0.04, Math.sin(angle) * 0.158);
    group.add(gem);
}
` : `
const domeGeo = new THREE.SphereGeometry(0.18, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.7);
const dome = new THREE.Mesh(domeGeo, metalMat);
group.add(dome);

const visorGeo = new THREE.BoxGeometry(0.18, 0.04, 0.08);
const visor = new THREE.Mesh(visorGeo, gemMat);
visor.position.set(0, 0.02, 0.14);
group.add(visor);
`}

return group;`
    };
}

/**
 * 19. FALLBACK INTELIGENTE DINÁMICO
 * Si ninguna regla semántica coincide, genera un pedestal de artefacto rúnico
 * o monolito tecnológico en lugar de la molesta esfera con aros.
 */
function buildSmartDynamicArtifactModel(sem, pal, socket) {
    const title = capitalizeWords(truncateTitleClean(sem.original, 48));
    return {
        name: title,
        icon: pickIconForPrompt(sem.normalized),
        socket: socket || 'rightHand',
        explanation: 'Estructura modular procedural con pedestal tallado, prisma de resonancia y luz focal.',
        code: `// ${title} (Síntesis Procedural Adaptativa)
const group = new THREE.Group();
group.name = "ObjetoSintetizado";

// Materiales principales adaptados al prompt
const mainMat = new THREE.MeshStandardMaterial({ 
    color: ${pal.primary}, 
    metalness: ${pal.metal || 0.5}, 
    roughness: ${pal.rough || 0.35} 
});
const frameMat = new THREE.MeshStandardMaterial({ color: ${pal.secondary}, metalness: 0.8, roughness: 0.2 });
const coreMat = new THREE.MeshStandardMaterial({ 
    color: ${pal.glow}, 
    emissive: ${pal.primary}, 
    emissiveIntensity: 1.2, 
    roughness: 0.15 
});

// 1. Base o pedestal sólido
const baseGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.06, 8);
const base = new THREE.Mesh(baseGeo, frameMat);
base.position.set(0, 0.03, 0);
group.add(base);

// 2. Columna central modular
const colGeo = new THREE.BoxGeometry(0.16, 0.34, 0.16);
const col = new THREE.Mesh(colGeo, mainMat);
col.position.set(0, 0.23, 0);
group.add(col);

// 3. Prisma o núcleo tallado superior
const gemGeo = new THREE.OctahedronGeometry(0.10, 0);
const gem = new THREE.Mesh(gemGeo, coreMat);
gem.position.set(0, 0.46, 0);
group.add(gem);

// 4. Luz de resonancia
const light = new THREE.PointLight(${pal.glow}, 1.2, 2.5);
light.position.set(0, 0.46, 0);
group.add(light);

return group;`
    };
}

/* ======================================================
   UTILIDADES COMPLEMENTARIAS
   ====================================================== */

function pickIconForPrompt(text) {
    const t = String(text || '').toLowerCase();
    if (t.includes('helicoptero')) return '🚁';
    if (t.includes('moto') || t.includes('patinete') || t.includes('scooter')) return '🏍️';
    if (t.includes('camion') || t.includes('ambulancia')) return '🚚';
    if (t.includes('furgoneta') || t.includes('trailer')) return '🚐';
    if (t.includes('caldero')) return '🫕';
    if (t.includes('anillo') || t.includes('sortija')) return '💍';
    if (t.includes('faro')) return '🗼';
    if (t.includes('tienda') || t.includes('carpa')) return '⛺';
    if (t.includes('molino')) return '🌬️';
    if (t.includes('yunque')) return '⚒️';
    if (t.includes('volcan')) return '🌋';
    if (t.includes('telescopio') || t.includes('catalejo')) return '🔭';
    if (t.includes('arana') || t.includes('tarantula')) return '🕷️';
    if (t.includes('serpiente') || t.includes('cobra') || t.includes('vibora')) return '🐍';
    if (t.includes('caballero') || t.includes('paladin')) return '🛡️';
    if (t.includes('palmera') || t.includes('cocotero')) return '🌴';
    if (t.includes('semaforo')) return '🚦';
    if (t.includes('esqueleto') || t.includes('calavera')) return '💀';
    if (t.includes('murcielago')) return '🦇';
    if (t.includes('vela') || t.includes('cirio')) return '🕯️';
    if (t.includes('canon') || t.includes('bomba')) return '💣';
    if (t.includes('tablon') || t.includes('corcho') || t.includes('pizarra') || t.includes('cartelera')) return '📌';
    if (t.includes('caballete') || t.includes('atril')) return '🖼️';
    if (t.includes('pico')) return '⛏️';
    if (t.includes('detector')) return '📡';
    if (t.includes('mariposa') || t.includes('cazamariposa')) return '🦋';
    if (t.includes('tijera')) return '✂️';
    if (t.includes('portatil') || t.includes('laptop')) return '💻';
    if (t.includes('ordenador') || t.includes('pc') || t.includes('servidor')) return '🖥️';
    if (t.includes('pantalla') || t.includes('monitor')) return '🖥️';
    if (t.includes('mesa') || t.includes('escritorio') || t.includes('silla') || t.includes('sillon')) return '🪑';
    if (t.includes('estanteria') || t.includes('libro')) return '📚';
    if (t.includes('dron')) return '🛸';
    if (t.includes('robot')) return '🤖';
    if (t.includes('farola') || t.includes('lampara')) return '🏮';
    if (t.includes('barril') || t.includes('bidon')) return '🛢️';
    if (t.includes('caja') || t.includes('cofre')) return '📦';
    if (t.includes('arbol') || t.includes('pino')) return '🌳';
    if (t.includes('roca') || t.includes('piedra')) return '🪨';
    if (t.includes('linterna') || t.includes('lupa')) return '🔦';
    if (t.includes('espada') || t.includes('sable')) return '⚔️';
    if (t.includes('escudo')) return '🛡️';
    if (t.includes('antorcha') || t.includes('fuego')) return '🔥';
    if (t.includes('baculo') || t.includes('magia')) return '🔮';
    if (t.includes('pocion')) return '🧪';
    if (t.includes('corona') || t.includes('casco')) return '👑';
    return '✨';
}

function truncateTitleClean(str, maxLen = 48) {
    const clean = String(str || '').trim().replace(/\s+/g, ' ');
    if (clean.length <= maxLen) return clean;
    const sliced = clean.slice(0, maxLen);
    const lastSpace = sliced.lastIndexOf(' ');
    return (lastSpace >= Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced).trim();
}

function capitalizeWords(str) {
    if (!str) return 'Objeto 3D';
    return str.split(' ')
        .filter(Boolean)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
}

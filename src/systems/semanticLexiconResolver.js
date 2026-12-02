/* ======================================================
   MONTESERIN ACADEMY - SEMANTIC LEXICON RESOLVER (DEV)
   Motor léxico-semántico en español sin API keys:
   1. Normalización + lematizador morfológico ES (-os, -as, diminutivos)
   2. Diccionario local ampliado (1100+ términos/sinónimos/regionalismos -> 91 arquetipos)
   3. Tolerancia a erratas (Damerau-Levenshtein) + Diccionario enseñable por el usuario
   4. Cascada online pura en Español (Wikipedia ES opensearch + summary,
      Wikidata ES 2-hop P279/P31/P366/P361, Wikcionario ES Sinónimos/Hiperónimos)
      + puente EN silencioso de respaldo
   5. Analizador sintáctico de cláusulas y relaciones espaciales (Box3 multi-objeto)
   ====================================================== */

const LEXICON_CACHE_KEY = 'monteserin_semantic_lexicon_cache_v2';
const CUSTOM_LEXICON_KEY = 'monteserin_custom_spanish_lexicon_v1';
const LEXICON_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 días

const SPANISH_STOP_WORDS = new Set([
    'de', 'del', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas',
    'con', 'sin', 'ni', 'en', 'por', 'para', 'y', 'o', 'u', 'al', 'a', 'su', 'sus',
    'que', 'como', 'muy', 'mas', 'tipo', 'estilo', 'forma', 'color', 'hecho',
    'objeto', 'modelo', 'cosa', 'elemento', 'pieza', 'articulo', '3d',
    'sobre', 'encima', 'debajo', 'delante', 'enfrente', 'lado', 'junto', 'arriba', 'abajo',
    'alrededor', 'rodeado', 'rodeada', 'dentro', 'adentro', 'interior', 'circulo'
]);

const MODIFIER_ADJECTIVES = new Set([
    'azul', 'azulado', 'azulada', 'azules', 'celeste', 'turquesa', 'cian', 'marino', 'cobalto',
    'rojo', 'roja', 'rojos', 'rojas', 'rojizo', 'rojiza', 'carmesi', 'rubi', 'granate', 'escarlata',
    'verde', 'verdes', 'verdoso', 'verdosa', 'esmeralda', 'lima', 'oliva', 'musgo', 'menta',
    'amarillo', 'amarilla', 'amarillos', 'dorado', 'dorada', 'dorados', 'oro', 'ambar',
    'naranja', 'naranjas', 'anaranjado', 'anaranjada', 'coral',
    'morado', 'morada', 'purpura', 'violeta', 'lila', 'magenta',
    'negro', 'negra', 'negros', 'negras', 'oscuro', 'oscura', 'carbon', 'azabache',
    'blanco', 'blanca', 'blancos', 'blancas', 'marfil', 'nieve',
    'gris', 'grises', 'plateado', 'plateada', 'plata', 'cromo', 'cromado', 'acero',
    'rosa', 'rosado', 'rosada', 'fucsia', 'marron', 'cafe',
    'madera', 'maderas', 'wood', 'wooden', 'metal', 'metales', 'metalico', 'metalica', 'metallic', 'cristal', 'cristales', 'crystal', 'vidrio', 'glass', 'plastico', 'plastic',
    'piedra', 'piedras', 'stone', 'stones', 'cuero', 'leather', 'lona', 'ceramica', 'ceramic', 'hierro', 'iron', 'bronce', 'bronze', 'laton', 'brass', 'porcelana', 'gold', 'golden', 'silver',
    'hecho', 'hecha', 'hechos', 'hechas', 'fabricado', 'fabricada', 'fabricados', 'fabricadas', 'tallado', 'tallada', 'forjado', 'forjada',
    'grande', 'grandes', 'pequeno', 'pequena', 'mini', 'diminuto', 'diminuta',
    'gigante', 'gigantesco', 'enorme', 'colosal', 'inmenso', 'inmensa',
    'largo', 'larga', 'corto', 'corta', 'alto', 'alta', 'bajo', 'baja',
    'ancho', 'ancha', 'estrecho', 'estrecha', 'fino', 'fina', 'grueso', 'gruesa',
    'futurista', 'antiguo', 'antigua', 'viejo', 'vieja', 'moderno', 'moderna',
    'gamer', 'gaming', 'tactico', 'tactica', 'magico', 'magica', 'arcano', 'arcana', 'runico', 'runica',
    'brillante', 'luminoso', 'luminosa', 'resplandeciente', 'neon', 'rgb',
    'electrico', 'electrica', 'digital', 'clasico', 'clasica',
    'ergonomico', 'ergonomica', 'deportivo', 'deportiva', 'noble', 'real', 'medieval',
    'acustico', 'acustica', 'invisible', 'transparente', 'pesado', 'pesada', 'ligero', 'ligera',
    'circular', 'redondo', 'redonda', 'cuadrado', 'cuadrada', 'rectangular', 'triangular', 'octogonal', 'ovalado', 'ovalada', 'curvo', 'curva',
    'uno', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'par', 'doble'
]);

const QUANTITY_WORDS = {
    un: 1, una: 1, uno: 1,
    dos: 2, par: 2, doble: 2,
    tres: 3, triple: 3,
    cuatro: 4,
    cinco: 5,
    seis: 6,
    siete: 7,
    ocho: 8
};

const SCALE_MODIFIER_MAP = [
    { keys: ['gigante', 'gigantesco', 'gigantesca', 'colosal', 'enorme', 'inmenso', 'inmensa', 'titanico'], factor: 1.45, label: 'enorme' },
    { keys: ['grande', 'grandote', 'alta', 'alto', 'amplio', 'amplia'], factor: 1.22, label: 'grande' },
    { keys: ['mini', 'miniatura', 'diminuto', 'diminuta', 'pequeno', 'pequena', 'pequenito', 'chico', 'chica'], factor: 0.72, label: 'pequeño' }
];

// Partes internas / adornos que SIEMPRE pertenecen al objeto base y no son objetos independientes
const PART_ONLY_NOUNS = new Set([
    'punta', 'filo', 'guarda', 'empunadura', 'mango', 'asa', 'borde', 'ribete', 'marco',
    'tapon', 'mecha', 'chispa', 'llama', 'luz', 'brillo', 'resplandor', 'aura', 'energia',
    'plasma', 'helices', 'helice', 'motor', 'motores', 'patas', 'pata', 'respaldo', 'asiento',
    'reposabrazos', 'apoyabrazos', 'cojin', 'cojines', 'almohada', 'almohadas', 'edredon', 'manta', 'cabecero',
    'circulo', 'bobina', 'sensor', 'panel', 'botones', 'boton', 'correa', 'correas',
    'cerradura', 'cinta', 'lazo', 'flejes', 'aros', 'aro', 'visera', 'pupila',
    'tallo', 'petalos', 'raiz', 'tronco', 'ramas', 'mastil', 'teclas', 'tecla',
    'tejado', 'techo', 'techado', 'capota', 'cupula', 'raya', 'rayas', 'franja', 'franjas',
    'puas', 'pua', 'alas', 'ala', 'cuernos', 'cuerno',
    'color', 'acabado', 'detalles', 'detalle', 'material', 'madera', 'oro', 'hierro', 'acero',
    'brazo', 'brazos', 'pierna', 'piernas', 'cabeza', 'ojos', 'ojo'
]);

// Partes contextuales: se absorben en la cláusula base solo si el objeto anfitrión las posee de forma natural
const CONTEXT_PARTS_BY_BASE = {
    metal_detector: ['plato'],
    tree: ['hoja', 'hojas'],
    palm_tree: ['hoja', 'hojas', 'coco', 'cocos'],
    potted_plant: ['hoja', 'hojas'],
    flower: ['hoja', 'hojas'],
    sword: ['hoja', 'cristal', 'cristales', 'gema', 'gemas', 'rubi', 'zafiro', 'esmeralda', 'diamante'],
    axe: ['hoja'],
    saw: ['hoja'],
    door: ['hoja', 'ventana', 'ventanas'],
    crown: ['cristal', 'cristales', 'gema', 'gemas', 'rubi', 'zafiro', 'esmeralda', 'diamante'],
    ring: ['cristal', 'cristales', 'gema', 'gemas', 'rubi', 'zafiro', 'esmeralda', 'diamante'],
    staff: ['cristal', 'cristales', 'gema', 'gemas', 'rubi', 'zafiro', 'esmeralda', 'diamante', 'orbe'],
    trophy: ['cristal', 'cristales', 'gema', 'gemas'],
    glasses: ['cristal', 'cristales', 'lente', 'lentes'],
    mirror: ['cristal'],
    camera: ['lente', 'lentes'],
    magnifying_glass: ['lente', 'lentes', 'cristal'],
    telescope: ['lente', 'lentes', 'cristal'],
    lighthouse: ['lente', 'lentes', 'ventana', 'ventanas', 'puerta'],
    crate: ['tapa'],
    teapot: ['tapa'],
    wardrobe: ['tapa', 'puerta', 'puertas', 'cajon', 'cajones'],
    trash_bin: ['tapa'],
    book: ['tapa', 'tapas', 'hoja', 'hojas'],
    laptop: ['tapa', 'pantalla'],
    monitor: ['pantalla'],
    phone: ['pantalla', 'lente', 'lentes'],
    tablet: ['pantalla'],
    lamp: ['pantalla', 'tulipa'],
    desk: ['cajon', 'cajones'],
    bookcase: ['cajon', 'cajones'],
    house: ['puerta', 'puertas', 'ventana', 'ventanas', 'chimenea'],
    castle: ['puerta', 'puertas', 'porton', 'ventana', 'ventanas', 'torre', 'torres'],
    tent: ['puerta'],
    windmill: ['puerta', 'ventana', 'ventanas'],
    robot: ['visor', 'antena', 'antenas'],
    helmet: ['visor'],
    knight: ['visor', 'casco', 'escudo', 'espada'],
    radio: ['antena', 'antenas'],
    antenna: ['antena', 'antenas'],
    drone: ['antena', 'antenas'],
    bow: ['flecha', 'flechas', 'carcaj'],
    car: ['rueda', 'ruedas', 'llanta', 'llantas', 'neumatico', 'neumaticos', 'puerta', 'puertas'],
    bicycle: ['rueda', 'ruedas', 'llanta', 'llantas', 'neumatico', 'neumaticos'],
    motorcycle: ['rueda', 'ruedas', 'llanta', 'llantas', 'neumatico', 'neumaticos'],
    truck: ['rueda', 'ruedas', 'llanta', 'llantas', 'neumatico', 'neumaticos', 'puerta', 'puertas'],
    noticeboard: ['papel', 'papeles', 'nota', 'notas', 'chincheta', 'chinchetas', 'pin', 'pines', 'alfiler', 'folleto', 'folletos', 'marco', 'corcho', 'postit']
};

function isContextPartForBase(baseConceptId, tok) {
    if (!baseConceptId || !tok) return false;
    const list = CONTEXT_PARTS_BY_BASE[baseConceptId];
    return Array.isArray(list) && list.includes(tok);
}

export function normalizeSpanish(text) {
    if (!text) return '';
    return String(text)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Genera variantes morfológicas (lema y posibles terminaciones vocálicas)
 * corrigiendo los fallos previos con plurales en -os/-as y diminutivos.
 */
export function expandWordForms(word) {
    const w = normalizeSpanish(word);
    if (!w) return [];
    const forms = new Set([w]);

    if (w.length <= 2) return [w];

    let singular = w;
    if (singular.endsWith('ces') && singular.length > 4) {
        singular = singular.slice(0, -3) + 'z';
        forms.add(singular);
    } else if (singular.endsWith('es') && singular.length > 4) {
        if (singular.length >= 6) {
            forms.add(singular.slice(0, -2));
        }
        forms.add(singular.slice(0, -1));
    } else if (singular.endsWith('s') && !singular.endsWith('is') && !singular.endsWith('us') && singular.length > 3) {
        singular = singular.slice(0, -1);
        forms.add(singular);
    }

    const baseCandidates = [w, singular];
    const addStemForms = (stem, matchedSuffix = '', minLen = 4) => {
        if (!stem || stem.length < minLen) return;
        if (matchedSuffix.endsWith('a')) {
            forms.add(`${stem}a`);
        } else if (matchedSuffix.endsWith('o')) {
            forms.add(`${stem}o`);
        } else {
            forms.add(`${stem}a`);
            forms.add(`${stem}o`);
        }
        if (stem.length >= 4) {
            forms.add(stem);
            forms.add(`${stem}e`);
        }
        if (stem.endsWith('qu')) {
            const k = stem.slice(0, -2) + 'c';
            if (k.length >= minLen) {
                forms.add(`${k}a`);
                forms.add(`${k}o`);
            }
        }
        if (stem.endsWith('c') && stem.length >= 4) {
            forms.add(stem.slice(0, -1) + 'z');
        }
    };

    for (const base of baseCandidates) {
        const superMatch = base.match(/(isima|isimo)$/);
        if (superMatch) addStemForms(base.slice(0, -superMatch[0].length), superMatch[1], 3);

        const dimItaMatch = base.match(/(ita|ito)$/);
        if (dimItaMatch) addStemForms(base.slice(0, -dimItaMatch[0].length), dimItaMatch[1], 3);

        const otherDimMatch = base.match(/(illa|illo|ica|ico|uela|uelo|aza|azo|ota|ote)$/);
        if (otherDimMatch) addStemForms(base.slice(0, -otherDimMatch[0].length), otherDimMatch[1], 4);

        const compoundMatch = base.match(/(ecita|ecito|adita|adito|icita|icito)$/);
        if (compoundMatch) addStemForms(base.slice(0, -compoundMatch[0].length), compoundMatch[1], 4);

        if ((base.endsWith('a') || base.endsWith('o')) && base.length >= 6 && !/[aeiou][ao]$/.test(base)) {
            forms.add(base.slice(0, -1));
        }
    }

    return Array.from(forms);
}

/**
 * Mapa maestro ampliado de arquetipos 3D y sinónimos en español + inglés.
 */
export const CONCEPT_LEXICON = [
    // --- HERRAMIENTAS ESPECÍFICAS ---
    {
        id: 'metal_detector',
        label: 'Detector de metales',
        phrases: ['detector de metales', 'detector metales', 'buscametales', 'busca metales', 'escaner de metales', 'escaner metales', 'localizador de metales', 'rastreador de metales', 'metal detector'],
        words: ['detector', 'buscametales']
    },
    {
        id: 'butterfly_net',
        label: 'Cazamariposas',
        phrases: ['caza mariposas', 'red de mariposas', 'red con mango', 'red entomologica', 'butterfly net'],
        words: ['cazamariposas', 'cazamariposa', 'salabre', 'jama']
    },
    {
        id: 'wrench',
        label: 'Llave inglesa',
        phrases: ['llave inglesa', 'llave fija', 'llave de tuercas', 'llave fontanero', 'llave tubo', 'llave perica', 'llave francesa', 'llave ajustable', 'llave estilson', 'monkey wrench'],
        words: ['llaveinglesa', 'perica', 'alicate', 'alicates', 'tenaza', 'tenazas', 'grifa', 'wrench', 'spanner']
    },
    {
        id: 'key',
        label: 'Llave',
        phrases: ['llave antigua', 'llave maestra', 'llave puerta', 'llave casa', 'llave dorada', 'house key', 'skeleton key'],
        words: ['llave', 'llavin', 'llavero', 'ganzua', 'key', 'keys']
    },
    {
        id: 'padlock',
        label: 'Candado',
        phrases: ['candado seguridad', 'candado cerrado', 'candado hierro', 'combination lock'],
        words: ['candado', 'cerradura', 'cerrojo', 'aldaba', 'padlock']
    },
    {
        id: 'scissors',
        label: 'Tijeras',
        phrases: ['tijeras de podar', 'tijeras escolares', 'tijeras sastre'],
        words: ['tijera', 'tijeras', 'tijerita', 'tijeron', 'cizalla', 'podadera', 'scissors', 'shears']
    },
    {
        id: 'flashlight',
        label: 'Linterna',
        phrases: ['foco de mano', 'luz portatil', 'linterna tactica', 'lampara de mano'],
        words: ['linterna', 'focoportatil', 'flashlight', 'lantern']
    },
    {
        id: 'screwdriver',
        label: 'Destornillador',
        phrases: ['destornillador electrico', 'destornillador estrella', 'destornillador plano'],
        words: ['destornillador', 'atornillador', 'desarmador', 'desatornillador', 'screwdriver']
    },
    {
        id: 'magnifying_glass',
        label: 'Lupa',
        phrases: ['cristal de aumento', 'lente de aumento', 'magnifying glass'],
        words: ['lupa', 'cuentahilos', 'magnifier']
    },
    {
        id: 'hammer',
        label: 'Martillo / Mazo',
        phrases: ['martillo de guerra', 'mazo de madera', 'martillo carpintero'],
        words: ['martillo', 'mazo', 'maza', 'marro', 'combo', 'martinete', 'porra', 'hammer', 'mallet']
    },
    {
        id: 'axe',
        label: 'Hacha / Destral',
        phrases: ['hacha de guerra', 'hacha de mano', 'hacha vikinga', 'battle axe'],
        words: ['hacha', 'hachuela', 'destral', 'segur', 'alabarda', 'tomahawk', 'axe', 'hatchet']
    },
    {
        id: 'pickaxe',
        label: 'Pico',
        phrases: ['pico minero', 'pico de hierro', 'pico de mineria'],
        words: ['pico', 'piqueta', 'azada', 'zapapico', 'pickaxe', 'pick']
    },
    {
        id: 'shovel',
        label: 'Pala',
        phrases: ['pala de jardin', 'pala de nieve', 'pala excavar'],
        words: ['pala', 'palote', 'palustre', 'laya', 'palin', 'shovel', 'spade']
    },
    {
        id: 'saw',
        label: 'Sierra / Serrucho',
        phrases: ['sierra manual', 'sierra de mano', 'sierra carpintero'],
        words: ['sierra', 'serrucho', 'segueta', 'caladora', 'tronzador', 'saw', 'handsaw']
    },
    {
        id: 'fire_extinguisher',
        label: 'Extintor',
        phrases: ['extintor de incendios', 'bombona extintora', 'fire extinguisher'],
        words: ['extintor', 'matafuegos', 'extinguidor', 'extinguisher']
    },
    {
        id: 'ladder',
        label: 'Escalera',
        phrases: ['escalera de mano', 'escalera madera', 'escalera tijera', 'step ladder'],
        words: ['escalera', 'escalerilla', 'escalin', 'peldano', 'ladder']
    },

    // --- TECNOLOGÍA Y ELECTRÓNICA ---
    {
        id: 'headphones',
        label: 'Auriculares',
        phrases: ['cascos de musica', 'cascos gamer', 'cascos audio', 'auriculares inalambricos', 'auriculares bluetooth', 'diadema gamer'],
        words: ['auricular', 'auriculares', 'audifono', 'audifonos', 'cascoaudio', 'headphone', 'headphones', 'headset', 'earphones']
    },
    {
        id: 'phone',
        label: 'Teléfono móvil',
        phrases: ['telefono movil', 'telefono celular', 'telefono inteligente', 'mobile phone', 'cell phone'],
        words: ['telefono', 'movil', 'smartphone', 'celular', 'iphone', 'android', 'fono', 'phone']
    },
    {
        id: 'tablet',
        label: 'Tablet',
        phrases: ['tableta digital', 'tableta grafica', 'pizarra electronica'],
        words: ['tablet', 'tableta', 'ipad', 'ebook']
    },
    {
        id: 'laptop',
        label: 'Portátil / Laptop',
        phrases: ['ordenador portatil', 'computadora portatil', 'computador portatil', 'compu portatil'],
        words: ['portatil', 'laptop', 'macbook', 'ultrabook', 'netbook', 'compu']
    },
    {
        id: 'desktop_pc',
        label: 'Ordenador / Servidor',
        phrases: ['torre pc', 'torre gaming', 'torre ordenador', 'pc gamer', 'ordenador sobremesa', 'computadora escritorio', 'desktop computer', 'caja pc'],
        words: ['ordenador', 'computadora', 'computador', 'pc', 'workstation', 'servidor', 'server', 'rack', 'mainframe', 'setup']
    },
    {
        id: 'monitor',
        label: 'Monitor / Televisor',
        phrases: ['pantalla pc', 'televisor smart', 'pantalla plana', 'smart tv'],
        words: ['monitor', 'pantalla', 'display', 'television', 'televisor', 'tele', 'tv', 'ultrawide']
    },
    {
        id: 'keyboard',
        label: 'Teclado',
        phrases: ['teclado mecanico', 'teclado gamer', 'teclado ordenador', 'computer keyboard'],
        words: ['teclado', 'keyboard']
    },
    {
        id: 'mouse',
        label: 'Ratón de PC',
        phrases: ['raton gamer', 'raton inalambrico', 'raton ordenador', 'computer mouse'],
        words: ['raton', 'mouse']
    },
    {
        id: 'microphone',
        label: 'Micrófono',
        phrases: ['microfono estudio', 'microfono podcast', 'microfono karaoke'],
        words: ['microfono', 'micro', 'microphone', 'mic']
    },
    {
        id: 'camera',
        label: 'Cámara',
        phrases: ['camara fotos', 'camara fotografica', 'camara reflex', 'camara video', 'digital camera'],
        words: ['camara', 'webcam', 'filmadora', 'videocamara', 'camera', 'camcorder', 'polaroid']
    },
    {
        id: 'gamepad',
        label: 'Mando / Gamepad',
        phrases: ['mando consola', 'controlador videojuego', 'mando play', 'game controller'],
        words: ['gamepad', 'joystick', 'mando', 'controlador', 'palanca', 'controller']
    },
    {
        id: 'speaker',
        label: 'Altavoz',
        phrases: ['altavoz bluetooth', 'caja acustica', 'barra sonido'],
        words: ['altavoz', 'parlante', 'bafle', 'baffle', 'bocina', 'corneta', 'subwoofer', 'speaker', 'loudspeaker']
    },
    {
        id: 'drone',
        label: 'Dron / Cuadricóptero',
        phrases: ['robot volador', 'dron camara', 'dron espia'],
        words: ['dron', 'drone', 'cuadricoptero', 'quadcopter', 'vuelo', 'helices']
    },
    {
        id: 'robot',
        label: 'Robot / Androide / Meca',
        phrases: ['robot humanoide', 'robot combate', 'robot camarero', 'robot autonomo', 'robot explorador'],
        words: ['robot', 'androide', 'automata', 'mecano', 'bot', 'cyborg', 'humanoide', 'droide', 'meca', 'mech']
    },
    {
        id: 'antenna',
        label: 'Antena / Radar',
        phrases: ['antena parabolica', 'antena satelite', 'antena radio'],
        words: ['antena', 'parabolica', 'radar', 'repetidor', 'receptor', 'antenna']
    },
    {
        id: 'radio',
        label: 'Radio / Walkie',
        phrases: ['walkie talkie', 'radio comunicador', 'gps tactico'],
        words: ['radio', 'comunicador', 'walkie', 'transmisor', 'transceptor', 'gps', 'scanner']
    },
    {
        id: 'wheel_set',
        label: 'Juego de Ruedas',
        phrases: ['juego de ruedas', 'eje con ruedas', 'ruedas negras'],
        words: ['rueda', 'ruedas', 'neumatico', 'neumaticos', 'llanta', 'llantas', 'wheel', 'wheels']
    },

    // --- BEBIDAS, COCINA Y COMIDA ---
    {
        id: 'mug',
        label: 'Taza',
        phrases: ['taza de cafe', 'taza cafe', 'taza te', 'taza desayuno', 'tarro cafe', 'coffee mug', 'tea cup'],
        words: ['taza', 'pocillo', 'tazon', 'mug', 'cafe', 'capuchino', 'infusion']
    },
    {
        id: 'glass',
        label: 'Vaso / Copa / Cáliz',
        phrases: ['vaso de agua', 'vaso cristal', 'copa vino', 'copa cristal', 'caliz sagrado', 'drinking glass', 'wine glass'],
        words: ['vaso', 'copa', 'caliz', 'jarra', 'jarro', 'cubilete', 'goblet', 'chalice', 'tumbler']
    },
    {
        id: 'can',
        label: 'Lata de bebida',
        phrases: ['lata refresco', 'lata cerveza', 'soda can'],
        words: ['lata', 'refresco', 'birra', 'cerveza', 'soda', 'cola', 'bebida', 'conserva']
    },
    {
        id: 'potion',
        label: 'Botella / Poción / Frasco',
        phrases: ['botella agua', 'frasco pocion', 'pocion magica', 'botella cristal', 'water bottle'],
        words: ['pocion', 'frasco', 'botella', 'elixir', 'vial', 'matraz', 'cantimplora', 'termo', 'botellin', 'garrafa', 'ampolla', 'perfume', 'bottle', 'flask', 'potion']
    },
    {
        id: 'teapot',
        label: 'Tetera / Cafetera',
        phrases: ['cafetera italiana', 'hervidor agua', 'tetera ceramica'],
        words: ['tetera', 'cafetera', 'hervidor', 'pava', 'samovar', 'teapot', 'kettle']
    },
    {
        id: 'pan',
        label: 'Sartén / Olla',
        phrases: ['olla cocina', 'sarten antiadherente', 'frying pan'],
        words: ['sarten', 'olla', 'cacerola', 'cazo', 'wok', 'paila', 'perol', 'pan', 'skillet', 'pot']
    },
    {
        id: 'cauldron',
        label: 'Caldero',
        phrases: ['caldero bruja', 'caldero magico', 'caldero hierro', 'witch cauldron'],
        words: ['caldero', 'puchero', 'marmita', 'cauldron']
    },
    {
        id: 'plate',
        label: 'Plato / Cuenco',
        phrases: ['plato hondo', 'plato llano', 'cuenco ceramica', 'fuente servir', 'fuente ensalada'],
        words: ['plato', 'cuenco', 'bol', 'bowl', 'bandeja', 'escudilla', 'plate', 'dish']
    },
    {
        id: 'cutlery',
        label: 'Cubierto',
        phrases: ['cuchara sopera', 'tenedor metal', 'cuchara madera'],
        words: ['cuchara', 'tenedor', 'cucharon', 'cubierto', 'cubiertos', 'cucharita', 'spoon', 'fork', 'cutlery']
    },
    {
        id: 'apple',
        label: 'Fruta / Manzana',
        phrases: ['manzana roja', 'manzana verde', 'fruta fresca'],
        words: ['manzana', 'fruta', 'pera', 'melocoton', 'durazno', 'tomate', 'cereza', 'naranjafruta', 'apple', 'fruit']
    },

    // --- MOBILIARIO Y HOGAR ---
    {
        id: 'sofa',
        label: 'Sofá',
        phrases: ['sofa cama', 'sillon grande', 'sofa tres plazas'],
        words: ['sofa', 'canape', 'divan', 'cheslong', 'tresillo', 'futon', 'couch', 'settee']
    },
    {
        id: 'desk',
        label: 'Mesa / Escritorio',
        phrases: ['mesa centro', 'mesa noche', 'mesa oficina', 'mesa madera', 'banco trabajo', 'mesa comedor', 'dining table', 'coffee table'],
        words: ['mesa', 'escritorio', 'mesita', 'pupitre', 'buro', 'mostrador', 'encimera', 'table', 'desk']
    },
    {
        id: 'chair',
        label: 'Silla / Sillón / Taburete',
        phrases: ['silla gamer', 'silla oficina', 'silla madera', 'silla escritorio', 'office chair'],
        words: ['silla', 'sillon', 'butaca', 'taburete', 'asiento', 'banqueta', 'mecedora', 'puf', 'trono', 'chair', 'armchair', 'stool', 'throne']
    },
    {
        id: 'bookcase',
        label: 'Estantería / Librería',
        phrases: ['mueble libros', 'estanteria madera', 'librero madera'],
        words: ['estanteria', 'libreria', 'librero', 'balda', 'estante', 'anaquel', 'repisa', 'bookshelf', 'bookcase']
    },
    {
        id: 'wardrobe',
        label: 'Armario / Taquilla',
        phrases: ['armario ropero', 'comoda cajones', 'armario madera'],
        words: ['armario', 'ropero', 'taquilla', 'placard', 'alacena', 'comoda', 'cajonera', 'gavetero', 'vitrina', 'wardrobe', 'cabinet', 'closet', 'locker']
    },
    {
        id: 'bed',
        label: 'Cama',
        phrases: ['cama doble', 'litera madera', 'cama individual'],
        words: ['cama', 'litera', 'catre', 'lecho', 'somier', 'colchon', 'bed']
    },
    {
        id: 'trash_bin',
        label: 'Papelera / Cubo de basura',
        phrases: ['cubo basura', 'cubo de basura', 'papelera oficina', 'cesto basura', 'trash can'],
        words: ['papelera', 'basura', 'basurero', 'tacho', 'cesto', 'trash', 'bin', 'wastebasket']
    },

    // --- OBJETOS PERSONALES Y OFICINA ---
    {
        id: 'glasses',
        label: 'Gafas / Lentes',
        phrases: ['gafas de sol', 'gafas sol', 'gafas lectura', 'lentes sol', 'gafas proteccion'],
        words: ['gafa', 'gafas', 'lente', 'lentes', 'anteojo', 'anteojos', 'espejuelos', 'antiparras', 'glasses', 'sunglasses', 'spectacles', 'visor']
    },
    {
        id: 'book',
        label: 'Libro / Cuaderno',
        phrases: ['libro antiguo', 'libro abierto', 'cuaderno notas', 'libro magico'],
        words: ['libro', 'cuaderno', 'libreta', 'diario', 'grimorio', 'tomo', 'manual', 'enciclopedia', 'diccionario', 'novela', 'agenda', 'carpeta', 'book', 'notebook', 'tome']
    },
    {
        id: 'pencil',
        label: 'Lápiz / Bolígrafo',
        phrases: ['boligrafo tinta', 'pluma estilografica', 'lapiz madera'],
        words: ['lapiz', 'boligrafo', 'boli', 'pluma', 'rotulador', 'marcador', 'subrayador', 'lapicero', 'pincel', 'crayon', 'tiza', 'pencil', 'pen', 'brush']
    },
    {
        id: 'clock',
        label: 'Reloj / Despertador',
        phrases: ['reloj pared', 'reloj pulsera', 'reloj mesa', 'reloj arena', 'alarm clock'],
        words: ['reloj', 'despertador', 'cronometro', 'temporizador', 'clock', 'watch', 'stopwatch']
    },
    {
        id: 'compass',
        label: 'Brújula',
        phrases: ['brujula dorada', 'brujula navegacion'],
        words: ['brujula', 'compas', 'compass']
    },
    {
        id: 'umbrella',
        label: 'Paraguas',
        phrases: ['paraguas plegable', 'sombrilla playa'],
        words: ['paraguas', 'sombrilla', 'quitasol', 'umbrella', 'parasol']
    },
    {
        id: 'gift',
        label: 'Caja de regalo',
        phrases: ['caja regalo', 'caja de regalo', 'paquete sorpresa', 'gift box'],
        words: ['regalo', 'obsequio', 'presente', 'gift', 'present']
    },

    // --- CONTENEDORES ---
    {
        id: 'barrel',
        label: 'Barril / Bidón',
        phrases: ['barril madera', 'barril petroleo', 'barril cerveza', 'oil drum'],
        words: ['barril', 'tonel', 'bidon', 'cuba', 'barrica', 'tinaja', 'barrel', 'keg']
    },
    {
        id: 'crate',
        label: 'Caja / Cofre / Maletín',
        phrases: ['caja madera', 'caja de madera', 'cofre tesoro', 'caja fuerte', 'treasure chest'],
        words: ['caja', 'cajon', 'baul', 'cofre', 'arcon', 'arqueta', 'contenedor', 'palet', 'maletin', 'portafolios', 'embalaje', 'crate', 'chest', 'box', 'briefcase']
    },

    // --- ILUMINACIÓN Y ENTORNO URBANO ---
    {
        id: 'streetlight',
        label: 'Farola',
        phrases: ['poste luz', 'poste de luz', 'farol calle', 'farol parque', 'street light'],
        words: ['farola', 'alumbrado', 'streetlight', 'lamppost']
    },
    {
        id: 'lamp',
        label: 'Lámpara / Flexo',
        phrases: ['lampara mesa', 'lampara de mesa', 'lampara pie', 'lampara noche', 'desk lamp'],
        words: ['lampara', 'flexo', 'quinque', 'velador', 'farolillo', 'lamp']
    },
    {
        id: 'signpost',
        label: 'Cartel / Señal',
        phrases: ['poste indicativo', 'poste indicador', 'senal trafico', 'flecha madera'],
        words: ['cartel', 'letrero', 'senal', 'rotulo', 'pancarta', 'indicador', 'sign', 'signpost']
    },
    {
        id: 'door',
        label: 'Puerta',
        phrases: ['puerta madera', 'puerta blindada', 'puerta antigua'],
        words: ['puerta', 'porton', 'portal', 'compuerta', 'cancela', 'door', 'gate']
    },
    {
        id: 'bench',
        label: 'Banco de parque',
        phrases: ['banco parque', 'banco de parque', 'banco madera', 'park bench'],
        words: ['banco', 'banca', 'bancada', 'bench']
    },
    {
        id: 'traffic_cone',
        label: 'Cono de tráfico',
        phrases: ['cono trafico', 'cono de trafico', 'cono obra', 'traffic cone'],
        words: ['cono', 'baliza', 'pilon', 'cone']
    },
    {
        id: 'mailbox',
        label: 'Buzón',
        phrases: ['buzon correo', 'buzon cartas', 'casillero postal'],
        words: ['buzon', 'mailbox', 'postbox']
    },
    {
        id: 'house',
        label: 'Casa / Cabaña',
        phrases: ['casa blanca', 'casa madera', 'casa campo', 'cabana bosque', 'tejado rojo'],
        words: ['casa', 'casita', 'cabana', 'choza', 'chalet', 'vivienda', 'house', 'cottage', 'cabin']
    },
    {
        id: 'castle',
        label: 'Castillo / Torre',
        phrases: ['castillo medieval', 'torre piedra', 'torre medieval', 'torre vigia', 'torre reloj'],
        words: ['castillo', 'fortaleza', 'torre', 'torreon', 'fuerte', 'muralla', 'alcazar', 'ciudadela', 'castle', 'fortress', 'tower', 'citadel']
    },
    {
        id: 'bridge',
        label: 'Puente',
        phrases: ['puente madera', 'puente piedra', 'puente arco'],
        words: ['puente', 'pasarela', 'viaducto', 'bridge']
    },
    {
        id: 'well',
        label: 'Pozo',
        phrases: ['pozo piedra', 'pozo agua', 'pozo deseos'],
        words: ['pozo', 'aljibe', 'noria', 'well']
    },
    {
        id: 'fountain',
        label: 'Fuente monumental',
        phrases: ['fuente piedra', 'fuente agua', 'fuente marmol', 'fuente parque', 'water fountain'],
        words: ['fuente', 'manantial', 'fountain']
    },

    // --- NATURALEZA ---
    {
        id: 'potted_plant',
        label: 'Planta en maceta',
        phrases: ['planta maceta', 'planta en maceta', 'potted plant'],
        words: ['maceta', 'planta', 'florero', 'tiesto', 'jardinera', 'bonsai', 'cactus', 'helecho', 'plant', 'flowerpot']
    },
    {
        id: 'flower',
        label: 'Flor',
        phrases: ['ramo flores', 'flor de colores'],
        words: ['flor', 'flores', 'rosa', 'girasol', 'tulipan', 'margarita', 'clavel', 'orquidea', 'lirio', 'ramo', 'flower', 'rose']
    },
    {
        id: 'mushroom',
        label: 'Seta / Hongo',
        phrases: ['seta roja', 'hongo magico'],
        words: ['seta', 'hongo', 'champinon', 'boletus', 'niscalo', 'mushroom', 'toadstool']
    },
    {
        id: 'tree',
        label: 'Árbol',
        phrases: ['arbol frondoso', 'arbol pino', 'arbol navidad'],
        words: ['arbol', 'pino', 'abeto', 'roble', 'encina', 'olivo', 'cipres', 'sauce', 'tocon', 'arbusto', 'tree', 'pine', 'bush']
    },
    {
        id: 'crystal',
        label: 'Cristal / Gema',
        phrases: ['cristal magico', 'piedra preciosa', 'gema brillante'],
        words: ['cristal', 'gema', 'diamante', 'rubi', 'zafiro', 'cuarzo', 'amatista', 'mineral', 'crystal', 'gem', 'diamond']
    },
    {
        id: 'rock',
        label: 'Roca / Piedra',
        phrases: ['piedra grande', 'roca lunar'],
        words: ['roca', 'piedra', 'pedrusco', 'penasco', 'meteorito', 'guijarro', 'adoquin', 'rock', 'stone', 'boulder']
    },
    {
        id: 'campfire',
        label: 'Hoguera / Fogata',
        phrases: ['fuego campamento', 'fogata encendida'],
        words: ['hoguera', 'fogata', 'lumbre', 'lumen', 'campfire', 'bonfire']
    },

    // --- VEHÍCULOS Y TRANSPORTE ---
    {
        id: 'car',
        label: 'Coche / Vehículo',
        phrases: ['coche deportivo', 'coche policia', 'coche carreras', 'coche descapotable', 'sports car'],
        words: ['coche', 'auto', 'automovil', 'carro', 'vehiculo', 'taxi', 'jeep', 'todoterreno', 'descapotable', 'car']
    },
    {
        id: 'truck',
        label: 'Camión / Furgoneta',
        phrases: ['camion bomberos', 'camion carga', 'camion cisterna', 'furgoneta reparto', 'fire truck'],
        words: ['camion', 'camioneta', 'furgoneta', 'furgo', 'ambulancia', 'trailer', 'volquete', 'truck', 'van', 'ambulance']
    },
    {
        id: 'bicycle',
        label: 'Bicicleta',
        phrases: ['bici montana', 'bicicleta montana', 'bicicleta carretera'],
        words: ['bicicleta', 'bici', 'velocipedo', 'triciclo', 'bicycle', 'bike']
    },
    {
        id: 'motorcycle',
        label: 'Moto / Patinete',
        phrases: ['moto deportiva', 'moto cross', 'patinete electrico', 'scooter electrico'],
        words: ['moto', 'motocicleta', 'ciclomotor', 'vespa', 'patinete', 'monopatin', 'skate', 'skateboard', 'scooter', 'motorcycle', 'motorbike']
    },
    {
        id: 'boat',
        label: 'Barco / Barca',
        phrases: ['barco pirata', 'barca madera', 'barco velero', 'barco de vela'],
        words: ['barco', 'barca', 'bote', 'velero', 'lancha', 'canoa', 'kayak', 'yate', 'navio', 'galeon', 'fragata', 'boat', 'ship', 'sailboat']
    },
    {
        id: 'plane',
        label: 'Avión / Avioneta',
        phrases: ['avion papel', 'avion caza', 'avion pasajeros'],
        words: ['avion', 'avioneta', 'aeroplano', 'caza', 'jet', 'planeador', 'plane', 'airplane']
    },
    {
        id: 'helicopter',
        label: 'Helicóptero',
        phrases: ['helicoptero militar', 'helicoptero rescate', 'helicoptero policia'],
        words: ['helicoptero', 'heli', 'chopper', 'helicopter']
    },
    {
        id: 'rocket',
        label: 'Cohete / Nave espacial',
        phrases: ['nave espacial', 'transbordador espacial', 'capsula espacial', 'space ship'],
        words: ['cohete', 'nave', 'ovni', 'satelite', 'transbordador', 'rocket', 'spaceship', 'ufo']
    },

    // --- DEPORTE Y MÚSICA ---
    {
        id: 'ball',
        label: 'Pelota / Balón',
        phrases: ['balon futbol', 'pelota baloncesto', 'pelota tenis', 'soccer ball'],
        words: ['pelota', 'balon', 'esfera', 'bola', 'canica', 'ball', 'basketball', 'football']
    },
    {
        id: 'trophy',
        label: 'Trofeo',
        phrases: ['copa campeon', 'copa dorada', 'trophy cup'],
        words: ['trofeo', 'galardon', 'medalla', 'premio', 'trophy', 'award', 'medal']
    },
    {
        id: 'guitar',
        label: 'Guitarra / Instrumento de cuerda',
        phrases: ['guitarra electrica', 'guitarra acustica', 'guitarra espanola', 'bajo electrico', 'electric guitar'],
        words: ['guitarra', 'bajo', 'ukelele', 'violin', 'viola', 'chelo', 'laud', 'banjo', 'bandurria', 'guitar', 'violin', 'ukulele']
    },
    {
        id: 'drum',
        label: 'Tambor / Batería',
        phrases: ['bateria musical', 'caja tambor'],
        words: ['tambor', 'bombo', 'timbal', 'bongo', 'pandereta', 'bateria', 'drum', 'snare']
    },
    {
        id: 'piano',
        label: 'Piano / Teclado musical',
        phrases: ['teclado musical', 'piano cola', 'organo electrico'],
        words: ['piano', 'organo', 'sintetizador', 'acordeon', 'synthesizer']
    },

    // --- AVENTURA, ARMAS Y EQUIPO ---
    {
        id: 'sword',
        label: 'Espada / Katana / Daga',
        phrases: ['espada laser', 'espada energia', 'espada plasma', 'espada medieval'],
        words: ['espada', 'sable', 'katana', 'catana', 'florete', 'espadin', 'machete', 'daga', 'cuchillo', 'punal', 'navaja', 'estilete', 'cimitarra', 'alfanje', 'mandoble', 'sword', 'blade', 'dagger', 'knife']
    },
    {
        id: 'bow',
        label: 'Arco / Ballesta',
        phrases: ['arco largo', 'arco flecha', 'arco caza'],
        words: ['arco', 'ballesta', 'flecha', 'tirachinas', 'bow', 'crossbow']
    },
    {
        id: 'shield',
        label: 'Escudo',
        phrases: ['escudo runico', 'escudo medieval', 'escudo protector'],
        words: ['escudo', 'broquel', 'rodela', 'paves', 'adarga', 'shield', 'buckler']
    },
    {
        id: 'torch',
        label: 'Antorcha',
        phrases: ['antorcha fuego', 'antorcha medieval'],
        words: ['antorcha', 'tea', 'hachon', 'torch']
    },
    {
        id: 'candle',
        label: 'Vela / Candelabro',
        phrases: ['vela encendida', 'vela apagada', 'candelabro antiguo'],
        words: ['vela', 'candil', 'cirio', 'velon', 'veladora', 'palmatoria', 'candelabro', 'candle', 'candlestick']
    },
    {
        id: 'staff',
        label: 'Báculo / Cetro / Varita',
        phrases: ['baston magico', 'varita magica', 'orbe magico', 'baculo arcano'],
        words: ['baculo', 'cetro', 'varita', 'cayado', 'baston', 'garrota', 'staff', 'wand', 'scepter']
    },
    {
        id: 'backpack',
        label: 'Mochila / Maleta / Jetpack',
        phrases: ['tanque oxigeno', 'mochila tactica', 'mochila escolar'],
        words: ['mochila', 'bolsa', 'macuto', 'petate', 'morral', 'zurron', 'maleta', 'equipaje', 'propulsor', 'jetpack', 'backpack', 'bag', 'suitcase']
    },
    {
        id: 'crown',
        label: 'Corona / Tiara',
        phrases: ['corona real', 'corona dorada'],
        words: ['corona', 'tiara', 'diadema', 'crown']
    },
    {
        id: 'cannon',
        label: 'Cañón',
        phrases: ['canon antiguo', 'canon pirata', 'canon medieval'],
        words: ['canon', 'bombarda', 'culebrina', 'artilleria', 'cannon']
    },
    {
        id: 'skull',
        label: 'Calavera / Cráneo',
        phrases: ['calavera humana', 'craneo cristal'],
        words: ['calavera', 'craneo', 'calaveras', 'skull']
    },
    {
        id: 'pumpkin',
        label: 'Calabaza',
        phrases: ['calabaza halloween', 'calabaza terror'],
        words: ['calabaza', 'calabazas', 'pumpkin', 'jackolantern']
    },
    {
        id: 'ghost',
        label: 'Fantasma / Espectro',
        phrases: ['fantasma blanco', 'espectro flotante'],
        words: ['fantasma', 'espectro', 'espiritu', 'aparecido', 'ghost', 'phantom']
    },
    {
        id: 'dragon',
        label: 'Dragón',
        phrases: ['dragon fuego', 'dragon alado', 'dragon medieval'],
        words: ['dragon', 'dragona', 'wyvern', 'drake']
    },
    {
        id: 'hat',
        label: 'Sombrero / Gorra',
        phrases: ['sombrero mago', 'gorra beisbol', 'sombrero copa'],
        words: ['sombrero', 'gorra', 'gorro', 'boina', 'chistera', 'pamela', 'visera', 'hat', 'cap', 'beanie']
    },
    {
        id: 'helmet',
        label: 'Casco',
        phrases: ['casco combate', 'casco moto', 'casco astronauta', 'casco obra'],
        words: ['casco', 'yelmo', 'armet', 'celada', 'morrion', 'helmet']
    },
    {
        id: 'bomb',
        label: 'Bomba / Granada',
        phrases: ['bomba tiempo', 'cartucho dinamita', 'bomba pirata'],
        words: ['bomba', 'granada', 'dinamita', 'explosivo', 'petardo', 'mina', 'bomb', 'grenade']
    },
    {
        id: 'pedestal',
        label: 'Pedestal / Altar / Pilar',
        phrases: ['pedestal piedra', 'altar magico', 'columna griega'],
        words: ['pedestal', 'altar', 'peana', 'plinto', 'columna', 'pilar', 'zocalo', 'column', 'pillar']
    },
    {
        id: 'rug',
        label: 'Alfombra / Tapete',
        phrases: ['alfombra persa', 'alfombra magica', 'felpudo entrada'],
        words: ['alfombra', 'tapete', 'moqueta', 'felpudo', 'estera', 'alfombrilla', 'rug', 'carpet', 'mat']
    },
    {
        id: 'mirror',
        label: 'Espejo',
        phrases: ['espejo pie', 'espejo magico', 'espejo tocador'],
        words: ['espejo', 'espejito', 'tocador', 'mirror']
    },
    {
        id: 'fence',
        label: 'Valla / Cerca / Barandilla',
        phrases: ['valla madera', 'cerca jardin', 'reja metalica'],
        words: ['valla', 'cerca', 'verja', 'reja', 'barandilla', 'empalizada', 'fence', 'railing']
    },
    {
        id: 'statue',
        label: 'Estatua / Busto / Tótem',
        phrases: ['estatua piedra', 'busto marmol', 'totem madera'],
        words: ['estatua', 'busto', 'escultura', 'monolito', 'totem', 'efigie', 'statue', 'bust']
    },
    {
        id: 'fireplace',
        label: 'Chimenea / Brasero',
        phrases: ['chimenea lena', 'chimenea piedra', 'brasero fuego'],
        words: ['chimenea', 'hogar', 'brasero', 'estufa', 'fireplace', 'hearth']
    },
    {
        id: 'palm_tree',
        label: 'Palmera',
        phrases: ['palmera en isla', 'isla con palmera', 'palmera tropical'],
        words: ['palmera', 'palma', 'cocotero', 'palm']
    },
    {
        id: 'traffic_light',
        label: 'Semáforo',
        phrases: ['semaforo rojo', 'semaforo verde', 'semaforo amarillo'],
        words: ['semaforo', 'semaforos', 'traffic', 'stoplight']
    },
    {
        id: 'skeleton',
        label: 'Esqueleto',
        phrases: ['esqueleto humano', 'esqueleto medieval'],
        words: ['esqueleto', 'calaca', 'osamenta', 'skeleton']
    },
    {
        id: 'bat',
        label: 'Murciélago',
        phrases: ['murcielago negro', 'murcielago vampiro'],
        words: ['murcielago', 'murcielagos', 'vampiro', 'quiroptero', 'bat']
    },
    {
        id: 'ring',
        label: 'Anillo / Sortija',
        phrases: ['anillo oro', 'anillo diamante', 'anillo compromiso', 'anillo magico'],
        words: ['anillo', 'sortija', 'alianza', 'ring']
    },
    {
        id: 'lighthouse',
        label: 'Faro costero',
        phrases: ['faro mar', 'faro costero', 'faro luz'],
        words: ['faro', 'lighthouse']
    },
    {
        id: 'tent',
        label: 'Tienda de campaña',
        phrases: ['tienda campana', 'tienda de campana', 'carpa camping'],
        words: ['tienda', 'carpa', 'tiendacampana', 'campamento', 'tepee', 'tipi', 'tent']
    },
    {
        id: 'windmill',
        label: 'Molino de viento',
        phrases: ['molino viento', 'molino de viento'],
        words: ['molino', 'windmill']
    },
    {
        id: 'anvil',
        label: 'Yunque',
        phrases: ['yunque herrero', 'yunque hierro'],
        words: ['yunque', 'bigornia', 'anvil']
    },
    {
        id: 'volcano',
        label: 'Volcán',
        phrases: ['volcan erupcion', 'volcan lava', 'montana volcanica'],
        words: ['volcan', 'crater', 'caldera', 'volcano']
    },
    {
        id: 'telescope',
        label: 'Telescopio / Catalejo',
        phrases: ['telescopio astronomico', 'catalejo pirata'],
        words: ['telescopio', 'catalejo', 'observatorio', 'telescope', 'spyglass']
    },
    {
        id: 'spider',
        label: 'Araña',
        phrases: ['arana gigante', 'arana negra', 'viuda negra'],
        words: ['arana', 'tarantula', 'aracnido', 'spider']
    },
    {
        id: 'snake',
        label: 'Serpiente / Cobra',
        phrases: ['serpiente cascabel', 'serpiente cobra', 'serpiente verde'],
        words: ['serpiente', 'cobra', 'vibora', 'piton', 'anaconda', 'culebra', 'snake', 'viper']
    },
    {
        id: 'knight',
        label: 'Caballero / Armadura',
        phrases: ['caballero medieval', 'guerrero armadura', 'paladin armadura'],
        words: ['caballero', 'guerrero', 'paladin', 'cruzado', 'templario', 'armadura', 'knight', 'warrior']
    },
    {
        id: 'noticeboard',
        label: 'Tablón de anuncios / Corcho',
        phrases: ['tablon de anuncios', 'tablon anuncios', 'tablon de corcho', 'tablon corcho', 'pizarra de corcho', 'pizarra corcho', 'panel de corcho', 'corcho de anuncios', 'tablero de anuncios', 'bulletin board', 'cork board', 'pin board'],
        words: ['tablon', 'tablones', 'corcho', 'corchos', 'pizarra', 'pizarras', 'cartelera', 'anuncios', 'tablero', 'tableros', 'noticeboard', 'corkboard', 'pinboard', 'chalkboard', 'whiteboard']
    },
    {
        id: 'easel',
        label: 'Caballete / Atril',
        phrases: ['caballete de madera', 'caballete pintura', 'tripode madera', 'atril de pie'],
        words: ['caballete', 'caballetes', 'atril', 'atriles', 'easel']
    }
];

/**
 * Devuelve la lista ordenada de todos los arquetipos disponibles para el UI (p.ej. Enseñar Palabra).
 */
export function getAvailableConceptOptions() {
    return CONCEPT_LEXICON.map(c => ({ id: c.id, label: c.label }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/**
 * Índice rápido palabra -> lista de { conceptId, label, weight }
 */
const WORD_TO_CONCEPT_INDEX = new Map();
const CANONICAL_FUZZY_CANDIDATES = [];

for (const concept of CONCEPT_LEXICON) {
    for (const w of concept.words) {
        const nw = normalizeSpanish(w);
        if (nw.length >= 4 && !nw.includes(' ')) {
            CANONICAL_FUZZY_CANDIDATES.push({ word: nw, conceptId: concept.id, label: concept.label });
        }
        for (const form of expandWordForms(w)) {
            if (!WORD_TO_CONCEPT_INDEX.has(form)) {
                WORD_TO_CONCEPT_INDEX.set(form, []);
            }
            const arr = WORD_TO_CONCEPT_INDEX.get(form);
            const formWeight = form === nw ? 14 : 7;
            const existing = arr.find(e => e.conceptId === concept.id);
            if (!existing) {
                arr.push({ conceptId: concept.id, label: concept.label, weight: formWeight });
            } else if (formWeight > existing.weight) {
                existing.weight = formWeight;
            }
        }
    }
}

/* ======================================================
   DICCIONARIO PERSONAL ENSEÑABLE POR EL USUARIO (DEV)
   ====================================================== */

export function getCustomSpanishMappings() {
    try {
        if (typeof localStorage === 'undefined') return {};
        const raw = localStorage.getItem(CUSTOM_LEXICON_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
        return {};
    }
}

export function saveCustomSpanishMapping(rawTerm, conceptId) {
    const term = normalizeSpanish(rawTerm);
    const concept = CONCEPT_LEXICON.find(c => c.id === conceptId);
    if (!term || term.length < 2 || !concept) return null;

    const map = getCustomSpanishMappings();
    map[term] = {
        term,
        original: String(rawTerm || term).trim(),
        conceptId: concept.id,
        label: concept.label,
        updatedAt: Date.now()
    };
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(CUSTOM_LEXICON_KEY, JSON.stringify(map));
        }
    } catch (_) {}
    return map[term];
}

export function deleteCustomSpanishMapping(rawTerm) {
    const term = normalizeSpanish(rawTerm);
    const map = getCustomSpanishMappings();
    if (!map[term]) return false;
    delete map[term];
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(CUSTOM_LEXICON_KEY, JSON.stringify(map));
        }
    } catch (_) {}
    return true;
}

export function matchCustomSpanishMapping(sem) {
    const map = getCustomSpanishMappings();
    const entries = Object.values(map);
    if (entries.length === 0) return null;

    // 1. Frases enseñadas más largas primero
    const sorted = entries.sort((a, b) => b.term.length - a.term.length);
    for (const entry of sorted) {
        if (entry.term.includes(' ') && sem.normalized.includes(entry.term)) {
            return {
                conceptId: entry.conceptId,
                label: entry.label,
                confidence: 1.0,
                matchedTerm: entry.original || entry.term,
                isUserTaught: true
            };
        }
    }

    // 2. Palabras enseñadas exactas o lematizadas
    for (const tokEntry of sem.tokenFormsList) {
        if (tokEntry.isModifier) continue;
        for (const f of tokEntry.forms) {
            if (map[f]) {
                const entry = map[f];
                return {
                    conceptId: entry.conceptId,
                    label: entry.label,
                    confidence: 1.0,
                    matchedTerm: entry.original || entry.term,
                    isUserTaught: true
                };
            }
        }
    }
    return null;
}

/* ======================================================
   TOLERANCIA A ERRATAS (DAMERAU-LEVENSHTEIN)
   ====================================================== */

function damerauLevenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    if (Math.abs(m - n) > 2) return 99;

    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let val = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            );
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                val = Math.min(val, dp[i - 2][j - 2] + 1);
            }
            dp[i][j] = val;
        }
    }
    return dp[m][n];
}

export function findFuzzyConceptMatch(sem) {
    let best = null;
    for (const entry of sem.tokenFormsList) {
        if (entry.isModifier) continue;
        const tok = entry.token;
        if (tok.length < 5) continue;
        // Si ya existe exacto en el índice o es una parte interna, no difuminar
        if (WORD_TO_CONCEPT_INDEX.has(tok) || PART_ONLY_NOUNS.has(tok)) continue;

        const maxDist = tok.length >= 8 ? 2 : 1;
        for (const cand of CANONICAL_FUZZY_CANDIDATES) {
            if (Math.max(tok.length, cand.word.length) < 6) continue;
            if (Math.abs(cand.word.length - tok.length) > (maxDist === 1 ? 1 : maxDist)) continue;
            if ((tok.length <= 6 || maxDist === 2) && tok[0] !== cand.word[0]) continue;
            const d = damerauLevenshtein(tok, cand.word);
            if (d === 0 || d > maxDist) continue;
            if (d === 2) {
                if (tok.length < 9) continue;
                if (tok.slice(0, 3) !== cand.word.slice(0, 3)) continue;
                if (tok[tok.length - 1] !== cand.word[cand.word.length - 1]) continue;
            }
            if (d === 1 && tok.length <= 6 && tok[0] !== cand.word[0]) continue;

            const score = (10 - d * 3) + (cand.word.length >= 6 ? 2 : 0);
            if (!best || score > best.score) {
                best = {
                    conceptId: cand.conceptId,
                    label: cand.label,
                    confidence: d === 1 ? 0.86 : 0.76,
                    matchedTerm: `${tok}≈${cand.word}`,
                    isFuzzy: true,
                    score
                };
            }
        }
    }
    return best;
}

export function analyzePromptSemantics(rawPrompt) {
    const original = String(rawPrompt || '').trim();
    const normalizedFull = normalizeSpanish(original);

    // Detectar y excluir cláusulas negadas encadenadas ("sin luz", "sin tapa ni candado ni brillo")
    const negatedSet = new Set();
    const negPattern = /\bsin\s+(.+?)(?=(?:\s+(?:\bcon\b|\bpero\b|\by\s+(?:con|un|una|unos|unas|el|la|los|las|encima|debajo|alrededor|dentro|sobre|dos|tres|cuatro|cinco|seis|siete|ocho)\b|\bencima\b|\bdebajo\b|\balrededor\b|\bdentro\b|\bsobre\b)|,|$))/gi;
    const normalizedPositive = normalizedFull.replace(
        negPattern,
        (_, negPhrase) => {
            negPhrase.trim().split(/\s+/).forEach(tok => {
                if (tok && tok !== 'ni' && !SPANISH_STOP_WORDS.has(tok)) {
                    expandWordForms(tok).forEach(f => negatedSet.add(f));
                }
            });
            return ' ';
        }
    ).replace(/\s+/g, ' ').trim();

    const normalized = normalizedPositive || normalizedFull;
    const tokens = normalized.split(' ').filter(Boolean);
    const meaningfulTokens = tokens.filter(t => !SPANISH_STOP_WORDS.has(t));

    const formSet = new Set();
    const nonModifierFormSet = new Set();
    const tokenFormsList = [];

    for (const tok of meaningfulTokens) {
        const forms = expandWordForms(tok);
        tokenFormsList.push({ token: tok, forms, isModifier: MODIFIER_ADJECTIVES.has(tok) });
        for (const f of forms) {
            formSet.add(f);
            if (!MODIFIER_ADJECTIVES.has(tok)) {
                nonModifierFormSet.add(f);
            }
        }
    }

    return {
        original,
        normalized,
        normalizedFull,
        negatedSet,
        tokens,
        meaningfulTokens,
        tokenFormsList,
        formSet,
        nonModifierFormSet,
        isNegated: (...terms) => {
            if (negatedSet.size === 0) return false;
            return terms.some(term => {
                const nt = normalizeSpanish(term);
                return nt ? expandWordForms(nt).some(f => negatedSet.has(f)) : false;
            });
        },
        has: (...terms) => {
            return terms.some(term => {
                const normTerm = normalizeSpanish(term);
                if (!normTerm) return false;
                if (normTerm.includes(' ')) {
                    return normalized.includes(normTerm);
                }
                const forms = expandWordForms(normTerm);
                return forms.some(f => formSet.has(f));
            });
        }
    };
}

/**
 * Busca coincidencia local directa usando:
 * 0. Diccionario enseñado por el usuario
 * 1. Frases compuestas exactas
 * 2. Desambiguación contextual rápida
 * 3. Lematización morfológica en diccionario local
 * 4. Tolerancia a erratas (Damerau-Levenshtein) si no hubo coincidencia exacta
 */
export function matchConceptLocally(sem, options = {}) {
    const allowFuzzy = options.allowFuzzy !== false;

    // 0. Enseñadas por el usuario
    const userMatch = matchCustomSpanishMapping(sem);
    if (userMatch) return userMatch;

    // 1. Frases compuestas exactas (prioridad máxima)
    for (const concept of CONCEPT_LEXICON) {
        if (!concept.phrases) continue;
        for (const phrase of concept.phrases) {
            const np = normalizeSpanish(phrase);
            if (np && sem.normalized.includes(np)) {
                return {
                    conceptId: concept.id,
                    label: concept.label,
                    confidence: 1.0,
                    matchedTerm: phrase
                };
            }
        }
    }

    // 2. Desambiguación contextual rápida
    if (sem.has('casco', 'cascos') && sem.has('musica', 'audio', 'gamer', 'bluetooth', 'cable', 'sonido')) {
        return { conceptId: 'headphones', label: 'Auriculares', confidence: 0.96, matchedTerm: 'cascos+audio' };
    }
    if (sem.has('llave') && sem.has('tuerca', 'inglesa', 'fija', 'fontanero', 'mecanico', 'herramienta', 'tubo', 'ajustable', 'perica', 'francesa')) {
        return { conceptId: 'wrench', label: 'Llave inglesa', confidence: 0.96, matchedTerm: 'llave+herramienta' };
    }
    if (sem.has('raton') && sem.has('pc', 'ordenador', 'computador', 'gamer', 'inalambrico', 'usb', 'optico', 'teclado')) {
        return { conceptId: 'mouse', label: 'Ratón de PC', confidence: 0.96, matchedTerm: 'raton+pc' };
    }
    if (sem.has('teclado') && sem.has('musica', 'musical', 'piano', 'notas', 'acordes', 'organo', 'midi')) {
        return { conceptId: 'piano', label: 'Piano / Teclado musical', confidence: 0.96, matchedTerm: 'teclado+musical' };
    }
    if (sem.has('banco') && sem.has('trabajo', 'carpintero', 'herramientas', 'taller')) {
        return { conceptId: 'desk', label: 'Mesa / Escritorio', confidence: 0.94, matchedTerm: 'banco+trabajo' };
    }

    // 3. Puntuación por palabras individuales (dando más peso al primer sustantivo no-adjetivo)
    // Detectar si existe un sustantivo desconocido antes de "de / hecho de" (ej: "un muro hecho de piedras")
    // para evitar que un complemento material tras "de" secuestre el concepto principal.
    const preDeMatch = sem.normalized.match(/^(.*?)\s+\b(?:hecho|hecha|hechos|hechas|fabricado|fabricada|construido|construida)?\s*de\b/);
    let deCutCharIdx = -1;
    let hasUnknownHeadBeforeDe = false;
    if (preDeMatch) {
        const headRaw = preDeMatch[1].trim();
        const headTokens = headRaw.split(' ').filter(t => t && !SPANISH_STOP_WORDS.has(t));
        const headHasUnknownNoun = headTokens.some(t => !MODIFIER_ADJECTIVES.has(t));
        if (headHasUnknownNoun) {
            // Comprobar si algún token del núcleo previo a "de" existe en el diccionario local
            const headMatchesLexicon = headTokens.some(t => {
                if (MODIFIER_ADJECTIVES.has(t)) return false;
                return expandWordForms(t).some(f => WORD_TO_CONCEPT_INDEX.has(f));
            });
            if (!headMatchesLexicon) {
                hasUnknownHeadBeforeDe = true;
                deCutCharIdx = headTokens.length;
            }
        }
    }

    const scores = new Map();
    const matchedTerms = new Map();

    sem.tokenFormsList.forEach((entry, idx) => {
        if (entry.isModifier) return;
        if (hasUnknownHeadBeforeDe && idx >= deCutCharIdx) return;
        const posBonus = idx === 0 ? 5 : (idx === 1 ? 2 : 0);
        const seenForToken = new Set();

        for (const f of entry.forms) {
            const hits = WORD_TO_CONCEPT_INDEX.get(f);
            if (!hits) continue;
            for (const hit of hits) {
                if (seenForToken.has(hit.conceptId)) continue;
                seenForToken.add(hit.conceptId);
                const exactBonus = f === entry.token ? 4 : 0;
                scores.set(hit.conceptId, (scores.get(hit.conceptId) || 0) + hit.weight + posBonus + exactBonus);
                if (!matchedTerms.has(hit.conceptId)) {
                    matchedTerms.set(hit.conceptId, entry.token);
                }
            }
        }
    });

    if (scores.size === 0 && sem.tokenFormsList.length > 0 && !hasUnknownHeadBeforeDe) {
        // 3b. Solo si NO hay un sustantivo desconocido en el prompt (ej: "cristal verde", "esmeralda", "una rosa", "unas piedras", "un bajo electrico", "un cafe")
        const standaloneFallbackSet = new Set([
            'cristal', 'cristales', 'piedra', 'piedras', 'esmeralda', 'rubi', 'zafiro',
            'rosa', 'rosas', 'bajo', 'bajos', 'cafe', 'cafes'
        ]);
        const hasOtherNonModifierNoun = sem.tokenFormsList.some(
            e => !e.isModifier && !standaloneFallbackSet.has(e.token)
        );
        if (!hasOtherNonModifierNoun) {
            for (let idx = 0; idx < sem.tokenFormsList.length; idx++) {
                const entry = sem.tokenFormsList[idx];
                if (!standaloneFallbackSet.has(entry.token)) continue;
                for (const f of entry.forms) {
                    const hits = WORD_TO_CONCEPT_INDEX.get(f);
                    if (!hits) continue;
                    for (const hit of hits) {
                        scores.set(hit.conceptId, (scores.get(hit.conceptId) || 0) + hit.weight);
                        if (!matchedTerms.has(hit.conceptId)) {
                            matchedTerms.set(hit.conceptId, entry.token);
                        }
                    }
                }
            }
        }
    }

    if (scores.size > 0) {
        let bestId = null;
        let bestScore = -1;
        for (const [cid, sc] of scores.entries()) {
            if (sc > bestScore) {
                bestScore = sc;
                bestId = cid;
            }
        }

        const concept = CONCEPT_LEXICON.find(c => c.id === bestId);
        if (concept) {
            return {
                conceptId: concept.id,
                label: concept.label,
                confidence: Math.min(0.95, bestScore / 18),
                matchedTerm: matchedTerms.get(bestId) || bestId
            };
        }
    }

    // 4. Tolerancia a erratas si ninguna palabra coincidió
    if (allowFuzzy) {
        const fuzzy = findFuzzyConceptMatch(sem);
        if (fuzzy) return fuzzy;
    }

    return null;
}

/* ======================================================
   ANALIZADOR DE CLÁUSULAS Y COMPOSICIÓN ESPACIAL (ESPAÑOL)
   ====================================================== */

/**
 * Extrae escala global, indicador de luz extra y plan multi-objeto desde frases complejas:
 * Ej: "mesa roja con taza blanca encima", "robot con dos antenas y ruedas",
 *     "caja de madera con candado", "espada enorme con punta dorada y luz verde".
 */
export function parseSpanishPromptPlan(rawPrompt) {
    const original = String(rawPrompt || '').trim();
    const negBoundaryLookahead = '(?=(?:,|\\bcon\\b|\\bpero\\b|\\by\\s+(?:con|un|una|unos|unas|el|la|los|las|encima|debajo|detr[aá]s|atr[aá]s|alrededor|dentro|sobre|dos|tres|cuatro|cinco|seis|siete|ocho)\\b|\\bencima\\b|\\bdebajo\\b|\\bdetr[aá]s\\b|\\batr[aá]s\\b|\\balrededor\\b|\\bdentro\\b|\\bsobre\\b|\\ba\\s+la\\s+(?:izquierda|derecha)\\b|$))';
    const negEncodeRegex = new RegExp(`\\bsin\\s+(.+?)${negBoundaryLookahead}`, 'gi');

    // Codificar cláusulas "sin ..." como marcadores __NEG_...__ ligados a su propio segmento
    const encodedNegText = original
        .replace(negEncodeRegex, (_, negPhrase) => {
            const toks = normalizeSpanish(negPhrase)
                .split(/\s+/)
                .filter(t => t && t !== 'ni' && !SPANISH_STOP_WORDS.has(t));
            return toks.length > 0 ? ` __NEG_${toks.join('_')}__ ` : ' ';
        })
        .replace(/(?:,|\by\b)\s*(?=(?:,|\by\b|\bcon\b|$))/gi, ' ')
        .replace(/\s+/g, ' ')
        .replace(/(?:\s*(?:,|\by\b))+$/i, '')
        .trim() || original;

    const stripNegMarkers = (s) => String(s || '')
        .replace(/__NEG_[a-z0-9_]+__/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const extractNegMarkerTerms = (s) => {
        const terms = new Set();
        const cleaned = String(s || '').replace(/__NEG_([a-z0-9_]+)__/gi, (_, body) => {
            body.split('_').filter(Boolean).forEach(tok => {
                expandWordForms(tok).forEach(f => terms.add(f));
            });
            return ' ';
        }).replace(/\s+/g, ' ').trim();
        return { cleaned, negatedTerms: [...terms] };
    };

    const extractClauseScale = (clauseSem) => {
        for (const sm of SCALE_MODIFIER_MAP) {
            if (sm.keys.some(k => clauseSem.has(k))) {
                return { factor: sm.factor, label: sm.label };
            }
        }
        return { factor: 1.0, label: '' };
    };

    const strippedForSplit = stripNegMarkers(encodedNegText) || original;
    const sem = analyzePromptSemantics(original);

    // 1. Escala global por tamaño descrito
    const globalScale = extractClauseScale(sem);
    const scaleFactor = globalScale.factor;
    const scaleLabel = globalScale.label;

    // 2. Normalizar participios de apoyo/montaje ("y montado sobre X", "apoyado en X") y detectar orden espacial inverso
    const mountCleanText = encodedNegText
        .replace(/(?:,|\s+\by\b)?\s*\b(?:montad[oa]s?|apoyad[oa]s?|colocad[oa]s?|puest[oa]s?|sujet[oa]s?|instalad[oa]s?|sostenid[oa]s?|asentad[oa]s?)\s+(?=(?:sobre|encima\s+de|debajo\s+de|bajo|delante\s+de|detr[aá]s\s+de|al\s+lado\s+de|junto\s+a)\b)/gi, ' ')
        .replace(/(?:,|\s+\by\b)?\s*\b(?:montad[oa]s?|apoyad[oa]s?|colocad[oa]s?|puest[oa]s?|asentad[oa]s?)\s+en\s+(?=(?:un|una|el|la)\b)/gi, ' sobre ')
        .replace(/\s+/g, ' ')
        .trim();

    let workingText = mountCleanText;
    let invertedHandled = false;
    const invMatch = mountCleanText.match(
        /^(.+?)\s+(a\s+(?:los|ambos)\s+lados\s+de|a\s+cada\s+lado\s+de|clavada\s+en|clavado\s+en|hincada\s+en|hincado\s+en|incrustada\s+en|incrustado\s+en|enterrada\s+en|enterrado\s+en|encima\s+de|sobre(?:\s+(?:la|el|una|un))?|debajo\s+de|bajo(?:\s+(?:la|el|una|un))?|delante\s+de|enfrente\s+de|detr[aá]s\s+de|atr[aá]s\s+de|a\s+espaldas\s+de|a\s+la\s+izquierda\s+de|a\s+la\s+derecha\s+de|al\s+lado\s+de|junto\s+a|alrededor\s+de|rodeado\s+de|rodeada\s+de|dentro\s+de|en\s+el\s+interior\s+de)\s+(.+)$/i
    );
    if (invMatch) {
        const subjectA = invMatch[1].trim();
        const prep = invMatch[2].trim();
        const baseB = invMatch[3].trim();
        const priorSpatialInA = /\b(encima|debajo|detras|detrás|atras|atrás|alrededor|dentro|junto|delante|enfrente|clavada|clavado|hincada|hincado|incrustada|incrustado)\b/i.test(subjectA);
        const baseBMatch = matchConceptLocally(analyzePromptSemantics(stripNegMarkers(baseB)), { allowFuzzy: true });
        if (!priorSpatialInA && baseBMatch && (baseBMatch.confidence || 0) >= 0.8) {
            workingText = `${baseB} ${prep} ${subjectA}`;
            invertedHandled = true;
        }
    }

    // 4. Dividir por conectores de adjunción y marcadores espaciales ampliados
    const normalizedForSplit = workingText
        .replace(/\b(a\s+(?:los|ambos)\s+lados\s+de|a\s+cada\s+lado\s+de|a\s+(?:los|ambos)\s+lados|a\s+cada\s+lado)\b/gi, ' __FLANK__ ')
        .replace(/\b(clavada\s+en|clavado\s+en|hincada\s+en|hincado\s+en|incrustada\s+en|incrustado\s+en|enterrada\s+en|enterrado\s+en|clavad[oa]|hincad[oa]|incrustad[oa])\b/gi, ' __EMBEDDED__ ')
        .replace(/\b(encima\s+de|sobre\s+la|sobre\s+el|sobre|encima)\b/gi, ' __ON_TOP__ ')
        .replace(/\b(debajo\s+de|bajo\s+el|bajo\s+la|debajo)\b/gi, ' __BOTTOM__ ')
        .replace(/\b(delante\s+de|enfrente\s+de|delante|enfrente)\b/gi, ' __FRONT__ ')
        .replace(/\b(a\s+espaldas\s+de|detr[aá]s\s+de|atr[aá]s\s+de|tras\s+(?:la|el|una|un)|detr[aá]s|atr[aá]s)\b/gi, ' __BEHIND__ ')
        .replace(/\b(a\s+la\s+izquierda\s+de|por\s+la\s+izquierda|a\s+la\s+izquierda)\b/gi, ' __SIDE_LEFT__ ')
        .replace(/\b(a\s+la\s+derecha\s+de|por\s+la\s+derecha|a\s+la\s+derecha)\b/gi, ' __SIDE_RIGHT__ ')
        .replace(/\b(al\s+lado\s+de|junto\s+a|al\s+lado)\b/gi, ' __SIDE__ ')
        .replace(/\b(alrededor\s+de|rodeado\s+de|rodeada\s+de|en\s+circulo|alrededor)\b/gi, ' __AROUND__ ')
        .replace(/\b(en\s+el\s+interior\s+de|dentro\s+de|adentro|dentro)\b/gi, ' __INSIDE__ ')
        .replace(/\b(?:en\s+(?:la|su)\s+)?mano\s+(izquierda|izquierdo)\b/gi, ' __HAND_LEFT__ ')
        .replace(/\b(?:en\s+(?:la|su)\s+)?mano\s+(derecha|derecho)\b/gi, ' __HAND_RIGHT__ ')
        .replace(/\ben\s+(?:la|su)\s+(izquierda|izquierdo)\b/gi, ' __HAND_LEFT__ ')
        .replace(/\ben\s+(?:la|su)\s+(derecha|derecho)\b/gi, ' __HAND_RIGHT__ ')
        .replace(/\b(en\s+la\s+mano|en\s+su\s+mano|en\s+mano)\b/gi, ' __HAND__ ');

    // Conservar delimitador usado ("con" vs "y"/"," ) para distinguir composición coordinada ("espada y escudo" -> side)
    const tokenParts = normalizedForSplit
        .split(/(\s*,\s*|\s+\bcon\b\s+|\s+\by\b\s+|\s+(?=__FLANK__|__EMBEDDED__|__ON_TOP__|__BOTTOM__|__FRONT__|__BEHIND__|__SIDE_LEFT__|__SIDE_RIGHT__|__SIDE__|__AROUND__|__INSIDE__|__HAND_LEFT__|__HAND_RIGHT__|__HAND__))/i);

    const rawSegments = [];
    const segConnectors = [];
    let pendingConn = 'start';
    for (const part of tokenParts) {
        if (!part || !part.trim()) continue;
        const pTrim = part.trim().toLowerCase();
        if (pTrim === ',' || pTrim === 'con' || pTrim === 'y') {
            pendingConn = pTrim;
            continue;
        }
        const segTrim = part.trim();
        if (/^__(?:FLANK|EMBEDDED|ON_TOP|BOTTOM|FRONT|BEHIND|SIDE_LEFT|SIDE_RIGHT|SIDE|AROUND|INSIDE|HAND_LEFT|HAND_RIGHT|HAND)__$/i.test(segTrim) && rawSegments.length > 0) {
            rawSegments[rawSegments.length - 1] = `${rawSegments[rawSegments.length - 1]} ${segTrim}`;
        } else {
            rawSegments.push(segTrim);
            segConnectors.push(pendingConn);
            pendingConn = 'spatial';
        }
    }

    const DOUBLE_WIDTH_NOUNS = new Set(['cama', 'camas', 'sofa', 'sofas', 'puerta', 'puertas', 'porton', 'ventana', 'ventanas', 'armario', 'armarios', 'escritorio', 'mesa', 'mesas']);
    const extractLeadingQty = (clauseStr) => {
        const toks = normalizeSpanish(clauseStr).split(' ').filter(Boolean);
        const hasFurnitureHead = toks.some(w => DOUBLE_WIDTH_NOUNS.has(w));
        let qty = 1;
        let qtyIdx = -1;
        // Solo buscar cantidad antes de "de" para evitar confundir "coche de cuatro ruedas"
        const deIdx = toks.indexOf('de');
        const scanEnd = deIdx === -1 ? Math.min(toks.length, 3) : Math.min(toks.length, deIdx);
        for (let idx = 0; idx < scanEnd; idx++) {
            const t = toks[idx];
            if (t === 'doble' && hasFurnitureHead) continue;
            if (QUANTITY_WORDS[t] && QUANTITY_WORDS[t] > 1) {
                qty = QUANTITY_WORDS[t];
                qtyIdx = idx;
                break;
            }
            if (/^[2-8]$/.test(t)) {
                qty = Number(t);
                qtyIdx = idx;
                break;
            }
        }
        const cleaned = qtyIdx >= 0
            ? toks.filter((_, i) => i !== qtyIdx).join(' ')
            : clauseStr.trim();
        return { qty: Math.min(8, Math.max(1, qty)), cleaned: cleaned || clauseStr.trim() };
    };

    const norm = sem.normalized;
    const hasLightClause = /\bluz\b|\bbrillo\b|\bfoco\b|\biluminacion\b/.test(norm) && !sem.isNegated('luz', 'brillo', 'foco', 'iluminacion');
    const isPluralStack = /\b(apilados|apiladas|en\s+pila|encimados)\b/i.test(norm);
    const baseLayout = isPluralStack ? 'stack' : (/\bcruzad[oa]s?\b/i.test(norm) ? 'crossed' : 'row');

    if (rawSegments.length <= 1) {
        const singleNeg = extractNegMarkerTerms(rawSegments[0] || encodedNegText);
        const cleanSingle = singleNeg.cleaned
            .replace(/__(?:FLANK|EMBEDDED|ON_TOP|BOTTOM|FRONT|BEHIND|SIDE_LEFT|SIDE_RIGHT|SIDE|AROUND|INSIDE|HAND_LEFT|HAND_RIGHT|HAND)__/g, '')
            .replace(/\b(en\s+la\s+mano|en\s+su\s+mano|en\s+mano)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
        const lead = extractLeadingQty(cleanSingle);
        const singleQty = (lead.qty === 1 && isPluralStack) ? 3 : lead.qty;
        return {
            original,
            baseClause: lead.cleaned || strippedForSplit,
            baseQuantity: singleQty,
            baseLayout,
            baseScaleFactor: scaleFactor,
            baseNegatedTerms: singleNeg.negatedTerms.length > 0 ? singleNeg.negatedTerms : [...sem.negatedSet],
            attachments: [],
            scaleFactor,
            scaleLabel,
            hasLightClause
        };
    }

    const baseNeg = extractNegMarkerTerms(rawSegments[0]);
    const rawBaseClause = baseNeg.cleaned
        .replace(/__(?:FLANK|EMBEDDED|ON_TOP|BOTTOM|FRONT|BEHIND|SIDE_LEFT|SIDE_RIGHT|SIDE|AROUND|INSIDE|HAND_LEFT|HAND_RIGHT|HAND)__/g, '')
        .trim();
    const baseLead = extractLeadingQty(rawBaseClause);
    let baseClause = baseLead.cleaned;
    const baseQuantity = (baseLead.qty === 1 && isPluralStack && !/\bcon\b|\bsobre\b|\bencima\b/i.test(original)) ? 3 : baseLead.qty;
    const baseSem = analyzePromptSemantics(baseClause);
    const baseScale = extractClauseScale(baseSem);
    const baseMatch = matchConceptLocally(baseSem);
    const baseConceptId = baseMatch?.conceptId || null;

    const attachments = [];
    let lastRelation = 'on_top';
    let lastAttachmentMeta = null;

    for (let i = 1; i < rawSegments.length; i++) {
        const segNeg = extractNegMarkerTerms(rawSegments[i]);
        let seg = segNeg.cleaned;
        const connector = segConnectors[i] || 'con';
        let explicitSpatial = false;
        let relation = lastRelation;
        let handSide = null;

        if (seg.includes('__FLANK__')) {
            relation = 'flank';
            explicitSpatial = true;
            seg = seg.replace(/__FLANK__/g, '').trim();
        } else if (seg.includes('__EMBEDDED__')) {
            relation = 'embedded';
            explicitSpatial = true;
            seg = seg.replace(/__EMBEDDED__/g, '').trim();
        } else if (seg.includes('__ON_TOP__')) {
            relation = 'on_top';
            explicitSpatial = true;
            seg = seg.replace(/__ON_TOP__/g, '').trim();
        } else if (seg.includes('__BOTTOM__')) {
            relation = 'bottom';
            explicitSpatial = true;
            seg = seg.replace(/__BOTTOM__/g, '').trim();
        } else if (seg.includes('__FRONT__')) {
            relation = 'front';
            explicitSpatial = true;
            seg = seg.replace(/__FRONT__/g, '').trim();
        } else if (seg.includes('__BEHIND__')) {
            relation = 'behind';
            explicitSpatial = true;
            seg = seg.replace(/__BEHIND__/g, '').trim();
        } else if (seg.includes('__SIDE_LEFT__')) {
            relation = 'side_left';
            explicitSpatial = true;
            seg = seg.replace(/__SIDE_LEFT__/g, '').trim();
        } else if (seg.includes('__SIDE_RIGHT__')) {
            relation = 'side_right';
            explicitSpatial = true;
            seg = seg.replace(/__SIDE_RIGHT__/g, '').trim();
        } else if (seg.includes('__SIDE__')) {
            relation = 'side';
            explicitSpatial = true;
            seg = seg.replace(/__SIDE__/g, '').trim();
        } else if (seg.includes('__AROUND__')) {
            relation = 'around';
            explicitSpatial = true;
            seg = seg.replace(/__AROUND__/g, '').trim();
        } else if (seg.includes('__INSIDE__')) {
            relation = 'inside';
            explicitSpatial = true;
            seg = seg.replace(/__INSIDE__/g, '').trim();
        } else if (seg.includes('__HAND_LEFT__')) {
            relation = 'hand';
            handSide = 'left';
            explicitSpatial = true;
            seg = seg.replace(/__HAND_LEFT__/g, '').trim();
        } else if (seg.includes('__HAND_RIGHT__')) {
            relation = 'hand';
            handSide = 'right';
            explicitSpatial = true;
            seg = seg.replace(/__HAND_RIGHT__/g, '').trim();
        } else if (seg.includes('__HAND__')) {
            relation = 'hand';
            explicitSpatial = true;
            seg = seg.replace(/__HAND__/g, '').trim();
        }

        const segNorm = normalizeSpanish(seg);
        if (!segNorm) {
            if (explicitSpatial && attachments.length > 0) {
                attachments[attachments.length - 1].relation = relation;
                if (handSide) attachments[attachments.length - 1].handSide = handSide;
                if (segNeg.negatedTerms.length > 0) {
                    const prev = attachments[attachments.length - 1];
                    prev.negatedTerms = [...new Set([...(prev.negatedTerms || []), ...segNeg.negatedTerms])];
                }
                lastRelation = relation;
            }
            continue;
        }

        if (/\b(encima|arriba|sobre)\b/.test(segNorm)) { relation = 'on_top'; explicitSpatial = true; }
        else if (/\b(debajo|abajo)\b/.test(segNorm)) { relation = 'bottom'; explicitSpatial = true; }
        else if (/\b(delante|enfrente|frontal)\b/.test(segNorm)) { relation = 'front'; explicitSpatial = true; }
        else if (/\b(detras|atras|trasera|trasero|espaldas)\b/.test(segNorm)) { relation = 'behind'; explicitSpatial = true; }
        else if (/\b(lado|junto|lateral)\b/.test(segNorm)) { relation = 'side'; explicitSpatial = true; }
        else if (/\b(alrededor|rodeado|rodeada|circulo)\b/.test(segNorm)) { relation = 'around'; explicitSpatial = true; }
        else if (/\b(dentro|adentro|interior)\b/.test(segNorm)) { relation = 'inside'; explicitSpatial = true; }

        if (relation === 'hand' && !handSide) {
            if (/\b(izquierda|izquierdo)\b/.test(segNorm)) handSide = 'left';
            else if (/\b(derecha|derecho)\b/.test(segNorm)) handSide = 'right';
        }

        let quantity = 1;
        const segTokens = segNorm.split(' ').filter(Boolean);
        for (const t of segTokens) {
            if (QUANTITY_WORDS[t]) {
                quantity = QUANTITY_WORDS[t];
                break;
            }
            if (/^[2-8]$/.test(t)) {
                quantity = Number(t);
                break;
            }
        }

        const cleanAttText = segTokens
            .filter(t => !QUANTITY_WORDS[t] && !/^[1-8]$/.test(t) && ![
                'encima', 'arriba', 'debajo', 'abajo', 'delante', 'enfrente',
                'detras', 'atras', 'espaldas',
                'lado', 'junto', 'alrededor', 'rodeado', 'rodeada', 'circulo',
                'dentro', 'adentro', 'interior',
                ...(relation === 'hand' || relation === 'side_left' || relation === 'side_right'
                    ? ['izquierda', 'izquierdo', 'derecha', 'derecho']
                    : []),
                ...(relation === 'flank' ? ['lados', 'ambos', 'cada'] : [])
            ].includes(t))
            .join(' ')
            .trim();

        // Absorber atributos internos de mobiliario/vehículo en baseClause ("cama doble con dos almohadas")
        if ((baseConceptId === 'bed' || baseConceptId === 'sofa') && /\b(almohada|almohadas|cojin|cojines|edredon|manta)\b/.test(segNorm)) {
            baseClause = `${baseClause} con ${seg}`.trim();
            continue;
        }

        if (!cleanAttText) {
            if (explicitSpatial && attachments.length > 0) {
                attachments[attachments.length - 1].relation = relation;
                if (handSide) attachments[attachments.length - 1].handSide = handSide;
                if (segNeg.negatedTerms.length > 0) {
                    const prev = attachments[attachments.length - 1];
                    prev.negatedTerms = [...new Set([...(prev.negatedTerms || []), ...segNeg.negatedTerms])];
                }
                lastRelation = relation;
            }
            continue;
        }

        // Anáfora pronominal ("otra", "otro", "otras", "dos más", "una igual") -> reutilizar el adjunto anterior
        const isAnaphora = /^(?:otra|otro|otras|otros|mas|igual|identica|identico)(?:\s+(?:mas|igual))?$/.test(cleanAttText);
        if (isAnaphora && lastAttachmentMeta) {
            const resolvedRel = explicitSpatial ? relation : lastRelation;
            lastRelation = resolvedRel;
            attachments.push({
                clause: lastAttachmentMeta.clause,
                conceptId: lastAttachmentMeta.conceptId,
                label: lastAttachmentMeta.label,
                relation: resolvedRel,
                handSide,
                scaleFactor: 1.0,
                negatedTerms: segNeg.negatedTerms,
                quantity: Math.min(8, Math.max(1, quantity))
            });
            continue;
        }

        const attSem = analyzePromptSemantics(cleanAttText);
        const attScale = extractClauseScale(attSem);
        const GEM_CRYSTAL_NOUNS = new Set(['cristal', 'cristales', 'esmeralda', 'rubi', 'zafiro', 'ambar', 'piedra']);
        const nonModTokens = attSem.meaningfulTokens.filter(t => !MODIFIER_ADJECTIVES.has(t));
        const PURE_ATTR_PARTS = new Set(['luz', 'brillo', 'resplandor', 'aura', 'energia', 'punta', 'filo', 'color', 'acabado', 'detalles', 'detalle', 'material', 'madera', 'oro', 'hierro', 'acero']);
        const hasStandaloneGemHead = explicitSpatial && GEM_CRYSTAL_NOUNS.has(attSem.meaningfulTokens[0] || '');
        const isEmptyMod = nonModTokens.length === 0 && !hasStandaloneGemHead;
        const isPureAttrClause = nonModTokens.length > 0 && nonModTokens.every(t => PURE_ATTR_PARTS.has(t));
        const prevAttConceptId = attachments.length > 0 ? attachments[attachments.length - 1].conceptId : null;
        const isPartOnlyNonSpatial = !explicitSpatial && nonModTokens.every(t => PART_ONLY_NOUNS.has(t) || isContextPartForBase(baseConceptId, t) || isContextPartForBase(prevAttConceptId, t));
        if (isEmptyMod || isPureAttrClause || isPartOnlyNonSpatial) {
            if (explicitSpatial && attachments.length > 0) {
                attachments[attachments.length - 1].relation = relation;
                if (handSide) attachments[attachments.length - 1].handSide = handSide;
                lastRelation = relation;
            } else if (!explicitSpatial && segNorm) {
                if (attachments.length === 0) {
                    baseClause = `${baseClause} ${connector === 'y' ? 'y' : 'con'} ${seg}`.trim();
                } else {
                    attachments[attachments.length - 1].clause = `${attachments[attachments.length - 1].clause} con ${seg}`.trim();
                }
            }
            continue;
        }

        const attMatch = matchConceptLocally(attSem, { allowFuzzy: true });
        if (!attMatch) {
            if (!explicitSpatial && segNorm) {
                if (attachments.length === 0) {
                    baseClause = `${baseClause} ${connector === 'y' ? 'y' : 'con'} ${seg}`.trim();
                } else {
                    attachments[attachments.length - 1].clause = `${attachments[attachments.length - 1].clause} con ${seg}`.trim();
                }
            }
            continue;
        }

        if (!explicitSpatial) {
            if (attMatch.conceptId === baseConceptId) {
                if (segNorm) {
                    baseClause = `${baseClause} ${connector === 'y' ? 'y' : 'con'} ${seg}`.trim();
                }
                continue;
            }
            if ((baseConceptId === 'car' || baseConceptId === 'bicycle' || baseConceptId === 'motorcycle' || baseConceptId === 'truck') && attMatch.conceptId === 'wheel_set') {
                if (segNorm) baseClause = `${baseClause} con ${seg}`.trim();
                continue;
            }
            if (baseConceptId === 'boat' && attMatch.conceptId === 'candle') continue;
            if (baseConceptId === 'metal_detector' && attMatch.conceptId === 'backpack') continue;
            if (baseConceptId === 'drone' && attMatch.conceptId === 'camera' && !attSem.has('camara')) continue;
            if (baseConceptId === 'phone' && attMatch.conceptId === 'camera') continue;
        }

        // Regla contextual inteligente cuando no se explicitó relación espacial
        const HUMANOID_BASES = new Set(['robot', 'skeleton', 'knight']);
        const HANDHELD_CONCEPTS = new Set(['sword', 'axe', 'pickaxe', 'hammer', 'shield', 'torch', 'staff', 'wand', 'flashlight', 'lantern', 'wrench', 'screwdriver', 'magnifying_glass', 'telescope']);
        const WEAPON_OR_TOOL_PAIR = new Set(['sword', 'axe', 'hammer', 'pickaxe', 'staff']);
        const CANOPY_ITEMS = new Set(['apple', 'flower', 'lamp', 'crystal']);
        const SEATING_AROUND_DESK = new Set(['chair', 'barrel']);
        if (!explicitSpatial) {
            if (attMatch.conceptId === 'wheel_set') relation = 'bottom';
            else if ((baseConceptId === 'mug' || baseConceptId === 'glass' || baseConceptId === 'teapot') && attMatch.conceptId === 'plate') relation = 'bottom';
            else if (WEAPON_OR_TOOL_PAIR.has(baseConceptId) && attMatch.conceptId === 'shield') relation = 'side';
            else if (baseConceptId === 'shield' && WEAPON_OR_TOOL_PAIR.has(attMatch.conceptId)) relation = 'side';
            else if ((baseConceptId === 'tree' || baseConceptId === 'palm_tree') && CANOPY_ITEMS.has(attMatch.conceptId)) {
                relation = 'canopy';
                if (quantity === 1 && /\b(manzanas|frutas|frutos|flores|luces|cristales|gemas)\b/.test(segNorm)) {
                    quantity = 5;
                }
            }
            else if (HUMANOID_BASES.has(baseConceptId) && HANDHELD_CONCEPTS.has(attMatch.conceptId)) relation = 'hand';
            else if (attMatch.conceptId === 'padlock' && (baseConceptId === 'crate' || baseConceptId === 'wardrobe' || baseConceptId === 'door')) relation = 'front';
            else if (attMatch.conceptId === 'chair' && baseConceptId === 'desk') relation = quantity >= 2 ? 'around' : 'front';
            else if (attMatch.conceptId === 'backpack') relation = 'front';
            else if (quantity >= 3 && ((baseConceptId === 'desk' && SEATING_AROUND_DESK.has(attMatch.conceptId)) || baseConceptId === 'campfire' || baseConceptId === 'tree')) relation = 'around';
            else if ((connector === 'y' || connector === ',') && !hasExplicitCon && !invertedHandled) relation = 'side';
            else relation = 'on_top';
        }

        lastRelation = relation;
        lastAttachmentMeta = {
            clause: cleanAttText,
            conceptId: attMatch.conceptId,
            label: attMatch.label
        };
        attachments.push({
            clause: cleanAttText,
            conceptId: attMatch.conceptId,
            label: attMatch.label,
            relation,
            handSide,
            scaleFactor: attScale.factor,
            negatedTerms: segNeg.negatedTerms,
            quantity: Math.min(8, Math.max(1, quantity))
        });
    }

    return {
        original,
        baseClause: attachments.length > 0 ? baseClause : (baseClause || strippedForSplit),
        baseQuantity,
        baseLayout,
        baseScaleFactor: baseScale.factor,
        baseNegatedTerms: baseNeg.negatedTerms,
        attachments,
        scaleFactor: attachments.length > 0 ? 1.0 : scaleFactor,
        scaleLabel,
        hasLightClause
    };
}

/* ======================================================
   CACHÉ LOCAL PERSISTENTE DE APRENDIZAJE SEMÁNTICO
   ====================================================== */

function readLexiconCache() {
    try {
        if (typeof localStorage === 'undefined') return {};
        const raw = localStorage.getItem(LEXICON_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
        return {};
    }
}

function writeLexiconCacheEntry(key, value) {
    try {
        if (typeof localStorage === 'undefined') return;
        const cache = readLexiconCache();
        cache[key] = { ...value, savedAt: Date.now() };
        const entries = Object.entries(cache);
        if (entries.length > 400) {
            entries.sort((a, b) => (b[1]?.savedAt || 0) - (a[1]?.savedAt || 0));
            const trimmed = Object.fromEntries(entries.slice(0, 350));
            localStorage.setItem(LEXICON_CACHE_KEY, JSON.stringify(trimmed));
        } else {
            localStorage.setItem(LEXICON_CACHE_KEY, JSON.stringify(cache));
        }
    } catch (_) {}
}

export function getOnlineLearnedCacheEntries() {
    const cache = readLexiconCache();
    return Object.entries(cache)
        .filter(([, val]) => val && typeof val === 'object')
        .map(([term, val]) => ({
            term,
            conceptId: val.matchedConceptId || null,
            conceptLabel: val.matchedConceptLabel || 'Atributos dinámicos',
            resolvedLabelEs: val.resolvedLabelEs || term,
            sources: Array.isArray(val.sources) ? val.sources : [],
            savedAt: val.savedAt || 0
        }))
        .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}

export function deleteOnlineLearnedCacheEntry(term) {
    const clean = normalizeSpanish(term);
    const cache = readLexiconCache();
    const keyToDelete = cache[term] ? term : (cache[clean] ? clean : null);
    if (!keyToDelete) return false;
    delete cache[keyToDelete];
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(LEXICON_CACHE_KEY, JSON.stringify(cache));
        }
    } catch (_) {}
    return true;
}

export function clearOnlineLearnedCache() {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem(LEXICON_CACHE_KEY);
        }
    } catch (_) {}
}

export function exportSemanticDictionaryJSON() {
    return JSON.stringify({
        version: 1,
        exportedAt: new Date().toISOString(),
        customMappings: getCustomSpanishMappings(),
        onlineCache: readLexiconCache()
    }, null, 2);
}

export function importSemanticDictionaryJSON(jsonStr) {
    try {
        const data = JSON.parse(String(jsonStr || ''));
        if (!data || typeof data !== 'object') {
            return { success: false, error: 'JSON no válido.' };
        }
        let customCount = 0;
        let onlineCount = 0;

        if (data.customMappings && typeof data.customMappings === 'object') {
            const existing = getCustomSpanishMappings();
            for (const [k, v] of Object.entries(data.customMappings)) {
                if (v && v.conceptId) {
                    const normK = normalizeSpanish(k || v.term);
                    if (normK) {
                        existing[normK] = {
                            term: normK,
                            original: v.original || k,
                            conceptId: v.conceptId,
                            label: v.label || v.conceptId,
                            updatedAt: v.updatedAt || Date.now()
                        };
                        customCount++;
                    }
                }
            }
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(CUSTOM_LEXICON_KEY, JSON.stringify(existing));
            }
        }

        if (data.onlineCache && typeof data.onlineCache === 'object') {
            const existingCache = readLexiconCache();
            for (const [k, v] of Object.entries(data.onlineCache)) {
                if (k && v && typeof v === 'object') {
                    existingCache[k] = v;
                    onlineCount++;
                }
            }
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(LEXICON_CACHE_KEY, JSON.stringify(existingCache));
            }
        }

        return { success: true, customCount, onlineCount };
    } catch (err) {
        return { success: false, error: err?.message || 'Error al parsear JSON.' };
    }
}

/* ======================================================
   CASCADA ONLINE GRATUITA SIN API KEYS (ESPAÑOL PRIMERO)
   1. Wikipedia ES (opensearch + summary)
   2. Wikcionario ES (wikitext Sinónimos/Hiperónimos + categorías ES:)
   3. Wikidata ES (búsqueda + 2 saltos P279/P31/P366/P361 en español)
   4. Puente EN silencioso solo si puro ES no resolvió arquetipo
   ====================================================== */

async function fetchJsonSafe(url, timeoutMs = 2600) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        return await res.json();
    } catch (_) {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

function stripHtmlTags(html) {
    return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Extrae términos enlazados [[...]] dentro de secciones de Sinónimos/Hiperónimos/Definición de Wikcionario ES.
 */
function extractWikitextSemanticHints(wikitext) {
    if (!wikitext) return [];
    const hints = [];
    // Buscar líneas de Sinónimos, Hiperónimos, Hipónimos, Relacionados
    const sectionRegex = /={2,5}\s*(Sin[oó]nimos|Hiper[oó]nimos|Hip[oó]nimos|Relacionados)\s*={2,5}([\s\S]{0,600}?)(?=={2,5}|$)/gi;
    let m;
    while ((m = sectionRegex.exec(wikitext)) !== null) {
        const block = m[2] || '';
        const linkRegex = /\[\[([^\]|#]+)(?:\|[^\]]+)?\]\]/g;
        let lm;
        while ((lm = linkRegex.exec(block)) !== null) {
            if (lm[1]) hints.push(lm[1].trim());
        }
    }
    // También primeras líneas de definición (`;1:` o `: `) en busca de hiperónimos directos (ej: "Instrumento...", "Herramienta...", "Espada...")
    const defLines = String(wikitext).match(/^(?:;|:\d*)\s*[^\n]{6,140}/gm) || [];
    for (const line of defLines.slice(0, 4)) {
        const linkRegex = /\[\[([^\]|#]+)(?:\|[^\]]+)?\]\]/g;
        let lm;
        while ((lm = linkRegex.exec(line)) !== null) {
            if (lm[1]) hints.push(lm[1].trim());
        }
    }
    return hints;
}

function pickPrimaryQueryTerms(sem) {
    const nonModifiers = sem.meaningfulTokens.filter(t => !MODIFIER_ADJECTIVES.has(t) && t.length > 2);
    const terms = [];
    // Probar bigrama compuesto primero ("sierra circular", "cafetera italiana", "reloj arena")
    if (nonModifiers.length >= 2) {
        terms.push(`${nonModifiers[0]} ${nonModifiers[1]}`);
    }
    if (nonModifiers.length > 0) {
        terms.push(nonModifiers[0]);
    } else if (sem.meaningfulTokens.length > 0) {
        terms.push(sem.meaningfulTokens[0]);
    } else if (sem.normalized) {
        terms.push(sem.normalized);
    }
    return terms.filter(Boolean);
}

function inferAttributesFromTexts(texts) {
    const joined = normalizeSpanish(texts.join(' '));
    return {
        isContainer: /(recipiente|vasija|envase|contenedor|beber|liquido|bebida|almacenar|guardar|vessel|container|drink|cup|bottle)/.test(joined),
        isTool: /(herramienta|utensilio|instrumento|manual|cortar|golpear|atornillar|medir|tool|instrument|implement|wrench|cutter)/.test(joined),
        isWeapon: /(arma|espada|filo|hoja|combate|guerra|caza|weapon|blade|sword|axe|spear|bow)/.test(joined),
        isFurniture: /(mueble|mobiliario|sentar|asiento|apoyar|dormir|mesa|furniture|seat|chair|table|desk|cabinet)/.test(joined),
        isElectronic: /(electronico|dispositivo|aparato|digital|pantalla|ordenador|telefono|sensor|radio|electronic|device|screen|digital|gadget)/.test(joined),
        isVehicle: /(vehiculo|transporte|rueda|ruedas|navegar|volar|motor|vehicle|transport|wheel|car|boat|aircraft)/.test(joined),
        isMusic: /(musical|instrumento musical|cuerda|percusion|viento|sonido|musica|music|instrument|guitar|drum)/.test(joined),
        isClothing: /(prenda|vestimenta|cabeza|sombrero|proteccion|ropa|clothing|garment|hat|helmet|wearable)/.test(joined),
        isBotanical: /(planta|arbol|arbusto|flor|hongo|vegetal|botanica|plant|tree|flower|botanical|fungus)/.test(joined),
        isLight: /(luz|iluminacion|iluminar|lampara|fuego|llama|light|lamp|illuminate|flame|glow)/.test(joined),
        hasHandle: /(mango|asa|empunadura|agarradera|handle|grip|hilt)/.test(joined),
        hasWheels: /(rueda|ruedas|neumatico|wheel|wheels|tire)/.test(joined),
        hasScreen: /(pantalla|display|visor|monitor|screen|lcd|oled)/.test(joined),
        hasBlade: /(hoja|filo|cuchilla|blade|edge)/.test(joined),
        isRound: /(esfera|esferico|redondo|circular|bola|anillo|sphere|round|circular|orb|ball|ring)/.test(joined),
        isElongated: /(alargado|cilindrico|barra|vara|tubo|palo|largo|elongated|cylinder|rod|stick|tube|shaft)/.test(joined)
    };
}

export async function resolveSemanticTermOnline(rawPrompt) {
    const sem = analyzePromptSemantics(rawPrompt);
    const queryCandidates = pickPrimaryQueryTerms(sem);
    const primaryTerm = queryCandidates[0];
    if (!primaryTerm || primaryTerm.length < 2) return null;

    // 0. Comprobar caché local primero (bigrama o término principal)
    const cache = readLexiconCache();
    for (const qTerm of queryCandidates) {
        const cached = cache[qTerm];
        if (cached && (Date.now() - (cached.savedAt || 0) < LEXICON_CACHE_TTL_MS)) {
            return { ...cached, fromCache: true };
        }
    }

    const identityTexts = [];
    const proseTexts = [];
    const sourcesUsed = [];
    let resolvedEn = '';
    let resolvedLabelEs = '';
    let iconHintWord = '';

    // 1. Ronda PURA EN ESPAÑOL en paralelo:
    //    Wikipedia ES (opensearch + summary) + Wikcionario ES + Wikidata ES
    const singleFallback = queryCandidates[queryCandidates.length - 1];
    const wpOpenSearchUrl = `https://es.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(primaryTerm)}&limit=3&namespace=0&format=json&origin=*`;
    const wpSummaryUrl = `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(primaryTerm)}`;
    const wpSearchUrl = `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(primaryTerm)}&format=json&origin=*&srlimit=2`;
    const wiktEsParseUrl = `https://es.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(singleFallback)}&prop=wikitext|categories&format=json&origin=*`;
    const wdSearchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(primaryTerm)}&language=es&format=json&origin=*&limit=4`;

    let [wpOpen, wpSummaryDirect, wpSearch, wiktParse, wdSearch] = await Promise.all([
        fetchJsonSafe(wpOpenSearchUrl, 2400),
        fetchJsonSafe(wpSummaryUrl, 2400),
        fetchJsonSafe(wpSearchUrl, 2400),
        fetchJsonSafe(wiktEsParseUrl, 2400),
        fetchJsonSafe(wdSearchUrl, 2400)
    ]);

    // Si el bigrama no dio resultados o Wikcionario ES falló por plural, reintentar con palabra núcleo / forma singular
    const singularForms = expandWordForms(singleFallback);
    const singularCand = singularForms.find(f => f !== singleFallback && f.length >= 3 && !f.endsWith('a') && !f.endsWith('o'))
        || (singleFallback.endsWith('es') && singleFallback.length > 4 ? singleFallback.slice(0, -2) : (singleFallback.endsWith('s') && singleFallback.length > 3 ? singleFallback.slice(0, -1) : ''));

    const needsCoreRetry = queryCandidates.length > 1 && (!wpOpen?.[1]?.length && !wdSearch?.search?.length);
    const needsWiktSingularRetry = !wiktParse?.parse && singularCand && singularCand !== singleFallback;

    if (needsCoreRetry || needsWiktSingularRetry) {
        const [fbOpen, fbSummary, fbWd, fbWikt] = await Promise.all([
            needsCoreRetry ? fetchJsonSafe(`https://es.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(singleFallback)}&limit=3&namespace=0&format=json&origin=*`, 2000) : null,
            needsCoreRetry ? fetchJsonSafe(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(singleFallback)}`, 2000) : null,
            needsCoreRetry ? fetchJsonSafe(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(singleFallback)}&language=es&format=json&origin=*&limit=4`, 2000) : null,
            needsWiktSingularRetry ? fetchJsonSafe(`https://es.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(singularCand)}&prop=wikitext|categories&format=json&origin=*`, 2000) : null
        ]);
        if (fbOpen?.[1]?.length) wpOpen = fbOpen;
        if (fbSummary?.extract) wpSummaryDirect = fbSummary;
        if (fbWd?.search?.length) wdSearch = fbWd;
        if (fbWikt?.parse) wiktParse = fbWikt;
    }

    let wpSummary = wpSummaryDirect;
    if ((!wpSummary || wpSummary.type === 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found') && Array.isArray(wpOpen?.[1]) && wpOpen[1][0]) {
        const canonicalTitle = wpOpen[1][0];
        identityTexts.push(canonicalTitle);
        wpSummary = await fetchJsonSafe(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(canonicalTitle)}`, 2200);
    }

    if (wpSummary && wpSummary.extract && wpSummary.type !== 'disambiguation') {
        identityTexts.push(wpSummary.title || '', wpSummary.description || '');
        proseTexts.push(wpSummary.extract);
        sourcesUsed.push('Wikipedia ES');
    } else if (wpSearch?.query?.search?.length) {
        const hit = wpSearch.query.search[0];
        identityTexts.push(hit.title || '');
        proseTexts.push(stripHtmlTags(hit.snippet || ''));
        sourcesUsed.push('Wikipedia ES');
    }

    // Procesar Wikcionario ES (Categorías ES:* + Sinónimos/Hiperónimos del wikitext)
    if (wiktParse?.parse) {
        const cats = (wiktParse.parse.categories || [])
            .map(c => String(c['*'] || '').replace(/_/g, ' ').replace(/^ES:/i, ''))
            .filter(Boolean);
        if (cats.length) identityTexts.push(...cats);

        const rawWikitext = wiktParse.parse.wikitext?.['*'] || '';
        const wikiHints = extractWikitextSemanticHints(rawWikitext);
        if (wikiHints.length) identityTexts.push(...wikiHints);

        if (cats.length || wikiHints.length) {
            sourcesUsed.push('Wikcionario ES');
        }
    }

    // Procesar Wikidata ES con 2 SALTOS (P279 subclase, P31 instancia, P366 uso, P361 parte de)
    let wdEntityId = wpSummary?.wikibase_item || '';
    if (wdSearch?.search?.length) {
        for (const item of wdSearch.search.slice(0, 2)) {
            if (item.label) identityTexts.push(item.label);
            if (item.description) proseTexts.push(item.description);
        }
        if (!wdEntityId) {
            const physical = wdSearch.search.find(s =>
                s.description && !/desambiguacion|wikimedia|apellido|nombre propio|municipio|localidad|pelicula|cancion|album/i.test(normalizeSpanish(s.description))
            );
            wdEntityId = physical ? physical.id : wdSearch.search[0].id;
        }
    }

    if (wdEntityId) {
        const wdEntityUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(wdEntityId)}&languages=es|en&props=labels|aliases|descriptions|claims&format=json&origin=*`;
        const wdEntityData = await fetchJsonSafe(wdEntityUrl, 2400);
        const ent = wdEntityData?.entities?.[wdEntityId];
        if (ent) {
            sourcesUsed.push('Wikidata ES');
            resolvedLabelEs = ent.labels?.es?.value || '';
            resolvedEn = ent.labels?.en?.value || '';
            if (resolvedLabelEs) identityTexts.push(resolvedLabelEs);
            if (resolvedEn) iconHintWord = resolvedEn;
            if (ent.descriptions?.es?.value) proseTexts.push(ent.descriptions.es.value);
            for (const al of (ent.aliases?.es || [])) identityTexts.push(al.value);

            // Salto 1: P279, P31, P366 (uso), P361 (parte de)
            const hop1Ids = [];
            for (const prop of ['P279', 'P31', 'P366', 'P361']) {
                const claims = ent.claims?.[prop] || [];
                for (const cl of claims.slice(0, 4)) {
                    const pid = cl?.mainsnak?.datavalue?.value?.id;
                    if (pid && !hop1Ids.includes(pid)) hop1Ids.push(pid);
                }
            }

            if (hop1Ids.length > 0) {
                const parentsUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${hop1Ids.slice(0, 10).join('|')}&languages=es|en&props=labels|descriptions|claims&format=json&origin=*`;
                const parentsData = await fetchJsonSafe(parentsUrl, 2200);
                const hop2Ids = [];

                if (parentsData?.entities) {
                    for (const pEnt of Object.values(parentsData.entities)) {
                        if (pEnt.labels?.es?.value) identityTexts.push(pEnt.labels.es.value);
                        if (pEnt.labels?.en?.value) identityTexts.push(pEnt.labels.en.value);
                        if (pEnt.descriptions?.es?.value) proseTexts.push(pEnt.descriptions.es.value);

                        for (const cl of (pEnt.claims?.P279 || []).slice(0, 3)) {
                            const gpId = cl?.mainsnak?.datavalue?.value?.id;
                            if (gpId && !hop1Ids.includes(gpId) && !hop2Ids.includes(gpId)) {
                                hop2Ids.push(gpId);
                            }
                        }
                    }
                }

                // Salto 2: padres de los padres (ej: catana -> sable -> espada -> arma blanca)
                if (hop2Ids.length > 0) {
                    const gpUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${hop2Ids.slice(0, 8).join('|')}&languages=es|en&props=labels&format=json&origin=*`;
                    const gpData = await fetchJsonSafe(gpUrl, 1800);
                    if (gpData?.entities) {
                        for (const gpEnt of Object.values(gpData.entities)) {
                            if (gpEnt.labels?.es?.value) identityTexts.push(gpEnt.labels.es.value);
                            if (gpEnt.labels?.en?.value) identityTexts.push(gpEnt.labels.en.value);
                        }
                    }
                }
            }
        }
    }

    // Comprobar si la cascada pura en Español ya resolvió un arquetipo local exacto
    let syntheticSem = analyzePromptSemantics(identityTexts.join(' '));
    let matched = matchConceptLocally(syntheticSem, { allowFuzzy: false });

    // 2. Puente EN silencioso SOLO si puro Español no encontró arquetipo
    if (!matched) {
        const enQuery = (resolvedEn || (/^[a-z\s]+$/i.test(primaryTerm) ? primaryTerm : '')).trim().split(/\s+/)[0];
        if (enQuery && enQuery.length >= 2) {
            identityTexts.push(resolvedEn);
            const [freeDict, wiktEn, datamuseEn, iconify] = await Promise.all([
                fetchJsonSafe(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(enQuery)}`, 2000),
                fetchJsonSafe(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(enQuery)}`, 2000),
                fetchJsonSafe(`https://api.datamuse.com/words?rel_gen=${encodeURIComponent(enQuery)}&max=6`, 2000),
                fetchJsonSafe(`https://api.iconify.design/search?query=${encodeURIComponent(enQuery)}&limit=5`, 1800)
            ]);

            if (Array.isArray(freeDict) && freeDict[0]?.meanings) {
                sourcesUsed.push('FreeDict');
                for (const m of freeDict[0].meanings.slice(0, 2)) {
                    if (Array.isArray(m.synonyms)) identityTexts.push(...m.synonyms.slice(0, 6));
                    for (const d of (m.definitions || []).slice(0, 2)) {
                        if (d.definition) proseTexts.push(d.definition);
                        if (Array.isArray(d.synonyms)) identityTexts.push(...d.synonyms.slice(0, 4));
                    }
                }
            }
            if (wiktEn?.en?.length) {
                sourcesUsed.push('Wiktionary');
                for (const entry of wiktEn.en.slice(0, 2)) {
                    for (const def of (entry.definitions || []).slice(0, 2)) {
                        const cleanDef = stripHtmlTags(def.definition);
                        if (cleanDef) proseTexts.push(cleanDef);
                    }
                }
            }
            if (Array.isArray(datamuseEn) && datamuseEn.length) {
                sourcesUsed.push('Datamuse');
                identityTexts.push(...datamuseEn.map(x => x.word).filter(Boolean));
            }
            if (iconify?.icons?.length) {
                sourcesUsed.push('Iconify');
            }

            syntheticSem = analyzePromptSemantics(identityTexts.join(' '));
            matched = matchConceptLocally(syntheticSem, { allowFuzzy: false });
        }
    }

    const allTexts = [...identityTexts, ...proseTexts].filter(Boolean);
    if (allTexts.length === 0) return null;

    const traits = inferAttributesFromTexts(allTexts);
    const uniqueSources = Array.from(new Set(sourcesUsed));

    const payload = {
        primaryTerm,
        resolvedLabelEs: resolvedLabelEs || primaryTerm,
        resolvedEn: resolvedEn || '',
        iconHintWord,
        matchedConceptId: matched ? matched.conceptId : null,
        matchedConceptLabel: matched ? matched.label : null,
        traits,
        sources: uniqueSources,
        summarySnippet: allTexts.slice(0, 4).join(' · ').slice(0, 180)
    };

    writeLexiconCacheEntry(primaryTerm, payload);
    return { ...payload, fromCache: false };
}

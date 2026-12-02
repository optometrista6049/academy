/* ======================================================
   MONTESERIN ACADEMY - LOCAL NEURAL SEMANTIC ENGINE (DEV)
   Comprensión de frases largas y descripciones en español
   sin API keys usando Transformers.js en el navegador.
   - Modelo multilingüe ligero cuantizado (q8, ~110 MB caché)
   - Carga diferida bajo demanda (nunca impacta el juego final)
   ====================================================== */

const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const VECTORS_CACHE_KEY = 'monteserin_neural_concept_vectors_v1';
const NEURAL_ENABLED_KEY = 'monteserin_neural_semantic_enabled_v1';

/**
 * Descripciones ricas en español para cada arquetipo 3D.
 * Permite asociar frases descriptivas ("aparato para alumbrar de noche",
 * "mueble cómodo para sentarse varias personas") con su modelo exacto.
 */
export const CONCEPT_DESCRIPTIONS_ES = {
    metal_detector: 'detector de metales aparato con palo largo y plato circular para rastrear tesoros o monedas bajo tierra',
    butterfly_net: 'cazamariposas red de malla con mango largo para atrapar insectos o mariposas en el aire',
    wrench: 'llave inglesa herramienta metalica ajustable de fontanero o mecanico para apretar y aflojar tuercas y tornillos',
    key: 'llave metalica pequena para abrir puertas cerraduras o cofres',
    padlock: 'candado de seguridad con arco de acero para cerrar puertas cajas o taquillas',
    scissors: 'tijeras herramienta con dos hojas cruzadas y anillas para cortar papel o tela',
    flashlight: 'linterna foco portatil de mano para alumbrar e iluminar en la oscuridad con un haz de luz',
    screwdriver: 'destornillador herramienta manual con mango y punta fina para apretar tornillos',
    magnifying_glass: 'lupa lente de aumento con aro y mango para ver objetos pequenos de cerca',
    hammer: 'martillo mazo herramienta pesada con cabeza para golpear y clavar clavos',
    axe: 'hacha destral herramienta o arma con filo cortante y mango largo para talar madera o combatir',
    pickaxe: 'pico herramienta de minero con punta curva para picar piedra roca y minerales',
    shovel: 'pala herramienta con hoja ancha y mango largo para cavar tierra arena o nieve',
    saw: 'sierra serrucho herramienta con hoja dentada para cortar madera o troncos',
    fire_extinguisher: 'extintor cilindro rojo a presion con manguera para apagar fuego e incendios',
    ladder: 'escalera de mano estructura con peldanos paralelos para subir a lugares altos',
    headphones: 'auriculares cascos de diadema con almohadillas para escuchar musica o audio en los oidos',
    phone: 'telefono movil smartphone pantalla tactil de bolsillo para llamar chatear y usar aplicaciones',
    tablet: 'tablet tableta electronica pantalla tactil plana y grande para leer dibujar o navegar',
    laptop: 'ordenador portatil laptop computadora plegable con teclado integrado y pantalla abierta',
    desktop_pc: 'ordenador de sobremesa torre pc servidor rack potente para trabajar o jugar',
    monitor: 'monitor televisor tele pantalla plana grande para ver imagenes peliculas o videojuegos',
    keyboard: 'teclado periferico de computadora con muchas teclas para escribir texto',
    mouse: 'raton periferico pequeno de ordenador con rueda para mover el cursor en pantalla',
    microphone: 'microfono aparato con rejilla para grabar voz cantar o hacer podcast',
    camera: 'camara fotografica aparato con lente y objetivo para sacar fotos o grabar video',
    gamepad: 'mando de consola controlador con botones y palancas joystick para jugar videojuegos',
    speaker: 'altavoz parlante bafle caja acustica para reproducir sonido y musica fuerte',
    drone: 'dron robot cuadricoptero volador o androide mecanico con helices o sensores',
    antenna: 'antena parabolica radar receptor metalico para captar senales y comunicaciones',
    radio: 'radio walkie talkie transmisor portatil con antena para comunicarse a distancia',
    mug: 'taza recipiente de ceramica con asa lateral para beber cafe te chocolate o desayuno caliente',
    glass: 'vaso copa caliz recipiente de cristal transparente para beber agua vino o refresco',
    can: 'lata metalica cilindrica de bebida fria refresco o cerveza con anilla',
    potion: 'botella frasco pocion matraz recipiente con tapon para guardar liquidos agua o elixires',
    teapot: 'tetera cafetera recipiente con pico vertedor asa y tapa para preparar infusiones o cafe',
    pan: 'sarten olla cacerola utensilio de cocina metalico con mango para cocinar o freir comida',
    plate: 'plato cuenco bol bandeja recipiente llano o hondo de ceramica para servir comida',
    cutlery: 'cuchara tenedor cubierto utensilio metalico de mesa para comer sopa o alimentos',
    apple: 'manzana fruta fresca roja o verde comestible con tallo y hoja',
    sofa: 'sofa sillon largo mueble acolchado y comodo para sentarse o tumbarse varias personas en el salon',
    desk: 'mesa escritorio pupitre mueble plano con cuatro patas para apoyar cosas estudiar o trabajar',
    chair: 'silla sillon butaca taburete asiento con respaldo o patas para que se siente una persona',
    bookcase: 'estanteria libreria mueble alto con baldas horizontales para colocar y ordenar libros',
    wardrobe: 'armario ropero taquilla mueble grande cerrado con puertas para guardar ropa u objetos',
    bed: 'cama litera mueble rectangular con colchon y almohada para dormir y descansar por la noche',
    trash_bin: 'papelera cubo de basura recipiente cilindrico para tirar desperdicios y papeles',
    glasses: 'gafas lentes anteojos montura con dos cristales para ver mejor o protegerse del sol',
    book: 'libro cuaderno libreta diario conjunto de hojas encuadernadas con tapas para leer o escribir notas',
    pencil: 'lapiz boligrafo pluma pincel utensilio fino y alargado para escribir o dibujar sobre papel',
    clock: 'reloj despertador cronometro aparato con esfera y manecillas para medir y ver la hora',
    compass: 'brujula instrumento de orientacion con aguja imantada que senala el norte magnetico',
    umbrella: 'paraguas sombrilla tela desplegable con mango curvo para cubrirse de la lluvia o el sol',
    gift: 'caja de regalo paquete envuelto con cinta y lazo decorativo para celebrar o sorprender',
    barrel: 'barril tonel bidon recipiente grande cilindrico de madera o metal para almacenar liquidos',
    crate: 'caja cofre baul contenedor rectangular con tapa para guardar transportar o proteger tesoros',
    streetlight: 'farola poste alto de luz urbana para iluminar calles parques y caminos por la noche',
    lamp: 'lampara flexo velador luz de mesa o de pie con pantalla para iluminar habitaciones o escritorios',
    signpost: 'cartel letrero senal poste indicador con flecha o tablero informativo',
    door: 'puerta porton entrada de madera o metal con pomo para abrir cerrar o pasar a otro lugar',
    bench: 'banco de parque asiento largo de madera y hierro al aire libre para descansar',
    traffic_cone: 'cono de trafico baliza naranja reflectante para senalizar obras o desvios en la calle',
    mailbox: 'buzon caja postal con ranura para depositar y recibir cartas y correo',
    potted_plant: 'planta en maceta tiesto florero vegetal decorativo con tierra y hojas verdes',
    flower: 'flor rosa girasol planta ornamental con tallo y petalos de colores',
    mushroom: 'seta hongo champinon organismo de bosque con pie blanco y sombrero redondeado',
    tree: 'arbol pino roble palmera planta alta con tronco de madera y copa de hojas verdes',
    crystal: 'cristal gema diamante mineral brillante tallado con aristas luminosas',
    rock: 'roca piedra penasco meteorito bloque mineral duro e irregular de la naturaleza',
    campfire: 'hoguera fogata fuego de campamento con troncos de madera y llamas calidas',
    car: 'coche automovil vehiculo terrestre de cuatro ruedas cabina y faros para viajar por carretera',
    bicycle: 'bicicleta bici patinete vehiculo ligero de dos ruedas manillar y sillin para desplazarse',
    boat: 'barco velero barca embarcacion flotante con casco y vela para navegar por el agua y el mar',
    plane: 'avion avioneta vehiculo aereo con alas y fuselaje para volar por el cielo',
    rocket: 'cohete nave espacial vehiculo cilindrico con propulsor y aletas para viajar al espacio',
    ball: 'pelota balon esfera deportiva redonda para jugar al futbol baloncesto o tenis',
    trophy: 'trofeo copa dorada medalla premio de campeonato con asas para celebrar una victoria',
    guitar: 'guitarra violin instrumento musical de cuerdas con caja de resonancia y mastil',
    drum: 'tambor bombo bateria instrumento musical de percusion con parche para golpear con baquetas',
    piano: 'piano organo sintetizador instrumento musical con teclas blancas y negras para componer melodias',
    sword: 'espada katana sable daga arma blanca de hoja larga afilada y empunadura para combatir',
    bow: 'arco ballesta arma curva con cuerda tensada para lanzar flechas a distancia',
    shield: 'escudo broquel proteccion defensiva para bloquear golpes y ataques en batalla',
    torch: 'antorcha vela candil palo o cera con llama encendida para alumbrar en mazmorras',
    staff: 'baculo cetro varita magica baston largo con cristal o gema en la punta',
    backpack: 'mochila maleta petate bolsa con correas para llevar objetos a la espalda',
    crown: 'corona tiara diadema joya dorada con puntas y gemas para llevar en la cabeza como rey',
    hat: 'sombrero gorra boina prenda de tela con ala para cubrir la cabeza del sol o vestir',
    helmet: 'casco yelmo proteccion rigida con visor para resguardar la cabeza en combate o moto',
    bomb: 'bomba granada explosivo esfera negra con mecha encendida y chispas',
    wheel_set: 'juego de ruedas neumaticos llantas ejes tren de rodaje inferiores para vehiculos carros o robots',
    robot: 'robot androide humanoide mecanico metalico con cabeza visor brazos articulados torso y piernas',
    pedestal: 'pedestal altar columna plinto peana de piedra o marmol para exhibir trofeos o estatuas',
    rug: 'alfombra tapete felpudo textil plano decorativo rectangular con flecos para el suelo',
    mirror: 'espejo de pie marco elegante con luna cristal reflectante para reflejarse',
    fence: 'valla cerca verja barandilla con postes y listones horizontales para delimitar un terreno o jardin',
    statue: 'estatua busto escultura totem monolito tallado en piedra bronce o marmol sobre base',
    fireplace: 'chimenea hogar brasero de piedra o ladrillo con repisa troncos y fuego encendido',
    cauldron: 'caldero olla grande de hierro negro de bruja con patas para preparar pociones y brebajes',
    house: 'casa vivienda cabana hogar edificio residencial con paredes techo tejas puerta y ventanas',
    castle: 'castillo fortaleza palacio torre medieval de piedra con murallas almenas y porton',
    bridge: 'puente pasarela viaducto arqueado de madera o piedra con barandillas para cruzar rios',
    well: 'pozo de piedra antiguo con brocal circular agua cubo y tejadillo para sacar agua',
    fountain: 'fuente ornamental monumental de piedra con pilon y chorros de agua',
    truck: 'camion furgoneta trailer ambulancia camion de bomberos vehiculo pesado de carga',
    motorcycle: 'moto motocicleta scooter patinete electrico monopatin vehiculo de dos ruedas con manillar',
    helicopter: 'helicoptero aeronave con rotor superior de helices cabina acristalada y patines para volar',
    candle: 'vela cirio candela veladora de cera con mecha y llama encendida en candelabro',
    cannon: 'canon de artilleria arma pesada historica con tubo metalico y curena con ruedas',
    skull: 'calavera craneo oseo humano con cuencas y mandibula',
    pumpkin: 'calabaza de halloween naranja con gajos tallo y cara iluminada',
    ghost: 'fantasma espectro espiritu flotante blanco con sabana y ojos oscuros',
    dragon: 'dragon monstruo mitologico reptil alado con cuernos cola y escamas',
    palm_tree: 'palmera cocotero arbol tropical de playa con tronco curvado cocos y hojas largas',
    traffic_light: 'semaforo senal luminosa urbana de trafico con luces roja ambar y verde',
    skeleton: 'esqueleto completo armado de huesos craneo costillas columna y extremidades',
    bat: 'murcielago quiroptero nocturno volador con alas membranosas y orejas puntiagudas',
    ring: 'anillo sortija alianza argolla joya circular de oro o plata con gema brillante',
    lighthouse: 'faro maritimo torre costera alta a rayas con luz giratoria para guiar barcos en el mar',
    tent: 'tienda de campana carpa refugio portatil de lona con entrada y estacas para acampar',
    windmill: 'molino de viento torre rural tradicional con cuatro aspas giratorias y tejado conico',
    anvil: 'yunque bloque pesado de hierro forjado de herrero con cuerno para trabajar metales',
    volcano: 'volcan montana conica rocosa con crater ardiente magma y coladas de lava incandescente',
    telescope: 'telescopio catalejo instrumento optico con tripode y lentes para observar estrellas y planetas',
    spider: 'arana tarantula aracnido de ocho patas articuladas cuerpo dividido y multiples ojos',
    snake: 'serpiente vibora cobra reptil alargado sin patas con cuerpo sinuoso y lengua bifida',
    knight: 'caballero medieval guerrero paladin con armadura metalica completa yelmo escudo y espada',
    noticeboard: 'tablon de anuncios cartelera pizarra de corcho con marco de madera papeles notas y chinchetas',
    easel: 'caballete de madera atril tripode plegable con repisa frontal para sujetar pizarras cuadros o tablones'
};

let extractorPromise = null;
let extractorInstance = null;
let cachedConceptVectors = null;

export function isLocalNeuralEnabled() {
    try {
        if (typeof localStorage === 'undefined') return false;
        const val = localStorage.getItem(NEURAL_ENABLED_KEY);
        // Activado por defecto si el usuario lo activó explícitamente; por defecto false hasta 1er clic
        // o si ya hay caché descargada lo reactiva al instante.
        if (val === 'true') return true;
        if (val === 'false') return false;
        return Boolean(localStorage.getItem(VECTORS_CACHE_KEY));
    } catch (_) {
        return false;
    }
}

export function setLocalNeuralEnabled(enabled) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(NEURAL_ENABLED_KEY, enabled ? 'true' : 'false');
        }
    } catch (_) {}
}

export function hasCachedNeuralVectors() {
    try {
        return typeof localStorage !== 'undefined' && Boolean(localStorage.getItem(VECTORS_CACHE_KEY));
    } catch (_) {
        return false;
    }
}

function dotCosineNormalized(a, b) {
    let sum = 0;
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
        sum += a[i] * b[i];
    }
    return sum;
}

async function getExtractor(onProgress) {
    if (extractorInstance) return extractorInstance;
    if (extractorPromise) return extractorPromise;

    extractorPromise = (async () => {
        if (typeof onProgress === 'function') {
            onProgress({ status: 'loading', message: 'Cargando motor Transformers.js local...' });
        }
        const { pipeline, env } = await import('@huggingface/transformers');
        env.allowLocalModels = false;
        env.useBrowserCache = true;

        const extractor = await pipeline('feature-extraction', MODEL_ID, {
            dtype: 'q8',
            progress_callback: (info) => {
                if (typeof onProgress === 'function' && info) {
                    if (info.status === 'progress' && typeof info.progress === 'number') {
                        onProgress({
                            status: 'downloading',
                            progress: Math.round(info.progress),
                            message: `Descargando modelo español (${Math.round(info.progress)}%)...`
                        });
                    } else if (info.status === 'ready') {
                        onProgress({ status: 'ready', progress: 100, message: 'Modelo neuronal listo en caché local' });
                    }
                }
            }
        });
        extractorInstance = extractor;
        return extractor;
    })();

    try {
        return await extractorPromise;
    } catch (err) {
        extractorPromise = null;
        throw err;
    }
}

async function ensureConceptVectors(extractor, onProgress) {
    if (cachedConceptVectors) return cachedConceptVectors;

    // 1. Intentar leer vectores pre-calculados de localStorage
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(VECTORS_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                const expectedCount = Object.keys(CONCEPT_DESCRIPTIONS_ES).length;
                if (parsed && parsed.model === MODEL_ID && parsed.count === expectedCount && parsed.vectors) {
                    cachedConceptVectors = parsed.vectors;
                    return cachedConceptVectors;
                }
            }
        }
    } catch (_) {}

    // 2. Calcular vectores de todos los arquetipos en español la primera vez (en lotes para acelerar arranque)
    if (typeof onProgress === 'function') {
        onProgress({ status: 'indexing', message: 'Indexando catálogo 3D en español...' });
    }
    const entries = Object.entries(CONCEPT_DESCRIPTIONS_ES);
    const vectors = {};
    const BATCH_SIZE = 16;
    for (let i = 0; i < entries.length; i += BATCH_SIZE) {
        const chunk = entries.slice(i, i + BATCH_SIZE);
        const texts = chunk.map(([, desc]) => desc);
        const out = await extractor(texts, { pooling: 'mean', normalize: true });
        const dim = out.dims?.[1] || Math.floor(out.data.length / chunk.length);
        for (let j = 0; j < chunk.length; j++) {
            const [conceptId] = chunk[j];
            const slice = out.data.slice(j * dim, (j + 1) * dim);
            // Redondear a 4 decimales reduce ~65% el peso en localStorage sin pérdida apreciable en similitud coseno
            vectors[conceptId] = Array.from(slice, v => Math.round(v * 10000) / 10000);
        }
    }

    cachedConceptVectors = vectors;
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(VECTORS_CACHE_KEY, JSON.stringify({
                model: MODEL_ID,
                count: entries.length,
                vectors
            }));
        }
    } catch (_) {}

    return vectors;
}

/**
 * Precalienta el modelo neuronal local (opcional desde botón en F9).
 */
export async function warmupLocalNeuralEngine(onProgress) {
    const extractor = await getExtractor(onProgress);
    await ensureConceptVectors(extractor, onProgress);
    setLocalNeuralEnabled(true);
    if (typeof onProgress === 'function') {
        onProgress({ status: 'ready', progress: 100, message: 'IA Semántica Local lista (en caché)' });
    }
    return true;
}

/**
 * Clasifica una frase descriptiva en español sin nombrar el sustantivo exacto
 * usando similitud vectorial coseno local con Transformers.js.
 */
export async function matchConceptWithLocalNeural(spanishPhrase, onProgress) {
    const clean = String(spanishPhrase || '').trim();
    if (!clean || clean.length < 3) return null;

    const extractor = await getExtractor(onProgress);
    const conceptVectors = await ensureConceptVectors(extractor, onProgress);
    const out = await extractor(clean, { pooling: 'mean', normalize: true });
    const queryVec = Array.from(out.data);

    let bestId = null;
    let bestScore = -1;
    let secondScore = -1;

    for (const [cid, vec] of Object.entries(conceptVectors)) {
        const score = dotCosineNormalized(queryVec, vec);
        if (score > bestScore) {
            secondScore = bestScore;
            bestScore = score;
            bestId = cid;
        } else if (score > secondScore) {
            secondScore = score;
        }
    }

    // Umbral calibrado + margen mínimo respecto al 2º candidato para evitar aciertos ruidosos
    const margin = bestScore - secondScore;
    if (!bestId || bestScore < 0.42 || (bestScore < 0.56 && margin < 0.015)) return null;

    return {
        conceptId: bestId,
        similarity: bestScore,
        margin
    };
}

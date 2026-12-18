// ======================================================
// DIÁLOGOS DE MONTY · MISIÓN 5
// El Documento Travieso (Pistola de Ventosas + Perro en Río 1)
// Copy 100 % neutro, sin sesgo de género ni puntos cardinales.
// ======================================================

export function buildMontyMission5IntroDialogue(isMobile = false) {
    const controlsPage = isMobile
        ? 'El perro suele corretear por la pradera junto al arroyo y suelta el papel en el suelo cuando se detiene a beber en la orilla —y, de vez en cuando, también al distraerse olfateando en algún claro de la pradera—. Cuando lo haga, toca el botón de apuntar para pasar a primera persona, desliza en pantalla para encuadrar, usa los botones − y + del zoom si lo necesitas y pulsa Disparar. Si la ventosa sella, mantén pulsado el botón Tirar para llevar la aguja a la zona verde y suéltalo un instante cuando veas que el perro pega un tirón.'
        : 'El perro suele corretear por la pradera junto al arroyo y suelta el papel en el suelo cuando se detiene a beber en la orilla —y, de vez en cuando, también al distraerse olfateando en algún claro de la pradera—. Cuando lo haga, pulsa la tecla Q (o el botón de apuntar) para pasar a primera persona, gira la cámara manteniendo pulsado clic izquierdo y arrastrando, ajusta el zoom con la rueda (o con + / − / clic derecho) y dispara con la tecla Espacio. Si la ventosa sella, mantén pulsado Espacio para llevar la aguja a la zona verde y suelta un instante cuando el perro pegue un tirón.';

    return {
        speaker: 'Monty',
        portrait: './assets/ui/portraits/panda.png',
        pages: [
            '¡Qué alegría verte por aquí! Me alegra que hayas venido porque ha ocurrido algo tan inesperado como urgente. Un perro muy juguetón ha salido corriendo con una de nuestras láminas sobre el astigmatismo y no ha habido forma de que la suelte.',
            'Se ha escapado hacia la orilla opuesta del Gran Lago que queda a mi espalda: si cruzas hacia el lado donde está Señor Alto y avanzas por esa misma orilla en sentido contrario, siguiendo el arroyo que baja desde las montañas, lo verás corretear cerca de donde nace el agua.',
            'Para recuperar la lámina sin asustar ni hacer daño al animal, toma esta Pistola de Ventosas. Equípala en tu mano desde el Inventario y acércate con calma y sigilo por esa orilla: si vas encima mientras está alerta, no dejará el papel quieto.',
            controlsPage,
            'Un detalle importante: entre la fuerza de la ventosa y los dientes del perro, es muy probable que el papel acabe rompiéndose en varios trozos. No te preocupes lo más mínimo si se parte; lo fundamental es recuperarlo por completo reuniendo todos los fragmentos para que luego pueda repararse.'
        ]
    };
}

export function buildMontyMission5WaitingDialogue({
    isMobile = false,
    piecesCount = 0,
    allPiecesCollected = false
} = {}) {
    if (allPiecesCollected || piecesCount >= 3) {
        return {
            speaker: 'Monty',
            portrait: './assets/ui/portraits/panda.png',
            pages: [
                '¡Menuda puntería! Veo que ya has recuperado los tres fragmentos de la lámina sobre el astigmatismo.',
                'Llévaselos ahora a Telerón para que pueda unirlos y restaurar el documento entero; luego tendrás que entregárselo a Telerín para el tablón de anuncios.'
            ]
        };
    }

    const progressLead = piecesCount > 0
        ? `¡Buen avance! Ya llevas ${piecesCount} de 3 fragmentos en tu Inventario, así que sigue por la zona del arroyo y la pradera hasta completar el documento.`
        : 'Recuerda que el perro anda por la orilla opuesta del Gran Lago que queda a mi espalda, siguiendo el arroyo que baja desde las montañas en sentido contrario a donde está Señor Alto.';

    const controlsHint = isMobile
        ? 'Equipa la Pistola de Ventosas desde el Inventario, espera en sigilo a que el perro pare en la orilla o en la pradera y suelte el papel, toca el botón de apuntar y dispara. Si el papel se parte en trozos, no pasa nada: reúne los tres.'
        : 'Equipa la Pistola de Ventosas desde el Inventario, espera en sigilo a que el perro pare en la orilla o en la pradera y suelte el papel, activa la mira con la tecla Q, gira arrastrando con clic izquierdo y dispara con Espacio. Si el papel se parte en trozos, no pasa nada: reúne los tres.';

    return {
        speaker: 'Monty',
        portrait: './assets/ui/portraits/panda.png',
        pages: [progressLead, controlsHint]
    };
}

export const montyMission5AfterRepairWaitingDialogue = {
    speaker: 'Monty',
    portrait: './assets/ui/portraits/panda.png',
    pages: [
        '¡Qué gran trabajo! Veo que Telerón ya ha restaurado la lámina sobre el astigmatismo y ha quedado como nueva.',
        'Llévasela ahora a Telerín para que pueda colocarla en el tablón de anuncios junto con las anteriores.'
    ]
};

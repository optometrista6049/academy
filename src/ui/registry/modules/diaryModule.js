/* ======================================================
   MONTESERIN ACADEMY - DIARY MODULE
   Diario de Misiones reestructurado en 2 columnas horizontales:
   - Columna Izquierda: Listado vertical de misiones con scroll
   - Columna Derecha: Avance y detalle de la misión seleccionada
   - Selección por defecto en la misión activa / en curso
   ====================================================== */

import { gameState } from "../../../state/gameState.js";
import { hasInventoryItem, getInventoryItemCount } from "./inventoryModuleV2.js";

let diaryRoot = null;
let diaryPanel = null;
let missionsListContainer = null;
let missionDetailContainer = null;

let selectedMissionId = null;

/* ======================================================
   CREAR MÓDULO
   ====================================================== */

export function createDiaryModule() {
    if (diaryRoot) {
        return diaryRoot;
    }

    diaryRoot = document.createElement("div");
    diaryRoot.id = "diaryModule";
    diaryRoot.className = "registryModule";

    diaryPanel = document.createElement("div");
    diaryPanel.id = "diaryPanel";

    diaryRoot.appendChild(diaryPanel);

    updateDiaryContent();

    return diaryRoot;
}

/* ======================================================
   OBTENER DATOS DE LAS MISIONES
   ====================================================== */

function getMissionsList() {
    // Si aún no se ha interactuado con Monty
    if (!gameState.flags.metPanda && !gameState.flags.hasFurnitureKey) {
        return [];
    }

    const isMissionComplete = Boolean(gameState.flags.deliveredBox);
    const hasBox = hasInventoryItem("badgeBox");
    const openedMueble = Boolean(gameState.flags.openedMueble) || hasBox || isMissionComplete;

    const missionsList = [
        {
            id: "mission_001",
            title: "Misión 1: Los preparativos de la Academia",
            status: isMissionComplete ? "completed" : "active",
            statusLabel: isMissionComplete ? "COMPLETADA" : "EN CURSO",
            description:
                "Como nuevo aspirante a IA de Monteserín Academy, ayuda a Monty con los preparativos iniciales de la institución.",
            objectives: [
                {
                    title: "Presentarse ante Monty",
                    desc: "Presentarse ante Monty y registrarse como aspirante en la academia.",
                    status: "completed",
                    icon: "✅"
                },
                {
                    title: "Recuperar la caja",
                    desc: openedMueble
                        ? "Caja de cartón recuperada del mueble."
                        : "Abrir el mueble con la llave y recoger la caja de cartón.",
                    status: openedMueble ? "completed" : "active",
                    icon: openedMueble ? "✅" : "⏳"
                },
                {
                    title: "Entregar a Monty y recibir carnet",
                    desc: isMissionComplete
                        ? "Caja entregada a Monty. Carnet de Aspirante recibido y archivado."
                        : (hasBox ? "Llevar la caja de cartón a Monty." : "Entregar la caja de cartón a Monty."),
                    status: isMissionComplete ? "completed" : (hasBox ? "active" : "locked"),
                    icon: isMissionComplete ? "✅" : (hasBox ? "⏳" : "🔒")
                }
            ]
        }
    ];

    const hasMission2Started = Boolean(
        gameState.quests?.mission_002 === "active" ||
        gameState.quests?.mission_002 === "completed" ||
        gameState.flags?.deliveredBox ||
        gameState.flags?.receivedAspirantCard ||
        gameState.flags?.altoScannedCard ||
        gameState.flags?.deliveredMicrochips
    );

    if (hasMission2Started) {
        const altoScannedCard = Boolean(gameState.flags?.altoScannedCard);
        const deliveredMicrochips = Boolean(
            gameState.flags?.deliveredMicrochips ||
            gameState.quests?.mission_002 === "completed"
        );
        const chipCount = getInventoryItemCount("microchip");
        const allChipsFound = deliveredMicrochips || chipCount >= 7;

        const m2Objectives = [
            {
                title: "Buscar al Señor Alto",
                desc: altoScannedCard
                    ? "Carnet de Aspirante escaneado por el Señor Alto. Registro formalizado en el sistema de entrada."
                    : "Cruza alguno de los puentes a la derecha de Monty, busca al Señor Alto y enséñale tu Carnet de Aspirante.",
                status: altoScannedCard ? "completed" : "active",
                icon: altoScannedCard ? "✅" : "⏳"
            }
        ];

        if (altoScannedCard) {
            m2Objectives.push({
                title: "Recuperar los 7 microchips",
                desc: allChipsFound
                    ? "Has reunido los 7 microchips perdidos con el Detector de metales."
                    : `Equipa el Detector de metales desde tu Inventario y recupera los 7 microchips perdidos en los alrededores (${chipCount}/7).`,
                status: allChipsFound ? "completed" : "active",
                icon: allChipsFound ? "✅" : "⏳"
            });
        }

        if (allChipsFound) {
            m2Objectives.push({
                title: "Entregar los 7 microchips al Señor Alto",
                desc: deliveredMicrochips
                    ? "Microchips entregados. Sistema de Control de Tiempo activado y documentos enviados al Registro."
                    : "Vuelve a hablar con el Señor Alto para entregarle los 7 microchips reunidos.",
                status: deliveredMicrochips ? "completed" : "active",
                icon: deliveredMicrochips ? "✅" : "⏳"
            });
        }

        missionsList.push({
            id: "mission_002",
            title: "Misión 2: El Registro de Entrada",
            status: deliveredMicrochips ? "completed" : "active",
            statusLabel: deliveredMicrochips ? "COMPLETADA" : "EN CURSO",
            description:
                "Completa tu registro oficial ante el Señor Alto y colabora para poner en marcha los sistemas principales de tu interfaz de Aspirante.",
            objectives: m2Objectives
        });
    }

    const hasMission3Started = Boolean(
        gameState.quests?.mission_003 === "active" ||
        gameState.quests?.mission_003 === "completed" ||
        gameState.flags?.talkedToTelerinForM3
    );

    if (hasMission3Started) {
        const hasEyeScheme = hasInventoryItem("humanEyeSchemeDoc");
        const deliveredDoc = Boolean(
            gameState.flags?.deliveredTelerinChestDoc ||
            gameState.quests?.mission_003 === "completed"
        );
        const openedChest = Boolean(gameState.flags?.openedColorChest) || hasEyeScheme || deliveredDoc;

        const m3Objectives = [
            {
                title: "Abrir el baúl de madera",
                desc: openedChest
                    ? "Has resuelto la cerradura de temperaturas de color y recogido «Comprensión del ojo miope»."
                    : "Encuentra el baúl de madera cerca de la cabaña de Telerín, resuelve su cerradura de temperaturas de color y recoge el documento.",
                status: openedChest ? "completed" : "active",
                icon: openedChest ? "✅" : "⏳"
            }
        ];

        if (openedChest) {
            m3Objectives.push({
                title: "Entregar «Comprensión del ojo miope» a Telerín",
                desc: deliveredDoc
                    ? "Has entregado «Comprensión del ojo miope» a Telerín."
                    : "Vuelve a hablar con Telerín para entregarle «Comprensión del ojo miope» que tienes en tu Inventario.",
                status: deliveredDoc ? "completed" : "active",
                icon: deliveredDoc ? "✅" : "⏳"
            });
        }

        missionsList.push({
            id: "mission_003",
            title: "Misión 3: El Baúl de Telerín",
            status: deliveredDoc ? "completed" : "active",
            statusLabel: deliveredDoc ? "COMPLETADA" : "EN CURSO",
            description:
                "Ayuda a Telerín recuperando el documento guardado en el baúl de madera resolviendo su cerradura de temperaturas de color.",
            objectives: m3Objectives
        });
    }

    const hasMission4Started = Boolean(
        gameState.quests?.mission_004 === "active" ||
        gameState.quests?.mission_004 === "completed" ||
        gameState.flags?.talkedToTeleronForM4 ||
        gameState.flags?.teleronTreatingDocs ||
        gameState.flags?.openedHerbsCrate ||
        gameState.flags?.deliveredWoolToTeleron ||
        gameState.flags?.pendingReturnDocsToTelerin ||
        gameState.flags?.deliveredTreatedDocsToTelerin ||
        gameState.flags?.telerinBoardUnlocked
    );

    if (hasMission4Started) {
        const deliveredBoardDocs = Boolean(
            gameState.flags?.deliveredTreatedDocsToTelerin ||
            gameState.flags?.telerinBoardUnlocked ||
            gameState.quests?.mission_004 === "completed"
        );
        const deliveredWool = Boolean(
            gameState.flags?.deliveredWoolToTeleron ||
            deliveredBoardDocs
        );
        const openedCrate = Boolean(
            gameState.flags?.openedHerbsCrate ||
            deliveredWool ||
            deliveredBoardDocs
        );
        const woolCount = deliveredWool ? 5 : Math.min(5, getInventoryItemCount("woolTuft"));
        const allWoolCollected = deliveredWool || woolCount >= 5;

        const m4Objectives = [
            {
                title: "Abrir la caja de hierbas",
                desc: openedCrate
                    ? "Telerón custodia los 3 documentos para su tratamiento y ya has abierto la caja de hierba aromática."
                    : "Telerón ya custodia los 3 documentos para protegerlos. Resuelve el rompecabezas del emblema de Monteserín en la caja junto a ella para recoger hierba aromática.",
                status: openedCrate ? "completed" : "active",
                icon: openedCrate ? "✅" : "⏳"
            }
        ];

        if (openedCrate) {
            m4Objectives.push({
                title: "Reunir 5 mechones de lana",
                desc: allWoolCollected
                    ? "Has reunido los 5 mechones de lana en la pradera."
                    : `Equipa las tijeras de esquilar, suelta manojos de hierba de uno en uno en la pradera para calmar a una oveja y reúnelos (${woolCount}/5).`,
                status: allWoolCollected ? "completed" : "active",
                icon: allWoolCollected ? "✅" : "⏳"
            });
        }

        if (allWoolCollected) {
            m4Objectives.push({
                title: "Entregar los 5 mechones a Telerón",
                desc: deliveredWool
                    ? "Has entregado los 5 mechones de lana (y la hierba sobrante) a Telerón y recibido los 4 documentos protegidos, incluido «Esquema de ojo hipermétrope»."
                    : "Vuelve junto a Telerón para entregarle los 5 mechones de lana y recoger los documentos protegidos.",
                status: deliveredWool ? "completed" : "active",
                icon: deliveredWool ? "✅" : "⏳"
            });
        }

        if (deliveredWool) {
            m4Objectives.push({
                title: "Entregar los 4 documentos protegidos a Telerín",
                desc: deliveredBoardDocs
                    ? "Has entregado los 4 documentos protegidos a Telerín. Ya puedes consultarlos y descargarlos cuando quieras en el tablón de anuncios."
                    : "Cruza el puente de vuelta y entrega a Telerín los 4 documentos protegidos para el tablón (archívalos antes en tu Registro si quieres conservarlos en tu Archivo personal).",
                status: deliveredBoardDocs ? "completed" : "active",
                icon: deliveredBoardDocs ? "✅" : "⏳"
            });
        }

        missionsList.push({
            id: "mission_004",
            title: "Misión 4: Lana para los Pinceles",
            status: deliveredBoardDocs ? "completed" : "active",
            statusLabel: deliveredBoardDocs ? "COMPLETADA" : "EN CURSO",
            description:
                "Colabora con Telerón abriendo la caja de hierbas y reuniendo 5 mechones de lana en la pradera para proteger los documentos y entregárselos después a Telerín para el tablón de anuncios.",
            objectives: m4Objectives
        });
    }

    const hasMission5Started = Boolean(
        gameState.quests?.mission_005 === "active" ||
        gameState.quests?.mission_005 === "completed" ||
        gameState.flags?.talkedToMontyForM5 ||
        gameState.flags?.m05DocRepaired ||
        gameState.flags?.m05DocDeliveredToTelerin
    );

    if (hasMission5Started) {
        const invPieces = ["astigmatismPiece1", "astigmatismPiece2", "astigmatismPiece3"]
            .filter((id) => hasInventoryItem(id)).length;
        const piecesRecovered = Math.min(
            3,
            Math.max(Number(gameState.flags?.m05PiecesRecovered || 0), invPieces)
        );
        const docRepaired = Boolean(
            gameState.flags?.m05DocRepaired ||
            hasInventoryItem("astigmatismEyeSchemeDoc") ||
            gameState.flags?.m05DocDeliveredToTelerin ||
            gameState.quests?.mission_005 === "completed"
        );
        const allPiecesRecovered = docRepaired || piecesRecovered >= 3;
        const deliveredToTelerin = Boolean(
            gameState.flags?.m05DocDeliveredToTelerin ||
            gameState.quests?.mission_005 === "completed"
        );

        const m5Objectives = [
            {
                title: "Recuperar los 3 fragmentos del documento",
                desc: allPiecesRecovered
                    ? "Has recuperado los 3 fragmentos de la lámina sobre el astigmatismo junto al arroyo."
                    : `Equipa la Pistola de Ventosas, acércate en sigilo al perro por la orilla del arroyo opuesta a Gran Lago y la pradera cercana para recuperar los 3 fragmentos (${piecesRecovered}/3).`,
                status: allPiecesRecovered ? "completed" : "active",
                icon: allPiecesRecovered ? "✅" : "⏳"
            }
        ];

        if (allPiecesRecovered) {
            m5Objectives.push({
                title: "Reparar la lámina con Telerón",
                desc: docRepaired
                    ? "Telerón ha unido los 3 fragmentos y restaurado «Esquema de ojo astigmático»."
                    : "Lleva los 3 fragmentos del documento a Telerón para que pueda repararlos y unirlos en una sola pieza.",
                status: docRepaired ? "completed" : "active",
                icon: docRepaired ? "✅" : "⏳"
            });
        }

        if (docRepaired) {
            m5Objectives.push({
                title: "Entregar «Esquema de ojo astigmático» a Telerín",
                desc: deliveredToTelerin
                    ? "Has entregado el documento restaurado a Telerín y ya puede consultarse en el tablón de anuncios."
                    : "Entrega el «Esquema de ojo astigmático» restaurado a Telerín para que lo coloque en el tablón de anuncios (archívalo antes si quieres conservarlo en tu Archivo personal).",
                status: deliveredToTelerin ? "completed" : "active",
                icon: deliveredToTelerin ? "✅" : "⏳"
            });
        }

        missionsList.push({
            id: "mission_005",
            title: "Misión 5: El Documento Travieso",
            status: deliveredToTelerin ? "completed" : "active",
            statusLabel: deliveredToTelerin ? "COMPLETADA" : "EN CURSO",
            description:
                "Ayuda a Monty a recuperar con la Pistola de Ventosas la lámina sobre el astigmatismo que se llevó el perro junto al arroyo, repárala con Telerón y entrégasela a Telerín para el tablón de anuncios.",
            objectives: m5Objectives
        });
    }

    return missionsList;
}

/* ======================================================
   ACTUALIZAR CONTENIDO DEL DIARIO
   ====================================================== */

export function updateDiaryContent() {
    if (!diaryPanel) return;

    diaryPanel.innerHTML = "";

    const missions = getMissionsList();

    // Estado vacío si no hay misiones iniciadas
    if (missions.length === 0) {
        const emptyCard = document.createElement("div");
        emptyCard.className = "diaryEmptyCard";
        emptyCard.innerHTML = `
            <div class="diaryEmptyIcon">📜</div>
            <div class="diaryEmptyTitle">Sin misiones activas</div>
            <div class="diaryEmptyText">
                Explora el entorno y habla con el personal de la academia para recibir tu primera tarea como Aspirante.
            </div>
        `;
        diaryPanel.appendChild(emptyCard);
        return;
    }

    // Cabecera superior
    const header = document.createElement("div");
    header.className = "diaryHeader";

    const title = document.createElement("h2");
    title.className = "diaryTitle";
    title.textContent = "Diario de Misiones";

    const subtitle = document.createElement("p");
    subtitle.className = "diarySubtitle";
    subtitle.textContent = "Registro y seguimiento de tus objetivos en Monteserín Academy";

    header.appendChild(title);
    header.appendChild(subtitle);
    diaryPanel.appendChild(header);

    // Contenedor principal de dos columnas (Landscape 100%)
    const columnsWrapper = document.createElement("div");
    columnsWrapper.className = "diaryColumnsWrapper";

    // Columna Izquierda: Lista de misiones
    const leftColumn = document.createElement("div");
    leftColumn.className = "diaryLeftColumn";

    const listHeader = document.createElement("div");
    listHeader.className = "diaryColumnHeader";
    listHeader.textContent = "Listado de misiones";
    leftColumn.appendChild(listHeader);

    missionsListContainer = document.createElement("div");
    missionsListContainer.className = "diaryListContainer styledScrollbar";
    leftColumn.appendChild(missionsListContainer);

    // Columna Derecha: Detalle de misión
    missionDetailContainer = document.createElement("div");
    missionDetailContainer.className = "diaryRightColumn styledScrollbar";

    columnsWrapper.appendChild(leftColumn);
    columnsWrapper.appendChild(missionDetailContainer);
    diaryPanel.appendChild(columnsWrapper);

    // Selección por defecto: la misión activa / en curso.
    // Si no hay ninguna en curso, seleccionar la última completada.
    const activeMission = missions.find(m => m.status === "active");
    if (activeMission) {
        selectedMissionId = activeMission.id;
    } else if (missions.length > 0) {
        // Si no hay activa o la seleccionada ya no existe, elegir la última
        if (!selectedMissionId || !missions.some(m => m.id === selectedMissionId)) {
            selectedMissionId = missions[missions.length - 1].id;
        }
    }

    renderMissionsList(missions);
    renderSelectedMission(missions);
}

/* ======================================================
   RENDERIZAR LISTA DE MISIONES (COLUMNA IZQUIERDA)
   ====================================================== */

function renderMissionsList(missions) {
    if (!missionsListContainer) return;
    missionsListContainer.innerHTML = "";

    missions.forEach((mission) => {
        const itemEl = document.createElement("div");
        itemEl.className = "diaryListItem";
        if (mission.id === selectedMissionId) {
            itemEl.classList.add("selected");
        }

        const topRow = document.createElement("div");
        topRow.className = "diaryItemTopRow";

        const badge = document.createElement("span");
        badge.className = `diaryMissionBadge ${mission.status}`;
        badge.textContent = mission.statusLabel;

        topRow.appendChild(badge);

        const titleEl = document.createElement("div");
        titleEl.className = "diaryItemTitle";
        titleEl.textContent = mission.title;

        itemEl.appendChild(topRow);
        itemEl.appendChild(titleEl);

        itemEl.onclick = () => {
            selectedMissionId = mission.id;
            updateDiarySelection(missions);
            renderSelectedMission(missions);
        };

        missionsListContainer.appendChild(itemEl);
    });
}

function updateDiarySelection(missions) {
    if (!missionsListContainer) return;
    const items = missionsListContainer.querySelectorAll(".diaryListItem");
    items.forEach((itemEl, idx) => {
        const m = missions[idx];
        if (m && m.id === selectedMissionId) {
            itemEl.classList.add("selected");
        } else {
            itemEl.classList.remove("selected");
        }
    });
}

/* ======================================================
   RENDERIZAR DETALLE DE MISIÓN (COLUMNA DERECHA)
   ====================================================== */

function renderSelectedMission(missions) {
    if (!missionDetailContainer) return;
    missionDetailContainer.innerHTML = "";

    const mission = missions.find(m => m.id === selectedMissionId) || missions[0];
    if (!mission) {
        missionDetailContainer.innerHTML = `
            <div class="diaryEmptySelect">Selecciona una misión de la lista para ver su avance.</div>
        `;
        return;
    }

    const detailCard = document.createElement("div");
    detailCard.className = "diaryDetailCard";

    // Cabecera del detalle
    const topRow = document.createElement("div");
    topRow.className = "diaryDetailTopRow";

    const titleEl = document.createElement("h3");
    titleEl.className = "diaryDetailTitle";
    titleEl.textContent = mission.title;

    const badgeEl = document.createElement("span");
    badgeEl.className = `diaryMissionBadge ${mission.status}`;
    badgeEl.textContent = `ESTADO: ${mission.statusLabel}`;

    topRow.appendChild(titleEl);
    topRow.appendChild(badgeEl);
    detailCard.appendChild(topRow);

    // Descripción
    const descEl = document.createElement("p");
    descEl.className = "diaryDetailDesc";
    descEl.textContent = mission.description;
    detailCard.appendChild(descEl);

    // Lista de objetivos y avance
    const progressHeader = document.createElement("div");
    progressHeader.className = "diaryProgressHeader";
    progressHeader.textContent = "Avance de la misión:";
    detailCard.appendChild(progressHeader);

    const objectivesList = document.createElement("div");
    objectivesList.className = "diaryObjectivesList";

    mission.objectives.forEach(obj => {
        const objItem = document.createElement("div");
        objItem.className = `diaryObjectiveItem ${obj.status}`;

        const statusIcon = document.createElement("span");
        statusIcon.className = "diaryObjectiveStatus";
        statusIcon.textContent = obj.icon;

        const contentWrap = document.createElement("div");
        contentWrap.className = "diaryObjectiveContent";

        const objText = document.createElement("div");
        objText.className = "diaryObjectiveText";
        objText.textContent = obj.desc;

        contentWrap.appendChild(objText);
        objItem.appendChild(statusIcon);
        objItem.appendChild(contentWrap);

        objectivesList.appendChild(objItem);
    });

    detailCard.appendChild(objectivesList);
    missionDetailContainer.appendChild(detailCard);
}

/* ======================================================
   OBTENER MÓDULO
   ====================================================== */

export function getDiaryModule() {
    return diaryRoot;
}

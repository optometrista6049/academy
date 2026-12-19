import { runtimeState }
from '../state/runtimeState.js';

import { gameState }
from '../state/gameState.js';

import { isInputLocked }
from '../systems/inputLockSystem.js';

import { saveGame, saveMissionCheckpoint }
from '../systems/saveSystem.js';

import { getHeightAt }
from '../terrain/terrainHeight.js';

import {

    showInteraction,
    hideInteraction

}
from './interactionUI.js';

import {

    startDialogue

}
from '../dialogue/dialogueManager.js';

import {

    getPandaNPC,
    setPandaIdle

}
from '../entities/npc/pandaNPC.js';

import {

    getAltoNPC

}
from '../entities/npc/altoNPC.js';

import {

    getTelerinNPC

}
from '../entities/npc/telerinNPC.js';

import {

    getTeleronNPC

}
from '../entities/npc/teleronNPC.js';

import {

    getMuebleObject

}
from '../entities/objects/muebleObject.js';

import {
    getActiveWorldMeshes
} from '../systems/worldObjectsManager.js';

import {
    startColorChestPuzzle,
    isColorChestPuzzleActive
} from '../cinematics/colorChestPuzzle.js';

import {
    startWoodenCratePuzzle,
    isWoodenCratePuzzleActive,
    isWoodenCrateEntry
} from '../cinematics/woodenCratePuzzle.js';

import {
    startSheepShearingCinematic,
    isShearingCinematicActive
} from '../cinematics/sheepShearingCinematic.js';

import {
    getShearableSheepNear
} from '../entities/animals/sheepFlockSystem.js';

let interactionTarget = null;
let nearbyChestEntry = null;
let nearbyCrateEntry = null;
let nearbyShearSheep = null;
let itemBannerTimer = null;

function findNearbyPlacedObject(playerPos, matcherFn, maxHorizontalDist = 3.0, maxVerticalDist = 4.0) {
    const entries = getActiveWorldMeshes();
    if (!Array.isArray(entries) || entries.length === 0) return null;

    let bestEntry = null;
    let bestDist = Infinity;

    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const mesh = entry?.mesh;
        if (!mesh || mesh.visible === false || mesh.userData?.hiddenByLayout) continue;
        if (!matcherFn(entry)) continue;

        const dx = playerPos.x - mesh.position.x;
        const dz = playerPos.z - mesh.position.z;
        const dy = Math.abs(playerPos.y - mesh.position.y);
        const xzDist = Math.hypot(dx, dz);

        if (xzDist <= maxHorizontalDist && dy <= maxVerticalDist && xzDist < bestDist) {
            bestDist = xzDist;
            bestEntry = entry;
        }
    }

    return bestEntry;
}

function isColorChestEntry(entry) {
    const id = entry?.id || '';
    const sourceId = entry?.data?.sourceId || '';
    const name = (entry?.data?.name || '').toLowerCase();
    return (
        id === 'world_obj_1796279290682_1m7dj' ||
        sourceId === 'item_1795556107677' ||
        name.includes('baul') ||
        name.includes('baúl')
    );
}

function isNoticeBoardEntry(entry) {
    const id = entry?.id || '';
    const sourceId = entry?.data?.sourceId || '';
    const name = (entry?.data?.name || '').toLowerCase();
    return (
        id === 'world_obj_1796279434211_n7don' ||
        sourceId === 'item_1796107943785' ||
        name.includes('tablon') ||
        name.includes('tablón')
    );
}

import { dialogueState }
from '../dialogue/dialogueState.js';

import { dismissPandaReminder }
from '../ui/pandaReminder.js';

import {
    pandaIntroDialogue,
    montyWaitingDialogue,
    montyTurnInDialogue,
    montyMission2WaitingDialogue
} from '../dialogue/dialogues/pandaIntro.js';

import {
    altoMission2IntroDialogue,
    altoMission2WaitingDialogue,
    altoMission2TurnInDialogue,
    altoGoToTelerinDialogue
} from '../dialogue/dialogues/altoMission2.js';

import {
    telerinMission3IntroDialogue,
    telerinMission3WaitingDialogue,
    telerinMission3CompleteDialogue,
    telerinGoToTeleronReminderDialogue,
    telerinMission4PendingArchiveDialogue,
    telerinMission4DeliveredConfirmDialogue,
    telerinMission4ReadyToPinDialogue,
    telerinMission5GoToMontyReminderDialogue,
    telerinMission5PendingArchiveDialogue,
    telerinMission5DeliveredConfirmDialogue,
    telerinMission5ReadyToPinDialogue
} from '../dialogue/dialogues/telerinMission3.js';

import {
    teleronMission4IntroDialogue,
    teleronMission4WaitingCrateDialogue,
    teleronMission4WaitingWoolDialogue,
    teleronMission4CompleteDialogue,
    teleronReturnToTelerinReminderDialogue,
    teleronMission5RepairDialogue,
    teleronMission5GoToTelerinReminderDialogue
} from '../dialogue/dialogues/teleronMission4.js';

import {
    buildMontyMission5IntroDialogue,
    buildMontyMission5WaitingDialogue,
    montyMission5AfterRepairWaitingDialogue
} from '../dialogue/dialogues/montyMission5.js';

import { isMobileDevice } from '../utils/deviceDetection.js';

import { getNextNeutralDialogue }
from '../dialogue/neutralDialogues.js';

import {
    hasInventoryItem,
    getInventoryItemCount,
    addInventoryItem,
    removeInventoryItem,
    isItemEquipped
} from '../ui/registry/modules/inventoryModuleV2.js';

import { archiveItem, hasArchivedItem } from '../ui/registry/modules/archiveModule.js';
import { showItemObtainedBanner } from '../ui/itemObtainedNotification.js';
import { unlockBatterySystem } from '../systems/sessionBatterySystem.js';
import { triggerRegistryIntakeEffect } from '../ui/registry/registryUI.js';
import { openNoticeBoardViewer, isNoticeBoardViewerOpen } from '../ui/noticeBoardViewer.js';
import { missionState } from '../state/missionState.js';

import {
    startMissionFromData,
    isMissionActive,
    isObjectiveCompleted,
    completeObjective,
    completeActiveMission
} from '../systems/missionManager.js';

import {
    playMuebleOpeningCinematic,
    isMuebleCinematicActive
} from '../cinematics/muebleCinematic.js';

import {
    syncDogMission5VisibilityAndPhase
} from '../entities/animals/dogMission5System.js';

import { updateDiaryContent }
from '../ui/registry/modules/diaryModule.js';

import { mission001, mission002, mission003, mission004, mission005 }
from '../systems/missions/missionData.js';

import {
    getNearbyMicrochipTarget,
    collectActiveMicrochip
} from '../systems/microchipHuntSystem.js';


// =====================================
// ALTO (Analítico y Curioso)
// =====================================

const altoBusyDialogue = {

    speaker:'Señor Alto',
	
	portrait:
        './assets/ui/portraits/alto.png',

    pages:[

        'Te doy la bienvenida a Monteserín Academy.',

        'Ahora mismo estoy analizando algunos datos y sistemas del entorno.',

        'Creo que Panda quería hablar contigo.'

    ]

};


// =====================================
// TELERIN (Ordenada y Organizada)
// =====================================

const telerinBusyDialogue = {

    speaker:'Telerín',
	
	 portrait:
        './assets/ui/portraits/telerin.png',

    pages:[

       'Hola.',

        'Ahora mismo estoy organizando algunas cosas por aquí.',

        'Habla primero con Panda, seguro que te puede orientar mejor.'

    ]

};


// =====================================
// TELERON
// =====================================

const teleronBusyDialogue = {

    speaker:'Telerón',
	
	portrait:
        './assets/ui/portraits/teleron.png',

    pages:[

        'Buenas.',

        'Panda te está buscando.',

        'Seguro que tiene algo importante que contarte.'

    ]

};


// =====================================
// UPDATE
// =====================================

export function updateInteractionSystem(){
	
	if(
        dialogueState.active ||
        isMuebleCinematicActive() ||
        isColorChestPuzzleActive() ||
        isWoodenCratePuzzleActive() ||
        isShearingCinematicActive() ||
        isNoticeBoardViewerOpen() ||
        isInputLocked()
    ){

        hideInteraction();

        return;

    }

    const player =
        runtimeState.player;

    if(!player){

        hideInteraction();

        return;

    }

    interactionTarget = null;
    nearbyChestEntry = null;
    nearbyCrateEntry = null;
    nearbyShearSheep = null;

    const panda =
        getPandaNPC();

    const alto =
        getAltoNPC();

    const telerin =
        getTelerinNPC();

    const teleron =
        getTeleronNPC();


    // ==========================
    // PANDA
    // ==========================

    if(panda && !panda.userData?.hiddenByLayout){

        const distance =

            player.position.distanceTo(

                panda.position

            );

        if(distance < 3){

            interactionTarget =
                'panda';

            showInteraction(
                gameState.flags.metPanda ? 'Hablar con Monty' : 'Hablar',
                'talk'
            );

            return;

        }

    }


    // ==========================
    // ALTO
    // ==========================

    if(alto && !alto.userData?.hiddenByLayout){

        const distance =

            player.position.distanceTo(

                alto.position

            );

        if(distance < 3){

            interactionTarget =
                'alto';

            showInteraction(
                'Hablar con Señor Alto',
                'talk'
            );

            return;

        }

    }


    // ==========================
    // TELERIN
    // ==========================

    if(telerin && !telerin.userData?.hiddenByLayout){

        const distance =

            player.position.distanceTo(

                telerin.position

            );

        if(distance < 3){

            interactionTarget =
                'telerin';

            showInteraction(
                'Hablar con Telerín',
                'talk'
            );

            return;

        }

    }


    // ==========================
    // TELERON
    // ==========================

    if(teleron && !teleron.userData?.hiddenByLayout){

        const distance =

            player.position.distanceTo(

                teleron.position

            );

        if(distance < 3){

            interactionTarget =
                'teleron';

            showInteraction(
                'Hablar con Telerón',
                'talk'
            );

            return;

        }

    }


    // ==========================
    // MUEBLE
    // ==========================

    const mueble = getMuebleObject();

    if(mueble && !mueble.userData?.hiddenByLayout){

        const distance =

            player.position.distanceTo(

                mueble.position

            );

        const muebleScale = mueble.userData?.logicalScale;
        const maxEdge = Math.max(1.0, muebleScale?.x || 1.0, muebleScale?.z || 1.0);
        const interactRange = 2.0 + 0.8 * maxEdge;

        if(distance < interactRange){

            interactionTarget =
                'mueble';

            showInteraction(
                'Examinar',
                'object'
            );

            return;

        }

    }

    // ==========================
    // BAÚL ANIMADO (MISIÓN 3)
    // ==========================

    const nearbyChest = findNearbyPlacedObject(player.position, isColorChestEntry, 2.8, 3.0);

    if (nearbyChest) {

        interactionTarget = 'colorChest';
        nearbyChestEntry = nearbyChest;

        const chestUnlocked = Boolean(
            gameState.flags?.openedColorChest ||
            isObjectiveCompleted('openColorChest')
        );
        const chestLockActive = !chestUnlocked && Boolean(
            gameState.flags?.talkedToTelerinForM3 ||
            gameState.quests?.mission_003 === 'active' ||
            gameState.quests?.mission_003 === 'completed'
        );

        showInteraction(
            chestLockActive ? 'Examinar cerradura' : 'Examinar',
            'object'
        );

        return;

    }


    // ==========================
    // CAJA DE MADERA (MISIÓN 4)
    // ==========================

    const nearbyCrate = findNearbyPlacedObject(player.position, isWoodenCrateEntry, 2.8, 3.0);

    if (nearbyCrate) {

        interactionTarget = 'woodenCrate';
        nearbyCrateEntry = nearbyCrate;

        const crateOpened = Boolean(
            gameState.flags?.openedHerbsCrate ||
            isObjectiveCompleted('openHerbsCrate')
        );
        const crateLockActive = !crateOpened && Boolean(
            gameState.flags?.talkedToTeleronForM4 ||
            gameState.quests?.mission_004 === 'active'
        );
        const woolDone = Boolean(
            gameState.flags?.deliveredWoolToTeleron ||
            gameState.quests?.mission_004 === 'completed' ||
            isObjectiveCompleted('collectWoolTufts') ||
            getInventoryItemCount('woolTuft') >= 5
        );

        if (crateLockActive) {
            showInteraction('Examinar cerradura', 'object');
        } else if (crateOpened && !woolDone && getInventoryItemCount('aromaticHerbs') <= 0) {
            showInteraction('Coger lote de hierba', 'pickup');
        } else {
            showInteraction('Examinar', 'object');
        }

        return;

    }


    // ==========================
    // TABLÓN DE ANUNCIOS
    // ==========================

    const nearbyBoard = findNearbyPlacedObject(player.position, isNoticeBoardEntry, 3.2, 4.5);

    if (nearbyBoard) {

        interactionTarget = 'noticeBoard';

        showInteraction(
            gameState.flags?.telerinBoardUnlocked ? 'Consultar tablón' : 'Examinar',
            'object'
        );

        return;

    }


    // ==========================
    // OVEJA COMIENDO (ESQUILADO MISIÓN 4)
    // ==========================

    const nearbySheep = getShearableSheepNear(player.position.x, player.position.z, 2.7);

    if (nearbySheep) {

        interactionTarget = 'shearSheep';
        nearbyShearSheep = nearbySheep;

        showInteraction(
            'Esquilar oveja',
            'shear'
        );

        return;

    }


    // ==========================
    // MICROCHIP (DETECTOR EQUIPADO)
    // ==========================

    const nearbyChip = getNearbyMicrochipTarget();

    if(nearbyChip){

        interactionTarget =
            'microchip';

        showInteraction(
            'Recoger microchip',
            'pickup'
        );

        return;

    }

    hideInteraction();

}


// =====================================
// INTERACTION
// =====================================

export function tryInteraction(){
	
	if(

    dialogueState.active ||
    isMuebleCinematicActive() ||
    isColorChestPuzzleActive() ||
    isWoodenCratePuzzleActive() ||
    isShearingCinematicActive() ||
    isNoticeBoardViewerOpen() ||
    isInputLocked()

){

    return;

}

    if(!interactionTarget){

        return;

    }

    switch(interactionTarget){

        case 'panda':

            gameState.flags.talkedToPanda = true;
            dismissPandaReminder();
            setPandaIdle();

            if (!gameState.flags.metPanda) {

                // Callback cuando el jugador completa la presentacion y encargo de Monty
                const introPayload = {
                    ...pandaIntroDialogue,
                    onComplete: () => {
                        if (typeof pandaIntroDialogue.onComplete === 'function') {
                            pandaIntroDialogue.onComplete();
                        }
                        gameState.flags.metPanda = true;
                        gameState.flags.metMonty = true;
                        gameState.quests.mission_001 = 'active';
                        startMissionFromData(mission001);
                        setPandaIdle();
                        updateDiaryContent();
                        saveGame();
                    }
                };

                startDialogue(introPayload);

            } else {

                // Si el jugador ya recogió la caja de cartón, entregar a Monty
                if (hasInventoryItem('badgeBox')) {

                    // Procesar transferencia de inmediato: caja retirada, carnet entregado y archivado
                    removeInventoryItem('badgeBox');
                    addInventoryItem('aspirantCard');
                    archiveItem('aspirantCard');
                    completeObjective('deliverBadgeBox');
                    completeObjective('receiveBadge');
                    completeActiveMission();
                    gameState.flags.deliveredBox = true;
                    gameState.flags.receivedAspirantCard = true;
                    gameState.quests.mission_001 = 'completed';
                    gameState.quests.mission_002 = 'active';
                    startMissionFromData(mission002);
                    updateDiaryContent();
                    saveMissionCheckpoint('mission_001_complete', {
                        name: 'Misión 1: Carnet de Aspirante',
                        safeLocation: {
                            x: 0,
                            y: getHeightAt(0, 4) + (runtimeState.playerHeightOffset || 0),
                            z: 4
                        }
                    });
                    saveGame();

                    // Disparar efecto audiovisual (Opción A: Banner flotante + Chime armónico)
                    // coordinado con la aparición del texto de Monty presentando el Carnet
                    if (itemBannerTimer) {
                        clearTimeout(itemBannerTimer);
                        itemBannerTimer = null;
                    }
                    itemBannerTimer = setTimeout(() => {
                        itemBannerTimer = null;
                        if (!runtimeState.sessionStarted) return;
                        showItemObtainedBanner({
                            title: '¡Acreditación Obtenida!',
                            itemName: 'Carnet de Aspirante',
                            subtitle: 'Añadido al Inventario y Archivado en Registro',
                            thumbnail: 'assets/ui/ASPIRANTE.jpg'
                        });
                    }, 1300);

                    const turnInPayload = {
                        ...montyTurnInDialogue,
                        onComplete: () => {
                            if (typeof montyTurnInDialogue.onComplete === 'function') {
                                montyTurnInDialogue.onComplete();
                            }
                            updateDiaryContent();
                        }
                    };

                    startDialogue(turnInPayload);

                } else if (!gameState.flags.deliveredBox) {

                    startDialogue(montyWaitingDialogue);

                } else if (gameState.quests?.mission_002 === 'active' && !gameState.flags?.altoScannedCard) {

                    startDialogue(montyMission2WaitingDialogue);

                } else if (
                    gameState.flags?.deliveredTreatedDocsToTelerin &&
                    !gameState.flags?.talkedToMontyForM5 &&
                    gameState.quests?.mission_005 !== 'active' &&
                    gameState.quests?.mission_005 !== 'completed'
                ) {
                    let pistolGranted = false;
                    const grantPistolAndStartM5 = () => {
                        if (pistolGranted) return;
                        pistolGranted = true;
                        gameState.flags.talkedToMontyForM5 = true;
                        gameState.flags.telerinSentToMontyForM5 = true;
                        if (gameState.quests?.mission_005 !== 'completed') {
                            gameState.quests.mission_005 = 'active';
                            startMissionFromData(mission005);
                        }
                        const addedPistol = addInventoryItem('suctionPistol');
                        updateDiaryContent();
                        saveGame();
                        if (addedPistol) {
                            showItemObtainedBanner({
                                title: '¡Herramienta Recibida!',
                                itemName: 'Pistola de Ventosas',
                                subtitle: 'Equípala desde el Inventario junto al arroyo',
                                thumbnail: 'assets/registry/inventory/suctionPistol.svg'
                            });
                        }
                    };

                    const introM5 = buildMontyMission5IntroDialogue(isMobileDevice());
                    startDialogue({
                        ...introM5,
                        onPageChange(pageIndex) {
                            if (pageIndex >= 2) {
                                grantPistolAndStartM5();
                            }
                        },
                        onComplete() {
                            grantPistolAndStartM5();
                            updateDiaryContent();
                            saveGame();
                        }
                    });

                } else if (
                    gameState.quests?.mission_005 === 'active' &&
                    !gameState.flags?.m05DocDeliveredToTelerin
                ) {
                    if (gameState.flags?.m05DocRepaired || hasInventoryItem('astigmatismEyeSchemeDoc')) {
                        startDialogue(montyMission5AfterRepairWaitingDialogue);
                    } else {
                        const invPiecesCount = ['astigmatismPiece1', 'astigmatismPiece2', 'astigmatismPiece3']
                            .filter((id) => hasInventoryItem(id)).length;
                        const piecesCount = Math.max(invPiecesCount, Number(gameState.flags?.m05PiecesRecovered || 0));
                        startDialogue(buildMontyMission5WaitingDialogue({
                            isMobile: isMobileDevice(),
                            piecesCount,
                            allPiecesCollected: piecesCount >= 3
                        }));
                    }

                } else {

                    const next = getNextNeutralDialogue('panda');
                    if (next) {
                        startDialogue(next);
                    } else {
                        startDialogue(montyTurnInDialogue);
                    }

                }

            }

            break;


        case 'alto':

            if (!gameState.flags.metPanda) {
                startDialogue(altoBusyDialogue);
            } else if (
                (gameState.quests?.mission_002 === 'active' || gameState.flags?.receivedAspirantCard) &&
                !gameState.flags?.altoScannedCard
            ) {
                let detectorGranted = false;
                const grantDetectorStep = () => {
                    if (detectorGranted) return;
                    detectorGranted = true;
                    if (gameState.quests?.mission_002 !== 'active' && gameState.quests?.mission_002 !== 'completed') {
                        gameState.quests.mission_002 = 'active';
                        startMissionFromData(mission002);
                    }
                    gameState.flags.altoScannedCard = true;
                    completeObjective('showCardToAlto');
                    const addedDetector = addInventoryItem('metalDetector');
                    updateDiaryContent();
                    saveGame();
                    if (addedDetector) {
                        showItemObtainedBanner({
                            title: '¡Herramienta Recibida!',
                            itemName: 'Detector de metales',
                            subtitle: 'Añadido al Inventario · Equípalo cuando lo necesites',
                            thumbnail: 'assets/registry/inventory/metalDetector.svg'
                        });
                    }
                };

                startDialogue({
                    ...altoMission2IntroDialogue,
                    onPageChange(pageIndex) {
                        if (pageIndex === 2) {
                            grantDetectorStep();
                        }
                    },
                    onComplete() {
                        grantDetectorStep();
                        updateDiaryContent();
                    }
                });
            } else if (gameState.flags?.altoScannedCard && !gameState.flags?.deliveredMicrochips) {
                const chipCount = getInventoryItemCount('microchip');
                if (chipCount < 7) {
                    startDialogue(altoMission2WaitingDialogue);
                } else {
                    removeInventoryItem('microchip');
                    gameState.flags.deliveredMicrochips = true;
                    gameState.quests.mission_002 = 'completed';
                    completeObjective('findMicrochips');
                    completeObjective('deliverMicrochipsToAlto');
                    completeActiveMission();
                    updateDiaryContent();
                    saveMissionCheckpoint('mission_002_complete', {
                        name: 'Misión 2: El Registro de Entrada',
                        safeLocation: {
                            x: runtimeState.player ? runtimeState.player.position.x : gameState.player.x,
                            y: runtimeState.player ? runtimeState.player.position.y : gameState.player.y,
                            z: runtimeState.player ? runtimeState.player.position.z : gameState.player.z
                        }
                    });
                    saveGame();

                    let batteryActivated = false;
                    let docsBannerShown = false;

                    const activateBatteryStep = () => {
                        if (batteryActivated) return;
                        batteryActivated = true;
                        unlockBatterySystem(true);
                        saveGame();
                    };

                    const grantDocsStep = () => {
                        if (docsBannerShown) return;
                        docsBannerShown = true;
                        addInventoryItem('visualHygieneDoc');
                        addInventoryItem('timeControlDoc');
                        showItemObtainedBanner({
                            title: '¡Documentos Recibidos!',
                            itemName: '2 Guías Oficiales (PDF)',
                            subtitle: 'Disponibles en tu Registro para abrir o archivar',
                            thumbnail: 'assets/registry/inventory/docTimeControl.svg'
                        });
                        updateDiaryContent();
                        saveGame();
                    };

                    startDialogue({
                        ...altoMission2TurnInDialogue,
                        onPageChange(pageIndex) {
                            if (pageIndex === 1) {
                                activateBatteryStep();
                            } else if (pageIndex === 2) {
                                activateBatteryStep();
                                grantDocsStep();
                            }
                        },
                        onComplete() {
                            activateBatteryStep();
                            grantDocsStep();
                            updateDiaryContent();
                            saveGame();
                        }
                    });
                }
            } else if (
                gameState.flags?.deliveredMicrochips &&
                !gameState.flags?.talkedToTelerinForM3 &&
                gameState.quests?.mission_003 !== 'active' &&
                gameState.quests?.mission_003 !== 'completed'
            ) {
                startDialogue(altoGoToTelerinDialogue);
            } else {
                const next = getNextNeutralDialogue('alto');
                if (next) {
                    startDialogue(next);
                }
            }

            break;


        case 'telerin':

            if (!gameState.flags.metPanda) {
                startDialogue(telerinBusyDialogue);
            } else if (
                gameState.flags?.deliveredMicrochips &&
                !gameState.flags?.talkedToTelerinForM3 &&
                gameState.quests?.mission_003 !== 'active' &&
                gameState.quests?.mission_003 !== 'completed'
            ) {
                gameState.flags.talkedToTelerinForM3 = true;
                gameState.quests.mission_003 = 'active';
                startMissionFromData(mission003);
                updateDiaryContent();
                saveGame();

                startDialogue({
                    ...telerinMission3IntroDialogue,
                    onComplete() {
                        updateDiaryContent();
                        saveGame();
                    }
                });
            } else if (gameState.quests?.mission_003 === 'active') {
                if (
                    (gameState.flags?.openedColorChest || hasInventoryItem('humanEyeSchemeDoc')) &&
                    !gameState.flags?.deliveredTelerinChestDoc
                ) {
                    gameState.flags.deliveredTelerinChestDoc = true;
                    gameState.flags.telerinSentToTeleron = true;
                    gameState.quests.mission_003 = 'completed';
                    completeObjective('openColorChest');
                    completeObjective('deliverDocToTelerin');
                    completeActiveMission();
                    updateDiaryContent();
                    saveMissionCheckpoint('mission_003_complete', {
                        name: 'Misión 3: El Baúl de Telerín',
                        safeLocation: {
                            x: runtimeState.player ? runtimeState.player.position.x : gameState.player.x,
                            y: runtimeState.player ? runtimeState.player.position.y : gameState.player.y,
                            z: runtimeState.player ? runtimeState.player.position.z : gameState.player.z
                        }
                    });
                    saveGame();

                    startDialogue({
                        ...telerinMission3CompleteDialogue,
                        onComplete() {
                            updateDiaryContent();
                            saveGame();
                        }
                    });
                } else {
                    startDialogue(telerinMission3WaitingDialogue);
                }
            } else if (
                gameState.flags?.telerinSentToTeleron &&
                !gameState.flags?.talkedToTeleronAfterTelerin
            ) {
                startDialogue(telerinGoToTeleronReminderDialogue);
            } else if (
                gameState.flags?.pendingReturnDocsToTelerin &&
                !gameState.flags?.deliveredTreatedDocsToTelerin
            ) {
                const boardDocIds = [
                    'visualHygieneDoc',
                    'timeControlDoc',
                    'humanEyeSchemeDoc',
                    'hyperopiaEyeSchemeDoc'
                ];

                const completeTelerinBoardHandover = () => {
                    boardDocIds.forEach((docId) => removeInventoryItem(docId));
                    gameState.flags.deliveredTreatedDocsToTelerin = true;
                    gameState.flags.pendingReturnDocsToTelerin = false;
                    gameState.flags.telerinBoardUnlocked = true;
                    gameState.flags.telerinSentToMontyForM5 = true;
                    gameState.quests.mission_004 = 'completed';

                    if (missionState.activeMissionId === 'mission004' && missionState.objectives) {
                        if (!('returnDocsToTelerin' in missionState.objectives)) {
                            missionState.objectives.returnDocsToTelerin = false;
                        }
                    }
                    completeObjective('openHerbsCrate');
                    completeObjective('collectWoolTufts');
                    completeObjective('deliverWoolToTeleron');
                    completeObjective('returnDocsToTelerin');
                    completeActiveMission();
                    updateDiaryContent();
                    saveMissionCheckpoint('mission_004_complete', {
                        name: 'Misión 4: Lana para los Pinceles',
                        safeLocation: {
                            x: runtimeState.player ? runtimeState.player.position.x : gameState.player.x,
                            y: runtimeState.player ? runtimeState.player.position.y : gameState.player.y,
                            z: runtimeState.player ? runtimeState.player.position.z : gameState.player.z
                        }
                    });
                    syncDogMission5VisibilityAndPhase({ resetPosition: true });
                    saveGame();
                };

                const allDocsArchived = boardDocIds.every((docId) => hasArchivedItem(docId));
                if (allDocsArchived) {
                    completeTelerinBoardHandover();
                    startDialogue({
                        ...telerinMission4ReadyToPinDialogue,
                        onComplete() {
                            updateDiaryContent();
                            saveGame();
                        }
                    });
                } else {
                    startDialogue({
                        ...telerinMission4PendingArchiveDialogue,
                        choices: [
                            {
                                label: 'Archivar primero',
                                variant: 'secondary',
                                onSelect() {}
                            },
                            {
                                label: 'Entregar los 4 documentos',
                                variant: 'primary',
                                onSelect() {
                                    completeTelerinBoardHandover();
                                    startDialogue({
                                        ...telerinMission4DeliveredConfirmDialogue,
                                        onComplete() {
                                            updateDiaryContent();
                                            saveGame();
                                        }
                                    });
                                }
                            }
                        ]
                    });
                }
            } else if (
                (gameState.flags?.m05DocRepaired || hasInventoryItem('astigmatismEyeSchemeDoc')) &&
                !gameState.flags?.m05DocDeliveredToTelerin &&
                gameState.quests?.mission_005 === 'active'
            ) {
                const completeTelerinM5Handover = () => {
                    removeInventoryItem('astigmatismEyeSchemeDoc');
                    gameState.flags.m05DocDeliveredToTelerin = true;
                    gameState.flags.telerinBoardUnlocked = true;
                    gameState.quests.mission_005 = 'completed';
                    completeObjective('recoverAstigmatismPieces');
                    completeObjective('repairDocWithTeleron');
                    completeObjective('deliverAstigmatismDocToTelerin');
                    completeActiveMission();
                    updateDiaryContent();
                    saveMissionCheckpoint('mission_005_complete', {
                        name: 'Misión 5: El Documento Travieso',
                        safeLocation: {
                            x: runtimeState.player ? runtimeState.player.position.x : gameState.player.x,
                            y: runtimeState.player ? runtimeState.player.position.y : gameState.player.y,
                            z: runtimeState.player ? runtimeState.player.position.z : gameState.player.z
                        }
                    });
                    syncDogMission5VisibilityAndPhase({ resetPosition: false });
                    saveGame();
                };

                const isM5Archived = hasArchivedItem('astigmatismEyeSchemeDoc');
                if (isM5Archived) {
                    completeTelerinM5Handover();
                    startDialogue({
                        ...telerinMission5ReadyToPinDialogue,
                        onComplete() {
                            updateDiaryContent();
                            saveGame();
                        }
                    });
                } else {
                    startDialogue({
                        ...telerinMission5PendingArchiveDialogue,
                        choices: [
                            {
                                label: 'Archivar primero',
                                variant: 'secondary',
                                onSelect() {}
                            },
                            {
                                label: 'Entregar el documento',
                                variant: 'primary',
                                onSelect() {
                                    completeTelerinM5Handover();
                                    startDialogue({
                                        ...telerinMission5DeliveredConfirmDialogue,
                                        onComplete() {
                                            updateDiaryContent();
                                            saveGame();
                                        }
                                    });
                                }
                            }
                        ]
                    });
                }
            } else if (
                (gameState.flags?.deliveredTreatedDocsToTelerin || gameState.flags?.telerinSentToMontyForM5) &&
                !gameState.flags?.talkedToMontyForM5 &&
                gameState.quests?.mission_005 !== 'active' &&
                gameState.quests?.mission_005 !== 'completed'
            ) {
                startDialogue(telerinMission5GoToMontyReminderDialogue);
            } else {
                const next = getNextNeutralDialogue('telerin');
                if (next) {
                    startDialogue(next);
                }
            }

            break;


        case 'teleron':

            if (!gameState.flags.metPanda) {
                startDialogue(teleronBusyDialogue);
            } else if (
                gameState.flags?.deliveredTelerinChestDoc &&
                !gameState.flags?.talkedToTeleronForM4 &&
                gameState.quests?.mission_004 !== 'active' &&
                gameState.quests?.mission_004 !== 'completed'
            ) {
                let shearsGranted = false;
                const grantShearsAndStartM4 = () => {
                    if (shearsGranted) return;
                    shearsGranted = true;
                    gameState.flags.talkedToTeleronAfterTelerin = true;
                    gameState.flags.talkedToTeleronForM4 = true;
                    gameState.flags.teleronTreatingDocs = true;
                    if (gameState.quests?.mission_004 !== 'completed') {
                        gameState.quests.mission_004 = 'active';
                        startMissionFromData(mission004);
                    }
                    removeInventoryItem('visualHygieneDoc');
                    removeInventoryItem('timeControlDoc');
                    removeInventoryItem('humanEyeSchemeDoc');
                    const addedShears = addInventoryItem('shearingShears');
                    updateDiaryContent();
                    saveGame();
                    if (addedShears) {
                        showItemObtainedBanner({
                            title: '¡Herramienta Recibida!',
                            itemName: 'Tijeras de esquilar',
                            subtitle: 'Equípalas desde el Inventario para esquilar ovejas',
                            thumbnail: 'assets/registry/inventory/shearingShears.svg'
                        });
                    }
                };

                startDialogue({
                    ...teleronMission4IntroDialogue,
                    onPageChange(pageIndex) {
                        if (pageIndex >= 4) {
                            grantShearsAndStartM4();
                        }
                    },
                    onComplete() {
                        grantShearsAndStartM4();
                        updateDiaryContent();
                        saveGame();
                    }
                });
            } else if (
                gameState.quests?.mission_004 === 'active' &&
                !gameState.flags?.deliveredWoolToTeleron
            ) {
                const woolCount = getInventoryItemCount('woolTuft');
                if (woolCount < 5) {
                    startDialogue(
                        gameState.flags?.openedHerbsCrate
                            ? teleronMission4WaitingWoolDialogue
                            : teleronMission4WaitingCrateDialogue
                    );
                } else {
                    removeInventoryItem('woolTuft');
                    removeInventoryItem('aromaticHerbs');
                    gameState.flags.teleronTreatingDocs = false;
                    gameState.flags.teleronReturnedTreatedDocs = true;
                    gameState.flags.pendingReturnDocsToTelerin = true;
                    gameState.flags.deliveredWoolToTeleron = true;

                    addInventoryItem('visualHygieneDoc');
                    addInventoryItem('timeControlDoc');
                    addInventoryItem('humanEyeSchemeDoc');
                    addInventoryItem('hyperopiaEyeSchemeDoc');

                    if (missionState.activeMissionId === 'mission004' && missionState.objectives) {
                        if (!('returnDocsToTelerin' in missionState.objectives)) {
                            missionState.objectives.returnDocsToTelerin = false;
                        }
                    }
                    completeObjective('openHerbsCrate');
                    completeObjective('collectWoolTufts');
                    completeObjective('deliverWoolToTeleron');
                    triggerRegistryIntakeEffect();
                    updateDiaryContent();
                    saveGame();

                    showItemObtainedBanner({
                        title: '¡Documentos Protegidos!',
                        itemName: '4 Documentos Tratados (+ Esquema de ojo hipermétrope)',
                        subtitle: 'Añadidos a tu Inventario · Llévaselos a Telerín',
                        thumbnail: 'assets/docs/m04_hipermetropia.jpg'
                    });

                    startDialogue({
                        ...teleronMission4CompleteDialogue,
                        onComplete() {
                            updateDiaryContent();
                            saveGame();
                        }
                    });
                }
            } else if (
                gameState.flags?.pendingReturnDocsToTelerin &&
                !gameState.flags?.deliveredTreatedDocsToTelerin
            ) {
                startDialogue(teleronReturnToTelerinReminderDialogue);
            } else if (
                gameState.quests?.mission_005 === 'active' &&
                !gameState.flags?.m05DocRepaired &&
                hasInventoryItem('astigmatismPiece1') &&
                hasInventoryItem('astigmatismPiece2') &&
                hasInventoryItem('astigmatismPiece3')
            ) {
                removeInventoryItem('astigmatismPiece1');
                removeInventoryItem('astigmatismPiece2');
                removeInventoryItem('astigmatismPiece3');
                gameState.flags.m05PiecesRecovered = 3;
                gameState.flags.m05DocRepaired = true;

                addInventoryItem('astigmatismEyeSchemeDoc');
                completeObjective('recoverAstigmatismPieces');
                completeObjective('repairDocWithTeleron');
                triggerRegistryIntakeEffect();
                updateDiaryContent();
                saveGame();

                showItemObtainedBanner({
                    title: '¡Documento Restaurado!',
                    itemName: 'Esquema de ojo astigmático',
                    subtitle: 'Añadido a tu Inventario · Llévaselo a Telerín',
                    thumbnail: 'assets/docs/m05_astigmatismo.jpg'
                });

                startDialogue({
                    ...teleronMission5RepairDialogue,
                    onComplete() {
                        updateDiaryContent();
                        saveGame();
                    }
                });
            } else if (
                gameState.quests?.mission_005 === 'active' &&
                gameState.flags?.m05DocRepaired &&
                !gameState.flags?.m05DocDeliveredToTelerin
            ) {
                startDialogue(teleronMission5GoToTelerinReminderDialogue);
            } else {
                const fulfilledTelerinErrand = Boolean(
                    gameState.flags?.telerinSentToTeleron &&
                    !gameState.flags?.talkedToTeleronAfterTelerin
                );
                if (fulfilledTelerinErrand) {
                    gameState.flags.talkedToTeleronAfterTelerin = true;
                    saveGame();
                }

                const next = getNextNeutralDialogue('teleron');
                if (next) {
                    startDialogue({
                        ...next,
                        onComplete() {
                            if (fulfilledTelerinErrand) {
                                saveGame();
                            }
                        }
                    });
                }
            }

            break;


        case 'mueble':

            if (gameState.flags.openedMueble || isObjectiveCompleted('findBadgeBox')) {

                startDialogue({

                    speaker: 'Mueble',

                    portrait: null,

                    pages: [

                        'El cajón de la cómoda ya está abierto y la cerradura desbloqueada.',

                        'Ya has recogido la caja de cartón de su interior.'

                    ]

                });

            } else if (hasInventoryItem('furnitureKey')) {

                hideInteraction();
                playMuebleOpeningCinematic();

            } else {

                startDialogue({

                    speaker: 'Mueble',

                    portrait: null,

                    pages: [

                        'Una cómoda de madera noble con vetas naturales y varios cajones.',

                        'Todos los cajones están firmemente cerrados con llave. Parece que necesitas la llave correspondiente para poder abrirlos.'

                    ]

                });

            }

            break;


        case 'colorChest': {

            const chestUnlocked = Boolean(
                gameState.flags?.openedColorChest ||
                isObjectiveCompleted('openColorChest')
            );
            const chestLockActive = Boolean(
                gameState.flags?.talkedToTelerinForM3 ||
                gameState.quests?.mission_003 === 'active' ||
                gameState.quests?.mission_003 === 'completed'
            );

            if (chestUnlocked) {

                startDialogue({
                    speaker: 'Baúl de madera',
                    portrait: null,
                    pages: [
                        'El baúl ya está abierto y el mecanismo de temperaturas de color desbloqueado.',
                        'Ya has recogido el documento de su interior.'
                    ]
                });

            } else if (chestLockActive) {

                hideInteraction();
                startColorChestPuzzle(nearbyChestEntry);

            } else {

                startDialogue({
                    speaker: 'Baúl de madera',
                    portrait: null,
                    pages: [
                        'Un robusto baúl de madera reforzado con herrajes metálicos.',
                        'Tiene una extraña cerradura sin ojo de llave tradicional, pero ahora mismo no sabes cómo funciona ni tienes motivo para abrirlo.'
                    ]
                });

            }

            break;
        }


        case 'noticeBoard':

            if (gameState.flags?.telerinBoardUnlocked) {

                hideInteraction();
                openNoticeBoardViewer();

            } else {

                startDialogue({
                    speaker: 'Tablón de anuncios',
                    portrait: null,
                    pages: [
                        'Un tablón de anuncios de corcho en mitad del campo.',
                        'Tiene algunas notas antiguas sujetas con chinchetas, pero por ahora no hay ningún aviso dirigido a ti.'
                    ]
                });

            }

            break;


        case 'woodenCrate': {

            const crateOpened = Boolean(
                gameState.flags?.openedHerbsCrate ||
                isObjectiveCompleted('openHerbsCrate')
            );
            const crateLockActive = Boolean(
                gameState.flags?.talkedToTeleronForM4 ||
                gameState.quests?.mission_004 === 'active'
            );
            const woolCount = getInventoryItemCount('woolTuft');
            const woolDone = Boolean(
                gameState.flags?.deliveredWoolToTeleron ||
                gameState.quests?.mission_004 === 'completed' ||
                isObjectiveCompleted('collectWoolTufts') ||
                woolCount >= 5
            );
            const mission4WoolDelivered = Boolean(
                gameState.flags?.deliveredWoolToTeleron ||
                gameState.quests?.mission_004 === 'completed'
            );

            if (!crateOpened) {
                if (crateLockActive) {
                    hideInteraction();
                    startWoodenCratePuzzle(nearbyCrateEntry);
                } else {
                    startDialogue({
                        speaker: 'Caja de madera',
                        portrait: null,
                        pages: [
                            'Una caja de madera con un curioso mecanismo de cerradura deslizante.',
                            'Parece pertenecer a Telerón; habla primero con Telerón antes de intentar abrirla.'
                        ]
                    });
                }
            } else if (mission4WoolDelivered) {
                startDialogue({
                    speaker: 'Caja de madera',
                    portrait: null,
                    pages: [
                        'La caja de madera ya está abierta y la cerradura del emblema desbloqueada. Ya no necesitas más hierba aromática.'
                    ]
                });
            } else if (woolDone) {
                startDialogue({
                    speaker: 'Caja de madera',
                    portrait: null,
                    pages: [
                        'La caja de madera está abierta, pero ya tienes los 5 mechones de lana reunidos. Ya no necesitas coger más hierba aromática; llévalos a Telerón.'
                    ]
                });
            } else if (getInventoryItemCount('aromaticHerbs') <= 0) {
                addInventoryItem('aromaticHerbs', 10);
                saveGame();
                showItemObtainedBanner({
                    title: '¡Hierba Recogida!',
                    itemName: '10 Manojos de hierba aromática',
                    subtitle: 'Vuelve a la pradera para atraer a las ovejas',
                    thumbnail: 'assets/registry/inventory/aromaticHerbs.svg'
                });
            } else {
                startDialogue({
                    speaker: 'Caja de madera',
                    portrait: null,
                    pages: [
                        'Todavía llevas hierba aromática contigo; vuelve cuando hayas gastado los manojos.'
                    ]
                });
            }

            break;
        }


        case 'shearSheep':

            if (
                getInventoryItemCount('woolTuft') >= 5 ||
                gameState.flags?.deliveredWoolToTeleron ||
                gameState.quests?.mission_004 === 'completed'
            ) {
                startDialogue({
                    speaker: 'Tijeras de esquilar',
                    portrait: null,
                    pages: [
                        'Ya has reunido toda la lana necesaria para el tratamiento de Telerón.'
                    ]
                });
            } else if (!isItemEquipped('shearingShears')) {
                startDialogue({
                    speaker: 'Tijeras necesarias',
                    portrait: null,
                    pages: [
                        'Equipa las tijeras de esquilar en tu mano desde el Inventario para poder esquilar a esta oveja.'
                    ]
                });
            } else if (nearbyShearSheep) {
                hideInteraction();
                startSheepShearingCinematic(nearbyShearSheep);
            }

            break;


        case 'microchip':

            collectActiveMicrochip();

            break;

    }

}


// =====================================
// HELPERS
// =====================================

export function hasInteractionTarget(){

    return interactionTarget !== null;

}
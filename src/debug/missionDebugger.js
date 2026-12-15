/* ======================================================
   MONTESERIN ACADEMY - MISSION DEBUGGER & STATE INJECTOR
   Permite saltar a cualquier punto de la historia y testear
   misiones de forma independiente sin repetir pasos anteriores.
   ====================================================== */

import { gameState } from '../state/gameState.js';
import { runtimeState } from '../state/runtimeState.js';
import {
    addInventoryItem,
    removeInventoryItem,
    getInventoryItems,
    equipInventoryItem,
    restoreEquippedItemsFromGameState
} from '../ui/registry/modules/inventoryModuleV2.js';
import { missionState } from '../state/missionState.js';
import {
    archiveItem,
    getArchivedItems,
    restoreArchiveFromGameState
} from '../ui/registry/modules/archiveModule.js';
import { updateDiaryContent } from '../ui/registry/modules/diaryModule.js';
import {
    completeObjective,
    completeActiveMission,
    startMissionFromData
} from '../systems/missionManager.js';
import { mission001, mission002, mission003, mission004, mission005 } from '../systems/missions/missionData.js';
import { getEntityTransform } from '../systems/worldLayoutSystem.js';
import { getTelerinNPC } from '../entities/npc/telerinNPC.js';
import { getTeleronNPC } from '../entities/npc/teleronNPC.js';
import { getActiveWorldMeshes } from '../systems/worldObjectsManager.js';
import { getHeightAt } from '../terrain/terrainHeight.js';
import { syncMuebleDrawerTransform } from '../entities/objects/muebleObject.js';
import { collidables } from '../entities/collisions.js';
import { rebuildSpatialGrid } from '../systems/chunkSystem.js';
import { saveGame } from '../systems/saveSystem.js';
import {
    unlockBatterySystem,
    devSetSystemEnabled
} from '../systems/sessionBatterySystem.js';
import {
    syncMicrochipsFromGameState,
    MICROCHIP_SPAWN_POINTS
} from '../systems/microchipHuntSystem.js';
import { syncRegistryButtonVisibility } from '../ui/registry/registryUI.js';
import { syncColorChestVisualState } from '../cinematics/colorChestPuzzle.js';
import { syncWoodenCrateVisualState } from '../cinematics/woodenCratePuzzle.js';
import { syncDogMission5VisibilityAndPhase } from '../entities/animals/dogMission5System.js';

function resetBaseStateForPreset() {
    clearInventoryAll();
    gameState.itemCounts = {};
    gameState.equipped = {
        rightHand: null,
        leftHand: null,
        back: null,
        head: null
    };
    restoreEquippedItemsFromGameState();
    gameState.flags.metPanda = false;
    gameState.flags.metMonty = false;
    gameState.flags.talkedToPanda = false;
    gameState.flags.hasFurnitureKey = false;
    gameState.flags.openedMueble = false;
    gameState.flags.drawerOpened = false;
    gameState.flags.deliveredBox = false;
    gameState.flags.receivedAspirantCard = false;
    gameState.flags.altoScannedCard = false;
    gameState.flags.deliveredMicrochips = false;
    gameState.flags.talkedToTelerinForM3 = false;
    gameState.flags.openedColorChest = false;
    gameState.flags.deliveredTelerinChestDoc = false;
    gameState.flags.telerinSentToTeleron = false;
    gameState.flags.talkedToTeleronAfterTelerin = false;
    gameState.flags.talkedToTeleronForM4 = false;
    gameState.flags.teleronTreatingDocs = false;
    gameState.flags.teleronReturnedTreatedDocs = false;
    gameState.flags.pendingReturnDocsToTelerin = false;
    gameState.flags.deliveredTreatedDocsToTelerin = false;
    gameState.flags.openedHerbsCrate = false;
    gameState.flags.deliveredWoolToTeleron = false;
    gameState.flags.telerinBoardUnlocked = false;
    gameState.flags.telerinSentToMontyForM5 = false;
    gameState.flags.talkedToMontyForM5 = false;
    gameState.flags.m05WetGrassFailed = false;
    gameState.flags.m05PiecesRecovered = 0;
    gameState.flags.m05DocRepaired = false;
    gameState.flags.m05DocDeliveredToTelerin = false;
    gameState.flags.collectedMicrochips = [];
    gameState.flags.batterySystemUnlocked = false;
    gameState.flags.registryUnlocked = true;
    devSetSystemEnabled(false);
    gameState.quests = {};
    gameState.archived = [];
    gameState.dialogueIndices = {
        panda: 0,
        alto: 0,
        telerin: 0,
        teleron: 0
    };
    missionState.activeMissionId = null;
    missionState.activeMissionStatus = null;
    missionState.objectives = {};
    restoreArchiveFromGameState();
    syncMicrochipsFromGameState();
    syncRegistryButtonVisibility();
    syncColorChestVisualState();
    syncWoodenCrateVisualState();
    syncDogMission5VisibilityAndPhase({ resetPosition: true });
}

export const MISSION_PRESETS = [
    {
        id: 'clean_start',
        name: 'Estado 0: Inicio Limpio',
        description: 'Partida virgen. Sin misiones activas ni hablar con Monty.',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.registryUnlocked = false;
            syncRegistryButtonVisibility();
            teleportPlayer(0, 0, 0);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm1_key_acquired',
        name: 'Misión 1 (Paso 1): Llave recibida',
        description: 'Monty te ha dado la llave del mueble. Listo para abrir la cómoda.',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.metPanda = true;
            gameState.flags.hasFurnitureKey = true;
            gameState.quests.mission_001 = 'active';
            startMissionFromData(mission001);
            addInventoryItem('furnitureKey');
            // Teletransportar cerca del mueble usando su posición oficial actual
            const furniture = getEntityTransform('furniture', 'mueble', { x: 14.77, z: 23.26 });
            teleportPlayer(furniture.x, 0, furniture.z - 2.2);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
        }
    },
    {
        id: 'm1_box_acquired',
        name: 'Misión 1 (Paso 2): Caja de cartón en inventario',
        description: 'Caja recuperada del mueble. Listo para hablar con Monty y entregarla.',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.metPanda = true;
            gameState.flags.hasFurnitureKey = true;
            gameState.flags.openedMueble = true;
            gameState.flags.drawerOpened = true;
            gameState.quests.mission_001 = 'active';
            startMissionFromData(mission001);
            completeObjective('findBadgeBox');
            addInventoryItem('badgeBox');
            // Teletransportar frente a Monty usando su posición oficial actual
            const panda = getEntityTransform('npcs', 'Panda', { x: 16, z: 14 });
            teleportPlayer(panda.x - 2.0, 0, panda.z - 2.0);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
        }
    },
    {
        id: 'm1_completed',
        name: 'Misión 1 (Finalizada): Carnet de Aspirante Oficial',
        description: 'Caja entregada. Carnet en Inventario y Archivado en Registro.',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.metPanda = true;
            gameState.flags.hasFurnitureKey = true;
            gameState.flags.openedMueble = true;
            gameState.flags.drawerOpened = true;
            gameState.flags.deliveredBox = true;
            gameState.flags.receivedAspirantCard = true;
            gameState.quests.mission_001 = 'completed';
            startMissionFromData(mission001);
            completeObjective('findBadgeBox');
            completeObjective('deliverBadgeBox');
            completeObjective('receiveBadge');
            addInventoryItem('aspirantCard');
            archiveItem('aspirantCard');
            teleportPlayer(0, 0, 0);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
        }
    },
    {
        id: 'm2_prep',
        name: 'Misión 2 (Paso 1): Buscar al Señor Alto',
        description: 'Misión 1 completada con Carnet oficial. Listo para cruzar el puente y hablar con Señor Alto.',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.metPanda = true;
            gameState.flags.metMonty = true;
            gameState.flags.hasFurnitureKey = true;
            gameState.flags.openedMueble = true;
            gameState.flags.drawerOpened = true;
            gameState.flags.deliveredBox = true;
            gameState.flags.receivedAspirantCard = true;
            gameState.quests.mission_001 = 'completed';
            gameState.quests.mission_002 = 'active';
            startMissionFromData(mission002);
            addInventoryItem('aspirantCard');
            archiveItem('aspirantCard');
            const alto = getEntityTransform('npcs', 'Alto', { x: -24, z: 10 });
            teleportPlayer(alto.x + 2.2, 0, alto.z - 2.2);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm2_search_chips',
        name: 'Misión 2 (Paso 2): Detector recibido (0/7 microchips)',
        description: 'Alto ha escaneado el carnet y entregado el Detector de metales (sin equipar).',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.metPanda = true;
            gameState.flags.metMonty = true;
            gameState.flags.hasFurnitureKey = true;
            gameState.flags.openedMueble = true;
            gameState.flags.drawerOpened = true;
            gameState.flags.deliveredBox = true;
            gameState.flags.receivedAspirantCard = true;
            gameState.flags.altoScannedCard = true;
            gameState.flags.collectedMicrochips = [];
            gameState.quests.mission_001 = 'completed';
            gameState.quests.mission_002 = 'active';
            startMissionFromData(mission002);
            completeObjective('showCardToAlto');
            addInventoryItem('aspirantCard');
            archiveItem('aspirantCard');
            addInventoryItem('metalDetector');
            syncMicrochipsFromGameState();
            const alto = getEntityTransform('npcs', 'Alto', { x: -24, z: 10 });
            teleportPlayer(alto.x + 2.2, 0, alto.z - 2.2);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm2_chips_ready',
        name: 'Misión 2 (Paso 3): 7/7 Microchips listos para entregar',
        description: 'Tienes los 7 microchips apilados en el Inventario. Habla con Señor Alto para completar la Misión 2.',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.metPanda = true;
            gameState.flags.metMonty = true;
            gameState.flags.hasFurnitureKey = true;
            gameState.flags.openedMueble = true;
            gameState.flags.drawerOpened = true;
            gameState.flags.deliveredBox = true;
            gameState.flags.receivedAspirantCard = true;
            gameState.flags.altoScannedCard = true;
            gameState.flags.collectedMicrochips = MICROCHIP_SPAWN_POINTS.map(p => p.id);
            gameState.quests.mission_001 = 'completed';
            gameState.quests.mission_002 = 'active';
            startMissionFromData(mission002);
            completeObjective('showCardToAlto');
            addInventoryItem('aspirantCard');
            archiveItem('aspirantCard');
            addInventoryItem('metalDetector');
            addInventoryItem('microchip', 7);
            syncMicrochipsFromGameState();
            const alto = getEntityTransform('npcs', 'Alto', { x: -24, z: 10 });
            teleportPlayer(alto.x + 2.2, 0, alto.z - 2.2);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm2_completed',
        name: 'Misión 2 (Finalizada): Batería y Guías PDF',
        description: 'Misión 2 completada: Sistema de Control de Tiempo activo y 2 documentos PDF en el Registro.',
        apply() {
            resetBaseStateForPreset();
            gameState.flags.metPanda = true;
            gameState.flags.metMonty = true;
            gameState.flags.hasFurnitureKey = true;
            gameState.flags.openedMueble = true;
            gameState.flags.drawerOpened = true;
            gameState.flags.deliveredBox = true;
            gameState.flags.receivedAspirantCard = true;
            gameState.flags.altoScannedCard = true;
            gameState.flags.collectedMicrochips = MICROCHIP_SPAWN_POINTS.map(p => p.id);
            gameState.flags.deliveredMicrochips = true;
            gameState.quests.mission_001 = 'completed';
            gameState.quests.mission_002 = 'completed';
            startMissionFromData(mission002);
            completeObjective('showCardToAlto');
            completeObjective('findMicrochips');
            completeObjective('deliverMicrochipsToAlto');
            completeActiveMission();
            addInventoryItem('aspirantCard');
            archiveItem('aspirantCard');
            addInventoryItem('metalDetector');
            addInventoryItem('visualHygieneDoc');
            addInventoryItem('timeControlDoc');
            syncMicrochipsFromGameState();
            unlockBatterySystem(true);
            const alto = getEntityTransform('npcs', 'Alto', { x: -24, z: 10 });
            teleportPlayer(alto.x + 2.2, 0, alto.z - 2.2);
            syncMuebleDrawerTransform({ syncState: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm3_talk_telerin',
        name: 'Misión 3 (Paso 1): Hablar con Telerín',
        description: 'Misiones 1 y 2 completadas. Te sitúa frente a Telerín para iniciar la Misión 3.',
        apply() {
            applyM1AndM2CompletedBase();
            const tPos = resolveTelerinPosition();
            teleportPlayer(tPos.x + 1.8, 0, tPos.z + 1.8);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm3_chest_active',
        name: 'Misión 3 (Paso 2): Baúl de gemas activo',
        description: 'Ya has hablado con Telerín. Te sitúa delante del baúl con la cerradura hexagonal lista para resolver.',
        apply() {
            applyM1AndM2CompletedBase();
            gameState.flags.talkedToTelerinForM3 = true;
            gameState.quests.mission_003 = 'active';
            startMissionFromData(mission003);
            const cPos = resolveChestFrontTeleport();
            teleportPlayer(cPos.x, 0, cPos.z);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm3_eye_scheme_ready',
        name: 'Misión 3 (Paso 3): Comprensión del ojo miope obtenido',
        description: 'Baúl abierto y «Comprensión del ojo miope» en el Inventario. Listo para volver con Telerín.',
        apply() {
            applyM1AndM2CompletedBase();
            gameState.flags.talkedToTelerinForM3 = true;
            gameState.flags.openedColorChest = true;
            gameState.quests.mission_003 = 'active';
            startMissionFromData(mission003);
            completeObjective('openColorChest');
            addInventoryItem('humanEyeSchemeDoc');
            const tPos = resolveTelerinPosition();
            teleportPlayer(tPos.x + 1.8, 0, tPos.z + 1.8);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm4_talk_teleron',
        name: 'Misión 4 (Paso 1): Hablar con Telerón',
        description: 'Misión 3 completada. Te sitúa frente a Telerón para iniciar la Misión 4.',
        apply() {
            applyM1M2AndM3CompletedBase();
            const tPos = resolveTeleronPosition();
            teleportPlayer(tPos.x + 2.2, 0, tPos.z - 2.0);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm4_herbs_shears_ready',
        name: 'Misión 4 (Paso 2): Caja abierta (10 hierbas + tijeras)',
        description: 'Tienes tijeras de esquilar y 10 manojos en tu inventario, situado en la pradera.',
        apply() {
            applyM1M2AndM3CompletedBase();
            gameState.flags.talkedToTeleronAfterTelerin = true;
            gameState.flags.talkedToTeleronForM4 = true;
            gameState.flags.teleronTreatingDocs = true;
            gameState.flags.openedHerbsCrate = true;
            gameState.quests.mission_004 = 'active';
            startMissionFromData(mission004);
            completeObjective('openHerbsCrate');
            removeInventoryItem('visualHygieneDoc');
            removeInventoryItem('timeControlDoc');
            removeInventoryItem('humanEyeSchemeDoc');
            addInventoryItem('shearingShears');
            addInventoryItem('aromaticHerbs', 10);
            teleportPlayer(-188, 0, -31);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm4_wool_ready',
        name: 'Misión 4 (Paso 3): 5/5 Mechones listos para Telerón',
        description: 'Tienes los 5 mechones de lana (y hierba sobrante). Te sitúa frente a Telerón para entregarlos y recuperar los 4 documentos protegidos.',
        apply() {
            applyM1M2AndM3CompletedBase();
            gameState.flags.talkedToTeleronAfterTelerin = true;
            gameState.flags.talkedToTeleronForM4 = true;
            gameState.flags.teleronTreatingDocs = true;
            gameState.flags.openedHerbsCrate = true;
            gameState.quests.mission_004 = 'active';
            startMissionFromData(mission004);
            completeObjective('openHerbsCrate');
            completeObjective('collectWoolTufts');
            removeInventoryItem('visualHygieneDoc');
            removeInventoryItem('timeControlDoc');
            removeInventoryItem('humanEyeSchemeDoc');
            addInventoryItem('shearingShears');
            addInventoryItem('aromaticHerbs', 2);
            addInventoryItem('woolTuft', 5);
            const tPos = resolveTeleronPosition();
            teleportPlayer(tPos.x + 2.2, 0, tPos.z - 2.0);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm4_return_telerin_unarchived',
        name: 'Misión 4 (Paso 4a): Volver a Telerín (sin archivar)',
        description: 'Telerón ya protegió los 4 documentos (aún sin archivar). Te sitúa frente a Telerín para probar el aviso de archivo previo.',
        apply() {
            applyM1M2AndM3CompletedBase();
            gameState.flags.talkedToTeleronAfterTelerin = true;
            gameState.flags.talkedToTeleronForM4 = true;
            gameState.flags.openedHerbsCrate = true;
            gameState.flags.teleronTreatingDocs = false;
            gameState.flags.teleronReturnedTreatedDocs = true;
            gameState.flags.pendingReturnDocsToTelerin = true;
            gameState.flags.deliveredWoolToTeleron = true;
            gameState.quests.mission_004 = 'active';
            startMissionFromData(mission004);
            completeObjective('openHerbsCrate');
            completeObjective('collectWoolTufts');
            completeObjective('deliverWoolToTeleron');
            addInventoryItem('shearingShears');
            addInventoryItem('hyperopiaEyeSchemeDoc');
            const tPos = resolveTelerinPosition();
            teleportPlayer(tPos.x + 1.8, 0, tPos.z + 1.8);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm4_return_telerin_archived',
        name: 'Misión 4 (Paso 4b): Volver a Telerín (4 archivados)',
        description: 'Los 4 documentos protegidos ya están en Inventario y en Archivo. Te sitúa frente a Telerín para la entrega directa al tablón.',
        apply() {
            applyM1M2AndM3CompletedBase();
            gameState.flags.talkedToTeleronAfterTelerin = true;
            gameState.flags.talkedToTeleronForM4 = true;
            gameState.flags.openedHerbsCrate = true;
            gameState.flags.teleronTreatingDocs = false;
            gameState.flags.teleronReturnedTreatedDocs = true;
            gameState.flags.pendingReturnDocsToTelerin = true;
            gameState.flags.deliveredWoolToTeleron = true;
            gameState.quests.mission_004 = 'active';
            startMissionFromData(mission004);
            completeObjective('openHerbsCrate');
            completeObjective('collectWoolTufts');
            completeObjective('deliverWoolToTeleron');
            addInventoryItem('shearingShears');
            addInventoryItem('hyperopiaEyeSchemeDoc');
            archiveItem('visualHygieneDoc');
            archiveItem('timeControlDoc');
            archiveItem('humanEyeSchemeDoc');
            archiveItem('hyperopiaEyeSchemeDoc');
            const tPos = resolveTelerinPosition();
            teleportPlayer(tPos.x + 1.8, 0, tPos.z + 1.8);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm4_completed',
        name: 'Misión 4 (Finalizada): Tablón de anuncios activo',
        description: 'Misión 4 completada. Documentos colocados en el tablón de anuncios y tijeras conservadas en el Inventario.',
        apply() {
            applyM1M2AndM3CompletedBase();
            gameState.flags.talkedToTeleronAfterTelerin = true;
            gameState.flags.talkedToTeleronForM4 = true;
            gameState.flags.openedHerbsCrate = true;
            gameState.flags.teleronTreatingDocs = false;
            gameState.flags.teleronReturnedTreatedDocs = true;
            gameState.flags.pendingReturnDocsToTelerin = false;
            gameState.flags.deliveredWoolToTeleron = true;
            gameState.flags.deliveredTreatedDocsToTelerin = true;
            gameState.flags.telerinBoardUnlocked = true;
            gameState.quests.mission_004 = 'completed';
            startMissionFromData(mission004);
            completeObjective('openHerbsCrate');
            completeObjective('collectWoolTufts');
            completeObjective('deliverWoolToTeleron');
            completeObjective('returnDocsToTelerin');
            completeActiveMission();
            archiveItem('visualHygieneDoc');
            archiveItem('timeControlDoc');
            archiveItem('humanEyeSchemeDoc');
            archiveItem('hyperopiaEyeSchemeDoc');
            removeInventoryItem('visualHygieneDoc');
            removeInventoryItem('timeControlDoc');
            removeInventoryItem('humanEyeSchemeDoc');
            removeInventoryItem('hyperopiaEyeSchemeDoc');
            addInventoryItem('shearingShears');
            const bPos = resolveNoticeBoardFrontTeleport();
            teleportPlayer(bPos.x, 0, bPos.z);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm5_talk_monty',
        name: 'Misión 5 (Paso 1): Hablar con Monty',
        description: 'Misión 4 completada con aviso de Telerín. Te sitúa frente a Monty para iniciar la Misión 5.',
        apply() {
            applyM1ToM4CompletedBase();
            gameState.flags.telerinSentToMontyForM5 = true;
            const panda = getEntityTransform('npcs', 'Panda', { x: 16, z: 14 });
            teleportPlayer(panda.x - 2.0, 0, panda.z - 2.0);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            syncDogMission5VisibilityAndPhase({ resetPosition: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm5_river_chase',
        name: 'Misión 5 (Paso 2): Perro en Río 1 con Pistola equipada',
        description: 'Misión 5 activa con la Pistola de Ventosas equipada junto al arroyo de Río 1.',
        apply() {
            applyM1ToM4CompletedBase();
            gameState.flags.telerinSentToMontyForM5 = true;
            gameState.flags.talkedToMontyForM5 = true;
            gameState.flags.m05WetGrassFailed = false;
            gameState.flags.m05PiecesRecovered = 0;
            gameState.quests.mission_005 = 'active';
            startMissionFromData(mission005);
            addInventoryItem('suctionPistol');
            equipInventoryItem('suctionPistol', { silent: true });
            teleportPlayer(198.0, 0, 174.0);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            syncDogMission5VisibilityAndPhase({ resetPosition: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm5_pieces_ready',
        name: 'Misión 5 (Paso 3): 3/3 Fragmentos listos para Telerón',
        description: 'Tienes los 3 fragmentos del esquema de astigmatismo. Te sitúa frente a Telerón para repararlos.',
        apply() {
            applyM1ToM4CompletedBase();
            gameState.flags.telerinSentToMontyForM5 = true;
            gameState.flags.talkedToMontyForM5 = true;
            gameState.flags.m05WetGrassFailed = true;
            gameState.flags.m05PiecesRecovered = 3;
            gameState.quests.mission_005 = 'active';
            startMissionFromData(mission005);
            completeObjective('recoverAstigmatismPieces');
            addInventoryItem('suctionPistol');
            addInventoryItem('astigmatismPiece1');
            addInventoryItem('astigmatismPiece2');
            addInventoryItem('astigmatismPiece3');
            const tPos = resolveTeleronPosition();
            teleportPlayer(tPos.x + 2.2, 0, tPos.z - 2.0);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            syncDogMission5VisibilityAndPhase({ resetPosition: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm5_doc_repaired',
        name: 'Misión 5 (Paso 4): Documento reparado para Telerín',
        description: 'Telerón ha restaurado «Esquema de ojo astigmático». Te sitúa frente a Telerín para entregarlo al tablón.',
        apply() {
            applyM1ToM4CompletedBase();
            gameState.flags.telerinSentToMontyForM5 = true;
            gameState.flags.talkedToMontyForM5 = true;
            gameState.flags.m05WetGrassFailed = true;
            gameState.flags.m05PiecesRecovered = 3;
            gameState.flags.m05DocRepaired = true;
            gameState.quests.mission_005 = 'active';
            startMissionFromData(mission005);
            completeObjective('recoverAstigmatismPieces');
            completeObjective('repairDocWithTeleron');
            addInventoryItem('suctionPistol');
            addInventoryItem('astigmatismEyeSchemeDoc');
            const tPos = resolveTelerinPosition();
            teleportPlayer(tPos.x + 1.8, 0, tPos.z + 1.8);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            syncDogMission5VisibilityAndPhase({ resetPosition: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    },
    {
        id: 'm5_completed',
        name: 'Misión 5 (Finalizada): 5 documentos en Tablón',
        description: 'Misión 5 completada. «Esquema de ojo astigmático» archivado y colocado en el tablón de anuncios.',
        apply() {
            applyM1ToM4CompletedBase();
            gameState.flags.telerinSentToMontyForM5 = true;
            gameState.flags.talkedToMontyForM5 = true;
            gameState.flags.m05WetGrassFailed = true;
            gameState.flags.m05PiecesRecovered = 3;
            gameState.flags.m05DocRepaired = true;
            gameState.flags.m05DocDeliveredToTelerin = true;
            gameState.quests.mission_005 = 'completed';
            startMissionFromData(mission005);
            completeObjective('recoverAstigmatismPieces');
            completeObjective('repairDocWithTeleron');
            completeObjective('deliverAstigmatismDocToTelerin');
            completeActiveMission();
            addInventoryItem('suctionPistol');
            archiveItem('astigmatismEyeSchemeDoc');
            const bPos = resolveNoticeBoardFrontTeleport();
            teleportPlayer(bPos.x, 0, bPos.z);
            syncMuebleDrawerTransform({ syncState: true });
            syncColorChestVisualState();
            syncWoodenCrateVisualState();
            syncDogMission5VisibilityAndPhase({ resetPosition: true });
            rebuildSpatialGrid(collidables);
            updateDiaryContent();
            saveGame();
        }
    }
];

function applyM1ToM4CompletedBase() {
    applyM1M2AndM3CompletedBase();
    gameState.flags.talkedToTeleronAfterTelerin = true;
    gameState.flags.talkedToTeleronForM4 = true;
    gameState.flags.openedHerbsCrate = true;
    gameState.flags.teleronTreatingDocs = false;
    gameState.flags.teleronReturnedTreatedDocs = true;
    gameState.flags.pendingReturnDocsToTelerin = false;
    gameState.flags.deliveredWoolToTeleron = true;
    gameState.flags.deliveredTreatedDocsToTelerin = true;
    gameState.flags.telerinBoardUnlocked = true;
    gameState.quests.mission_004 = 'completed';
    archiveItem('visualHygieneDoc');
    archiveItem('timeControlDoc');
    archiveItem('humanEyeSchemeDoc');
    archiveItem('hyperopiaEyeSchemeDoc');
    removeInventoryItem('visualHygieneDoc');
    removeInventoryItem('timeControlDoc');
    removeInventoryItem('humanEyeSchemeDoc');
    removeInventoryItem('hyperopiaEyeSchemeDoc');
    addInventoryItem('shearingShears');
}

function applyM1M2AndM3CompletedBase() {
    applyM1AndM2CompletedBase();
    gameState.flags.talkedToTelerinForM3 = true;
    gameState.flags.openedColorChest = true;
    gameState.flags.deliveredTelerinChestDoc = true;
    gameState.flags.telerinSentToTeleron = true;
    gameState.quests.mission_003 = 'completed';
    addInventoryItem('humanEyeSchemeDoc');
}

function resolveTeleronPosition() {
    const live = getTeleronNPC();
    if (live && live.position) {
        return { x: live.position.x, z: live.position.z };
    }
    return { x: -209.34, z: -70.1 };
}

function applyM1AndM2CompletedBase() {
    resetBaseStateForPreset();
    gameState.flags.metPanda = true;
    gameState.flags.metMonty = true;
    gameState.flags.hasFurnitureKey = true;
    gameState.flags.openedMueble = true;
    gameState.flags.drawerOpened = true;
    gameState.flags.deliveredBox = true;
    gameState.flags.receivedAspirantCard = true;
    gameState.flags.altoScannedCard = true;
    gameState.flags.collectedMicrochips = MICROCHIP_SPAWN_POINTS.map(p => p.id);
    gameState.flags.deliveredMicrochips = true;
    gameState.quests.mission_001 = 'completed';
    gameState.quests.mission_002 = 'completed';
    addInventoryItem('aspirantCard');
    archiveItem('aspirantCard');
    addInventoryItem('metalDetector');
    addInventoryItem('visualHygieneDoc');
    addInventoryItem('timeControlDoc');
    syncMicrochipsFromGameState();
    unlockBatterySystem(true);
}

function resolveTelerinPosition() {
    const live = getTelerinNPC();
    if (live && live.position) {
        return { x: live.position.x, z: live.position.z };
    }
    return getEntityTransform('npcs', 'Telerín', { x: -4, z: 2 });
}

function resolveChestFrontTeleport() {
    const entries = getActiveWorldMeshes();
    const chest = entries.find((e) => {
        const id = e?.id || '';
        const sourceId = e?.data?.sourceId || '';
        const name = (e?.data?.name || '').toLowerCase();
        return (
            id === 'world_obj_1796279290682_1m7dj' ||
            sourceId === 'item_1795556107677' ||
            name.includes('baul') ||
            name.includes('baúl')
        );
    });
    const cx = chest?.mesh?.position?.x ?? -133.96;
    const cz = chest?.mesh?.position?.z ?? -222.27;
    const rotY = chest?.mesh?.rotation?.y ?? 1.3962634;
    // Situar al jugador 2.1m delante del frente (+Z local) del baúl
    return {
        x: cx + Math.sin(rotY) * 2.1,
        z: cz + Math.cos(rotY) * 2.1
    };
}

function resolveNoticeBoardFrontTeleport() {
    const entries = getActiveWorldMeshes();
    const board = entries.find((e) => {
        const id = e?.id || '';
        const sourceId = e?.data?.sourceId || '';
        const name = (e?.data?.name || '').toLowerCase();
        return (
            id === 'world_obj_1796279434211_n7don' ||
            sourceId === 'item_1796107943785' ||
            name.includes('tablon') ||
            name.includes('tablón')
        );
    });
    const bx = board?.mesh?.position?.x ?? -142.15;
    const bz = board?.mesh?.position?.z ?? -203.45;
    const rotY = board?.mesh?.rotation?.y ?? 1.8325957;
    return {
        x: bx + Math.sin(rotY) * 2.1,
        z: bz + Math.cos(rotY) * 2.1
    };
}

function clearInventoryAll() {
    const items = getInventoryItems();
    items.forEach(it => {
        removeInventoryItem(it.id);
    });
}

function teleportPlayer(x, y, z) {
    const groundY = getHeightAt(x, z);
    const targetY = (typeof y === 'number' && y !== 0) ? y : groundY;
    gameState.player.x = x;
    gameState.player.y = targetY + (runtimeState.playerHeightOffset || 0);
    gameState.player.z = z;
    if (runtimeState.player) {
        runtimeState.player.position.set(x, targetY + (runtimeState.playerHeightOffset || 0), z);
    }
}

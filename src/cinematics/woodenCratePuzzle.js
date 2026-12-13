import * as THREE from 'three';
import { loadCustomGlbAsset } from '../systems/customGlbLoader.js';
import { camera } from '../core/camera.js';
import { scene } from '../core/scene.js';
import { runtimeState } from '../state/runtimeState.js';
import { gameState } from '../state/gameState.js';
import { getHeightAt, LAKE_WATER_Y } from '../terrain/terrainHeight.js';
import { getBridgeHeight } from '../environment/bridgeSystem.js';
import { getWaterSurfaceLevel } from '../terrain/riverPath.js';
import { lockInput, unlockInput } from '../systems/inputLockSystem.js';
import {
    setCameraCinematicOverride,
    clearCameraCinematicOverride,
    snapCameraOrbitTo
} from '../player/playerCamera.js';
import { setPlayerAnimationOverride } from '../player/playerAnimation.js';
import { getActiveWorldMeshes, deepDisposeObject } from '../systems/worldObjectsManager.js';
import { addInventoryItem, getInventoryItemCount } from '../ui/registry/modules/inventoryModuleV2.js';
import { completeObjective } from '../systems/missionManager.js';
import { updateDiaryContent } from '../ui/registry/modules/diaryModule.js';
import { isMobileDevice } from '../utils/deviceDetection.js';
import { hideMobileInteractionButton } from '../mobile/mobileInteractionButton.js';
import { triggerRegistryIntakeEffect } from '../ui/registry/registryUI.js';
import { resolveVersionedAssetUrl } from '../systems/repoAssetResolver.js';
import { saveGame } from '../systems/saveSystem.js';

let cratePuzzleActive = false;
let audioCtx = null;

// Recorte vertical 2:3 centrado en el logotipo Monteserín (PNG 225x225 -> 116x174 -> 6 piezas cuadradas de 58x58)
const LOGO_CROP = { x: 57, y: 25, width: 116, height: 174 };
const ROWS = 3;
const COLS = 2;
const SOLVED_STATE = [0, 1, 2, 3, 4, 5]; // 5 = hueco vacío (inferior derecha)
const EMPTY_VAL = 5;
// Disposición anterior (7 movimientos óptimos, guardada por si se desea revertir): [2, 0, 4, 5, 3, 1]
// Posición inicial fija y resoluble (12 movimientos óptimos - nivel medio, ninguna pieza empieza en su sitio)
const INITIAL_BOARD = [4, 5, 0, 2, 3, 1];

function getAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            audioCtx = new AudioContextClass();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playTileSlideSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.07);
    } catch (_) {}
}

function playCrateUnlockSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(1250, now);
        clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.065);
        clickGain.gain.setValueAtTime(0.2, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        clickOsc.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(now);
        clickOsc.stop(now + 0.08);

        [440, 554.37, 659.25, 880].forEach((freq, idx) => {
            const start = now + 0.14 + idx * 0.085;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === 3 ? 0.85 : 0.4));
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.9);
        });
    } catch (_) {}
}

function playHerbsCollectedFanfareSFX() {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
            const start = now + idx * 0.075;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.19, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === 3 ? 0.9 : 0.34));
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.95);
        });
    } catch (_) {}
}

function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getWalkableSurfaceY(wx, wz) {
    const gh = getHeightAt(wx, wz);
    const bh = getBridgeHeight(wx, wz, gh);
    return bh !== null ? Math.max(gh, bh) : gh;
}

function clampCamHeightAboveGroundAndWater(pos, extraGroundMargin = 0.65) {
    const groundH = getWalkableSurfaceY(pos.x, pos.z);
    const waterH = getWaterSurfaceLevel(pos.x, pos.z);
    const minY = Math.max(groundH + extraGroundMargin, (waterH !== null ? waterH : LAKE_WATER_Y) + 0.6);
    if (pos.y < minY) {
        pos.y = minY;
    }
    return pos;
}

function getRegistryButtonWorldPos(cam) {
    const btn = document.getElementById('registryButton');
    let screenX = 0;
    let screenY = -0.84;
    if (btn) {
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height * 0.45;
            screenX = (cx / window.innerWidth) * 2 - 1;
            screenY = -(cy / window.innerHeight) * 2 + 1;
        }
    }
    const ndcVec = new THREE.Vector3(screenX, screenY, 0.5);
    ndcVec.unproject(cam);
    const dir = ndcVec.sub(cam.position).normalize();
    return cam.position.clone().addScaledVector(dir, 0.72);
}

export function isWoodenCrateEntry(entry) {
    const id = entry?.id || '';
    const sourceId = entry?.data?.sourceId || '';
    const name = (entry?.data?.name || '').toLowerCase();
    return (
        id === 'world_obj_1796729388799_h6kdv' ||
        sourceId === 'server_Caja_Madera_Animada.glb' ||
        name.includes('caja madera')
    );
}

function resolveWoodenCrateMesh(preferredEntry = null) {
    if (preferredEntry?.mesh && preferredEntry.mesh.parent) {
        return preferredEntry.mesh;
    }
    const entries = getActiveWorldMeshes();
    for (let i = 0; i < entries.length; i++) {
        if (isWoodenCrateEntry(entries[i]) && entries[i]?.mesh) {
            return entries[i].mesh;
        }
    }
    return null;
}

export function isWoodenCratePuzzleActive() {
    return cratePuzzleActive;
}

export function syncWoodenCrateVisualState(targetMesh = null) {
    const isOpened = Boolean(gameState.flags?.openedHerbsCrate);
    const meshes = targetMesh
        ? [targetMesh]
        : getActiveWorldMeshes().filter(isWoodenCrateEntry).map((e) => e.mesh).filter(Boolean);

    meshes.forEach((mesh) => {
        const lidPivot = mesh.getObjectByName('boxLidPivot');
        if (lidPivot) {
            lidPivot.rotation.x = isOpened ? -1.75 : 0;
        }
    });
}

function createInitialBoard() {
    return [...INITIAL_BOARD];
}

function isBoardSolved(board) {
    for (let i = 0; i < SOLVED_STATE.length; i++) {
        if (board[i] !== SOLVED_STATE[i]) return false;
    }
    return true;
}

function areAdjacent(idxA, idxB) {
    const rA = Math.floor(idxA / COLS);
    const cA = idxA % COLS;
    const rB = Math.floor(idxB / COLS);
    const cB = idxB % COLS;
    return Math.abs(rA - rB) + Math.abs(cA - cB) === 1;
}

/**
 * Recorta exactamente la región vertical 2:3 (57, 25, 116, 174) de la imagen limpia del logo
 * en 6 piezas cuadradas 1:1 (3 filas × 2 columnas) + miniatura 2:3 de referencia sin deformación.
 */
function buildCroppedLogoSlices() {
    const cleanUrl = resolveVersionedAssetUrl('assets/ui/monteserin_academy_logo_clean.png')
        || './assets/ui/monteserin_academy_logo_clean.png';
    const fallbackUrl = resolveVersionedAssetUrl('assets/ui/monteserin_official_logo.png')
        || './assets/ui/monteserin_official_logo.png';

    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        let triedFallback = false;

        img.onload = () => {
            try {
                const natW = img.naturalWidth || 225;
                const natH = img.naturalHeight || 225;
                const scaleX = natW / 225;
                const scaleY = natH / 225;

                const sx = Math.round(LOGO_CROP.x * scaleX);
                const sy = Math.round(LOGO_CROP.y * scaleY);
                const sWidth = Math.round(LOGO_CROP.width * scaleX);
                const sHeight = Math.round(LOGO_CROP.height * scaleY);

                // Miniatura completa 2:3 para la vista de referencia estática
                const fullCanvas = document.createElement('canvas');
                fullCanvas.width = 160;
                fullCanvas.height = 240;
                const fCtx = fullCanvas.getContext('2d');
                fCtx.fillStyle = '#f6f2e9';
                fCtx.fillRect(0, 0, 160, 240);
                fCtx.drawImage(img, sx, sy, sWidth, sHeight, 6, 6, 148, 222);
                const referenceDataUrl = fullCanvas.toDataURL('image/png');

                // 6 piezas cuadradas 1:1 (3 filas × 2 columnas)
                const tiles = [];
                const cellW = sWidth / COLS;
                const cellH = sHeight / ROWS;
                const tilePx = 144;
                for (let row = 0; row < ROWS; row++) {
                    for (let col = 0; col < COLS; col++) {
                        const c = document.createElement('canvas');
                        c.width = tilePx;
                        c.height = tilePx;
                        const ctx = c.getContext('2d');
                        ctx.fillStyle = '#f6f2e9';
                        ctx.fillRect(0, 0, tilePx, tilePx);
                        ctx.drawImage(
                            img,
                            sx + col * cellW,
                            sy + row * cellH,
                            cellW,
                            cellH,
                            0,
                            0,
                            tilePx,
                            tilePx
                        );
                        tiles.push(c.toDataURL('image/png'));
                    }
                }

                resolve({ referenceDataUrl, tileUrls: tiles });
            } catch (err) {
                console.warn('[WoodenCratePuzzle] Error recortando logo en canvas:', err);
                resolve({ referenceDataUrl: cleanUrl, tileUrls: null });
            }
        };

        img.onerror = () => {
            if (!triedFallback) {
                triedFallback = true;
                img.src = fallbackUrl;
                return;
            }
            resolve({ referenceDataUrl: fallbackUrl, tileUrls: null });
        };

        img.src = cleanUrl;
    });
}

function showCrateRewardOverlay(onAccept) {
    const existing = document.getElementById('woodenCrateRewardOverlay');
    if (existing) existing.remove();

    const thumbSrc = resolveVersionedAssetUrl('assets/registry/inventory/aromaticHerbs.svg')
        || './assets/registry/inventory/aromaticHerbs.svg';

    const overlay = document.createElement('div');
    overlay.id = 'woodenCrateRewardOverlay';
    overlay.innerHTML = `
        <style>
            #woodenCrateRewardOverlay {
                position: fixed;
                inset: 0;
                z-index: 99995;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 12px;
                background: radial-gradient(circle at 50% 42%, rgba(28, 36, 18, 0.42), rgba(5, 8, 4, 0.8));
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                user-select: none;
                -webkit-user-select: none;
                animation: wcRewardIn 0.25s ease-out forwards;
            }
            @keyframes wcRewardIn {
                from { opacity: 0; transform: scale(0.95); }
                to { opacity: 1; transform: scale(1); }
            }
            .wcRewardCard {
                width: min(440px, 92vw);
                max-height: 92dvh;
                padding: 16px 18px;
                border-radius: 16px;
                background: linear-gradient(155deg, rgba(16, 32, 20, 0.97) 0%, rgba(10, 18, 12, 0.99) 100%);
                border: 2px solid #84cc16;
                box-shadow: 0 22px 54px rgba(0, 0, 0, 0.86), 0 0 26px rgba(132, 204, 22, 0.28);
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 10px;
                text-align: center;
                color: #ecfccb;
            }
            .wcRewardIconWrap {
                width: clamp(64px, 16dvh, 88px);
                height: clamp(64px, 16dvh, 88px);
                border-radius: 14px;
                background: rgba(255, 255, 255, 0.08);
                border: 1px solid rgba(163, 230, 53, 0.45);
                padding: 8px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .wcRewardIconWrap img {
                width: 100%;
                height: 100%;
                object-fit: contain;
            }
            .wcRewardBadge {
                font-size: 0.7rem;
                font-weight: 800;
                letter-spacing: 0.14em;
                text-transform: uppercase;
                color: #bef264;
            }
            .wcRewardTitle {
                margin: 0;
                font-size: clamp(1rem, 2.8dvh, 1.2rem);
                font-weight: 800;
                color: #ffffff;
            }
            .wcRewardText {
                margin: 0;
                font-size: clamp(0.8rem, 2.1dvh, 0.9rem);
                line-height: 1.4;
                color: #d9f99d;
            }
            .wcRewardBtn {
                margin-top: 4px;
                padding: 10px 26px;
                border-radius: 11px;
                border: 1.5px solid #bef264;
                background: linear-gradient(180deg, #65a30d 0%, #3f6212 100%);
                color: #ffffff;
                font-weight: 800;
                font-size: 0.92rem;
                cursor: pointer;
                box-shadow: 0 6px 16px rgba(63, 98, 18, 0.5);
                transition: transform 0.12s ease, filter 0.12s ease;
            }
            .wcRewardBtn:hover {
                filter: brightness(1.1);
                transform: translateY(-1px);
            }
        </style>
        <div class="wcRewardCard">
            <div class="wcRewardBadge">Cerradura Desbloqueada</div>
            <div class="wcRewardIconWrap">
                <img src="${thumbSrc}" alt="Manojos de hierba aromática" draggable="false" />
            </div>
            <h3 class="wcRewardTitle">10 Manojos de hierba aromática</h3>
            <p class="wcRewardText">
                Has resuelto el emblema de Monteserín y abierto la caja de Telerón. Lleva estas hierbas a la pradera para atraer a las ovejas.
            </p>
            <button type="button" class="wcRewardBtn" id="wcRewardAcceptBtn">Recoger hierbas</button>
        </div>
    `;

    document.body.appendChild(overlay);
    playHerbsCollectedFanfareSFX();

    const acceptBtn = overlay.querySelector('#wcRewardAcceptBtn');
    let accepted = false;
    const handleAccept = () => {
        if (accepted) return;
        accepted = true;
        overlay.remove();
        if (typeof onAccept === 'function') onAccept();
    };
    acceptBtn?.addEventListener('click', handleAccept);
}

async function openSlidingLogoModal({ onCancel, onSolved }) {
    const existing = document.getElementById('woodenCratePuzzleOverlay');
    if (existing) existing.remove();

    const woodTexSrc = resolveVersionedAssetUrl('assets/textures/wood_grain.jpg') || './assets/textures/wood_grain.jpg';
    const { referenceDataUrl, tileUrls } = await buildCroppedLogoSlices();

    if (!cratePuzzleActive) return;

    let board = createInitialBoard();
    let solved = false;
    let isClosing = false;
    let activeDrag = null;
    let isAnimatingSlide = false;

    const overlay = document.createElement('div');
    overlay.id = 'woodenCratePuzzleOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'wcPuzzleTitle');

    overlay.innerHTML = `
        <style>
            #woodenCratePuzzleOverlay {
                position: fixed;
                inset: 0;
                z-index: 99990;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 8px 12px;
                background: rgba(5, 3, 1, 0.74);
                font-family: Georgia, "Times New Roman", serif;
                user-select: none;
                -webkit-user-select: none;
                touch-action: manipulation;
                animation: wcFadeIn 0.22s ease-out forwards;
            }
            @keyframes wcFadeIn {
                from { opacity: 0; transform: translateY(6px); }
                to { opacity: 1; transform: translateY(0); }
            }
            .wcOuterFrame {
                position: relative;
                width: min(460px, 96vw);
                max-height: 94dvh;
                padding: 8px;
                border-radius: 12px;
                background-color: #211207;
                background-image:
                    linear-gradient(150deg, rgba(58, 33, 15, 0.65) 0%, rgba(16, 8, 3, 0.9) 100%),
                    url("${woodTexSrc}");
                background-size: cover;
                background-position: center;
                border: 2px solid #120903;
                box-shadow:
                    0 24px 60px rgba(0, 0, 0, 0.9),
                    inset 0 2px 3px rgba(138, 92, 52, 0.24),
                    inset 0 -3px 6px rgba(0, 0, 0, 0.88);
                overflow: hidden;
            }
            .wcInnerPanel {
                position: relative;
                border-radius: 7px;
                padding: 10px 14px 12px;
                color: #dfcba8;
                background-color: #26150a;
                background-image:
                    radial-gradient(ellipse at 50% 42%, rgba(44, 25, 12, 0.64) 0%, rgba(18, 9, 4, 0.88) 100%),
                    url("${woodTexSrc}");
                background-size: cover;
                background-position: center;
                border: 2px solid #160b04;
                box-shadow:
                    inset 0 0 0 1px rgba(108, 69, 36, 0.24),
                    inset 0 6px 24px rgba(0, 0, 0, 0.82);
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .wcHeader {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding-bottom: 6px;
                border-bottom: 1.5px solid rgba(12, 6, 2, 0.72);
                box-shadow: 0 1px 0 rgba(138, 94, 52, 0.16);
            }
            .wcTitle {
                margin: 0;
                font-size: clamp(0.92rem, 2.7dvh, 1.1rem);
                font-weight: 700;
                color: #e4cca4;
                text-shadow: 0 2px 3px rgba(0, 0, 0, 0.9);
            }
            .wcHeaderSubtitle {
                margin: 2px 0 0 0;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: clamp(0.68rem, 1.9dvh, 0.78rem);
                color: #c2a882;
            }
            .wcCloseBtn {
                width: 30px;
                height: 30px;
                flex-shrink: 0;
                border-radius: 6px;
                border: 1.5px solid #160c05;
                background: linear-gradient(175deg, #432b18 0%, #24150b 100%);
                color: #d6bc93;
                font-family: Georgia, serif;
                font-size: 1rem;
                font-weight: 700;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .wcCloseBtn:hover {
                filter: brightness(1.18);
            }

            .wcMainRow {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: clamp(10px, 3vw, 22px);
            }

            /* Tablero vertical 3×2 (relación 2:3) con fichas cuadradas 1:1 y arrastre directo */
            .wcBoardFrame {
                padding: 6px;
                border-radius: 8px;
                background: #140b05;
                border: 1.5px solid #3c2614;
                box-shadow: inset 0 4px 12px rgba(0, 0, 0, 0.85), 0 4px 14px rgba(0, 0, 0, 0.6);
                flex-shrink: 0;
            }
            .wcGrid {
                position: relative;
                height: min(64dvh, 276px);
                width: auto;
                max-width: 42vw;
                aspect-ratio: 2 / 3;
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                grid-template-rows: repeat(3, 1fr);
                gap: 4px;
                background: #0d0703;
                padding: 4px;
                border-radius: 4px;
                touch-action: none;
                transition: gap 0.28s ease;
            }
            .wcGrid.solved {
                gap: 0;
                box-shadow: 0 0 18px rgba(132, 204, 22, 0.65);
            }
            .wcTile {
                position: relative;
                z-index: 2;
                width: 100%;
                height: 100%;
                border: 1px solid rgba(186, 152, 108, 0.35);
                border-radius: 3px;
                padding: 0;
                margin: 0;
                overflow: hidden;
                background-color: #f6f2e9;
                background-repeat: no-repeat;
                touch-action: none;
                will-change: transform;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .wcTile.movable {
                cursor: grab;
                border-color: rgba(212, 175, 55, 0.65);
            }
            .wcTile.movable:hover {
                filter: brightness(1.05);
                border-color: #d4af37;
            }
            .wcTile.dragging {
                cursor: grabbing;
                z-index: 4;
                border-color: #facc15;
                box-shadow: 0 8px 18px rgba(0, 0, 0, 0.6);
            }
            .wcTile.locked {
                cursor: default;
            }
            .wcTileImg {
                width: 100%;
                height: 100%;
                display: block;
                object-fit: cover;
                pointer-events: none;
            }
            .wcEmpty {
                position: relative;
                z-index: 1;
                width: 100%;
                height: 100%;
                border-radius: 3px;
                background: radial-gradient(circle at 50% 50%, #1c1008 0%, #090502 100%);
                box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.9);
                transition: box-shadow 0.14s ease, outline-color 0.14s ease;
            }
            .wcEmpty.dragTarget {
                box-shadow: inset 0 0 12px rgba(250, 204, 21, 0.28);
                outline: 1.5px dashed rgba(250, 204, 21, 0.55);
                outline-offset: -2px;
            }
            .wcGrid.solved .wcTile {
                border-color: transparent;
                border-radius: 0;
            }

            /* Columna derecha: miniatura 2:3 de referencia + estado + botón */
            .wcSideColumn {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 8px;
                min-width: 112px;
                max-width: 170px;
            }
            .wcRefBox {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 4px;
                padding: 6px 8px;
                border-radius: 8px;
                background: rgba(15, 8, 4, 0.78);
                border: 1px solid rgba(128, 86, 48, 0.38);
            }
            .wcRefLabel {
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 0.68rem;
                font-weight: 700;
                letter-spacing: 0.06em;
                text-transform: uppercase;
                color: #c2a882;
            }
            .wcRefImgWrap {
                height: min(28dvh, 120px);
                width: auto;
                max-width: 24vw;
                aspect-ratio: 2 / 3;
                border-radius: 5px;
                overflow: hidden;
                border: 1.5px solid #4c331c;
                background: #f6f2e9;
            }
            .wcRefImgWrap img {
                width: 100%;
                height: 100%;
                display: block;
                object-fit: cover;
                pointer-events: none;
            }
            .wcStatus {
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: clamp(0.68rem, 1.9dvh, 0.78rem);
                color: #d6bc93;
                text-align: center;
                line-height: 1.25;
                min-height: 2.2em;
            }
            .wcStatus.ok {
                color: #bef264;
                font-weight: 700;
            }
            .wcBtnsRow {
                display: flex;
                gap: 8px;
                width: 100%;
                justify-content: center;
            }
            .wcActionBtn {
                padding: 7px 14px;
                border-radius: 6px;
                border: 1.5px solid #5c3d22;
                background: linear-gradient(180deg, #4b311c 0%, #2a190c 100%);
                color: #f3e2c4;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: clamp(0.72rem, 2dvh, 0.8rem);
                font-weight: 700;
                cursor: pointer;
                box-shadow: 0 3px 8px rgba(0, 0, 0, 0.55);
                transition: filter 0.14s ease, transform 0.1s ease;
            }
            .wcActionBtn:hover {
                filter: brightness(1.15);
            }
            .wcActionBtn:active {
                transform: scale(0.97);
            }

            @media (max-height: 430px) {
                .wcOuterFrame { padding: 6px; width: min(430px, 96vw); }
                .wcInnerPanel { padding: 7px 12px 9px; gap: 5px; }
                .wcHeader { padding-bottom: 4px; }
                .wcGrid { height: min(64dvh, 234px); max-width: 38vw; }
                .wcRefImgWrap { height: min(28dvh, 96px); }
                .wcSideColumn { gap: 5px; }
            }
        </style>
        <div class="wcOuterFrame">
            <div class="wcInnerPanel">
                <div class="wcHeader">
                    <div>
                        <h3 class="wcTitle" id="wcPuzzleTitle">Cerradura de Monteserín</h3>
                        <p class="wcHeaderSubtitle">Arrastra cada pieza con el dedo hacia el hueco hasta formar el emblema.</p>
                    </div>
                    <button type="button" class="wcCloseBtn" id="wcCloseBtn" aria-label="Cerrar">&times;</button>
                </div>
                <div class="wcMainRow">
                    <div class="wcBoardFrame">
                        <div class="wcGrid" id="wcPuzzleGrid"></div>
                    </div>
                    <div class="wcSideColumn">
                        <div class="wcRefBox">
                            <span class="wcRefLabel">Emblema</span>
                            <div class="wcRefImgWrap">
                                <img src="${referenceDataUrl}" alt="Emblema de Monteserín" draggable="false" />
                            </div>
                        </div>
                        <div class="wcStatus" id="wcStatusText">Arrastra una pieza contigua al hueco.</div>
                        <div class="wcBtnsRow">
                            <button type="button" class="wcActionBtn" id="wcShuffleBtn">Reiniciar</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const gridEl = overlay.querySelector('#wcPuzzleGrid');
    const statusEl = overlay.querySelector('#wcStatusText');
    const closeBtn = overlay.querySelector('#wcCloseBtn');
    const shuffleBtn = overlay.querySelector('#wcShuffleBtn');

    function cleanupListeners() {
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('pointermove', onWindowPointerMove);
        window.removeEventListener('pointerup', onWindowPointerUp);
        window.removeEventListener('pointercancel', onWindowPointerCancel);
    }

    function commitTileSlide(tileIdx) {
        if (solved || isClosing) return;
        const emptyIdx = board.indexOf(EMPTY_VAL);
        if (!areAdjacent(tileIdx, emptyIdx)) {
            isAnimatingSlide = false;
            renderGrid();
            return;
        }

        board[emptyIdx] = board[tileIdx];
        board[tileIdx] = EMPTY_VAL;
        isAnimatingSlide = false;
        playTileSlideSFX();

        if (isBoardSolved(board)) {
            solved = true;
            if (statusEl) {
                statusEl.textContent = '¡Cerradura abierta!';
                statusEl.classList.add('ok');
            }
            renderGrid();
            playCrateUnlockSFX();

            setTimeout(() => {
                if (isClosing) return;
                isClosing = true;
                cleanupListeners();
                overlay.remove();
                if (typeof onSolved === 'function') onSolved();
            }, 680);
            return;
        }

        renderGrid();
    }

    function onWindowPointerMove(e) {
        if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
        const dx = e.clientX - activeDrag.startX;
        const dy = e.clientY - activeDrag.startY;
        const proj = dx * activeDrag.ux + dy * activeDrag.uy;
        const progress = Math.max(0, Math.min(1, proj / activeDrag.laneLen));
        activeDrag.progress = progress;
        activeDrag.tileEl.style.transform = `translate3d(${(activeDrag.laneDx * progress).toFixed(2)}px, ${(activeDrag.laneDy * progress).toFixed(2)}px, 0)`;
    }

    function finishActiveDrag(e, isCancel) {
        if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
        const drag = activeDrag;
        activeDrag = null;

        try {
            if (drag.tileEl.hasPointerCapture?.(drag.pointerId)) {
                drag.tileEl.releasePointerCapture(drag.pointerId);
            }
        } catch (_) {}

        drag.tileEl.classList.remove('dragging');
        drag.emptyEl?.classList.remove('dragTarget');

        const elapsedMs = performance.now() - drag.startTime;
        const shouldCommit = !isCancel && !solved && !isClosing && (
            drag.progress >= 0.36 ||
            (drag.progress >= 0.14 && elapsedMs < 220)
        );

        if (shouldCommit) {
            isAnimatingSlide = true;
            drag.tileEl.style.transition = 'transform 0.09s ease-out';
            drag.tileEl.style.transform = `translate3d(${drag.laneDx.toFixed(2)}px, ${drag.laneDy.toFixed(2)}px, 0)`;
            setTimeout(() => {
                if (isClosing || solved) {
                    isAnimatingSlide = false;
                    return;
                }
                commitTileSlide(drag.tileIdx);
            }, 90);
        } else {
            drag.tileEl.style.transition = 'transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1)';
            drag.tileEl.style.transform = 'translate3d(0, 0, 0)';
        }
    }

    function onWindowPointerUp(e) {
        finishActiveDrag(e, false);
    }

    function onWindowPointerCancel(e) {
        finishActiveDrag(e, true);
    }

    function renderGrid() {
        if (!gridEl) return;
        gridEl.innerHTML = '';
        gridEl.classList.toggle('solved', solved);

        const emptyIdx = board.indexOf(EMPTY_VAL);
        let emptySlotEl = null;

        board.forEach((tileVal, idx) => {
            if (tileVal === EMPTY_VAL && !solved) {
                const emptySlot = document.createElement('div');
                emptySlot.className = 'wcEmpty';
                emptySlotEl = emptySlot;
                gridEl.appendChild(emptySlot);
                return;
            }

            const tileEl = document.createElement('div');
            tileEl.setAttribute('role', 'button');
            tileEl.setAttribute('aria-label', `Pieza ${tileVal + 1}`);
            const movable = !solved && areAdjacent(idx, emptyIdx);
            tileEl.className = `wcTile ${movable ? 'movable' : 'locked'}`;
            tileEl.tabIndex = movable ? 0 : -1;

            if (tileUrls && tileUrls[tileVal]) {
                const img = document.createElement('img');
                img.className = 'wcTileImg';
                img.src = tileUrls[tileVal];
                img.alt = '';
                img.draggable = false;
                tileEl.appendChild(img);
            } else {
                const row = Math.floor(tileVal / COLS);
                const col = tileVal % COLS;
                tileEl.style.backgroundImage = `url("${referenceDataUrl}")`;
                tileEl.style.backgroundSize = '200% 300%';
                tileEl.style.backgroundPosition = `${col * 100}% ${row * 50}%`;
            }

            if (movable) {
                tileEl.addEventListener('pointerdown', (e) => {
                    if (solved || isClosing || activeDrag || isAnimatingSlide) return;
                    if (e.pointerType === 'mouse' && e.button !== 0) return;

                    const currentEmptyEl = emptySlotEl || gridEl.querySelector('.wcEmpty');
                    if (!currentEmptyEl) return;

                    const tileRect = tileEl.getBoundingClientRect();
                    const emptyRect = currentEmptyEl.getBoundingClientRect();
                    const laneDx = emptyRect.left - tileRect.left;
                    const laneDy = emptyRect.top - tileRect.top;
                    const laneLen = Math.hypot(laneDx, laneDy);
                    if (laneLen < 4) return;

                    e.preventDefault();
                    tileEl.style.transition = 'none';
                    tileEl.classList.add('dragging');
                    currentEmptyEl.classList.add('dragTarget');
                    try {
                        tileEl.setPointerCapture?.(e.pointerId);
                    } catch (_) {}

                    activeDrag = {
                        pointerId: e.pointerId,
                        tileIdx: idx,
                        tileEl,
                        emptyEl: currentEmptyEl,
                        startX: e.clientX,
                        startY: e.clientY,
                        startTime: performance.now(),
                        laneDx,
                        laneDy,
                        laneLen,
                        ux: laneDx / laneLen,
                        uy: laneDy / laneLen,
                        progress: 0
                    };
                });
            }
            gridEl.appendChild(tileEl);
        });
    }

    function handleClose() {
        if (solved || isClosing) return;
        isClosing = true;
        activeDrag = null;
        isAnimatingSlide = false;
        cleanupListeners();
        overlay.remove();
        if (typeof onCancel === 'function') onCancel();
    }

    shuffleBtn?.addEventListener('click', () => {
        if (solved || isClosing || activeDrag || isAnimatingSlide) return;
        board = createInitialBoard();
        playTileSlideSFX();
        if (statusEl) {
            statusEl.textContent = 'Posición inicial restaurada.';
            statusEl.classList.remove('ok');
        }
        renderGrid();
    });

    closeBtn?.addEventListener('click', handleClose);

    const onKey = (e) => {
        if (e.key === 'Escape') {
            handleClose();
        }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerCancel);

    renderGrid();
}

function loadHerbClusterPreview(crateWorldPos, crateScaleY) {
    return loadCustomGlbAsset('assets/models/custom/Manojo_Hierbas.glb')
        .then((gltf) => {
            const group = new THREE.Group();
            const model = gltf.scene || gltf.scenes[0];
            if (!model) return null;
            model.scale.setScalar(1.35);
            group.add(model);
            group.position.set(crateWorldPos.x, crateWorldPos.y + 0.24 * crateScaleY, crateWorldPos.z);
            group.visible = false;
            scene.add(group);
            return group;
        })
        .catch(() => null);
}

export function startWoodenCratePuzzle(crateEntry = null) {
    if (cratePuzzleActive) return;

    const crateMesh = resolveWoodenCrateMesh(crateEntry);
    const player = runtimeState.player;
    if (!crateMesh || !player) return;

    cratePuzzleActive = true;
    lockInput('woodenCratePuzzle');
    hideMobileInteractionButton();
    const joystickElem = document.getElementById('mobileJoystick');
    if (joystickElem) joystickElem.style.display = 'none';

    player.visible = true;

    crateMesh.updateMatrixWorld(true);
    const crateWorldPos = new THREE.Vector3();
    const crateQuat = new THREE.Quaternion();
    const crateScale = new THREE.Vector3(1, 1, 1);
    crateMesh.getWorldPosition(crateWorldPos);
    crateMesh.getWorldQuaternion(crateQuat);
    crateMesh.getWorldScale(crateScale);

    const sx = Math.max(0.5, crateScale.x);
    const sy = Math.max(0.5, crateScale.y);
    const sz = Math.max(0.5, crateScale.z);
    const appScaleX = Math.max(0.9, sx);
    const appScaleZ = Math.max(0.9, sz);

    function localToWorld(lx, ly, lz) {
        return new THREE.Vector3(lx * sx, ly * sy, lz * sz)
            .applyQuaternion(crateQuat)
            .add(crateWorldPos);
    }

    function localApproachToWorld(lx, lz) {
        const pt = new THREE.Vector3(lx * appScaleX, 0, lz * appScaleZ)
            .applyQuaternion(crateQuat)
            .add(crateWorldPos);
        pt.y = getWalkableSurfaceY(pt.x, pt.z);
        return pt;
    }

    const startPlayerPos = player.position.clone();
    const startPlayerRotY = player.rotation.y;
    const lockTarget = localToWorld(0, 0.34, 0.27);
    const targetPlayerPos = localApproachToWorld(0.72, 1.15);
    const targetPlayerRotY = Math.atan2(lockTarget.x - targetPlayerPos.x, lockTarget.z - targetPlayerPos.z);

    function lerpShortestAngle(from, to, t) {
        let diff = (to - from) % (Math.PI * 2);
        if (diff < -Math.PI) diff += Math.PI * 2;
        if (diff > Math.PI) diff -= Math.PI * 2;
        return from + diff * t;
    }

    const approachDist = Math.hypot(targetPlayerPos.x - startPlayerPos.x, targetPlayerPos.z - startPlayerPos.z);
    const walkDuration = approachDist > 0.16 ? Math.max(0.65, Math.min(1.5, approachDist / 2.2)) : 0.4;
    const approachDuration = Math.max(walkDuration, 0.85);

    const isMobile = isMobileDevice();
    const camStartPos = camera.position.clone();
    const camStartLook = new THREE.Vector3(startPlayerPos.x, startPlayerPos.y + 1.25, startPlayerPos.z);
    const camClosePos = clampCamHeightAboveGroundAndWater(
        localToWorld(-0.42, 1.26, isMobile ? 2.1 : 1.82),
        0.55
    );
    const camCloseLook = localToWorld(0.06, 0.36, 0.14);

    const camRevealPos = clampCamHeightAboveGroundAndWater(
        localToWorld(-0.6, 1.5, isMobile ? 2.55 : 2.22),
        0.6
    );
    const camRevealLook = localToWorld(0.04, 0.52, 0.05);

    const lidPivot = crateMesh.getObjectByName('boxLidPivot');

    let phase = 'approach';
    let elapsed = 0;
    let openElapsed = 0;
    let flyElapsed = 0;
    let returnElapsed = 0;
    let returnDuration = 0.65;
    let returnStartPos = null;
    let returnStartLook = null;
    let returnEndPos = null;
    let returnEndLook = null;

    let herbPreview = null;
    let herbFlyStart = null;

    function disposeHerbPreview() {
        if (herbPreview) {
            if (herbPreview.parent) herbPreview.parent.remove(herbPreview);
            deepDisposeObject(herbPreview);
            herbPreview = null;
        }
    }

    function beginReturnToPlayer(duration = 0.65) {
        if (phase === 'return') return;
        const fromClose = (phase === 'approach' || phase === 'puzzle');
        phase = 'return';
        returnElapsed = 0;
        returnDuration = duration;
        returnStartPos = camera.position.clone();
        returnStartLook = fromClose ? camCloseLook.clone() : camRevealLook.clone();

        const p = player.position;
        returnEndLook = new THREE.Vector3(p.x, p.y + 1.45, p.z);
        const facingX = Math.sin(targetPlayerRotY);
        const facingZ = Math.cos(targetPlayerRotY);
        returnEndPos = new THREE.Vector3(
            p.x - 4.2 * facingX,
            p.y + 1.85,
            p.z - 4.2 * facingZ
        );
        clampCamHeightAboveGroundAndWater(returnEndPos, 1.1);
    }

    function commitCrateRewardState() {
        gameState.flags.openedHerbsCrate = true;
        const current = getInventoryItemCount('aromaticHerbs');
        const missing = Math.max(0, 10 - current);
        if (missing > 0) {
            addInventoryItem('aromaticHerbs', missing);
        }
        completeObjective('openHerbsCrate');
        triggerRegistryIntakeEffect();
        updateDiaryContent();
        saveGame();
    }

    function finalizeAndCleanup() {
        disposeHerbPreview();
        setPlayerAnimationOverride(null);
        clearCameraCinematicOverride();
        if (joystickElem) joystickElem.style.display = '';
        unlockInput('woodenCratePuzzle');
        cratePuzzleActive = false;
    }

    if (approachDist > 0.16) {
        setPlayerAnimationOverride('robotarmature|robot_running');
    } else {
        setPlayerAnimationOverride('robotarmature|robot_idle');
    }

    setCameraCinematicOverride((delta, cam) => {
        elapsed += delta;

        if (phase === 'approach') {
            if (elapsed < walkDuration) {
                const u = easeInOutCubic(Math.min(1, elapsed / walkDuration));
                player.position.lerpVectors(startPlayerPos, targetPlayerPos, u);
                player.position.y = getWalkableSurfaceY(player.position.x, player.position.z);
                player.rotation.y = lerpShortestAngle(startPlayerRotY, targetPlayerRotY, u);
            } else {
                player.position.copy(targetPlayerPos);
                player.rotation.y = targetPlayerRotY;
                setPlayerAnimationOverride('robotarmature|robot_idle');
            }

            const camEase = easeInOutCubic(Math.min(1, elapsed / approachDuration));
            cam.position.lerpVectors(camStartPos, camClosePos, camEase);
            clampCamHeightAboveGroundAndWater(cam.position, 0.55);
            const lookPt = new THREE.Vector3().lerpVectors(camStartLook, camCloseLook, camEase);
            cam.lookAt(lookPt);

            if (elapsed >= approachDuration) {
                phase = 'puzzle';
                player.position.copy(targetPlayerPos);
                player.rotation.y = targetPlayerRotY;
                setPlayerAnimationOverride('robotarmature|robot_idle');
                cam.position.copy(camClosePos);
                cam.lookAt(camCloseLook);

                openSlidingLogoModal({
                    onCancel: () => {
                        beginReturnToPlayer(0.5);
                    },
                    onSolved: () => {
                        phase = 'opening';
                        openElapsed = 0;
                        loadHerbClusterPreview(crateWorldPos, sy).then((grp) => {
                            if (cratePuzzleActive && (phase === 'opening' || phase === 'reward')) {
                                herbPreview = grp;
                            } else if (grp) {
                                if (grp.parent) grp.parent.remove(grp);
                                deepDisposeObject(grp);
                            }
                        });
                    }
                });
            }
            return;
        }

        if (phase === 'puzzle') {
            player.position.copy(targetPlayerPos);
            player.rotation.y = targetPlayerRotY;
            setPlayerAnimationOverride('robotarmature|robot_idle');
            cam.position.copy(camClosePos);
            cam.lookAt(camCloseLook);
            return;
        }

        if (phase === 'opening') {
            openElapsed += delta;
            const lidT = Math.min(1, openElapsed / 0.9);
            const lidEase = 1 - Math.pow(1 - lidT, 3);
            if (lidPivot) {
                lidPivot.rotation.x = -1.75 * lidEase;
            }

            if (herbPreview && openElapsed > 0.25) {
                herbPreview.visible = true;
                const riseT = Math.min(1, (openElapsed - 0.25) / 0.7);
                const riseEase = 1 - Math.pow(1 - riseT, 3);
                herbPreview.position.y = crateWorldPos.y + 0.24 * sy + 0.56 * riseEase;
                herbPreview.rotation.y += delta * 1.1;
            }

            const revEase = easeInOutCubic(Math.min(1, openElapsed / 0.85));
            cam.position.lerpVectors(camClosePos, camRevealPos, revEase);
            const lookPt = new THREE.Vector3().lerpVectors(camCloseLook, camRevealLook, revEase);
            cam.lookAt(lookPt);

            if (openElapsed >= 1.1) {
                phase = 'reward';
                showCrateRewardOverlay(() => {
                    if (herbPreview) {
                        herbFlyStart = herbPreview.position.clone();
                        phase = 'herbFly';
                        flyElapsed = 0;
                    } else {
                        commitCrateRewardState();
                        beginReturnToPlayer(0.7);
                    }
                });
            }
            return;
        }

        if (phase === 'reward') {
            openElapsed += delta;
            if (herbPreview) {
                herbPreview.position.y = crateWorldPos.y + 0.24 * sy + 0.56 + Math.sin(openElapsed * 3.5) * 0.02;
                herbPreview.rotation.y += delta * 0.9;
            }
            cam.position.copy(camRevealPos);
            cam.lookAt(camRevealLook);
            return;
        }

        if (phase === 'herbFly') {
            flyElapsed += delta;
            const u = Math.min(1, flyElapsed / 0.85);
            const easedU = easeInOutCubic(u);
            const targetWorldPos = getRegistryButtonWorldPos(cam);

            if (herbPreview && herbFlyStart) {
                const invU = 1 - easedU;
                const apexY = Math.max(herbFlyStart.y, targetWorldPos.y) + 0.42;
                const midX = herbFlyStart.x * 0.45 + targetWorldPos.x * 0.55;
                const midZ = herbFlyStart.z * 0.45 + targetWorldPos.z * 0.55;

                herbPreview.position.x = invU * invU * herbFlyStart.x + 2 * invU * easedU * midX + easedU * easedU * targetWorldPos.x;
                herbPreview.position.y = invU * invU * herbFlyStart.y + 2 * invU * easedU * apexY + easedU * easedU * targetWorldPos.y;
                herbPreview.position.z = invU * invU * herbFlyStart.z + 2 * invU * easedU * midZ + easedU * easedU * targetWorldPos.z;
                herbPreview.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.16, easedU));
                herbPreview.rotation.y += delta * 6.0;
            }

            cam.position.copy(camRevealPos);
            cam.lookAt(camRevealLook);

            if (u >= 1) {
                disposeHerbPreview();
                commitCrateRewardState();
                beginReturnToPlayer(0.7);
            }
            return;
        }

        if (phase === 'return') {
            returnElapsed += delta;
            const t = Math.min(1, returnElapsed / returnDuration);
            const eased = easeInOutCubic(t);
            cam.position.lerpVectors(returnStartPos, returnEndPos, eased);
            clampCamHeightAboveGroundAndWater(cam.position, 0.85);
            const lookPt = new THREE.Vector3().lerpVectors(returnStartLook, returnEndLook, eased);
            cam.lookAt(lookPt);

            if (t >= 1) {
                snapCameraOrbitTo(cam.position, returnEndLook);
                finalizeAndCleanup();
            }
        }
    });
}

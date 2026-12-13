import { runtimeState } from '../state/runtimeState.js';
import { gameState } from '../state/gameState.js';
import { dialogueState } from '../dialogue/dialogueState.js';
import { isInputLocked } from './inputLockSystem.js';
import { isMuebleCinematicActive } from '../cinematics/muebleCinematic.js';
import { isColorChestPuzzleActive } from '../cinematics/colorChestPuzzle.js';
import { isWoodenCratePuzzleActive } from '../cinematics/woodenCratePuzzle.js';
import { isShearingCinematicActive } from '../cinematics/sheepShearingCinematic.js';
import { isNoticeBoardViewerOpen } from '../ui/noticeBoardViewer.js';
import {
    canPlaceHerbBait,
    getActiveHerbBait,
    placeHerbBait,
    isPointInHerbDropZone,
    HERB_UNCLAIMED_EXPIRE_SEC
} from '../entities/animals/sheepFlockSystem.js';
import {
    hasInventoryItem,
    getInventoryItemCount,
    removeInventoryItem
} from '../ui/registry/modules/inventoryModuleV2.js';
import { isMobileDevice } from '../utils/deviceDetection.js';
import { resolveVersionedAssetUrl } from './repoAssetResolver.js';
import { saveGame } from './saveSystem.js';

let containerEl = null;
let btnEl = null;
let badgeEl = null;
let labelEl = null;
let lastDropTime = 0;
let audioCtx = null;

function playHerbDropSFX() {
    try {
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) audioCtx = new Ctx();
        }
        if (!audioCtx) return;
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
    } catch (_) {}
}

function canUseHerbDropRightNow() {
    const player = runtimeState.player;
    if (!player) return false;
    if (runtimeState.isGodMode || isInputLocked()) return false;
    if (
        dialogueState.active ||
        isMuebleCinematicActive() ||
        isColorChestPuzzleActive() ||
        isWoodenCratePuzzleActive() ||
        isShearingCinematicActive() ||
        isNoticeBoardViewerOpen()
    ) {
        return false;
    }
    if (
        getInventoryItemCount('woolTuft') >= 5 ||
        gameState.flags?.deliveredWoolToTeleron ||
        gameState.quests?.mission_004 === 'completed'
    ) {
        return false;
    }
    if (!hasInventoryItem('aromaticHerbs') || getInventoryItemCount('aromaticHerbs') <= 0) {
        return false;
    }
    if (!isPointInHerbDropZone(player.position.x, player.position.z, 10.0)) {
        return false;
    }
    return true;
}

export function tryDropHerbBait() {
    const now = performance.now();
    if (now - lastDropTime < 350) return false;
    if (!canUseHerbDropRightNow()) return false;

    const check = canPlaceHerbBait();
    if (!check.ok) return false;

    const player = runtimeState.player;
    const yaw = player.rotation?.y || 0;
    const dropX = player.position.x + Math.sin(yaw) * 1.25;
    const dropZ = player.position.z + Math.cos(yaw) * 1.25;

    lastDropTime = now;
    removeInventoryItem('aromaticHerbs', 1);
    playHerbDropSFX();
    saveGame();

    placeHerbBait(dropX, dropZ).catch((err) => {
        console.warn('[HerbActionUI] Error colocando manojo:', err);
    });
    updateHerbActionUI();
    return true;
}

export function createHerbActionUI() {
    if (containerEl) return containerEl;

    const mobile = isMobileDevice();

    containerEl = document.createElement('div');
    containerEl.id = 'herbDropHudContainer';
    Object.assign(containerEl.style, {
        position: 'fixed',
        right: mobile ? '20px' : '22px',
        bottom: mobile ? '34px' : '24px',
        display: 'none',
        alignItems: 'center',
        gap: '10px',
        zIndex: '15000',
        userSelect: 'none',
        webkitUserSelect: 'none',
        pointerEvents: 'auto'
    });

    labelEl = document.createElement('div');
    labelEl.id = 'herbDropHudLabel';
    Object.assign(labelEl.style, {
        background: 'rgba(10, 18, 10, 0.86)',
        border: '1.5px solid #84cc16',
        borderRadius: '10px',
        color: '#f7fee7',
        padding: mobile ? '6px 11px' : '7px 13px',
        fontSize: mobile ? '12.5px' : '13.5px',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontWeight: '700',
        whiteSpace: 'nowrap',
        boxShadow: '0 4px 12px rgba(0,0,0,0.48)',
        cursor: 'pointer'
    });

    btnEl = document.createElement('button');
    btnEl.type = 'button';
    btnEl.id = 'herbDropHudBtn';
    btnEl.setAttribute('aria-label', 'Soltar manojo de hierba');
    Object.assign(btnEl.style, {
        position: 'relative',
        width: mobile ? '68px' : '64px',
        height: mobile ? '68px' : '64px',
        borderRadius: '50%',
        border: '2px solid rgba(163, 230, 53, 0.72)',
        background: 'rgba(12, 24, 14, 0.78)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0',
        cursor: 'pointer',
        outline: 'none',
        boxShadow: '0 4px 14px rgba(0,0,0,0.52)',
        webkitTapHighlightColor: 'transparent',
        touchAction: 'manipulation',
        transition: 'opacity 0.16s ease, transform 0.12s ease'
    });

    const icon = document.createElement('img');
    icon.src = resolveVersionedAssetUrl('assets/ui/icons/drop_herbs.svg') || './assets/ui/icons/drop_herbs.svg';
    icon.alt = 'Soltar hierba';
    icon.draggable = false;
    Object.assign(icon.style, {
        width: mobile ? '46px' : '44px',
        height: mobile ? '46px' : '44px',
        pointerEvents: 'none',
        display: 'block'
    });
    btnEl.appendChild(icon);

    badgeEl = document.createElement('span');
    badgeEl.id = 'herbDropHudCount';
    Object.assign(badgeEl.style, {
        position: 'absolute',
        right: '-3px',
        top: '-3px',
        minWidth: '22px',
        height: '22px',
        padding: '0 5px',
        borderRadius: '999px',
        background: '#1a2e05',
        border: '1.5px solid #bef264',
        color: '#ecfccb',
        fontSize: '11px',
        fontWeight: '800',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        boxShadow: '0 2px 6px rgba(0,0,0,0.5)'
    });
    btnEl.appendChild(badgeEl);

    const onActivate = (e) => {
        e.stopPropagation();
        if (e.cancelable) e.preventDefault();
        tryDropHerbBait();
    };

    btnEl.addEventListener('touchend', onActivate, { passive: false });
    btnEl.addEventListener('click', onActivate);
    labelEl.addEventListener('touchend', onActivate, { passive: false });
    labelEl.addEventListener('click', onActivate);

    containerEl.appendChild(labelEl);
    containerEl.appendChild(btnEl);
    document.body.appendChild(containerEl);
    return containerEl;
}

export function updateHerbActionUI() {
    if (!containerEl) return;

    if (!canUseHerbDropRightNow()) {
        if (containerEl.style.display !== 'none') {
            containerEl.style.display = 'none';
        }
        return;
    }

    containerEl.style.display = 'flex';
    const count = getInventoryItemCount('aromaticHerbs');
    if (badgeEl) {
        badgeEl.textContent = `x${count}`;
    }

    const activeBait = getActiveHerbBait();
    const mobile = isMobileDevice();

    if (activeBait) {
        btnEl.style.opacity = '0.58';
        btnEl.style.cursor = 'not-allowed';
        labelEl.style.borderColor = '#94a3b8';
        if (activeBait.state === 'being_eaten') {
            labelEl.textContent = 'Oveja comiendo...';
        } else {
            const rem = Math.max(1, Math.ceil(HERB_UNCLAIMED_EXPIRE_SEC - (activeBait.idleLifetime || 0)));
            labelEl.textContent = `Manojo activo (${rem}s)`;
        }
    } else {
        btnEl.style.opacity = '1';
        btnEl.style.cursor = 'pointer';
        labelEl.style.borderColor = '#84cc16';
        labelEl.textContent = mobile ? 'Soltar hierba' : '[F] Soltar hierba';
    }
}

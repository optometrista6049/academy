/* ======================================================
   MONTESERIN ACADEMY - NOTICE BOARD VIEWER
   Visor del Tablón de Anuncios de Telerín con los 4 documentos protegidos
   disponibles para consulta y descarga en cualquier momento.
   ====================================================== */

import { registryCatalog } from './registry/registryCatalog.js';
import { openDocumentViewer, isDocumentViewerOpen } from './documentViewer.js';
import {
    triggerResolvedDocumentDownload,
    resolveFilenameForCatalogId,
    isPdfSource
} from '../systems/pdfDocumentStore.js';
import { resolveVersionedAssetUrl } from '../systems/repoAssetResolver.js';
import { lockInput, unlockInput } from '../systems/inputLockSystem.js';
import { gameState } from '../state/gameState.js';

export const NOTICE_BOARD_DOC_IDS = [
    'visualHygieneDoc',
    'timeControlDoc',
    'humanEyeSchemeDoc',
    'hyperopiaEyeSchemeDoc',
    'astigmatismEyeSchemeDoc'
];

function getUnlockedNoticeBoardDocIds() {
    const unlockedM5 = Boolean(
        gameState.flags?.m05DocDeliveredToTelerin ||
        gameState.quests?.mission_005 === 'completed'
    );
    return NOTICE_BOARD_DOC_IDS.filter((id) => id !== 'astigmatismEyeSchemeDoc' || unlockedM5);
}

let boardOverlay = null;
let boardGrid = null;
let boardOpen = false;

export function isNoticeBoardViewerOpen() {
    return boardOpen;
}

function handleBoardKeyDown(e) {
    if (!boardOpen) return;
    if (isDocumentViewerOpen()) return;
    if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        e.stopPropagation();
        closeNoticeBoardViewer();
    }
}

function buildNoticeBoardModal() {
    boardOverlay = document.createElement('div');
    boardOverlay.id = 'noticeBoardOverlay';
    boardOverlay.className = 'noticeBoardOverlay';

    ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mousemove', 'mouseup', 'wheel'].forEach((evt) => {
        boardOverlay.addEventListener(evt, (e) => e.stopPropagation(), { passive: true });
    });

    const panel = document.createElement('div');
    panel.className = 'noticeBoardPanel';

    const header = document.createElement('div');
    header.className = 'noticeBoardHeader';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'noticeBoardTitleWrap';

    const title = document.createElement('h2');
    title.className = 'noticeBoardTitle';
    title.textContent = '📌 Tablón de Anuncios · Monteserín Academy';

    const subtitle = document.createElement('p');
    subtitle.className = 'noticeBoardSubtitle';
    subtitle.textContent = 'Documentos esenciales protegidos con el tratamiento de Telerón para consulta permanente de cada aspirante.';

    titleWrap.appendChild(title);
    titleWrap.appendChild(subtitle);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'noticeBoardCloseBtn';
    closeBtn.innerHTML = '&times;';
    closeBtn.title = 'Cerrar tablón (Esc)';
    closeBtn.setAttribute('aria-label', 'Cerrar tablón de anuncios');
    closeBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeNoticeBoardViewer();
    };

    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    const corkBody = document.createElement('div');
    corkBody.className = 'noticeBoardCorkBody styledScrollbar';

    boardGrid = document.createElement('div');
    boardGrid.className = 'noticeBoardGrid';

    corkBody.appendChild(boardGrid);
    panel.appendChild(header);
    panel.appendChild(corkBody);
    boardOverlay.appendChild(panel);

    boardOverlay.onclick = (e) => {
        if (e.target === boardOverlay) {
            closeNoticeBoardViewer();
        }
    };

    document.body.appendChild(boardOverlay);
}

function renderNoticeBoardCards() {
    if (!boardGrid) return;
    boardGrid.innerHTML = '';

    getUnlockedNoticeBoardDocIds().forEach((docId, idx) => {
        const doc = registryCatalog[docId];
        if (!doc) return;

        const resolvedFname = resolveFilenameForCatalogId(doc.id) || doc.documentImage || '';
        const isPdf = isPdfSource(resolvedFname);
        const formatLabel = isPdf ? 'PDF' : 'LÁMINA JPG';

        const card = document.createElement('article');
        card.className = 'noticeBoardCard';

        const pin = document.createElement('span');
        pin.className = `noticeBoardPin pin-${(idx % 4) + 1}`;
        pin.setAttribute('aria-hidden', 'true');
        card.appendChild(pin);

        const topRow = document.createElement('div');
        topRow.className = 'noticeBoardCardTop';

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'noticeBoardCardThumb';
        const thumbImg = document.createElement('img');
        thumbImg.src = resolveVersionedAssetUrl(doc.thumbnail || doc.documentImage) || (doc.thumbnail || doc.documentImage);
        thumbImg.alt = doc.title;
        thumbImg.draggable = false;
        thumbWrap.appendChild(thumbImg);

        const metaWrap = document.createElement('div');
        metaWrap.className = 'noticeBoardCardMeta';

        const badge = document.createElement('span');
        badge.className = `noticeBoardBadge ${isPdf ? 'is-pdf' : 'is-img'}`;
        badge.textContent = formatLabel;

        const cardTitle = document.createElement('h3');
        cardTitle.className = 'noticeBoardCardTitle';
        cardTitle.textContent = doc.title;

        metaWrap.appendChild(badge);
        metaWrap.appendChild(cardTitle);

        topRow.appendChild(thumbWrap);
        topRow.appendChild(metaWrap);

        const desc = document.createElement('p');
        desc.className = 'noticeBoardCardDesc';
        desc.textContent = doc.description || '';

        const actions = document.createElement('div');
        actions.className = 'noticeBoardCardActions';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'noticeBoardBtn primary';
        openBtn.textContent = 'Consultar';
        openBtn.onclick = (e) => {
            e.stopPropagation();
            openDocumentViewer(doc.documentImage || doc.thumbnail, doc.title, doc.id);
        };

        const downloadBtn = document.createElement('button');
        downloadBtn.type = 'button';
        downloadBtn.className = 'noticeBoardBtn secondary';
        downloadBtn.textContent = 'Descargar';
        downloadBtn.onclick = async (e) => {
            e.stopPropagation();
            downloadBtn.disabled = true;
            try {
                await triggerResolvedDocumentDownload({
                    catalogId: doc.id,
                    defaultSrc: doc.documentImage || doc.thumbnail,
                    downloadFilename: doc.downloadFilename || ''
                });
            } finally {
                downloadBtn.disabled = false;
            }
        };

        actions.appendChild(openBtn);
        actions.appendChild(downloadBtn);

        card.appendChild(topRow);
        card.appendChild(desc);
        card.appendChild(actions);

        boardGrid.appendChild(card);
    });
}

export function openNoticeBoardViewer() {
    if (!boardOverlay) {
        buildNoticeBoardModal();
    }
    renderNoticeBoardCards();
    boardOpen = true;
    lockInput('noticeBoard');
    document.body.classList.add('in-dialogue');
    boardOverlay.style.display = 'flex';
    boardOverlay.classList.add('visible');
    window.addEventListener('keydown', handleBoardKeyDown, true);
}

export function closeNoticeBoardViewer() {
    if (!boardOverlay || !boardOpen) return;
    boardOpen = false;
    boardOverlay.classList.remove('visible');
    boardOverlay.style.display = 'none';
    document.body.classList.remove('in-dialogue');
    unlockInput('noticeBoard');
    window.removeEventListener('keydown', handleBoardKeyDown, true);
}

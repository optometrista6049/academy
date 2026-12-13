import { gameState }
from '../state/gameState.js';

import { dialogueState }
from '../dialogue/dialogueState.js';

import {

    isMobileDevice

}
from '../utils/deviceDetection.js';

import { runtimeState } from '../state/runtimeState.js';
import { isLoadingScreenVisible } from './loadingScreen.js';

let reminderRoot = null;

let visible = false;

let timer = 0;

let hasShownOnce = false;

const FIRST_SHOW_DELAY_S = 1.2;
const REPEAT_SHOW_DELAY_S = 10;
const VISIBLE_DURATION_S = 8;

export function dismissPandaReminder(){

    visible = false;

    timer = 0;

    if(reminderRoot){

        reminderRoot.style.display =
            'none';

    }

}

export function createPandaReminder(){

    visible = false;
    timer = 0;
    hasShownOnce = false;

    const mobile =
        isMobileDevice();

    reminderRoot =
        document.createElement('div');

    Object.assign(

        reminderRoot.style,

        {

            position:'fixed',

            top: mobile
                ? '10px'
                : '30px',

            left:'50%',

            transform:'translateX(-50%)',

            width: mobile
                ? '85%'
                : '90%',

            maxWidth: mobile
                ? '450px'
                : '700px',

            padding: mobile
                ? '10px'
                : '20px',

            background:
                'rgba(0,0,0,0.85)',

            border:
                '2px solid #d6b06a',

            borderRadius:'20px',

            color:'white',

            zIndex:'14000',

            display:'none'

        }

    );

    const container =
        document.createElement('div');

    Object.assign(

        container.style,

        {

            display:'flex',

            alignItems:'center',

            gap: mobile
                ? '10px'
                : '20px'

        }

    );

    const portrait =
        document.createElement('img');

    portrait.src =
        './assets/ui/portraits/panda.png';

    Object.assign(

        portrait.style,

        {

            width: mobile
                ? '60px'
                : '100px',

            height: mobile
                ? '60px'
                : '100px',

            objectFit:'cover',

            borderRadius:'12px',

            border:
                '2px solid #d6b06a',

            flexShrink:'0'

        }

    );

    const text =
        document.createElement('div');

    text.innerHTML =

        mobile

        ?

        '<strong>Panda</strong><br>' +

        '🐼 Hola, ven a hablar conmigo.<br>' +

        'Necesito tu ayuda.'

        :

        '<strong>Panda</strong><br><br>' +

        'Hola.<br>' +

        'Ven a hablar conmigo.<br>' +

        'Necesito tu ayuda.';

    Object.assign(

        text.style,

        {

            fontSize: mobile
                ? '14px'
                : '22px',

            lineHeight:'1.5'

        }

    );

    container.appendChild(
        portrait
    );

    container.appendChild(
        text
    );

    reminderRoot.appendChild(
        container
    );

    document.body.appendChild(
        reminderRoot
    );

}

export function updatePandaReminder(delta){

    if(!reminderRoot) return;

    if(
        runtimeState.isGodMode ||
        gameState.flags.metPanda ||
        gameState.flags.talkedToPanda ||
        gameState.flags.metMonty ||
        dialogueState.active ||
        isLoadingScreenVisible()
    ){

        reminderRoot.style.display =
            'none';

        visible = false;

        return;

    }

    timer += delta;

    if(visible){

        if(timer >= VISIBLE_DURATION_S){

            timer = 0;

            visible = false;

            reminderRoot.style.display =
                'none';

        }

    }else{

        const nextDelay = hasShownOnce ? REPEAT_SHOW_DELAY_S : FIRST_SHOW_DELAY_S;

        if(timer >= nextDelay){

            timer = 0;

            visible = true;

            hasShownOnce = true;

            reminderRoot.style.display =
                'block';

        }

    }

}
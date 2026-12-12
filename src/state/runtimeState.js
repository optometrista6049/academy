export const runtimeState = {

    // =========================
    // PLAYER
    // =========================

    player:null,

    playerHeightOffset:0,

    // =========================
    // ANIMATIONS
    // =========================

    mixer:null,

    actions:{},

    // =========================
    // INPUT TECLADO
    // =========================

    keys:{

        w:false,
        a:false,
        s:false,
        d:false

    },

    // =========================
    // INPUT MOVIL
    // =========================

    mobileInput:{

        forward:0,
        side:0

    },

    // =========================
    // CAMERA
    // =========================

    camera:{

        ax:-2.2896263264165456,
        ay:0.26,

        distance:12.5,
        targetDistance:12.5,

        minZoom:4,
        maxZoom:26

    },

    // =========================
    // MODO DIOS / LEVEL BUILDER
    // =========================
    isGodMode: false,

    // =========================
    // SESIÓN ACTIVA DE PARTIDA
    // =========================
    sessionStarted: false

};
'use strict';

// Los textos de práctica vienen de textos/*.js (window.TEXTS)
const MODES = {
    es:        'Español',
    en:        'English',
    esComplex: 'Español complejo',
    enComplex: 'English complex',
    cpp:       'C++'
};

let mode = MODES[localStorage.getItem('typo-mode')] ? localStorage.getItem('typo-mode') : 'es';

// Dedo de cada tecla. Las teclas con el mismo id comparten dedo en ambos layouts.
const FINGER_OF = {
    '1':'lpinky', '2':'lring', '3':'lmiddle', '4':'lindex', '5':'lindex',
    '6':'rindex', '7':'rindex', '8':'rmiddle', '9':'rring', '0':'rpinky',
    q:'lpinky', w:'lring', e:'lmiddle', r:'lindex', t:'lindex',
    y:'rindex', u:'rindex', i:'rmiddle', o:'rring', p:'rpinky',
    a:'lpinky', s:'lring', d:'lmiddle', f:'lindex', g:'lindex',
    h:'rindex', j:'rindex', k:'rmiddle', l:'rring',
    z:'lpinky', x:'lring', c:'lmiddle', v:'lindex', b:'lindex',
    n:'rindex', m:'rindex', ',':'rmiddle', '.':'rring',
    '`':'lpinky', 'º':'lpinky', '<':'lpinky',
    'shift-l':'lpinky', 'shift-r':'rpinky', space:'thumb', altgr:'rthumb'
    // Cualquier otra tecla (columna derecha) es del meñique derecho
};

const LABELS = { 'shift-l':'⇧', 'shift-r':'⇧', space:'Espacio', altgr:'AltGr' };

const ROW_NUM = ['1','2','3','4','5','6','7','8','9','0'];
const ROW_TOP = ['q','w','e','r','t','y','u','i','o','p'];
const ROW_HOME = ['a','s','d','f','g','h','j','k','l'];
const ROW_BOTTOM = ['z','x','c','v','b','n','m',',','.'];

const LAYOUTS = {
    us: {
        rows: [
            ['`', ...ROW_NUM, '-', '='],
            [...ROW_TOP, '[', ']', '\\'],
            [...ROW_HOME, ';', "'"],
            ['shift-l', ...ROW_BOTTOM, '/', 'shift-r'],
            ['space']
        ],
        // Carácter -> tecla que se pulsa con Shift
        shifted: {
            '~':'`', '!':'1', '@':'2', '#':'3', '$':'4', '%':'5', '^':'6', '&':'7', '*':'8',
            '(':'9', ')':'0', '_':'-', '+':'=', '{':'[', '}':']', '|':'\\',
            ':':';', '"':"'", '<':',', '>':'.', '?':'/'
        },
        altgr: {},
        accentKey: null, // sin teclas muertas: á se escribe como a, ñ como n
        home: ['a','s','d','f','j','k','l',';']
    },
    es: {
        rows: [
            ['º', ...ROW_NUM, "'", '¡'],
            [...ROW_TOP, '`', '+'],
            [...ROW_HOME, 'ñ', '´', 'ç'],
            ['shift-l', '<', ...ROW_BOTTOM, '-', 'shift-r'],
            ['space', 'altgr']
        ],
        shifted: {
            'ª':'º', '!':'1', '"':'2', '·':'3', '$':'4', '%':'5', '&':'6', '/':'7',
            '(':'8', ')':'9', '=':'0', '?':"'", '¿':'¡', '^':'`', '*':'+', '¨':'´',
            '>':'<', ';':',', ':':'.', '_':'-'
        },
        // Carácter -> tecla que se pulsa con AltGr (pulgar derecho)
        altgr: {
            '\\':'º', '|':'1', '@':'2', '#':'3', '~':'4', '€':'5', '¬':'6',
            '[':'`', ']':'+', '{':'´', '}':'ç'
        },
        accentKey: '´',
        home: ['a','s','d','f','j','k','l','ñ']
    }
};

const ACCENTS = { 'á':'a', 'é':'e', 'í':'i', 'ó':'o', 'ú':'u', 'ü':'u' };

let layout = LAYOUTS[localStorage.getItem('typo-layout')] ? localStorage.getItem('typo-layout') : 'us';
const L = () => LAYOUTS[layout];
const fingerOf = key => FINGER_OF[key] ?? 'rpinky';
const hasKey = key => L().rows.some(row => row.includes(key));

// Números y símbolos: en el modo código no se asume ningún dedo para ellos
const MODIFIERS = ['space', 'shift-l', 'shift-r', 'altgr'];
const isSymbolKey = key => !MODIFIERS.includes(key) && !/^[a-zñç]$/.test(key);
const symbolsNeutral = () => mode === 'cpp';

const els = {
    quote: document.getElementById('quote-display'),
    input: document.getElementById('hidden-input'),
    wpm: document.getElementById('wpm'),
    accuracy: document.getElementById('accuracy'),
    time: document.getElementById('time'),
    keyboard: document.getElementById('keyboard'),
    handLeft: document.getElementById('hand-left'),
    handRight: document.getElementById('hand-right'),
    board: document.querySelector('.board'),
    toggle: document.getElementById('toggle-mode'),
    restart: document.getElementById('restart')
};

// Las frases van una tras otra sin parar; las estadísticas son de toda la sesión.
const state = {
    quote: '',
    spans: [],
    index: 0,
    prevChar: '',     // última letra escrita (puede venir de la frase anterior)
    erredHere: false,
    typed: 0,         // caracteres correctos en la sesión
    keystrokes: 0,
    errors: 0,
    activeMs: 0,      // tiempo escribiendo, sin contar pausas largas
    lastKeyAt: null,
    timer: null
};

const IDLE_MS = 3000; // una pausa más larga que esto no cuenta como tiempo escribiendo

/* ---------- Construcción de la interfaz ---------- */

function buildKeyboard(container = els.keyboard) {
    container.replaceChildren();
    L().rows.forEach(row => {
        const rowEl = document.createElement('div');
        rowEl.className = 'key-row';
        row.forEach(id => {
            const label = LABELS[id] ?? id;
            const keyEl = document.createElement('div');
            keyEl.className = `key f-${fingerOf(id)}`;
            if (isSymbolKey(id)) keyEl.classList.add('symbol');
            if (id === 'space') keyEl.classList.add('space');
            if (id === 'altgr') keyEl.classList.add('altgr');
            if (id.startsWith('shift')) keyEl.classList.add('shift');
            if (id === 'f' || id === 'j') keyEl.classList.add('home-bump');
            keyEl.dataset.key = id;
            keyEl.textContent = label;
            rowEl.appendChild(keyEl);
        });
        container.appendChild(rowEl);
    });
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
}

// Se dibuja la mano izquierda (dorso visto desde arriba) y la derecha es su espejo.
function buildHand(container, side) {
    const svg = svgEl('svg', { viewBox: '0 0 190 220', class: 'hand-svg' });
    const g = svgEl('g', side === 'r' ? { transform: 'translate(190,0) scale(-1,1)' } : {});

    const fingers = [
        { name: 'pinky',  x: 10,  y: 62, w: 26, h: 80 },
        { name: 'ring',   x: 40,  y: 26, w: 28, h: 110 },
        { name: 'middle', x: 72,  y: 10, w: 28, h: 120 },
        { name: 'index',  x: 104, y: 28, w: 28, h: 108 }
    ];

    // Pulgar: sale del lado del índice, inclinado hacia el centro
    g.appendChild(svgEl('rect', {
        x: 112, y: 110, width: 28, height: 80, rx: 14,
        transform: 'rotate(38 126 190)',
        class: 'finger f-thumb', 'data-finger': `${side}thumb`
    }));

    fingers.forEach(f => {
        g.appendChild(svgEl('rect', {
            x: f.x, y: f.y, width: f.w, height: f.h, rx: f.w / 2,
            class: `finger f-${side}${f.name}`, 'data-finger': `${side}${f.name}`
        }));
    });

    // Palma encima de las bases de los dedos
    g.appendChild(svgEl('rect', { x: 8, y: 112, width: 128, height: 100, rx: 34, class: 'palm' }));

    svg.appendChild(g);
    container.replaceChildren(svg);
}

/* ---------- Lógica de teclas y dedos ---------- */

function shiftFor(keyId) {
    // Shift se pulsa con el meñique de la mano contraria
    return fingerOf(keyId).startsWith('l') ? 'shift-r' : 'shift-l';
}

function isUpperLetter(char) {
    return char !== char.toLowerCase() && char.toLowerCase() !== char.toUpperCase();
}

// Teclas físicas necesarias para escribir un carácter en el layout actual.
// Devuelve [] si el carácter no se puede escribir (p. ej. ¿ en US).
function keysFor(char) {
    if (char === ' ') return ['space'];
    const { shifted, accentKey } = L();
    const lower = char.toLowerCase();
    const upper = isUpperLetter(char);
    const keys = [];

    if (ACCENTS[lower]) {
        const base = ACCENTS[lower];
        if (accentKey) {
            keys.push(accentKey);
            if (lower === 'ü') keys.push(shiftFor(accentKey)); // ¨ = Shift + ´
        }
        keys.push(base);
        if (upper) keys.push(shiftFor(base));
    } else if (lower === 'ñ' && !hasKey('ñ')) {
        keys.push('n');
        if (upper) keys.push(shiftFor('n'));
    } else if (shifted[char]) {
        keys.push(shifted[char], shiftFor(shifted[char]));
    } else if (L().altgr[char]) {
        keys.push(L().altgr[char], 'altgr');
    } else if (hasKey(lower)) {
        keys.push(lower);
        if (upper) keys.push(shiftFor(lower));
    }
    return keys;
}

function isTypeable(char) {
    return keysFor(char).length > 0;
}

function fingersFor(keys) {
    return keys.flatMap(k => {
        const finger = fingerOf(k);
        return finger === 'thumb' ? ['lthumb', 'rthumb'] : [finger];
    });
}

// Ilumina teclas y dedos dentro de un tablero (el de práctica o el de teoría)
function lightUp(board, keys, fingers = fingersFor(keys)) {
    board.querySelectorAll('.key.active, .finger.active')
        .forEach(el => el.classList.remove('active'));
    board.classList.toggle('has-active', keys.length + fingers.length > 0);
    keys.forEach(k => board.querySelector(`.key[data-key="${CSS.escape(k)}"]`)?.classList.add('active'));
    fingers.forEach(f => board.querySelector(`.finger[data-finger="${f}"]`)?.classList.add('active'));
}

function highlight(char) {
    const keys = char ? keysFor(char) : [];
    // En código, las teclas de símbolos se iluminan sin indicar dedo
    const fingerKeys = symbolsNeutral() ? keys.filter(k => !isSymbolKey(k)) : keys;
    lightUp(els.board, keys, fingersFor(fingerKeys));
}

/* ---------- Partida ---------- */

// Baraja: recorre todas las frases en orden aleatorio antes de repetir alguna
let deck = [];

function pickQuote() {
    if (deck.length === 0) {
        deck = [...window.TEXTS[mode]];
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        // Evita repetir la última frase justo al empezar una baraja nueva
        if (deck.length > 1 && deck.at(-1) === state.quote) deck.unshift(deck.pop());
    }
    return deck.pop();
}

// Reinicia la sesión (Tab o "Nueva frase")
function start() {
    clearInterval(state.timer);
    Object.assign(state, {
        prevChar: '', typed: 0, keystrokes: 0, errors: 0,
        activeMs: 0, lastKeyAt: null, timer: null
    });
    loadQuote();
    renderStats();
}

// Carga la siguiente frase sin tocar las estadísticas
function loadQuote() {
    state.quote = pickQuote();
    state.index = 0;
    state.erredHere = false;

    els.quote.replaceChildren();
    state.spans = [...state.quote].map(char => {
        const span = document.createElement('span');
        span.className = 'letter';
        span.textContent = char;
        els.quote.appendChild(span);
        return span;
    });
    moveCursor();
    els.input.value = '';
    els.input.focus();
}

// Salta los caracteres que no existen en el layout (¿ ¡ en US) y coloca el cursor.
function moveCursor() {
    state.spans.forEach(s => s.classList.remove('current'));
    while (state.index < state.quote.length && !isTypeable(state.quote[state.index])) {
        state.spans[state.index].classList.add('correct', 'skipped');
        state.index++;
    }
    if (state.index >= state.quote.length) {
        // Frase terminada: la siguiente entra al instante, unida por un espacio
        state.prevChar = ' ';
        loadQuote();
        return;
    }
    state.spans[state.index].classList.add('current');
    highlight(state.quote[state.index]);
}

function setMode(name) {
    mode = name;
    localStorage.setItem('typo-mode', name);
    modeButton.textContent = `Texto: ${MODES[name]}`;
    els.quote.classList.toggle('code', name === 'cpp');
    els.board.classList.toggle('code-mode', symbolsNeutral());
    deck = [];
    start();
}

function setLayout(name) {
    layout = name;
    localStorage.setItem('typo-layout', name);
    document.querySelectorAll('.layout-switch button').forEach(b =>
        b.classList.toggle('selected', b.dataset.layout === name));
    buildKeyboard();
    if (theoryOpen) renderTheory();
    if (state.spans.length) moveCursor();
    els.input.focus();
}

function activeMinutes() {
    let ms = state.activeMs;
    if (state.lastKeyAt) {
        const sinceLast = Date.now() - state.lastKeyAt;
        if (sinceLast < IDLE_MS) ms += sinceLast;
    }
    return ms / 60000;
}

function renderStats() {
    const minutes = activeMinutes();
    // Convención estándar: 1 "palabra" = 5 caracteres
    const wpm = minutes > 0 ? Math.round((state.typed / 5) / minutes) : 0;
    const accuracy = state.keystrokes > 0
        ? Math.round(((state.keystrokes - state.errors) / state.keystrokes) * 100)
        : 100;
    els.wpm.textContent = wpm;
    els.accuracy.textContent = accuracy + '%';
    els.time.textContent = Math.floor(minutes * 60) + 's';
}

// Quita tildes y diéresis; la ñ pasa a n (NFD la separa en n + ~)
function withoutAccents(char) {
    return char.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function matches(typed, expected) {
    return typed === expected || typed === withoutAccents(expected);
}

function handleChar(typed) {
    if (modalOpen()) return;

    const now = Date.now();
    if (state.lastKeyAt) {
        const delta = now - state.lastKeyAt;
        if (delta < IDLE_MS) state.activeMs += delta;
    }
    state.lastKeyAt = now;
    state.timer ??= setInterval(renderStats, 250);

    const span = state.spans[state.index];
    const expected = state.quote[state.index];
    const prev = state.index > 0 ? state.quote[state.index - 1] : state.prevChar;
    state.keystrokes++;

    if (matches(typed, expected)) {
        recordPair(prev, expected, null);
        state.erredHere = false;
        span.classList.remove('current', 'incorrect');
        span.classList.add('correct');
        state.typed++;
        state.index++;
        moveCursor();
    } else {
        state.errors++;
        recordPair(prev, expected, typed);
        state.erredHere = true;
        span.classList.remove('incorrect');
        void span.offsetWidth; // reinicia la animación
        span.classList.add('incorrect');
    }

    renderStats();
}

/* ---------- Registro de combinaciones con errores ---------- */

// Clave: [letra anterior, letra esperada]. Por cada combinación se guarda
// cuántas veces se escribió, cuántos fallos hubo y qué teclas se pulsaron mal.
const PAIRS_KEY = 'typo-error-pairs';
let pairs = JSON.parse(localStorage.getItem(PAIRS_KEY) || '{}');

function pairKey(prev, expected) {
    return JSON.stringify([prev.toLowerCase(), expected.toLowerCase()]);
}

// attempts: veces que se completó la combinación
// missed:   de esas, cuántas tuvieron al menos un fallo
// errors:   total de teclas equivocadas; wrong: cuáles fueron
// wrong = tecla equivocada, o null cuando por fin se acierta
function recordPair(prev, expected, wrong) {
    const key = pairKey(prev, expected);
    const entry = pairs[key] ??= { attempts: 0, missed: 0, errors: 0, wrong: {} };
    if (wrong === null) {
        entry.attempts++;
        if (state.erredHere) entry.missed++;
    } else {
        entry.errors++;
        entry.wrong[wrong] = (entry.wrong[wrong] ?? 0) + 1;
    }
    localStorage.setItem(PAIRS_KEY, JSON.stringify(pairs));
}

const showChar = c => (c === ' ' ? '␣' : c === '' ? 'inicio' : c);

function renderErrors() {
    const tbody = document.getElementById('errors-body');
    const rows = Object.entries(pairs)
        .filter(([, e]) => e.errors > 0)
        .sort(([, a], [, b]) => b.errors - a.errors || b.missed / (b.attempts || 1) - a.missed / (a.attempts || 1))
        .slice(0, 30);

    document.getElementById('errors-empty').hidden = rows.length > 0;
    document.getElementById('errors-table').hidden = rows.length === 0;

    tbody.replaceChildren(...rows.map(([key, e]) => {
        const [prev, expected] = JSON.parse(key);
        const wrong = Object.entries(e.wrong)
            .sort(([, a], [, b]) => b - a)
            .map(([k, n]) => `${showChar(k)}${n > 1 ? ` ×${n}` : ''}`)
            .join(', ');
        const rate = e.attempts ? Math.round((e.missed / e.attempts) * 100) : 100;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="pair"><kbd></kbd> → <kbd></kbd></td>
            <td class="num">${e.errors}</td>
            <td class="num">${e.attempts}</td>
            <td class="num">${rate}%</td>
            <td class="wrong"></td>`;
        const [a, b] = tr.querySelectorAll('kbd');
        a.textContent = showChar(prev);
        b.textContent = showChar(expected);
        tr.querySelector('.wrong').textContent = wrong;
        return tr;
    }));
}

const errorsModal = document.getElementById('errors');

function openErrors() {
    renderErrors();
    errorsModal.hidden = false;
}

function closeErrors() {
    errorsModal.hidden = true;
    els.input.focus();
}

document.getElementById('open-errors').addEventListener('click', openErrors);
document.getElementById('close-errors').addEventListener('click', closeErrors);
document.getElementById('clear-errors').addEventListener('click', () => {
    if (!confirm('¿Borrar todo el historial de errores?')) return;
    pairs = {};
    localStorage.removeItem(PAIRS_KEY);
    renderErrors();
});
errorsModal.addEventListener('click', e => {
    if (e.target === errorsModal) closeErrors();
});

const modalOpen = () => theoryOpen || !errorsModal.hidden;

/* ---------- Teoría: posición de los dedos ---------- */

let theoryOpen = false;
const theory = {
    overlay: document.getElementById('theory'),
    board: document.querySelector('#theory .board'),
    keyboard: document.getElementById('theory-keyboard')
};

const ALL_FINGERS = ['lpinky','lring','lmiddle','lindex','lthumb','rthumb','rindex','rmiddle','rring','rpinky'];

// Estado por defecto: los 10 dedos sobre la fila guía y los pulgares en el espacio
function showHomePosition() {
    lightUp(theory.board, [...L().home, 'space'], ALL_FINGERS);
}

// Muestra todas las teclas que corresponden a un dedo
function showFinger(finger) {
    const keys = L().rows.flat().filter(k => fingerOf(k) === finger);
    const fingers = finger === 'thumb' ? ['lthumb', 'rthumb'] : [finger];
    lightUp(theory.board, keys, fingers);
}

function renderTheory() {
    buildKeyboard(theory.keyboard);
    showHomePosition();
}

function openTheory() {
    theoryOpen = true;
    theory.overlay.hidden = false;
    renderTheory();
}

function closeTheory() {
    theoryOpen = false;
    theory.overlay.hidden = true;
    els.input.focus();
}


// Pasar el ratón por una tecla o un dedo muestra el grupo de ese dedo
theory.board.addEventListener('mouseover', e => {
    const key = e.target.closest('.key');
    const finger = e.target.closest('.finger');
    if (key) showFinger(fingerOf(key.dataset.key));
    else if (finger) {
        const f = finger.dataset.finger;
        showFinger(f.endsWith('thumb') ? 'thumb' : f);
    }
});
theory.board.addEventListener('mouseleave', showHomePosition);

document.getElementById('open-theory').addEventListener('click', openTheory);
document.getElementById('close-theory').addEventListener('click', closeTheory);
theory.overlay.addEventListener('click', e => {
    if (e.target === theory.overlay) closeTheory();
});

/* ---------- Entrada ---------- */

// Consume lo escrito una sola vez. Con teclas muertas (´ + a) Chrome y Safari
// disparan input/compositionend en distinto orden; quien llegue primero lo procesa.
function flushInput() {
    const value = els.input.value;
    els.input.value = '';
    [...value].forEach(handleChar);
}

els.input.addEventListener('input', e => {
    if (e.isComposing) return;
    flushInput();
});

els.input.addEventListener('compositionend', () => setTimeout(flushInput, 0));

document.addEventListener('keydown', e => {
    if (modalOpen()) {
        if (e.key === 'Escape') theoryOpen ? closeTheory() : closeErrors();
        return;
    }
    if (e.key === 'Tab') { e.preventDefault(); start(); }
});

els.restart.addEventListener('click', start);

document.querySelectorAll('.layout-switch button').forEach(btn =>
    btn.addEventListener('click', () => setLayout(btn.dataset.layout)));

// Un solo botón que recorre los modos en orden
const modeButton = document.getElementById('mode-button');
modeButton.addEventListener('click', () => {
    const ids = Object.keys(MODES);
    setMode(ids[(ids.indexOf(mode) + 1) % ids.length]);
});

els.toggle.addEventListener('click', () => {
    const dark = document.body.classList.toggle('dark-mode');
    els.toggle.textContent = dark ? 'Modo claro' : 'Modo oscuro';
    localStorage.setItem('typo-theme', dark ? 'dark' : 'light');
    els.input.focus();
});

document.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    els.input.focus();
});

if (localStorage.getItem('typo-theme') === 'dark') {
    document.body.classList.add('dark-mode');
    els.toggle.textContent = 'Modo claro';
}

setLayout(layout);
buildHand(els.handLeft, 'l');
buildHand(els.handRight, 'r');
buildHand(document.getElementById('theory-hand-left'), 'l');
buildHand(document.getElementById('theory-hand-right'), 'r');
setMode(mode);

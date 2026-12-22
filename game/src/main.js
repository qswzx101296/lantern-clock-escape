// main.js — The Lantern Clock Room: game state, the puzzle chain, input.
// One room, three locks on the door, a clue in plain sight (the stopped
// clock reads 7:24; a moon hangs over the painted ferry), a keypad safe,
// letter dials on the chain, and an inventory bar of everything found.
//
// Chain: desk drawer -> brass key -> clock case -> torn note + screwdriver
//        -> screwdriver takes the padlock plate off (lock 1)
//        -> keypad safe, code from the clock face -> iron key
//        -> letter dials spell what hangs over the ferry (lock 2)
//        -> iron key in the door (lock 3) -> dawn.

import {
  W, H, ITEMS, ITEM_ORDER, CODE, DIAL_WORD, DIAL_START, HOTSPOTS, HUD_BUTTONS,
  inventorySlot, PANELS, closeButton, keypadKeys, dialWheels,
  TITLE_START, WIN_AGAIN, inside, hotspotById,
} from './layout.js';
import { draw } from './render.js';
import { RoomAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new RoomAudio();

function freshState() {
  return {
    mode: 'title',            // title | playing | won
    overlay: null,            // note | clock | keypad | dial | help
    inventory: [],
    selected: null,
    flags: { drawer: false, clock: false, safe: false, padlock: false, chain: false, door: false },
    codeEntry: '',
    dial: [...DIAL_START],
    dialFocus: 0,
    clicks: 0,
    elapsed: 0,
    startedAt: 0,
    hintsUsed: 0,
    hintStage: 0,
    stars: 0,
    message: 'The door has locked itself again. Search the room.',
    objective: 'Objective: open all three locks',
    hoverId: null,
    hoverButton: null,
    hoverItem: null,
    hoverKey: null,
    hoverDial: null,
    lampOn: true,
    muted: false,
    shakeUntil: 0,
    seenPainting: false,
    seenClock: false,
    flavorCount: {},
  };
}
let state = freshState();

function say(message) {
  state.message = message;
  if (statusEl) statusEl.textContent = message;
}
function has(item) { return state.inventory.includes(item); }
function give(item) {
  if (!has(item)) state.inventory.push(item);
  state.selected = item;
}
function locksOpen() {
  return [state.flags.padlock, state.flags.chain, state.flags.door].filter(Boolean).length;
}
function updateObjective() {
  const f = state.flags;
  if (f.door) state.objective = 'All locks open — dawn!';
  else if (!f.drawer) state.objective = 'Objective: search the room';
  else if (!f.clock) state.objective = 'Objective: use the brass key';
  else if (!f.safe) state.objective = 'Objective: open the keypad safe';
  else if (!f.padlock || !f.chain) state.objective = `Objective: free the door (${locksOpen()}/3)`;
  else state.objective = 'Objective: iron key in the door';
}

function start() {
  const keepMuted = state.muted;
  state = freshState();
  state.muted = keepMuted;
  state.mode = 'playing';
  state.startedAt = performance.now();
  say('Locked in. The clock has stopped, the lamp is lit, and the door wears three locks.');
  updateObjective();
}
function restart() {
  audio.ensure();
  start();
  audio.click();
}

function win() {
  state.mode = 'won';
  state.overlay = null;
  state.elapsed = (performance.now() - state.startedAt) / 1000;
  const score = state.elapsed + state.clicks * 2 + state.hintsUsed * 45;
  state.stars = score < 240 ? 3 : score < 480 ? 2 : 1;
  say('The iron key turns. Dawn, rooftops, freedom.');
  updateObjective();
  audio.creak();
  setTimeout(() => audio.chime(), 450);
}

// ------------------------------------------------------------- puzzle steps
function openDrawer() {
  if (state.flags.drawer) {
    say(has('brassKey')
      ? 'The drawer holds only dust and a pencil now.'
      : 'An empty drawer, apart from dust and a pencil.');
    audio.drawer();
    return;
  }
  state.flags.drawer = true;
  give('brassKey');
  say('Inside the desk drawer: a brass key, still warm from the lamp. Taken.');
  audio.drawer();
  setTimeout(() => audio.keyJingle(), 180);
  updateObjective();
}

function touchClock() {
  state.seenClock = true;
  if (!state.flags.clock) {
    if (has('brassKey')) {
      state.flags.clock = true;
      give('note');
      state.inventory.push('screwdriver');
      say('The brass key opens the pendulum case. Inside: a torn note and a screwdriver. Taken both.');
      audio.unlock();
      setTimeout(() => audio.paper(), 220);
      updateObjective();
      return;
    }
    state.overlay = 'clock';
    say('The clock stopped at 7:24. A small brass lock guards the pendulum case.');
    audio.click();
    return;
  }
  state.overlay = 'clock';
  say('Seven twenty-four, forever. The case stands open and empty.');
  audio.click();
}

function touchSafe() {
  if (state.flags.safe) {
    say(has('ironKey')
      ? 'The safe stands open: a ledger, coin rolls, and no more keys.'
      : 'The safe stands open.');
    audio.clunk();
    return;
  }
  state.overlay = 'keypad';
  say('A keypad safe. Four digits. The note said the clock knows them.');
  audio.click();
}

function pressKeypad(label) {
  if (state.flags.safe) return;
  if (label === 'C') {
    state.codeEntry = '';
    audio.keypadBeep();
    return;
  }
  if (label === 'DEL') {
    state.codeEntry = state.codeEntry.slice(0, -1);
    audio.keypadBeep();
    return;
  }
  if (!/^[0-9]$/.test(label) || state.codeEntry.length >= 4) return;
  state.codeEntry += label;
  audio.keypadBeep();
  if (state.codeEntry.length === 4) {
    if (state.codeEntry === CODE) {
      state.flags.safe = true;
      give('ironKey');
      state.overlay = null;
      say('0724 — the safe sighs open. Inside, on the ledger: a heavy iron key. Taken.');
      audio.unlock();
      setTimeout(() => audio.keyJingle(), 240);
      updateObjective();
    } else {
      state.shakeUntil = performance.now() / 1000 + 0.45;
      say(`The keypad buzzes: ${state.codeEntry} is wrong. The stopped clock holds the figures.`);
      state.codeEntry = '';
      audio.error();
    }
  }
}

function touchPadlock() {
  if (state.flags.padlock) {
    say('Lock 1 is dealt with — plate off, padlock hanging open.');
    audio.click();
    return;
  }
  if (has('screwdriver')) {
    state.flags.padlock = true;
    say('Four screws, one by one. The hasp plate comes away in your hand — lock 1 is open.');
    audio.screw();
    setTimeout(() => audio.clunk(), 560);
    updateObjective();
    return;
  }
  say('Lock 1: a padlock on a screwed hasp plate. No key in sight — but those screws look ordinary.');
  audio.clunk();
}

function cycleDial(index, dir) {
  if (state.flags.chain) return;
  const cur = state.dial[index].charCodeAt(0) - 65;
  state.dial[index] = String.fromCharCode(65 + ((cur + dir + 26) % 26));
  state.dialFocus = index;
  audio.dialClick();
  if (state.dial.join('') === DIAL_WORD) {
    state.flags.chain = true;
    state.overlay = null;
    say('M-O-O-N. The dials click as one and the chain slithers to the floor — lock 2 is open.');
    audio.chain();
    setTimeout(() => audio.unlock(), 320);
    updateObjective();
  }
}

function touchDial() {
  if (state.flags.chain) {
    say('Lock 2 is dealt with — the chain lies loose on the floorboards.');
    audio.chain();
    return;
  }
  state.overlay = 'dial';
  say(state.seenPainting
    ? 'Four letter wheels. Something hangs over the ferry in the painting…'
    : 'Four letter wheels hold the chain. A word, then — but which?');
  audio.click();
}

function touchKeyhole() {
  if (state.flags.door) return;
  if (!has('ironKey')) {
    say('Lock 3: a heavy iron keyhole. The brass key is far too small for this.');
    audio.clunk();
    return;
  }
  const blockers = [];
  if (!state.flags.padlock) blockers.push('the padlock plate');
  if (!state.flags.chain) blockers.push('the chain');
  if (blockers.length) {
    say(`The iron key turns halfway, but ${blockers.join(' and ')} still hold${blockers.length > 1 ? '' : 's'} the door.`);
    audio.clunk();
    return;
  }
  state.flags.door = true;
  audio.unlock();
  win();
}

const FLAVOR = {
  window: [
    'Moonlight over the rooftops. The street below is empty; dawn is not far off.',
    'A cat crosses a far roof, entirely unbothered by locks.',
    'Your breath fogs the glass. Somewhere out there is breakfast.',
  ],
  books: [
    'Horology, astronomy, and one novel with the last page torn out.',
    'A shelf of repair manuals. Nothing hollow, nothing hidden — you checked twice.',
    '\u201cThe Night Ferry, and Other Paintings.\u201d The plate under the picture is brass.',
  ],
  painting: [
    '\u201cThe Night Ferry.\u201d A boat, a lantern, and a great round moon hanging over the water.',
    'The moon in the painting is painted bigger than life. The artist wanted it noticed.',
  ],
  desk: [
    'Gear sketches, cold tea, spectacles. The clockmaker left in a hurry — or was locked in too.',
    'Ink, paper, and a half-mended escapement. No keys on the desktop.',
  ],
  lamp: [
    'You trim the wick. The flame steadies and the room feels smaller and warmer.',
    'Lamp oil, brass, glass. It has burned all night for someone.',
  ],
  rug: [
    'Under the rug: floorboards, dust, and a button. No trapdoor, sadly.',
    'The rug has seen a hundred years of pacing. It offers no key.',
  ],
  door: [
    'Oak, iron studs, three locks. A thread of dawn-light runs underneath.',
    'You knock. Nobody knocks back. It is just you and the locks.',
  ],
};

function flavor(id) {
  const lines = FLAVOR[id];
  if (!lines) return;
  const n = state.flavorCount[id] || 0;
  state.flavorCount[id] = n + 1;
  say(lines[Math.min(n, lines.length - 1)]);
  if (id === 'painting') state.seenPainting = true;
  if (id === 'lamp') {
    state.lampOn = !state.lampOn;
    say(state.lampOn
      ? 'You relight the lamp. The room exhales.'
      : 'You snuff the lamp. Moonlight takes over — pretty, but harder to search by.');
  }
  audio.click();
}

function clickHotspot(id) {
  if (state.mode !== 'playing' || state.overlay) return;
  state.clicks++;
  switch (id) {
    case 'drawer': openDrawer(); break;
    case 'clock': touchClock(); break;
    case 'safe': touchSafe(); break;
    case 'padlock': touchPadlock(); break;
    case 'dial': touchDial(); break;
    case 'keyhole': touchKeyhole(); break;
    case 'door':
      if (has('ironKey') && state.flags.padlock && state.flags.chain) touchKeyhole();
      else flavor('door');
      break;
    default: flavor(id);
  }
}

// --------------------------------------------------------------------- hints
const HINTS = [
  'Start with the furniture that opens. A desk usually keeps its secrets in a drawer.',
  'The brass key is small and warm. What else in this room has a small brass lock?',
  'Read the torn note in your inventory. It explains both the safe and the chain.',
  'The safe code is the time on the stopped clock, four figures: hour, then minutes.',
  'The chain wants the word for what hangs over the ferry in the painting.',
  'The padlock plate is only screwed on. You are carrying exactly the tool for that.',
  'All three locks dealt with? The iron key belongs in the door itself.',
];
function hint() {
  if (state.mode !== 'playing') return;
  const f = state.flags;
  let stage = 0;
  if (f.drawer && !f.clock) stage = 1;
  else if (f.clock && !has('ironKey')) stage = state.hintStage >= 3 ? 3 : 2;
  else if (f.safe && !f.chain) stage = 4;
  else if (f.safe && f.chain && !f.padlock) stage = 5;
  else if (f.padlock && f.chain) stage = 6;
  else if (f.clock && f.safe) stage = 4;
  state.hintStage = Math.max(state.hintStage, stage);
  state.hintsUsed++;
  say(`Hint: ${HINTS[Math.min(state.hintStage, HINTS.length - 1)]}`);
  if (state.hintStage < 3 && f.clock && !f.safe) state.hintStage = 3;
  audio.paper();
}

// --------------------------------------------------------------------- input
function toStage(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return {
    x: (ev.clientX - rect.left - ox) / scale,
    y: (ev.clientY - rect.top - oy) / scale,
  };
}

function hitTest(x, y) {
  // Returns {kind, id} for the topmost interactive thing at a point.
  if (state.mode === 'title') {
    if (inside(x, y, TITLE_START)) return { kind: 'button', id: 'start' };
    return null;
  }
  for (const b of HUD_BUTTONS) if (inside(x, y, b)) return { kind: 'button', id: b.id };
  if (state.overlay) {
    const p = PANELS[state.overlay];
    if (inside(x, y, closeButton(p))) return { kind: 'close' };
    if (state.overlay === 'keypad') {
      for (const key of keypadKeys()) if (inside(x, y, key)) return { kind: 'key', id: key.label };
    }
    if (state.overlay === 'dial') {
      for (const wheel of dialWheels()) {
        if (inside(x, y, wheel.up)) return { kind: 'dial', id: wheel.index, dir: 1 };
        if (inside(x, y, wheel.down)) return { kind: 'dial', id: wheel.index, dir: -1 };
        if (inside(x, y, wheel.wheel)) return { kind: 'dial', id: wheel.index, dir: y < wheel.wheel.y + wheel.wheel.h / 2 ? 1 : -1 };
      }
    }
    return { kind: 'panel' };
  }
  if (state.mode === 'won') {
    if (inside(x, y, WIN_AGAIN)) return { kind: 'button', id: 'again' };
    return null;
  }
  for (let i = 0; i < ITEM_ORDER.length; i++) {
    if (inside(x, y, inventorySlot(i))) return { kind: 'item', id: ITEM_ORDER[i] };
  }
  for (let i = HOTSPOTS.length - 1; i >= 0; i--) {
    if (inside(x, y, HOTSPOTS[i])) return { kind: 'hotspot', id: HOTSPOTS[i].id };
  }
  return null;
}

function selectItem(id) {
  if (!has(id)) {
    say('That slot is still empty. The room is hiding something.');
    audio.click();
    return;
  }
  if (id === 'note') {
    state.selected = 'note';
    state.overlay = 'note';
    say('The torn note, in the clockmaker\u2019s careful hand.');
    audio.paper();
    return;
  }
  state.selected = state.selected === id ? null : id;
  say(state.selected
    ? `${ITEMS[id].name} in hand. ${ITEMS[id].blurb} Now click where it belongs.`
    : `${ITEMS[id].name} put away.`);
  audio.click();
}

canvas.addEventListener('pointermove', (ev) => {
  const { x, y } = toStage(ev);
  const hit = hitTest(x, y);
  state.hoverId = hit && hit.kind === 'hotspot' ? hit.id : null;
  state.hoverButton = hit && hit.kind === 'button' ? hit.id : null;
  state.hoverItem = hit && hit.kind === 'item' ? hit.id : null;
  state.hoverKey = hit && hit.kind === 'key' ? hit.id : null;
  state.hoverDial = hit && hit.kind === 'dial' ? `${hit.id}${hit.dir > 0 ? 'u' : 'd'}` : null;
  canvas.style.cursor = hit && hit.kind !== 'panel' ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (ev) => {
  audio.ensure();
  const { x, y } = toStage(ev);
  const hit = hitTest(x, y);
  if (!hit) return;
  if (hit.kind === 'button') {
    if (hit.id === 'start' || hit.id === 'again') { start(); audio.click(); }
    else if (hit.id === 'hint') hint();
    else if (hit.id === 'help') { state.overlay = state.overlay === 'help' ? null : 'help'; audio.click(); }
    else if (hit.id === 'mute') toggleMute();
    return;
  }
  if (state.mode !== 'playing') return;
  if (hit.kind === 'close') { state.overlay = null; audio.click(); return; }
  if (hit.kind === 'key') { state.clicks++; pressKeypad(hit.id); return; }
  if (hit.kind === 'dial') { state.clicks++; cycleDial(hit.id, hit.dir); return; }
  if (hit.kind === 'panel') return;
  if (hit.kind === 'item') { state.clicks++; selectItem(hit.id); return; }
  if (hit.kind === 'hotspot') clickHotspot(hit.id);
});

function toggleMute() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  say(state.muted ? 'Sound off. The clock ticks on, unheard.' : 'Sound on.');
}

window.addEventListener('keydown', (ev) => {
  const key = ev.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) ev.preventDefault();
  audio.ensure();
  if (state.mode === 'title' && (key === 'Enter' || key === ' ')) { start(); return; }
  if (state.mode !== 'playing') {
    if (key === 'm' || key === 'M') toggleMute();
    else if (key === 'r' || key === 'R') restart();
    return;
  }
  if (key === 'Escape') { state.overlay = null; audio.click(); return; }
  // Overlay typing wins over the global letter shortcuts: the dial word
  // itself contains M, and H/I/R are letters a player may type there.
  if (state.overlay === 'keypad') {
    if (/^[0-9]$/.test(key)) { state.clicks++; pressKeypad(key); }
    else if (key === 'Backspace') pressKeypad('DEL');
    else if (key === 'c' || key === 'C') pressKeypad('C');
    return;
  }
  if (state.overlay === 'dial') {
    if (key === 'ArrowLeft') state.dialFocus = (state.dialFocus + 3) % 4;
    else if (key === 'ArrowRight' || key === 'Tab') { ev.preventDefault(); state.dialFocus = (state.dialFocus + 1) % 4; }
    else if (key === 'ArrowUp') { state.clicks++; cycleDial(state.dialFocus, 1); }
    else if (key === 'ArrowDown') { state.clicks++; cycleDial(state.dialFocus, -1); }
    else if (/^[a-zA-Z]$/.test(key)) {
      state.dial[state.dialFocus] = key.toUpperCase();
      state.clicks++;
      audio.dialClick();
      if (state.dial.join('') === DIAL_WORD) cycleDial(state.dialFocus, 0);
      else state.dialFocus = Math.min(3, state.dialFocus + 1);
    }
    return;
  }
  if (key === 'h' || key === 'H') { state.overlay = state.overlay === 'help' ? null : 'help'; audio.click(); return; }
  if (state.overlay) return;
  if (key === 'm' || key === 'M') { toggleMute(); return; }
  if (key === 'r' || key === 'R') { restart(); return; }
  if (key === 'i' || key === 'I') { hint(); return; }
  if (/^[1-4]$/.test(key)) selectItem(ITEM_ORDER[Number(key) - 1]);
});

// ---------------------------------------------------------- screenshot shots
// ?shot=1..4 stages real game states for the entry screenshots. Each one
// is reached by setting the same flags and inventory real play produces.
function stageShot(n) {
  state = freshState();
  if (n === 1) {
    state.mode = 'title';
    say('The door has locked itself again. Search the room.');
    return;
  }
  state.mode = 'playing';
  state.startedAt = performance.now();
  state.flags.drawer = true;
  state.inventory = ['brassKey', 'note', 'screwdriver'];
  state.flags.clock = true;
  state.seenClock = true;
  state.seenPainting = true;
  if (n === 2) {
    state.flags.padlock = true;               // one of the three locks open
    state.selected = 'note';
    state.overlay = 'note';                   // the clue, readable
    state.clicks = 9;
    state.elapsed = 134;
    state.startedAt = performance.now() - state.elapsed * 1000;
    say('Lock 1 is open. The note explains the safe and the chain.');
  } else if (n === 3) {
    state.flags.padlock = true;
    state.overlay = 'keypad';                 // code half-entered
    state.codeEntry = '072';
    state.selected = 'screwdriver';
    state.clicks = 17;
    state.elapsed = 221;
    state.startedAt = performance.now() - state.elapsed * 1000;
    say('The stopped clock reads 7:24 — four figures for the safe.');
  } else if (n === 4) {
    state.flags.padlock = true;
    state.flags.chain = true;
    state.flags.safe = true;
    state.flags.door = true;
    state.dial = DIAL_WORD.split('');
    state.inventory = ['brassKey', 'note', 'screwdriver', 'ironKey'];
    state.selected = 'ironKey';
    state.clicks = 26;
    state.elapsed = 312;
    state.hintsUsed = 1;
    state.stars = 3;
    state.mode = 'won';
    say('The iron key turns. Dawn, rooftops, freedom.');
  }
  updateObjective();
}

// --------------------------------------------------------------------- loop
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) stageShot(Number(shotParam));

function frame(nowMs) {
  if (state.mode === 'playing') {
    state.elapsed = (nowMs - state.startedAt) / 1000;
  }
  audio.maybeTick(nowMs, state.mode === 'playing' && !state.overlay);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const ox = (canvas.width - W * scale) / 2;
  const oy = (canvas.height - H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#17100b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  draw(ctx, state, nowMs / 1000);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for smoke tests: drive the real puzzle functions headlessly.
window.lanternClock = {
  get state() { return state; },
  start,
  restart,
  clickHotspot,
  pressKeypad,
  cycleDial,
  selectItem,
  hint,
  hotspotById,
  stageShot,
};

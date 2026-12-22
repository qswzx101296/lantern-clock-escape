// layout.js — the room's geometry in one place, shared by the renderer
// (which draws it) and the input code (which hit-tests it), so a hotspot
// always sits exactly on the furniture it belongs to.
// Logical stage: 1280 x 720, letterboxed to fit any desktop window.

export const W = 1280;
export const H = 720;

export const ITEMS = {
  brassKey: { name: 'Brass key', blurb: 'Small, warm, smells of lamp oil.' },
  note: { name: 'Torn note', blurb: 'The clockmaker\u2019s hand. Click to read.' },
  screwdriver: { name: 'Screwdriver', blurb: 'Flat head, well used.' },
  ironKey: { name: 'Iron key', blurb: 'Heavy. This one fits the door.' },
};
export const ITEM_ORDER = ['brassKey', 'note', 'screwdriver', 'ironKey'];

export const CODE = '0724';        // the stopped clock reads 7:24
export const DIAL_WORD = 'MOON';   // what hangs over the painted sea
export const DIAL_START = ['S', 'T', 'A', 'R'];

// Clickable regions of the room, back-to-front order matters for overlap:
// later entries win when regions overlap (door locks sit on the door).
export const HOTSPOTS = [
  { id: 'window', label: 'Window \u2014 moonlit rooftops', x: 148, y: 92, w: 214, h: 252 },
  { id: 'books', label: 'Bookshelf', x: 392, y: 112, w: 168, h: 388 },
  { id: 'painting', label: 'Painting \u2014 \u201cThe Night Ferry\u201d', x: 736, y: 96, w: 196, h: 168 },
  { id: 'clock', label: 'Grandfather clock', x: 584, y: 66, w: 124, h: 456 },
  { id: 'safe', label: 'Iron safe \u2014 keypad lock', x: 752, y: 330, w: 164, h: 178 },
  { id: 'desk', label: 'Desk', x: 108, y: 452, w: 356, h: 128 },
  { id: 'drawer', label: 'Desk drawer', x: 318, y: 492, w: 128, h: 62 },
  { id: 'lamp', label: 'Oil lamp', x: 150, y: 372, w: 84, h: 96 },
  { id: 'rug', label: 'Worn rug', x: 470, y: 556, w: 420, h: 78 },
  { id: 'door', label: 'Locked door', x: 986, y: 84, w: 196, h: 486 },
  { id: 'padlock', label: 'Lock 1 \u2014 padlock & hasp plate', x: 982, y: 196, w: 104, h: 92 },
  { id: 'dial', label: 'Lock 2 \u2014 chain & letter dials', x: 976, y: 300, w: 216, h: 96 },
  { id: 'keyhole', label: 'Lock 3 \u2014 iron keyhole', x: 1006, y: 428, w: 92, h: 92 },
];

export function hotspotById(id) {
  return HOTSPOTS.find((h) => h.id === id) || null;
}

// HUD buttons (top-right) and the inventory bar (bottom).
export const HUD_BUTTONS = [
  { id: 'hint', label: 'Hint', x: 1012, y: 14, w: 78, h: 34 },
  { id: 'help', label: 'Help', x: 1098, y: 14, w: 66, h: 34 },
  { id: 'mute', label: 'Sound', x: 1172, y: 14, w: 84, h: 34 },
];
export const INVENTORY = { x: 330, y: 640, slot: 92, gap: 14, h: 66 };
export function inventorySlot(i) {
  return { x: INVENTORY.x + i * (INVENTORY.slot + INVENTORY.gap), y: INVENTORY.y, w: INVENTORY.slot, h: INVENTORY.h };
}

// Overlay panels, centred on the stage.
export const PANELS = {
  note: { x: 390, y: 120, w: 500, h: 430 },
  clock: { x: 430, y: 84, w: 420, h: 520 },
  keypad: { x: 460, y: 108, w: 360, h: 500 },
  dial: { x: 360, y: 150, w: 560, h: 390 },
  help: { x: 340, y: 110, w: 600, h: 470 },
  win: { x: 196, y: 150, w: 520, h: 400 },
};
export function closeButton(panel) {
  return { x: panel.x + panel.w - 46, y: panel.y + 12, w: 34, h: 34 };
}

// Keypad overlay: display strip plus a 3x4 grid of keys.
export function keypadKeys() {
  const p = PANELS.keypad;
  const keys = [];
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'DEL'];
  labels.forEach((label, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    keys.push({ label, x: p.x + 42 + col * 96, y: p.y + 168 + row * 76, w: 84, h: 64 });
  });
  return keys;
}

// Dial overlay: four letter wheels, each with an up and a down arrow.
export function dialWheels() {
  const p = PANELS.dial;
  const wheels = [];
  for (let i = 0; i < 4; i++) {
    const cx = p.x + 96 + i * 124;
    wheels.push({
      index: i,
      cx,
      up: { x: cx - 34, y: p.y + 128, w: 68, h: 40 },
      wheel: { x: cx - 46, y: p.y + 176, w: 92, h: 104 },
      down: { x: cx - 34, y: p.y + 288, w: 68, h: 40 },
    });
  }
  return wheels;
}

export const TITLE_START = { x: 520, y: 468, w: 240, h: 58 };
export const WIN_AGAIN = { x: 356, y: 468, w: 200, h: 52 };

export function inside(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

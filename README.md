[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/qswzx101296/lantern-clock-escape/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/qswzx101296/lantern-clock-escape/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

# The Lantern Clock Room

A one-room escape game in a single frame. You wake locked in a clockmaker's
study at night: a moonlit window, a bookshelf, a grandfather clock stopped
at 7:24, an oil lamp burning on the desk, a painting of a moonlit ferry,
an iron safe with a keypad — and a door wearing **three locks**.

## How to play

Open `game/index.html` in a desktop browser (or serve this folder with
`node serve.ts` and visit the local address it prints). No network, no
build step, no external assets — every pixel and sound is generated in code.

- **Search the room** — click furniture to look closer; hovering names
  what you can touch.
- **Inventory** — found items land in the bar at the bottom. Click one
  (or press `1`–`4`) to hold it, then click where it belongs.
- **The clue in plain sight** — the stopped clock and the painting are
  both telling you something. A torn note explains how to listen.
- **Keypad** — the safe wants a four-digit code; click its keys or type
  digits on your keyboard.
- **Letter dials** — the chain wants a four-letter word; click the wheels
  or use arrow keys (`←` `→` choose, `↑` `↓` turn).
- **Three locks** — a padlock on a screwed hasp plate, a letter-dial
  chain, and an iron keyhole. Open all three before dawn.

Keys: `H` help · `I` hint · `M` sound · `R` restart · `Esc` close a panel.

A timer, click counter and lock tracker run in the top bar; escaping
earns a star rating based on time, clicks and hints used. Sound is fully
synthesized with WebAudio — drawer slides, key jingles, dial clicks,
chain rattle, a creaking door and a dawn chime.

## Screenshots

| | |
|---|---|
| ![Title over the lamplit room](screenshots/1-title.jpg) | ![Mid-escape, reading the torn note](screenshots/2-note.jpg) |
| ![Entering the safe code](screenshots/3-keypad.jpg) | ![Escaped at dawn](screenshots/4-escaped.jpg) |

## Structure

- `game/index.html` — the page (canvas + status line).
- `game/src/layout.js` — room geometry, hotspots, overlay layouts.
- `game/src/render.js` — the whole room painted on canvas: furniture,
  locks, inventory, HUD and zoom panels.
- `game/src/main.js` — game state, the puzzle chain, input, hints and
  the `?shot=1..4` screenshot staging.
- `game/src/audio.js` — synthesized sound effects and the clock tick.
- `main.ts` / `serve.ts` / `vendor/` — the make.fun kit entry points,
  unchanged; `main.ts` copies `game/` and `screenshots/` out and writes
  the dossier.

# Tabla Beat Sequencer

A browser-based tabla rhythm sequencer for creating, editing, and playing Indian
rhythmic patterns. The app uses the Web Audio API to synthesize tabla bols in
real time, so it does not require audio samples or a backend service.

## Live demo

The project is hosted on Cloudflare Pages:

**[tabla-sequencer.pages.dev](https://tabla-sequencer.pages.dev)**

## Features

- Play and stop patterns while the drums light up where each stroke lands and
  the current beat travels around the rim of the dayan.
- Tap the drawn tabla to play Na, Tin, TeTe, Ge, and Ke by hand.
- Edit individual tabla strokes in the step sequencer, as strong, medium, or
  soft strokes. Each is drawn as the drum it uses: teal for bayan, pink for
  dayan, half and half for both.
- Split any beat into two halves, so one beat can hold Dha then TeTe.
- Adjust tempo from 40 to 480 BPM.
- Repeat a taal for up to 8 cycles and vary each one, or build a custom cycle
  of 1 to 64 beats (up to 128 beats in all).
- Start from taal presets:
  - Teentaal (Teen Taal)
  - Jhaptaal
  - Rupak
  - Dadra
  - Keherwa
- Clear a pattern or generate a random pattern.
- Copy a pattern to the clipboard and import it again later.
- Use the app directly in a modern browser without installing dependencies.

## Getting started

### Use the hosted version

Open [tabla-sequencer.pages.dev](https://tabla-sequencer.pages.dev) in a
browser. Click the play button or an individual step to allow the browser to
start audio playback.

### Run locally

This is a static web app. Clone the repository and serve the project directory
with any local HTTP server:

```bash
git clone https://github.com/scgon/tabla-beat-sequencer.git
cd tabla-beat-sequencer
npx serve .
```

Then open the local URL shown by the server.

Opening `index.html` directly may also work, but using a local server provides
the most consistent browser behavior.

## How to use

1. Pick a taal at the top. The app opens with Teental.
2. Click or drag across the grid to add or remove strokes. Choose **Strong**,
   **Medium**, or **Soft** for new strokes, or right-click a stroke to change it.
   The button at the end of a row changes every stroke in that row,
   and the strokes you add to it next.
3. Click **½** under a beat number to split that beat into two halves, and
   click it again to join them. **Split all beats** does this for the whole pattern.
4. Set the tempo and number of cycles beside the drums. A new cycle starts as a
   copy of the last one. Pick **Custom** to also choose the beats per cycle; it
   starts from the pattern already in the grid.
5. Press **Play** or the space bar to hear the pattern, and again to stop.
6. Use **Copy** to save a pattern as text, then use **Import** to restore it.

## How the sounds are made

Every stroke is synthesized from the vibration modes of a tabla head plus a
short burst of finger noise. The values live in the `STROKES` table in
`js/strokes.js`: each mode has a frequency, a level, and a fade time.

They were set by measuring recorded strokes from several players and tablas:

- **Na** is led by the 3rd harmonic of the dayan, **Tin** by the 2nd, and
  **Tun** by the fundamental, which rings for about two seconds.
- **Ge** has one strong bass tone that settles slightly in pitch after the hit.
- **Te** and **Ke** are short knocks with no clear pitch.
- A new stroke stops whatever is still ringing on the same drum, as the
  player's hand does.
- Softer strokes are darker as well as quieter, and repeated strokes vary
  slightly.

The reference recordings are the
[4-way Tabla Stroke Classification dataset](https://zenodo.org/record/7110248)
(Rohit, Bhattacharjee and Rao, CC BY 4.0). No audio from it is included here.

## Technology

- HTML
- CSS
- Vanilla JavaScript
- Web Audio API

## Project structure

- `index.html`: the page markup
- `css/`
  - `base.css`: colours, sizes and page-wide defaults
  - `stage.css`: the taal, drums and transport
  - `grid.css`: the toolbar and pattern grid
  - `dialog.css`: the import dialog
  - `responsive.css`: smaller screens and reduced motion
- `js/`
  - `strokes.js`: the stroke table and synthesis
  - `audio.js`: audio output and stroke playback
  - `state.js`: the pattern being edited
  - `grid.js`: drawing and resizing the step grid
  - `stage.js`: the drums, cycle ring and taal details
  - `editing.js`: drag painting and stroke weights
  - `playback.js`: the scheduler and playhead
  - `presets.js`: the taal presets
  - `pattern-text.js`: copying and importing patterns as text
  - `main.js`: event listeners and startup

The scripts are plain (not ES modules) and share one global scope, so keep
`main.js` last in `index.html`. `responsive.css` must also stay the last
stylesheet.

## Development

There is no build step or runtime dependency. Edit the files and reload
the page in a browser to test them. The repository includes an npm test
placeholder, but the project currently has no automated test suite.

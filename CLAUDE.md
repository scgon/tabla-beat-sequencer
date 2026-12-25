# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

There is no build step, linter, dependency or test suite (`npm test` is a placeholder that fails).

```bash
npx serve .                                          # run locally
for f in js/*.js; do node --check "$f" || break; done  # syntax check
```

Changes have to be checked in a browser. Opening `index.html` from disk must keep working too. Cloudflare Pages deploys the repository as it is and reports a check on pull requests.

## Architecture

A static page: markup in `index.html`, styles in `css/`, behaviour in `js/`. The README's "Project structure" says what each file holds.

**One global scope.** The scripts are plain `<script>` tags, not ES modules, so every top-level `const`, `let` and `function` is shared, and names must be unique across files. Functions call into files loaded later (`audio.js` calls `flashDrum` in `stage.js`), which works only because the app starts in `main.js`. Keep `main.js` last. Top-level code in the other files may only declare things, add listeners, or use what is already loaded (`state.js` calls its own `initGrid`). A new file needs its own tag in `index.html`. `responsive.css` must stay the last stylesheet.

**State and drawing.** The pattern lives in plain variables in `state.js`; there is no reactivity.
- `grid[trackId][step]` is `null`, `'high'`, `'med'` or `'low'` (shown as Strong, Medium, Soft). `secondHalfGrid` holds the second half of a beat and is only heard where `splitBeats[step]` is true.
- `steps` is the whole pattern (`cycleBeats * cycles`), and `downbeats` spans all of it. In `PRESETS`, `steps` and `downbeats` describe one cycle.
- Change the size through `setCycleShape` (sets the shape and sliders only) or `resizeCycle` (also moves the strokes and redraws, and restarts playback from the first beat if it was playing). Change splits through `setSplitBeats`, which keeps playback, scroll position and focus. After other structural changes call `rebuildAll()`, which recreates the grid DOM and so drops its scroll position and focus.
- Single-stroke edits skip the rebuild: they update the cell's classes in place and must then call `updateRowWeight`.
- `activePreset === null` means the Custom cycle, the only mode where beats per cycle can change. Set it through `setActivePreset`, which also updates the buttons and taal details.
- New strokes take their weight from `getNewStrokeVelocity`: the row's own entry in `rowVelocities`, else `currentVelocity`.

**Sound.** `STROKES` in `strokes.js` holds the six physical strokes (na, tin, tun, te, ge, ke) as measured drumhead modes; the values come from recordings (see the README), so don't tune them casually. `synthesizeStroke` renders them to buffers, and `audio.js` keeps several takes of each. The 12 rows in `TRACKS` are bols, which `playTablaSound` builds from those strokes, dividing `stepDur` for compound ones. `strike` silences whatever is still ringing on the same drum. Each hit also flashes its area of the drawn drums, so a new physical stroke needs an entry in `hitMarks` (`te` shares `tun`'s).

Things to know before changing the sound:
- Mode levels in `STROKES` are at the moment of impact. Fast-fading modes measure much lower a few milliseconds later, so don't copy levels from a spectrum straight into the table.
- A new compressor fades in and would swallow the first attack. `outputReadyAt` holds back the first stroke, and `startPlayback` holds back the whole pattern so the first beat isn't late against the second. Keep both.
- `playTablaSound` takes loudness (`velocity`) and brightness (`force`) separately. Pass `getStrokeForce(...)` for both, or soft strokes play quietly but stay bright.
- Levels in `playTablaSound` follow recordings: relative to Dha, single ringing strokes sit about 3-4 dB lower and damped ones about 5-7 dB lower. Check for clipping with every row playing at once.
- To measure a sound, render it through an `OfflineAudioContext` assigned to `audioCtx` with `masterGain = null`. Fire the stroke from a `suspend()` callback, not at time zero, and allow for the 0.1 s hold. Measurements don't replace listening, so ask the user to judge by ear.

Adding a bol takes a `TRACKS` entry and a case in `playTablaSound`. A track's `drum` (`both`, `dayan`, `bayan`) sets its icon, and consecutive tracks with the same `drum` form a group in the grid.

Adding a taal takes only a `PRESETS` entry; its button is generated. Rows left out of its `pattern` are empty.

**Playback** is a `setTimeout` chain in `playback.js`, one step per beat, with a second timer for the half beat. That timer checks `splitBeats` when it fires, so splitting a beat during playback never shifts the tempo.

**Pattern text** (`pattern-text.js`) is a saved format that users keep, so older versions must still import. v2 added `DOWNBEATS`; v3 allows split beats written `first/second` and is only written when a beat is split. `BEATS` is the total length, with `CYCLES` separate, so that versions without cycles can still read it. Track ids are part of the format; don't rename them.

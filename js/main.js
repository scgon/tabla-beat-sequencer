// Connects the controls to the app and starts it. Loaded last.

document.getElementById('playBtn').addEventListener('click', () => {
    if (isPlaying) stopPlayback();
    else startPlayback();
});

document.getElementById('tempoSlider').addEventListener('input', (e) => {
    tempo = parseInt(e.target.value);
    updateTempoDisplay();
});

document.getElementById('beatsSlider').addEventListener('input', (e) => {
    resizeCycle(parseInt(e.target.value), cycles);
});

document.getElementById('cyclesSlider').addEventListener('input', (e) => {
    resizeCycle(cycleBeats, parseInt(e.target.value));
});

document.getElementById('clearBtn').addEventListener('click', () => {
    initGrid(steps);
    rebuildAll();
    setNewStrokeVelocity('high');
});

document.getElementById('splitAllBtn').addEventListener('click', () => {
    const allSplit = splitBeats.every(Boolean);
    setSplitBeats(splitBeats.map(() => !allSplit));
});

document.getElementById('randomBtn').addEventListener('click', () => {
    const randomVelocity = () => {
        const r = Math.random();
        if (r < 0.2) return 'high';
        if (r < 0.3) return 'med';
        if (r < 0.35) return 'low';
        return null;
    };
    TRACKS.forEach(t => {
        for (let s = 0; s < steps; s++) {
            grid[t.id][s] = randomVelocity();
            secondHalfGrid[t.id][s] = splitBeats[s] ? randomVelocity() : null;
        }
    });
    rebuildAll();
});

document.getElementById('copyBtn').addEventListener('click', async () => {
    const text = buildPatternText();
    const button = document.getElementById('copyBtn');
    if (await copyPatternText(text)) {
        updateButtonLabel(button, 'Copied!');
    } else {
        prompt('Copy this pattern data:', text);
    }
});

const importDialog = document.getElementById('importDialog');
const importPatternData = document.getElementById('importPatternData');

document.getElementById('importBtn').addEventListener('click', () => {
    importPatternData.value = '';
    importDialog.showModal();
    importPatternData.focus();
});

importDialog.addEventListener('close', () => {
    if (importDialog.returnValue !== 'import' || !importPatternData.value.trim()) return;
    if (!importPattern(importPatternData.value)) {
        importDialog.showModal();
        importPatternData.focus();
    }
});

// Preset buttons
Object.entries(PRESETS).forEach(([id, preset]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset-btn';
    button.dataset.preset = id;
    button.innerHTML = `${preset.name} <span class="preset-meta">${preset.steps}</span>`;
    button.addEventListener('click', () => loadPreset(id));
    document.getElementById('presetRow').appendChild(button);
});

// Custom starts from whatever is in the grid, and frees the number of beats.
const customButton = document.createElement('button');
customButton.type = 'button';
customButton.className = 'preset-btn';
customButton.dataset.preset = 'custom';
customButton.textContent = 'Custom';
customButton.addEventListener('click', () => setActivePreset(null));
document.getElementById('presetRow').appendChild(customButton);

// Weight given to newly painted strokes, and to taps on the drums
document.querySelectorAll('[data-velocity]').forEach(button => {
    button.addEventListener('click', () => setNewStrokeVelocity(button.dataset.velocity));
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !importDialog.open) {
        e.preventDefault();
        if (isPlaying) stopPlayback();
        else startPlayback();
    }
});

// Initialize it all
drawDrums();
updatePlayButton();
updateTempoDisplay();
loadPreset('teental');

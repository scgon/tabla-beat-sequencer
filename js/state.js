// The pattern being edited: its strokes, size, tempo and playback position.

// drum: which head the stroke lands on, and so how it is drawn in the grid
const TRACKS = [
    { id: 'dha', name: 'Dha', deva: 'धा', type: 'dha', drum: 'both' },
    { id: 'dhin', name: 'Dhin', deva: 'धिं', type: 'dhin', drum: 'both' },
    { id: 'dhir', name: 'Dhir', deva: 'धिर', type: 'dhir', drum: 'both' },
    { id: 'tak', name: 'Tak', deva: 'तक', type: 'tak', drum: 'both' },
    { id: 'kete', name: 'Kete', deva: 'केते', type: 'kete', drum: 'both' },
    { id: 'tirakita', name: 'Trkte', deva: 'तिरकिट', type: 'tirakita', drum: 'both' },
    { id: 'na', name: 'Na', deva: 'ना', type: 'na', drum: 'dayan' },
    { id: 'tin', name: 'Tin', deva: 'तिं', type: 'tin', drum: 'dayan' },
    { id: 'tun', name: 'Tun', deva: 'तुं', type: 'tun', drum: 'dayan' },
    { id: 'tete', name: 'TeTe', deva: 'तेते', type: 'tete', drum: 'dayan' },
    { id: 'ge', name: 'Ge', deva: 'गे', type: 'ge', drum: 'bayan' },
    { id: 'ke', name: 'Ke', deva: 'के', type: 'ke', drum: 'bayan' },
];

const MAX_CYCLES = 8;
const MAX_BEATS_PER_CYCLE = 64;
const MAX_STEPS = 128; // keeps the grid quick to draw
let cycleBeats = 16; // beats in one cycle
let cycles = 1;
let steps = cycleBeats * cycles; // beats in the whole pattern
let grid = {}; // strokes on the beat (the first half, when the beat is split)
let secondHalfGrid = {}; // strokes on the second half; only heard while the beat is split
let splitBeats = new Array(steps).fill(false);
let currentStep = -1;
let isPlaying = false;
let tempo = 120;
let currentVelocity = 'high';
let rowVelocities = {}; // rows whose own button was used since currentVelocity was last chosen
let activePreset = null;
let schedulerTimerId = null;
let halfBeatTimerId = null;

function getStepDurationSeconds() {
    return 60 / tempo;
}

// Time available to a stroke in this beat: a split beat gives each half its own share.
function getStrokeDurationSeconds(step) {
    return getStepDurationSeconds() / (splitBeats[step] ? 2 : 1);
}

function getHalfGrid(half) {
    return Number(half) === 1 ? secondHalfGrid : grid;
}

function getStrokeForce(vel) {
    const forces = { high: 1.0, med: 0.6, low: 0.3 };
    return forces[vel] || forces.high;
}

// Initialize grid
function initGrid(numSteps) {
    TRACKS.forEach(t => {
        grid[t.id] = new Array(numSteps).fill(null);
        secondHalfGrid[t.id] = new Array(numSteps).fill(null);
    });
}

initGrid(steps);

// Helper: get CSS grid-template-columns for current step count
function gridCols() {
    return splitBeats.map(split => split ? 'minmax(76px, 1.7fr)' : 'minmax(40px, 1fr)').join(' ');
}

// Downbeat positions vary per taal - we compute based on step groupings
// For most taals, we mark the first beat of each vibhag (section)
let downbeats = [0, 4, 8, 12]; // across the whole pattern; default for 16 (teental)

function getDefaultDownbeats(numSteps) {
    // Sensible defaults based on common groupings
    switch(numSteps) {
        case 16: return [0, 4, 8, 12];     // Teental: 4+4+4+4
        case 10: return [0, 2, 5, 7];       // Jhaptal: 2+3+2+3
        case 7:  return [0, 3, 5];          // Rupak: 3+2+2
        case 6:  return [0, 3];             // Dadra: 3+3
        case 8:  return [0, 4];             // Keherwa: 4+4
        default: {
            const db = [];
            for (let i = 0; i < numSteps; i += 4) db.push(i);
            return db;
        }
    }
}

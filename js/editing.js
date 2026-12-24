// Editing strokes: drag painting and stroke weights.

// Drag painting state
let isDragging = false;
let dragMode = null; // 'fill' or 'clear'

function applyCell(trackId, step, cellEl) {
    const strokes = getHalfGrid(cellEl.dataset.half)[trackId];
    if (dragMode === 'fill') {
        if (!strokes[step]) {
            const velocity = getNewStrokeVelocity(trackId);
            strokes[step] = velocity;
            cellEl.classList.add('active', `vel-${velocity}`);
            ensureAudio();
            const track = TRACKS.find(t => t.id === trackId);
            const stepDur = getStrokeDurationSeconds(step);
            playTablaSound(track.type, getStrokeForce(velocity), stepDur, getStrokeForce(velocity));
        }
    } else if (dragMode === 'clear') {
        if (strokes[step]) {
            strokes[step] = null;
            cellEl.classList.remove('active', 'vel-high', 'vel-med', 'vel-low');
        }
    }
    updateRowWeight(trackId);
}

function startDrag(trackId, step, cellEl) {
    const strokes = getHalfGrid(cellEl.dataset.half)[trackId];
    isDragging = true;
    // If cell is active, we're erasing; if empty, we're filling
    dragMode = strokes[step] ? 'clear' : 'fill';
    applyCell(trackId, step, cellEl);
}

function continueDrag(e) {
    if (!isDragging) return;
    // Get the element under the pointer (works for mouse; touch handled separately)
    const target = e.target.closest('.cell');
    if (!target) return;
    const trackId = target.dataset.track;
    const step = parseInt(target.dataset.step);
    if (trackId && !isNaN(step)) {
        applyCell(trackId, step, target);
    }
}

function endDrag() {
    isDragging = false;
    dragMode = null;
}

// Global listeners for drag end
document.addEventListener('mouseup', endDrag);
document.addEventListener('mouseleave', endDrag);
document.addEventListener('touchend', endDrag);
document.addEventListener('touchcancel', endDrag);

const WEIGHTS = ['high', 'med', 'low'];
const WEIGHT_NAMES = { high: 'Strong', med: 'Medium', low: 'Soft' };

// Sets the weight of new strokes in every row, replacing any set on single rows.
function setNewStrokeVelocity(velocity) {
    currentVelocity = velocity;
    rowVelocities = {};
    TRACKS.forEach(track => updateRowWeight(track.id));
    document.querySelectorAll('[data-velocity]').forEach(button => {
        button.setAttribute('aria-pressed', button.dataset.velocity === velocity);
    });
}

function getNewStrokeVelocity(trackId) {
    return rowVelocities[trackId] || currentVelocity;
}

// The weight shared by every audible stroke in a row, or 'mixed' when they differ.
// An empty row has the weight its next stroke will get.
function getRowWeight(trackId) {
    const used = new Set([
        ...grid[trackId],
        ...secondHalfGrid[trackId].filter((_, step) => splitBeats[step]),
    ].filter(Boolean));
    if (used.size > 1) return 'mixed';
    return [...used][0] || getNewStrokeVelocity(trackId);
}

function updateRowWeight(trackId) {
    const button = document.querySelector(`[data-row-weight="${trackId}"]`);
    const { name } = TRACKS.find(track => track.id === trackId);
    const weight = getRowWeight(trackId);
    const label = WEIGHT_NAMES[weight] || 'Mixed';
    WEIGHTS.forEach(w => button.classList.toggle(`vel-${w}`, w === weight));
    button.classList.toggle('mixed', weight === 'mixed');
    button.querySelector('span').textContent = label;
    button.title = `Change the weight of every ${name} stroke`;
    button.setAttribute('aria-label', `${name} weight: ${label}`);
}

// Steps the row, and strokes added to it later, to the next weight; a mixed row starts again from strong.
function cycleRowWeight(trackId) {
    const next = WEIGHTS[(WEIGHTS.indexOf(getRowWeight(trackId)) + 1) % WEIGHTS.length];
    rowVelocities[trackId] = next;
    [grid, secondHalfGrid].forEach(half => {
        half[trackId] = half[trackId].map(velocity => velocity && next);
    });
    document.querySelectorAll(`.cell.active[data-track="${trackId}"]`).forEach(cell => {
        cell.classList.remove('vel-high', 'vel-med', 'vel-low');
        cell.classList.add(`vel-${next}`);
    });
    updateRowWeight(trackId);
}

function cycleVelocity(trackId, step, cellEl) {
    const strokes = getHalfGrid(cellEl.dataset.half)[trackId];
    const vels = ['high', 'med', 'low'];
    const current = strokes[step];
    if (!current) {
        strokes[step] = 'high';
        cellEl.classList.add('active', 'vel-high');
    } else {
        const idx = vels.indexOf(current);
        const next = vels[(idx + 1) % 3];
        cellEl.classList.remove(`vel-${current}`);
        strokes[step] = next;
        cellEl.classList.add(`vel-${next}`);
    }
    updateRowWeight(trackId);
}

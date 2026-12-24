// The step grid: resizing, splitting beats and drawing the rows.

function getMaxCycles(beats) {
    return Math.min(MAX_CYCLES, Math.floor(MAX_STEPS / beats));
}

// Sets the size of the pattern. cycleDownbeats are the section starts within one cycle.
function setCycleShape(beats, count, cycleDownbeats) {
    cycleBeats = beats;
    cycles = count;
    steps = beats * count;
    downbeats = Array.from({ length: count }, (_, cycle) => cycleDownbeats.map(beat => cycle * beats + beat)).flat();
    document.getElementById('beatsValue').textContent = beats;
    document.getElementById('beatsSlider').value = beats;
    document.getElementById('cyclesValue').textContent = count;
    document.getElementById('cyclesSlider').max = getMaxCycles(beats);
    document.getElementById('cyclesSlider').value = count;
}

// Resizes the pattern, keeping every stroke on its beat of its cycle. Added cycles repeat the last one.
function resizeCycle(beats, requestedCycles) {
    const wasPlaying = isPlaying;
    if (wasPlaying) stopPlayback();

    const count = Math.min(requestedCycles, getMaxCycles(beats));
    const resize = (values, empty) => Array.from({ length: beats * count }, (_, step) => {
        const beat = step % beats;
        const cycle = Math.min(Math.floor(step / beats), cycles - 1);
        return beat < cycleBeats ? values[cycle * cycleBeats + beat] : empty;
    });
    TRACKS.forEach(track => {
        [grid, secondHalfGrid].forEach(half => { half[track.id] = resize(half[track.id], null); });
    });
    splitBeats = resize(splitBeats, false);
    setCycleShape(beats, count, beats === cycleBeats
        ? downbeats.filter(beat => beat < cycleBeats)
        : getDefaultDownbeats(beats));

    const scrollLeft = document.querySelector('.grid-center').scrollLeft;
    rebuildAll();
    document.querySelector('.grid-center').scrollLeft = scrollLeft;
    if (wasPlaying) startPlayback();
}

function rebuildAll() {
    buildGrid();
    drawCycleRing();
    updateTaalInfo();
    updateSplitAllButton();
}

// Changes which beats are split without disturbing playback, scroll position or focus.
function setSplitBeats(newSplitBeats) {
    const scrollLeft = document.querySelector('.grid-center').scrollLeft;
    const focusedBeat = document.activeElement?.dataset.splitBeat;
    splitBeats = newSplitBeats;
    rebuildAll();
    document.querySelector('.grid-center').scrollLeft = scrollLeft;
    if (focusedBeat !== undefined) {
        document.querySelector(`[data-split-beat="${focusedBeat}"]`).focus({ preventScroll: true });
    }
    if (isPlaying && currentStep >= 0) updatePlayhead(currentStep, 0);
}

function updateSplitAllButton() {
    const allSplit = splitBeats.every(Boolean);
    const button = document.getElementById('splitAllBtn');
    button.textContent = allSplit ? 'Join all beats' : 'Split all beats';
    button.classList.toggle('active', allSplit);
}

function buildGrid() {
    const seq = document.getElementById('sequencer');
    seq.innerHTML = '';
    seq.classList.toggle('multi-cycle', cycles > 1);
    const startsLaterCycle = s => s > 0 && s % cycleBeats === 0;

    const labels = document.createElement('div');
    labels.className = 'grid-pane grid-labels';

    const center = document.createElement('div');
    center.className = 'grid-pane grid-center';

    const centerContent = document.createElement('div');
    centerContent.className = 'grid-center-content';
    centerContent.id = 'gridCenterContent';

    const weights = document.createElement('div');
    weights.className = 'grid-pane grid-weights';

    seq.appendChild(labels);
    seq.appendChild(center);
    seq.appendChild(weights);

    // Beat numbers as the first row in the center grid.
    const beatRow = document.createElement('div');
    beatRow.className = 'beat-numbers';
    beatRow.style.gridTemplateColumns = gridCols();
    for (let s = 0; s < steps; s++) {
        const num = document.createElement('div');
        num.className = `beat-num${downbeats.includes(s) ? ' downbeat' : ''}${startsLaterCycle(s) ? ' cycle-start' : ''}`;
        num.dataset.step = s;
        const beatNumber = s % cycleBeats + 1;
        const cycleNumber = Math.floor(s / cycleBeats) + 1;
        num.innerHTML = `<span class="beat-no">${beatNumber}</span>`;
        if (cycles > 1 && beatNumber === 1) num.innerHTML += `<span class="cycle-name">${cycleBeats > 1 ? 'Cycle ' : ''}${cycleNumber}</span>`;
        const beatName = `beat ${beatNumber}${cycles > 1 ? ` of cycle ${cycleNumber}` : ''}`;

        const splitBtn = document.createElement('button');
        const splitLabel = splitBeats[s] ? `Join ${beatName} back together` : `Split ${beatName} into two halves`;
        splitBtn.type = 'button';
        splitBtn.className = `split-btn${splitBeats[s] ? ' active' : ''}`;
        splitBtn.dataset.splitBeat = s;
        splitBtn.textContent = '½';
        splitBtn.title = splitLabel;
        splitBtn.setAttribute('aria-label', splitLabel);
        splitBtn.addEventListener('click', () => {
            setSplitBeats(splitBeats.map((split, beat) => beat === s ? !split : split));
        });
        num.appendChild(splitBtn);
        beatRow.appendChild(num);
    }
    centerContent.appendChild(beatRow);
    center.appendChild(centerContent);

    [labels, weights].forEach(pane => {
        const spacer = document.createElement('div');
        spacer.className = 'grid-header-spacer';
        pane.appendChild(spacer);
    });

    // Alternate sections (vibhags) are shaded so the shape of the taal shows in the grid.
    let vibhag = -1;
    const isAltVibhag = Array.from({ length: steps }, (_, s) => {
        if (s % cycleBeats === 0) vibhag = -1;
        if (downbeats.includes(s)) vibhag++;
        return vibhag % 2 === 1;
    });

    TRACKS.forEach((track, index) => {
        const startsGroup = index > 0 && TRACKS[index - 1].drum !== track.drum;
        const rowClass = `track-row${startsGroup ? ' group-start' : ''}`;

        const label = document.createElement('button');
        label.type = 'button';
        label.className = `${rowClass} track-label`;
        label.title = `Hear ${track.name}`;
        label.innerHTML = `
  <i class="glyph ${track.drum}"></i>
  <span class="name">${track.name}</span>
  <span class="deva" lang="hi">${track.deva}</span>
`;
        label.addEventListener('click', () => {
            ensureAudio();
            const stepDur = getStepDurationSeconds();
            playTablaSound(track.type, 0.9, stepDur);
        });
        labels.appendChild(label);

        const row = document.createElement('div');
        row.className = rowClass;
        row.style.gridTemplateColumns = gridCols();
        const createCell = (s, half) => {
            const cell = document.createElement('div');
            cell.className = `cell${isAltVibhag[s] ? ' alt' : ''}`;
            cell.dataset.track = track.id;
            cell.dataset.step = s;
            cell.dataset.half = half;
            cell.innerHTML = `<i class="glyph ${track.drum}"></i>`;

            cell.addEventListener('mousedown', (e) => {
                if (e.button === 0) { // left click only
                    e.preventDefault();
                    startDrag(track.id, s, cell);
                }
            });

            cell.addEventListener('mouseover', (e) => {
                if (isDragging) {
                    applyCell(track.id, s, cell);
                }
            });

            // Touch support
            cell.addEventListener('touchstart', (e) => {
                e.preventDefault();
                startDrag(track.id, s, cell);
            }, { passive: false });

            cell.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                cycleVelocity(track.id, s, cell);
            });

            const velocity = getHalfGrid(half)[track.id][s];
            if (velocity) cell.classList.add('active', `vel-${velocity}`);
            return cell;
        };

        for (let s = 0; s < steps; s++) {
            if (splitBeats[s]) {
                const pair = document.createElement('div');
                pair.className = `split-cells${startsLaterCycle(s) ? ' cycle-start' : ''}`;
                pair.append(createCell(s, 0), createCell(s, 1));
                row.appendChild(pair);
            } else {
                const cell = createCell(s, 0);
                cell.classList.toggle('cycle-start', startsLaterCycle(s));
                row.appendChild(cell);
            }
        }
        centerContent.appendChild(row);

        const weight = document.createElement('button');
        weight.type = 'button';
        weight.className = `${rowClass} row-weight`;
        weight.dataset.rowWeight = track.id;
        weight.innerHTML = `<i class="glyph ${track.drum}"></i><span></span>`;
        weight.addEventListener('click', () => cycleRowWeight(track.id));
        weight.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            cycleRowWeight(track.id);
        });
        weights.appendChild(weight);
        updateRowWeight(track.id);
    });

    // Touch move handler for drag painting on mobile
    seq.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        e.preventDefault();
        const touch = e.touches[0];
        const el = document.elementFromPoint(touch.clientX, touch.clientY);
        if (el) {
            const target = el.closest('.cell');
            if (target) {
                const trackId = target.dataset.track;
                const step = parseInt(target.dataset.step);
                if (trackId && !isNaN(step)) {
                    applyCell(trackId, step, target);
                }
            }
        }
    }, { passive: false });
}

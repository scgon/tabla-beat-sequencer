// Playback: the step scheduler, the playhead and the play button.

function startPlayback() {
    ensureAudio();
    getMaster();
    isPlaying = true;
    currentStep = -1;
    updatePlayButton();
    // Wait for a newly created output, so the first beat is not late against the second.
    const warmUp = Math.max(0, outputReadyAt - audioCtx.currentTime) * 1000;
    clearTimeout(schedulerTimerId);
    schedulerTimerId = setTimeout(scheduleNext, warmUp);
}

function stopPlayback() {
    isPlaying = false;
    currentStep = -1;
    clearTimeout(schedulerTimerId);
    clearTimeout(halfBeatTimerId);
    updatePlayButton();
    clearPlayhead();
}

function scheduleNext() {
    if (!isPlaying) return;

    currentStep = (currentStep + 1) % steps;
    const stepDuration = getStepDurationSeconds() * 1000;

    playStep(currentStep, 0);
    updatePlayhead(currentStep, 0);

    // Checked when it fires, so splitting or joining the current beat never shifts the tempo.
    clearTimeout(halfBeatTimerId);
    halfBeatTimerId = setTimeout(() => {
        if (!isPlaying || !splitBeats[currentStep]) return;
        playStep(currentStep, 1);
        updatePlayhead(currentStep, 1);
    }, stepDuration / 2);
    schedulerTimerId = setTimeout(() => scheduleNext(), stepDuration);
}

function playStep(step, half) {
    const stepDur = getStrokeDurationSeconds(step);
    const strokes = getHalfGrid(half);
    TRACKS.forEach(track => {
        const vel = strokes[track.id][step];
        if (vel) {
            playTablaSound(track.type, getStrokeForce(vel), stepDur, getStrokeForce(vel));
        }
    });
}

function updatePlayhead(step, half) {
    document.querySelectorAll('.cell.playing').forEach(c => c.classList.remove('playing'));
    document.querySelectorAll('.beat-num.active-head').forEach(c => c.classList.remove('active-head'));
    document.querySelectorAll(`.cell[data-step="${step}"][data-half="${half}"]`).forEach(c => c.classList.add('playing'));
    document.querySelector(`.beat-num[data-step="${step}"]`)?.classList.add('active-head');
    document.querySelector('.bead.now')?.classList.remove('now');
    document.querySelector(`[data-bead="${step % cycleBeats}"]`)?.classList.add('now');
    updateNow(step, half);
    followPlayhead(step);
}

// Brings the current beat into view, unless the pointer is on the grid and may be editing.
function followPlayhead(step) {
    const center = document.querySelector('.grid-center');
    if (center.scrollWidth <= center.clientWidth || center.matches(':hover')) return;
    const view = center.getBoundingClientRect();
    const beat = document.querySelector(`.beat-num[data-step="${step}"]`).getBoundingClientRect();
    if (beat.left < view.left || beat.right > view.right) center.scrollLeft += beat.left - view.left - 12;
}

function clearPlayhead() {
    document.querySelectorAll('.cell.playing').forEach(c => c.classList.remove('playing'));
    document.querySelectorAll('.beat-num.active-head').forEach(c => c.classList.remove('active-head'));
    document.querySelector('.bead.now')?.classList.remove('now');
    updateNow(0, 0);
}

function updatePlayButton() {
    document.getElementById('playLabel').textContent = isPlaying ? 'Stop' : 'Play';
    document.getElementById('playIcon').innerHTML = isPlaying
        ? '<rect x="4" y="4" width="16" height="16" rx="3"/>'
        : '<path d="M6 4.5v15a1.5 1.5 0 0 0 2.3 1.3l12-7.5a1.5 1.5 0 0 0 0-2.6l-12-7.5A1.5 1.5 0 0 0 6 4.5z"/>';
}

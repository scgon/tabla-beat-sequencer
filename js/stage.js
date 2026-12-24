// The stage: the playable drums, the cycle ring and the taal details.

// The pair seen from above, as the player sees it: bayan on the left, dayan on the right.
// Beats of the cycle run clockwise around the dayan, starting with sam at the top.
const BAYAN = { x: 208, y: 204, r: 136 };
const DAYAN = { x: 536, y: 210, r: 112 };
const hitMarks = {};

function drawDrums() {
    const ring = (d, r, width, stroke, extra = '') =>
        `<circle cx="${d.x}" cy="${d.y}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
    const disc = (d, r, fill, extra = '') => `<circle cx="${d.x}" cy="${d.y}" r="${r}" fill="${fill}" ${extra}/>`;
    const dashes = (count, on) => `pathLength="${count}" stroke-dasharray="${on} ${1 - on}"`;
    const zone = (stroke, label, className, body) =>
        `<g class="zone ${className}" data-stroke="${stroke}" role="button" tabindex="0" aria-label="Play ${label}">${body}</g>`;

    // Cloth ring, body, straps and the braided edge that holds the skin.
    const base = (d, cloth, fold, body) => `
        ${disc({ x: d.x + 7, y: d.y + 9 }, d.r + 48, 'var(--tan-deep)')}
        ${ring(d, d.r + 36, 24, cloth)}
        ${ring(d, d.r + 36, 24, fold, dashes(28, 0.42))}
        ${ring(d, d.r + 27, 6, 'rgba(27,18,21,.28)')}
        ${disc(d, d.r + 24, body)}
        ${ring(d, d.r + 15, 17, 'var(--skin-edge)', dashes(32, 0.2))}`;
    const braid = d => `
        ${ring(d, d.r + 4, 12, 'var(--skin-edge)')}
        ${ring(d, d.r + 6.5, 6, 'var(--wood)', dashes(48, 0.34))}
        ${ring(d, d.r + 1.5, 6, 'var(--wood)', dashes(48, 0.34) + ' stroke-dashoffset="0.5"')}`;
    const syahi = (d, r) => disc(d, r, 'url(#syahi)') +
        [0.86, 0.68, 0.5, 0.32].map(k => ring(d, r * k, 1, 'rgba(255,243,226,.13)')).join('');

    // Tuning blocks wedged under the dayan's straps
    const blocks = Array.from({ length: 8 }, (_, i) =>
        `<rect x="${DAYAN.x - 13}" y="${DAYAN.y - DAYAN.r - 24}" width="26" height="13" rx="4" fill="url(#gatta)"
            transform="rotate(${i * 45 + 22.5} ${DAYAN.x} ${DAYAN.y})"/>`).join('');

    const patch = { x: BAYAN.x + 20, y: BAYAN.y - 26 }; // the bayan's syahi sits off centre
    const { x, y, r } = DAYAN;

    document.getElementById('drums').innerHTML = `
        <defs>
            <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1f2f5"/><stop offset="1" stop-color="#7f8492"/></linearGradient>
            <linearGradient id="sheesham" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a65c2c"/><stop offset="1" stop-color="#4f2410"/></linearGradient>
            <linearGradient id="gatta" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e09a55"/><stop offset="1" stop-color="#9a5426"/></linearGradient>
            <radialGradient id="syahi" cx=".35" cy=".3" r=".8"><stop stop-color="#4a3c42"/><stop offset="1" stop-color="#1b1215"/></radialGradient>
        </defs>

        ${base(BAYAN, 'var(--teal-light)', '#1f918c', 'url(#steel)')}
        ${braid(BAYAN)}
        ${zone('ge', 'Ge', '', disc(BAYAN, BAYAN.r - 2, 'var(--skin)') + ring(BAYAN, BAYAN.r - 11, 18, 'var(--skin-edge)'))}
        ${disc(BAYAN, 118, 'var(--pink)', 'class="hit" data-hit="ge"')}
        ${zone('ke', 'Ke', 'syahi-zone', syahi(patch, 50))}
        ${disc(patch, 50, 'var(--pink)', 'class="hit" data-hit="ke"')}

        ${base(DAYAN, 'var(--pink-lift)', '#960b41', 'url(#sheesham)')}
        ${blocks}
        ${braid(DAYAN)}
        ${zone('na', 'Na', '', disc(DAYAN, r - 2, 'var(--skin-edge)'))}
        ${ring(DAYAN, r - 15, 26, 'var(--pink)', 'class="hit" data-hit="na"')}
        ${zone('tin', 'Tin', '', disc(DAYAN, r - 28, 'var(--skin)'))}
        ${ring(DAYAN, 65, 38, 'var(--pink)', 'class="hit" data-hit="tin"')}
        ${zone('tete', 'TeTe', 'syahi-zone', syahi(DAYAN, 46))}
        ${disc(DAYAN, 46, 'var(--pink)', 'class="hit" data-hit="tun"')}
        <g id="cycleRing"></g>`;

    document.querySelectorAll('[data-hit]').forEach(mark => { hitMarks[mark.dataset.hit] = mark; });
    hitMarks.te = hitMarks.tun; // Te lands on the same black patch, but damped

    document.querySelectorAll('.zone').forEach(el => {
        const play = () => playTablaSound(el.dataset.stroke, getStrokeForce(currentVelocity), getStepDurationSeconds(), getStrokeForce(currentVelocity));
        el.addEventListener('pointerdown', e => { if (e.button === 0) play(); });
        el.addEventListener('keydown', e => { if (e.code === 'Enter' && !e.repeat) play(); });
    });
}

function drawCycleRing() {
    const size = Math.min(6.5, 2.3 * DAYAN.r / cycleBeats);
    document.getElementById('cycleRing').innerHTML = Array.from({ length: cycleBeats }, (_, s) => {
        const angle = s / cycleBeats * 2 * Math.PI - Math.PI / 2;
        const x = DAYAN.x + Math.cos(angle) * (DAYAN.r + 4);
        const y = DAYAN.y + Math.sin(angle) * (DAYAN.r + 4);
        const isVibhag = downbeats.includes(s);
        return `<circle class="bead${isVibhag ? ' vibhag' : ''}" data-bead="${s}" cx="${x}" cy="${y}" r="${size + (isVibhag ? 1.5 : 0)}"/>`;
    }).join('');
}

// Lights the part of the drum a stroke lands on, when it lands.
function flashDrum(name, delayMs) {
    setTimeout(() => {
        hitMarks[name].animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
    }, delayMs);
}

function updateTaalInfo() {
    const taal = PRESETS[activePreset];
    const starts = downbeats.filter(beat => beat < cycleBeats).sort((a, b) => a - b);
    const sections = starts.map((start, i) => (starts[i + 1] ?? cycleBeats) - start);
    document.getElementById('taalName').textContent = taal ? taal.name : 'Custom';
    document.getElementById('taalDeva').textContent = taal ? taal.deva : 'अपना ताल';
    const beatCount = `${cycleBeats} ${cycleBeats === 1 ? 'beat' : 'beats'}`;
    document.getElementById('taalShape').textContent = sections.length > 1 && sections.length <= 6 && starts[0] === 0
        ? `${beatCount}: ${sections.join(' + ')}`
        : beatCount;
    document.getElementById('beatsDial').hidden = Boolean(taal); // a taal's length is fixed
    updateNow(0, 0);
}

function updateNow(step, half) {
    const strokes = getHalfGrid(half);
    const bols = TRACKS.filter(track => strokes[track.id][step]).map(track => track.name);
    document.getElementById('nowBol').textContent = bols.join(' + ') || '–';
    document.getElementById('nowBeat').textContent = `Beat ${step % cycleBeats + 1} of ${cycleBeats}`
        + (cycles > 1 ? `, cycle\u00a0${Math.floor(step / cycleBeats) + 1}\u00a0of\u00a0${cycles}` : '');
}

function updateTempoDisplay() {
    document.getElementById('tempoSlider').value = tempo;
    document.getElementById('tempoDisplay').textContent = tempo;
}

function setActivePreset(name) {
    activePreset = name;
    document.querySelectorAll('.preset-btn').forEach(button => {
        const isActive = button.dataset.preset === (name || 'custom');
        button.classList.toggle('active-preset', isActive);
        button.setAttribute('aria-pressed', isActive);
    });
    updateTaalInfo();
}

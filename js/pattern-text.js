// Patterns as text: writing, copying, reading and importing them.

const PATTERN_V1 = 'TABLA PATTERN v1';
const PATTERN_V2 = 'TABLA PATTERN v2';
const PATTERN_V3 = 'TABLA PATTERN v3'; // v2 plus split beats, written as first/second
const VALID_VELOCITIES = new Set(['high', 'med', 'low']);

function buildPatternText() {
    const lines = [
        splitBeats.some(Boolean) ? PATTERN_V3 : PATTERN_V2,
        `BPM: ${tempo}`,
        `BEATS: ${steps}`, // the whole pattern, so versions without cycles can still read it
        `CYCLES: ${cycles}`,
        `DOWNBEATS: ${downbeats.join(',')}`,
    ];
    TRACKS.forEach(track => {
        const values = grid[track.id].map((value, step) => {
            const first = value || 'null';
            return splitBeats[step] ? `${first}/${secondHalfGrid[track.id][step] || 'null'}` : first;
        });
        lines.push(`${track.id}: ${values.join(',')}`);
    });
    return lines.join('\n');
}

async function copyPatternText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (_) {
            // Fall through for browsers that deny the Clipboard API.
        }
    }

    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.setAttribute('readonly', '');
    textArea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    document.body.appendChild(textArea);
    textArea.select();
    textArea.setSelectionRange(0, text.length);
    const copied = typeof document.execCommand === 'function' && document.execCommand('copy');
    textArea.remove();
    return copied;
}

function parsePatternText(text) {
    const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (![PATTERN_V1, PATTERN_V2, PATTERN_V3].includes(lines[0])) throw new Error('Unsupported pattern format');

    const hasDownbeats = lines[0] !== PATTERN_V1;
    const allowsSplits = lines[0] === PATTERN_V3;
    const pattern = {
        bpm: tempo,
        steps: null,
        cycles: 1,
        downbeats: null,
        tracks: {},
    };

    for (const line of lines.slice(1)) {
        const separator = line.indexOf(':');
        if (separator === -1) continue;
        const key = line.slice(0, separator).trim();
        const value = line.slice(separator + 1).trim();
        if (key === 'BPM') pattern.bpm = Number(value);
        else if (key === 'BEATS') pattern.steps = Number(value);
        else if (key === 'CYCLES') pattern.cycles = Number(value);
        else if (key === 'DOWNBEATS' && hasDownbeats) {
            pattern.downbeats = value ? value.split(',').map(item => Number(item.trim())) : [];
        } else if (TRACKS.some(track => track.id === key)) {
            pattern.tracks[key] = value.split(',').map(item => {
                const halves = item.split('/').map(half => half.trim());
                if (halves.length > (allowsSplits ? 2 : 1)) throw new Error(`Invalid beat in ${key}`);
                return halves.map(velocity => {
                    if (velocity === 'null') return null;
                    if (!VALID_VELOCITIES.has(velocity)) throw new Error(`Invalid velocity in ${key}`);
                    return velocity;
                });
            });
        }
    }

    if (!Number.isInteger(pattern.steps) || pattern.steps < 1 || pattern.steps > MAX_STEPS) {
        throw new Error(`BEATS must be a whole number from 1 to ${MAX_STEPS}`);
    }
    if (!Number.isInteger(pattern.cycles) || pattern.cycles < 1 || pattern.cycles > MAX_CYCLES || pattern.steps % pattern.cycles) {
        throw new Error(`CYCLES must be from 1 to ${MAX_CYCLES} and divide BEATS evenly`);
    }
    if (pattern.steps / pattern.cycles > MAX_BEATS_PER_CYCLE) {
        throw new Error(`A cycle can have at most ${MAX_BEATS_PER_CYCLE} beats`);
    }
    if (!Number.isInteger(pattern.bpm) || pattern.bpm < 40 || pattern.bpm > 480) {
        throw new Error('BPM must be a whole number from 40 to 480');
    }
    if (Object.keys(pattern.tracks).length === 0) throw new Error('No track data found');

    for (const [trackId, values] of Object.entries(pattern.tracks)) {
        if (values.length !== pattern.steps) {
            throw new Error(`${trackId} has ${values.length} beats; expected ${pattern.steps}`);
        }
    }

    if (pattern.downbeats === null) pattern.downbeats = getDefaultDownbeats(pattern.steps / pattern.cycles);
    const uniqueDownbeats = [...new Set(pattern.downbeats)];
    if (!uniqueDownbeats.every(beat => Number.isInteger(beat) && beat >= 0 && beat < pattern.steps)) {
        throw new Error('DOWNBEATS contains an invalid beat');
    }
    pattern.downbeats = uniqueDownbeats;
    return pattern;
}

function updateButtonLabel(button, label) {
    const originalLabel = button.dataset.label || button.textContent;
    button.dataset.label = originalLabel;
    button.textContent = label;
    setTimeout(() => button.textContent = originalLabel, 1500);
}

function importPattern(text) {
    try {
        const pattern = parsePatternText(text);
        const wasPlaying = isPlaying;
        if (wasPlaying) stopPlayback();

        const beats = pattern.steps / pattern.cycles;
        setCycleShape(beats, pattern.cycles, pattern.downbeats.filter(beat => beat < beats));
        tempo = pattern.bpm;
        initGrid(steps);
        Object.entries(pattern.tracks).forEach(([trackId, values]) => {
            grid[trackId] = values.map(halves => halves[0]);
            secondHalfGrid[trackId] = values.map(halves => halves[1] || null);
        });
        splitBeats = Array.from({ length: steps }, (_, step) =>
            Object.values(pattern.tracks).some(values => values[step].length === 2));

        updateTempoDisplay();
        rebuildAll();
        setActivePreset(null);
        if (wasPlaying) startPlayback();

        updateButtonLabel(document.getElementById('importBtn'), 'Imported!');
        return true;
    } catch (e) {
        alert('Failed to import pattern: ' + e.message);
        return false;
    }
}

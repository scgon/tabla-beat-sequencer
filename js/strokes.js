// The sound of each stroke: measured drumhead modes, and the synthesis that turns them into samples.

// Each stroke is computed as a sum of decaying drumhead modes plus finger noise,
// then cached as an audio buffer. Mode ratios, levels and decay times follow
// measurements of recorded tabla strokes (see "How the sounds are made" in README).
const DAYAN_HZ = 277.18; // C#4; the dayan's partials sit near whole multiples of this
const BAYAN_HZ = 88;
const STROKE_VARIANTS = 4;

// modes: [multiple of the drum's base frequency, onset level in dB, seconds to fall 60 dB]
// skin:  dense high modes excited by the finger, [from Hz, to Hz, count, dB, seconds to fall 60 dB]
// tap:   finger contact noise, [low-pass Hz, dB, seconds to fall 60 dB]
const STROKES = {
    // Rim stroke with the ring finger resting on the head: 3rd harmonic leads.
    na: {
        drum: 'dayan', gain: 0.38,
        modes: [
            [0.32, -16, 0.2], [1.11, -14, 0.26], [2.003, -14, 2.0], [2.87, -15, 0.32], [3, 0, 0.68], [3.13, -20, 0.32],
            [4.025, -16, 0.5], [4.86, -17, 0.28], [5.08, -9, 0.28], [6.13, -18, 0.25], [7.2, -19, 0.24],
            [8.24, -21, 0.2], [9.3, -23, 0.17], [10.7, -25, 0.15],
        ],
        skin: [[1700, 9500, 36, -18, 0.08]],
        tap: [5200, -13, 0.018],
    },
    // Lighter stroke inside the rim: 2nd harmonic leads.
    tin: {
        drum: 'dayan', gain: 0.35,
        modes: [
            [0.32, -12, 0.2], [1.112, -8, 0.3], [2.002, 0, 1.75], [2.17, -16, 0.3], [2.87, -20, 0.3], [3.004, -5, 0.72],
            [4.04, -19, 0.5], [5.1, -10, 0.28], [6.11, -20, 0.3], [7.17, -18, 0.25], [8.3, -24, 0.18],
        ],
        skin: [[1500, 9000, 34, -18, 0.08]],
        tap: [4200, -16, 0.018],
    },
    // Open stroke on the black patch: the fundamental leads and rings longest.
    tun: {
        drum: 'dayan', gain: 0.40,
        modes: [
            [0.32, -9, 0.2], [1.112, 0, 2.25], [1.996, -22, 0.95], [2.995, -14, 0.78], [4.01, -30, 0.55],
            [5.05, -24, 0.4], [6, -31, 0.33], [7.18, -32, 0.3],
        ],
        skin: [[1300, 8000, 34, -19, 0.07]],
        tap: [2600, -13, 0.022],
    },
    // Flat fingers left on the black patch (Te, Ti, Ra): a dry, unpitched knock.
    te: {
        drum: 'dayan', gain: 0.37,
        modes: [
            [0.42, -9, 0.12], [0.85, -7, 0.15], [1.06, -3, 0.15], [1.25, -6, 0.15], [1.7, -5, 0.13],
            [2.04, -2, 0.14], [2.29, -4, 0.13], [2.64, -4, 0.13], [3.24, -8, 0.12], [4.9, -8, 0.12],
            [5.95, -11, 0.1],
        ],
        skin: [[1500, 9000, 36, -18, 0.07]],
        tap: [4600, -12, 0.018],
    },
    // Open bass stroke. The struck head is briefly tighter, so the pitch settles downwards.
    ge: {
        drum: 'bayan', gain: 0.46, glide: [0.09, 0.03],
        modes: [
            [1, 0, 1.45], [1.45, -26, 0.65], [1.86, -17, 0.75], [1.99, -18, 0.8], [2.39, -17, 0.6],
            [2.82, -17, 0.6], [3.21, -20, 0.5], [3.6, -20, 0.5], [4.2, -24, 0.4], [4.78, -26, 0.35],
            [5.6, -27, 0.3], [6.65, -29, 0.25],
        ],
        skin: [[700, 5000, 26, -30, 0.07]],
        tap: [900, -12, 0.03],
    },
    // Flat palm left on the bass head (Ke, Kat): a short low slap.
    ke: {
        drum: 'bayan', gain: 0.40, glide: [0.05, 0.015],
        modes: [
            [0.95, 0, 0.13], [1.31, -3, 0.12], [1.8, -5, 0.12], [2.68, -4, 0.11], [3.3, -5, 0.1],
            [4.75, -9, 0.09], [5.55, -8, 0.09], [6.4, -9, 0.08], [8.3, -11, 0.08], [10.3, -14, 0.07],
            [14, -17, 0.06],
        ],
        skin: [[1500, 7500, 34, -22, 0.055]],
        tap: [2800, -8, 0.02],
    },
};

const dbToGain = db => Math.pow(10, db / 20);

// Repeatable random numbers, so a drum keeps the same high modes on every stroke.
function seededRandom(seed) {
    return () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function synthesizeStroke(name, sampleRate, random = Math.random) {
    const stroke = STROKES[name];
    const base = stroke.drum === 'dayan' ? DAYAN_HZ : BAYAN_HZ;
    const vary = db => (random() * 2 - 1) * db;
    const [glideDepth, glideTime] = stroke.glide || [0, 1];
    const depth = glideDepth * (0.6 + random() * 0.8);

    // Neighbouring parts of the head move in opposite directions, so modes differ in sign.
    const fixed = seededRandom(stroke.drum === 'dayan' ? 11 : 23);
    const sign = () => (fixed() < 0.5 ? -1 : 1);

    const partials = stroke.modes.map(([ratio, db, decay]) => ({
        hz: base * ratio, amp: sign() * dbToGain(db + vary(1)), decay,
    }));
    stroke.skin.forEach(([low, high, count, db, decay]) => {
        for (let i = 0; i < count; i++) {
            const position = (i + fixed()) / count;
            const hz = low * Math.pow(high / low, position);
            partials.push({
                hz,
                amp: sign() * dbToGain(db - 14 * position + vary(3)),
                decay: decay * (1.3 - 0.6 * position),
            });
        }
    });

    const longest = Math.max(...partials.map(partial => partial.decay));
    const samples = new Float32Array(Math.ceil(sampleRate * Math.min(2.8, longest * 1.25 + 0.02)));

    partials.forEach(({ hz, amp, decay }) => {
        if (hz > sampleRate * 0.45) return;
        const end = Math.min(samples.length, Math.ceil(sampleRate * decay * 1.25));
        const damping = Math.exp(-6.908 / (decay * sampleRate));
        const step = 2 * Math.PI * hz / sampleRate;
        const glideDecay = Math.exp(-1 / (glideTime * sampleRate));
        let level = amp;
        let bend = depth;
        let phase = 0;
        for (let i = 0; i < end; i++) {
            samples[i] += Math.sin(phase) * level;
            phase += step * (1 + bend);
            level *= damping;
            bend *= glideDecay;
        }
    });

    const [cutoff, tapDb, tapDecay] = stroke.tap;
    const smoothing = 1 - Math.exp(-2 * Math.PI * cutoff / sampleRate);
    const tapDamping = Math.exp(-6.908 / (tapDecay * sampleRate));
    const tapEnd = Math.min(samples.length, Math.ceil(sampleRate * tapDecay * 1.25));
    let tapLevel = dbToGain(tapDb + vary(1.5)) * 2;
    let filtered = 0;
    for (let i = 0; i < tapEnd; i++) {
        filtered += smoothing * (random() * 2 - 1 - filtered);
        samples[i] += filtered * tapLevel;
        tapLevel *= tapDamping;
    }

    // A fingertip is soft, so the hit builds over about a millisecond.
    const contact = sampleRate * 0.001;
    const fade = sampleRate * 0.02;
    for (let i = 0; i < samples.length; i++) {
        samples[i] *= stroke.gain * Math.min(1, i / contact, (samples.length - i) / fade);
    }
    return samples;
}

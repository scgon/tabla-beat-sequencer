// Audio output: keeps rendered strokes ready and plays them through the two drums.

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function ensureAudio() {
    if (!audioCtx) {
        audioCtx = new AudioCtx();
        masterGain = null;
    }
    prepareStrokes();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

// A few takes of every stroke are kept so repeated hits are not identical.
const strokeTakes = {};
let strokeTakesRate = 0;

function addStrokeTake(name) {
    const samples = synthesizeStroke(name, audioCtx.sampleRate);
    const buffer = audioCtx.createBuffer(1, samples.length, audioCtx.sampleRate);
    buffer.getChannelData(0).set(samples);
    strokeTakes[name].buffers.push(buffer);
}

function prepareStrokes() {
    if (strokeTakesRate === audioCtx.sampleRate) return;
    strokeTakesRate = audioCtx.sampleRate;
    const names = Object.keys(STROKES);
    names.forEach(name => {
        strokeTakes[name] = { buffers: [], next: 0 };
        addStrokeTake(name);
    });
    // Build the remaining takes one at a time so the first click is not held up.
    const pending = [];
    for (let take = 1; take < STROKE_VARIANTS; take++) pending.push(...names);
    const buildNext = () => {
        if (!pending.length) return;
        addStrokeTake(pending.shift());
        setTimeout(buildNext, 15);
    };
    setTimeout(buildNext, 15);
}

// Master output with limiter
let masterGain = null;
let compressor = null;
let drumOutputs = null;
let ringing = null;
let outputReadyAt = 0;

// Short, dark stereo tail of a small room.
function createRoomImpulse() {
    const length = Math.ceil(audioCtx.sampleRate * 0.35);
    const impulse = audioCtx.createBuffer(2, length, audioCtx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        const start = Math.ceil(audioCtx.sampleRate * (0.007 + channel * 0.002));
        let filtered = 0;
        let energy = 0;
        for (let i = start; i < length; i++) {
            const age = (i - start) / audioCtx.sampleRate;
            const brightness = 0.12 + 0.35 * Math.exp(-age / 0.05);
            filtered += brightness * (Math.random() * 2 - 1 - filtered);
            data[i] = filtered * Math.exp(-6.908 * age / 0.33);
            energy += data[i] * data[i];
        }
        for (let i = start; i < length; i++) data[i] /= Math.sqrt(energy);
    }
    return impulse;
}

function getMaster() {
    if (!masterGain) {
        compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -8;
        compressor.knee.value = 8;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.15;
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.66;
        const room = audioCtx.createConvolver();
        room.normalize = false;
        room.buffer = createRoomImpulse();
        const roomGain = audioCtx.createGain();
        roomGain.gain.value = 0.11;
        compressor.connect(masterGain);
        compressor.connect(room).connect(roomGain).connect(masterGain);
        masterGain.connect(audioCtx.destination);

        drumOutputs = {};
        [['dayan', 0.14], ['bayan', -0.14]].forEach(([drum, position]) => {
            const panner = audioCtx.createStereoPanner();
            panner.pan.value = position;
            panner.connect(compressor);
            drumOutputs[drum] = panner;
        });
        ringing = { dayan: [], bayan: [] };
        // A new compressor fades in, which would swallow the attack of the first stroke.
        outputReadyAt = audioCtx.currentTime + 0.1;
    }
    return drumOutputs;
}

// A new stroke puts a hand back on the drumhead, which stops whatever was ringing on it.
function chokeAt(gainNode, at) {
    gainNode.gain.setTargetAtTime(0, at, 0.009);
}

function strike(name, at, level, options = {}) {
    const { force = 1, ring = 1 } = options;
    const { drum } = STROKES[name];
    const output = getMaster()[drum];
    const takes = strokeTakes[name];
    const source = audioCtx.createBufferSource();
    source.buffer = takes.buffers[takes.next % takes.buffers.length];
    takes.next++;

    // Softer strokes excite fewer high overtones.
    const tone = audioCtx.createBiquadFilter();
    tone.type = 'highshelf';
    tone.frequency.value = 1100;
    tone.gain.value = 14 * Math.log10(Math.max(0.1, force));

    const gain = audioCtx.createGain();
    gain.gain.value = level * (0.95 + Math.random() * 0.1);
    source.connect(tone).connect(gain).connect(output);
    source.start(at);

    const SAME_STROKE = 0.006;
    const voices = ringing[drum].filter(voice => voice.end > audioCtx.currentTime);
    voices.forEach(voice => {
        if (voice.start < at - SAME_STROKE) chokeAt(voice.gain, at);
    });
    const following = voices.filter(voice => voice.start > at + SAME_STROKE).map(voice => voice.start);
    if (following.length) chokeAt(gain, Math.min(...following));
    if (ring < 1) gain.gain.setTargetAtTime(0, at + 0.02, 0.06 * ring);
    voices.push({ gain, start: at, end: at + source.buffer.duration });
    ringing[drum] = voices;
}

function playTablaSound(type, velocity = 1.0, stepDur = 0.125, force = 1) {
    ensureAudio();
    getMaster();
    const now = Math.max(audioCtx.currentTime, outputReadyAt);
    const hit = (name, at, level, ring = 1) => {
        strike(name, at, velocity * level, { force, ring });
        flashDrum(name, (at - audioCtx.currentTime) * 1000);
    };
    // stepDur = duration of one step in seconds. Compound bols divide it evenly.
    const half = now + stepDur / 2;
    const quarter = stepDur / 4;

    switch (type) {
        // Single strokes
        case 'na': hit('na', now, 1); break;
        case 'tin': hit('tin', now, 0.85); break;
        case 'tun': hit('tun', now, 0.8); break;
        case 'ge': hit('ge', now, 0.75); break;
        case 'ke': hit('ke', now, 1); break;

        // Both drums together
        case 'dha':
            hit('ge', now, 1);
            hit('na', now + 0.0012, 0.95);
            break;
        case 'dhin':
            hit('ge', now, 1);
            hit('tin', now + 0.0008, 0.95);
            break;

        // Two strokes, half a step each
        case 'tak':
            hit('na', now, 0.8, 0.8);
            hit('ke', half, 0.75);
            break;
        case 'kete':
            hit('ke', now, 0.8);
            hit('te', half, 0.8);
            break;
        case 'tete':
            hit('te', now, 0.85);
            hit('te', half, 0.75);
            break;
        case 'dhir':
            hit('ge', now, 0.8);
            hit('te', now + 0.0008, 0.8);
            hit('te', half, 0.65);
            break;

        // Ti-Ra-Ki-Ta, a quarter step each
        case 'tirakita':
            hit('te', now, 0.8);
            hit('te', now + quarter, 0.65);
            hit('ke', now + quarter * 2, 0.7);
            hit('te', now + quarter * 3, 0.85);
            break;
    }
}

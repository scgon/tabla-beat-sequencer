// The taal presets.

// One cycle of each taal: its `steps` (beats), `downbeats` (section starts) and strokes.
const PRESETS = {
    teental: {
        name: 'Teental',
        deva: 'तीनताल',
        steps: 16,
        downbeats: [0, 4, 8, 12], // Sam, Taali, Khali, Taali
        pattern: {
            dha:  ['high',null,null,'high', 'high',null,null,'high', 'high',null,null,null, null,null,null,'high'],
            dhin: [null,'high','high',null, null,'high','high',null, null,null,null,null, null,'high','high',null],
            tin:  [null,null,null,null, null,null,null,null, null,'high','high',null, null,null,null,null],
            na:   [null,null,null,null, null,null,null,null, null,null,null,'high', 'high',null,null,null],
        }
    },
    jhaptal: {
        name: 'Jhaptal',
        deva: 'झपताल',
        steps: 10,
        downbeats: [0, 2, 5, 7], // Sam(2), Taali(3), Khali(2), Taali(3)
        pattern: {
            dhin: ['high',null, 'high','high',null, null,null, 'high','high',null],
            na:   [null,'high', null,null,'high', null,'high', null,null,'high'],
            tin:  [null,null, null,null,null, 'high',null, null,null,null],
        }
    },
    rupak: {
        name: 'Rupak',
        deva: 'रूपक',
        steps: 7,
        downbeats: [0, 3, 5], // Khali(3), Taali(2), Taali(2)
        pattern: {
            tin:  ['high','high',null, null,null, null,null],
            na:   [null,null,'high', null,'high', null,'high'],
            dhin: [null,null,null, 'high',null, 'high',null],
        }
    },
    dadra: {
        name: 'Dadra',
        deva: 'दादरा',
        steps: 6,
        downbeats: [0, 3], // Sam(3), Taali(3)
        pattern: {
            dha:  ['high',null,null, 'high',null,null],
            dhin: [null,'high',null, null,null,null],
            na:   [null,null,'high', null,null,'high'],
            tin:  [null,null,null, null,'high',null],
        }
    },
    keherwa: {
        name: 'Keherwa',
        deva: 'कहरवा',
        steps: 8,
        downbeats: [0, 4], // Sam(4), Taali(4)
        pattern: {
            dha:  ['high',null,null,null, null,null,null,null],
            ge:   [null,'high',null,null, null,null,null,null],
            na:   [null,null,'high',null, 'high',null,null,'high'],
            tin:  [null,null,null,'high', null,null,null,null],
            ke:   [null,null,null,null, null,'high',null,null],
            dhin: [null,null,null,null, null,null,'high',null],
        }
    },
};

function loadPreset(name) {
    const preset = PRESETS[name];
    if (!preset) return;

    // Update step count and downbeats
    setCycleShape(preset.steps, 1, preset.downbeats);

    // Re-init grid with new step count
    initGrid(steps);
    splitBeats = new Array(steps).fill(false);

    // Load preset pattern
    Object.keys(preset.pattern).forEach(trackId => {
        if (grid[trackId]) {
            grid[trackId] = [...preset.pattern[trackId]];
        }
    });

    // Rebuild everything
    rebuildAll();

    setActivePreset(name);
}

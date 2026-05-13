let audioCtx, playing = false;
let masterGain, dryGain, wetGain, convolver;
let layers = {};

const LAYER_DEFS = {
  pad:    { freq: [130.8, 164.8, 196, 261.6], wave: 'sine',     gain: 0.12 },
  bass:   { freq: [65.4],                      wave: 'triangle', gain: 0.15 },
  melody: { freq: [523.3, 587.3, 659.3],       wave: 'triangle', gain: 0.08 },
  perc:   { freq: [200, 400],                  wave: 'square',   gain: 0.04 },
};

function makeReverb(ctx, secs = 3) {
  const len = ctx.sampleRate * secs;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  }
  const cv = ctx.createConvolver();
  cv.buffer = buf;
  return cv;
}

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.7;
  dryGain = audioCtx.createGain();
  dryGain.gain.value = 0.7;
  wetGain = audioCtx.createGain();
  wetGain.gain.value = 0.3;
  convolver = makeReverb(audioCtx);
  const analyserNode = audioCtx.createAnalyser();
  analyserNode.fftSize = 256;

  masterGain.connect(dryGain);
  masterGain.connect(convolver);
  convolver.connect(wetGain);
  dryGain.connect(analyserNode);
  wetGain.connect(analyserNode);
  analyserNode.connect(audioCtx.destination);

  Object.entries(LAYER_DEFS).forEach(([name, def]) => {
    const g = audioCtx.createGain();
    g.gain.value = 0;
    const oscs = def.freq.map(f => {
      const o = audioCtx.createOscillator();
      o.type = def.wave;
      o.frequency.value = f;
      o.connect(g);
      o.start();
      return o;
    });
    const lfo = audioCtx.createOscillator();
    const lfoG = audioCtx.createGain();
    lfoG.gain.value = 0;
    lfo.frequency.value = 0.3;
    lfo.connect(lfoG);
    oscs.forEach(o => lfoG.connect(o.frequency));
    lfo.start();
    g.connect(masterGain);
    layers[name] = { gain: g, oscs, lfo, lfoG, baseDef: def };
  });
}

function updateMusicFromState(st) {
  if (!audioCtx || !playing) return;
  const t = audioCtx.currentTime;

  layers.pad.gain.gain.setTargetAtTime(st.calm * 0.14 + 0.04, t, 1.5);
  layers.pad.lfoG.gain.setTargetAtTime(st.calm * 8, t, 0.5);

  layers.bass.gain.gain.setTargetAtTime(st.energy * 0.18, t, 0.6);
  layers.bass.oscs.forEach(o => {
    o.frequency.setTargetAtTime(65.4 * (1 + st.tension * 0.1), t, 0.3);
  });

  layers.melody.gain.gain.setTargetAtTime(st.joy * 0.1, t, 0.8);
  const melodyFreqs = st.joy > 0.5 ? [659.3, 783.9, 880] : [523.3, 587.3, 659.3];
  layers.melody.oscs.forEach((o, i) => {
    if (melodyFreqs[i]) o.frequency.setTargetAtTime(melodyFreqs[i], t, 0.2);
  });

  layers.perc.gain.gain.setTargetAtTime(st.tension * 0.06, t, 0.2);

  const rv = 0.2 + st.calm * 0.6;
  wetGain.gain.setTargetAtTime(rv, t, 1.0);
  dryGain.gain.setTargetAtTime(1 - rv * 0.5, t, 1.0);

  const bpm = Math.round(60 + st.energy * 80);
  const mode = st.tension > 0.5 ? 'TENSE' :
               st.energy  > 0.6 ? 'ENERGETIC' :
               st.calm    > 0.5 ? 'CALM' :
               st.joy     > 0.5 ? 'JOYFUL' : 'NEUTRAL';
  const layerCount = [
    st.calm   > 0.1 ? 'PAD'    : null,
    st.energy > 0.2 ? 'BASS'   : null,
    st.joy    > 0.3 ? 'MELODY' : null,
    st.tension > 0.4 ? 'PERC'  : null,
  ].filter(Boolean).length;

  document.getElementById('ms-mode').textContent   = mode;
  document.getElementById('ms-bpm').textContent    = bpm;
  document.getElementById('ms-reverb').textContent = Math.round(rv * 100) + '%';
  document.getElementById('ms-layers').textContent = layerCount + '/4';
  document.getElementById('emotion-label').textContent = mode;
}

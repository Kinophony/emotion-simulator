let smoothState = { motion: 0, calm: 0.5, energy: 0, tension: 0, joy: 0 };
let prevLandmarks = null;
let poseCenterX = 0.5, poseCenterY = 0.5;

function calcMotionEnergy(landmarks) {
  if (!prevLandmarks) { prevLandmarks = landmarks; return 0; }
  let total = 0;
  const TRACKED = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  TRACKED.forEach(i => {
    if (!landmarks[i] || !prevLandmarks[i]) return;
    const dx = landmarks[i].x - prevLandmarks[i].x;
    const dy = landmarks[i].y - prevLandmarks[i].y;
    total += Math.sqrt(dx * dx + dy * dy);
  });
  prevLandmarks = landmarks;
  return Math.min(1, total * 18);
}

function calcPosture(landmarks) {
  if (!landmarks[11] || !landmarks[12] || !landmarks[15] || !landmarks[16]) return { sym: 0, open: 0 };
  const lShoulder = landmarks[11], rShoulder = landmarks[12];
  const lWrist = landmarks[15], rWrist = landmarks[16];
  const lArmUp = lShoulder.y - lWrist.y;
  const rArmUp = rShoulder.y - rWrist.y;
  const sym = 1 - Math.min(1, Math.abs(lArmUp - rArmUp) * 3);
  const open = Math.min(1, Math.max(0, (lArmUp + rArmUp) * 2));
  return { sym, open };
}

function classifyState(motion, posture) {
  const calm    = Math.max(0, 0.8 - motion * 2) * (posture.sym * 0.5 + 0.5);
  const energy  = Math.min(1, motion * 1.5);
  const tension = Math.min(1, motion * 2) * (1 - posture.sym);
  const joy     = posture.open * (1 - tension * 0.5);
  return { motion, calm, energy, tension, joy };
}

function lerp(a, b, t) { return a + (b - a) * t; }

function onPoseResults(results) {
  if (!results.poseLandmarks || results.poseLandmarks.length === 0) return;
  const lm = results.poseLandmarks;
  drawPose(lm);

  const motion = calcMotionEnergy(lm);
  const posture = calcPosture(lm);
  const state = classifyState(motion, posture);

  const alpha = 0.1;
  Object.keys(smoothState).forEach(k => {
    smoothState[k] = lerp(smoothState[k], state[k] ?? 0, alpha);
  });

  document.getElementById('m-motion').style.width  = (smoothState.motion  * 100) + '%';
  document.getElementById('m-calm').style.width    = (smoothState.calm    * 100) + '%';
  document.getElementById('m-energy').style.width  = (smoothState.energy  * 100) + '%';
  document.getElementById('m-tension').style.width = (smoothState.tension * 100) + '%';
  document.getElementById('m-joy').style.width     = (smoothState.joy     * 100) + '%';

  if (lm[11] && lm[12]) {
    poseCenterX = (lm[11].x + lm[12].x) / 2;
    poseCenterY = (lm[11].y + lm[12].y) / 2;
  }

  updateMusicFromState(smoothState);
}

function togglePlay() {
  const btn = document.getElementById('start-btn');
  if (!playing) {
    initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    playing = true;
    btn.textContent = 'STOP';
    btn.classList.add('active');
    document.getElementById('hint').style.opacity = '0';
    masterGain.gain.setTargetAtTime(0.7, audioCtx.currentTime, 0.3);
  } else {
    playing = false;
    btn.textContent = 'START';
    btn.classList.remove('active');
    document.getElementById('hint').style.opacity = '1';
    if (masterGain) masterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.3);
  }
}

async function boot() {
  const lb = document.getElementById('lbar'), lm = document.getElementById('load-msg');
  lb.style.width = '15%';
  lm.textContent = 'LOADING POSE MODEL...';

  const pose = new Pose({
    locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${f}`
  });
  pose.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    enableSegmentation: false,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.5,
  });
  pose.onResults(onPoseResults);

  lb.style.width = '50%';
  lm.textContent = 'STARTING CAMERA...';

  const video = document.getElementById('video');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    video.srcObject = stream;
    await video.play();

    lb.style.width = '80%';
    lm.textContent = 'INITIALIZING...';

    const cam = new Camera(video, {
      onFrame: async () => { await pose.send({ image: video }); },
      width: 1280,
      height: 720,
    });
    await cam.start();

    lb.style.width = '100%';
    lm.textContent = 'READY';
    setTimeout(() => {
      const el = document.getElementById('loading');
      el.style.transition = 'opacity 0.6s';
      el.style.opacity = '0';
      setTimeout(() => el.style.display = 'none', 600);
    }, 400);
  } catch (e) {
    lm.textContent = 'CAMERA ERROR: ' + e.message;
    lb.style.background = '#e87070';
  }
}

boot();

const camToggleBtn = document.getElementById('cam-toggle-btn');
let showCameraImage = true;

camToggleBtn.addEventListener('click', () => {
  showCameraImage = !showCameraImage;
  const vid = document.getElementById('video');
  vid.classList.toggle('cam-off', !showCameraImage);
  camToggleBtn.textContent = showCameraImage ? '📷 OFF' : '📷 ON';
  camToggleBtn.classList.toggle('active', !showCameraImage);
});

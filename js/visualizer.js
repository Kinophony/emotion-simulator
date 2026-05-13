const auraCanvas = document.getElementById('aura-canvas');
const auraCtx = auraCanvas.getContext('2d');
const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas.getContext('2d');
const poseCanvas = document.getElementById('pose-canvas');
const poseCtx2d = poseCanvas.getContext('2d');

let frame = 0;

const POSE_CONNECTIONS = [
  [11,12],[11,13],[13,15],[12,14],[14,16],
  [11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]
];

function resizeAll() {
  const cw = document.getElementById('camera-wrap');
  auraCanvas.width  = cw.clientWidth;
  auraCanvas.height = cw.clientHeight;
  poseCanvas.width  = cw.clientWidth;
  poseCanvas.height = cw.clientHeight;
  bgCanvas.width  = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeAll);
resizeAll();

function drawPose(lm) {
  poseCtx2d.clearRect(0, 0, poseCanvas.width, poseCanvas.height);
  const w = poseCanvas.width, h = poseCanvas.height;
  const st = smoothState;
  const baseColor = st.energy > 0.5 ? '244,169,106' :
                    st.tension > 0.5 ? '232,112,112' :
                    st.joy > 0.5     ? '168,232,180' : '168,197,232';

  POSE_CONNECTIONS.forEach(([a, b]) => {
    if (!lm[a] || !lm[b]) return;
    poseCtx2d.beginPath();
    poseCtx2d.moveTo((1 - lm[a].x) * w, lm[a].y * h);
    poseCtx2d.lineTo((1 - lm[b].x) * w, lm[b].y * h);
    poseCtx2d.strokeStyle = `rgba(${baseColor},0.5)`;
    poseCtx2d.lineWidth = 1.5;
    poseCtx2d.stroke();
  });

  [11, 12, 13, 14, 15, 16, 23, 24].forEach(i => {
    if (!lm[i]) return;
    poseCtx2d.beginPath();
    poseCtx2d.arc((1 - lm[i].x) * w, lm[i].y * h, 4, 0, Math.PI * 2);
    poseCtx2d.fillStyle = `rgba(${baseColor},0.8)`;
    poseCtx2d.fill();
  });
}

function drawAura() {
  requestAnimationFrame(drawAura);
  frame++;

  const st = smoothState;
  const w = auraCanvas.width, h = auraCanvas.height;
  auraCtx.clearRect(0, 0, w, h);

  bgCtx.fillStyle = 'rgba(8,8,15,0.04)';
  bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);

  if (!playing) return;

  const cx = (1 - poseCenterX) * w, cy = poseCenterY * h;

  if (st.calm > 0.05) {
    const r = 80 + st.calm * 180 + Math.sin(frame * 0.02) * 20;
    const g = auraCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(168,197,232,${st.calm * 0.25})`);
    g.addColorStop(1, 'rgba(168,197,232,0)');
    auraCtx.beginPath();
    auraCtx.arc(cx, cy, r, 0, Math.PI * 2);
    auraCtx.fillStyle = g;
    auraCtx.fill();
  }

  if (st.energy > 0.05) {
    const r = 60 + st.energy * 220;
    const g = auraCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(244,169,106,${st.energy * 0.3})`);
    g.addColorStop(0.6, `rgba(244,169,106,${st.energy * 0.08})`);
    g.addColorStop(1, 'rgba(244,169,106,0)');
    auraCtx.beginPath();
    auraCtx.arc(cx, cy, r, 0, Math.PI * 2);
    auraCtx.fillStyle = g;
    auraCtx.fill();

    for (let i = 0; i < Math.floor(st.energy * 8); i++) {
      const a = (frame * 0.05 + i * 1.1) % (Math.PI * 2);
      const sr = r * 0.4 + Math.random() * r * 0.5;
      auraCtx.beginPath();
      auraCtx.arc(cx + Math.cos(a) * sr, cy + Math.sin(a) * sr, 2, 0, Math.PI * 2);
      auraCtx.fillStyle = `rgba(244,169,106,${st.energy * 0.6})`;
      auraCtx.fill();
    }
  }

  if (st.tension > 0.1) {
    for (let i = 0; i < 6; i++) {
      const a = frame * 0.03 + i * Math.PI / 3;
      const r = 40 + st.tension * 120 + Math.sin(frame * 0.1 + i) * 15;
      auraCtx.beginPath();
      auraCtx.moveTo(cx, cy);
      auraCtx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      auraCtx.strokeStyle = `rgba(232,112,112,${st.tension * 0.4})`;
      auraCtx.lineWidth = 1;
      auraCtx.stroke();
    }
  }

  if (st.joy > 0.2) {
    for (let i = 0; i < Math.floor(st.joy * 12); i++) {
      const a = (frame * 0.04 + i * 0.7) % (Math.PI * 2);
      const r = 60 + i * 12 + Math.sin(frame * 0.08 + i) * 20;
      const sz = 1 + Math.sin(frame * 0.2 + i) * 1;
      auraCtx.beginPath();
      auraCtx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, sz, 0, Math.PI * 2);
      auraCtx.fillStyle = `rgba(168,232,180,${st.joy * 0.7})`;
      auraCtx.fill();
    }
  }
}
drawAura();

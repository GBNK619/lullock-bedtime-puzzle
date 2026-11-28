// Lullock — boot, render loop, input, stage flow and breathing cue.
// One session: four calm stages (Dusk, Twilight, Night, Drift) in which
// the player turns the ring until the moon rests in the crescent, then a
// short breathing cue closes the night. No score, no timer, no fail.

import { RingPuzzle, ORB_COUNT, STEP_ANGLE } from './puzzle.js';
import { LullockAudio } from './audio.js';

const STAGE_NAMES = ['Dusk', 'Twilight', 'Night', 'Drift'];
const STAGE_KEYS = ['dusk', 'twilight', 'night', 'drift'];
const STAGE_HINTS = [
  'Turn the ring until the moon rests in the crescent.',
  'A little darker now. Turn gently.',
  'The night deepens. One more turn.',
  'Almost asleep. Settle the moon once more.',
];
const BREATHS = 4;
const BREATH_HALF_MS = 4000;

const canvas = document.getElementById('ringCanvas');
const ctx = canvas.getContext('2d');
const stageNameEl = document.getElementById('stageName');
const stageHintEl = document.getElementById('stageHint');
const breathingEl = document.getElementById('breathing');
const breathCircleEl = document.getElementById('breathCircle');
const breathTextEl = document.getElementById('breathText');
const breathCountEl = document.getElementById('breathCount');
const goodNightEl = document.getElementById('goodNight');
const beginAgainBtn = document.getElementById('beginAgain');
const soundToggleBtn = document.getElementById('soundToggle');

const puzzle = new RingPuzzle();
const audio = new LullockAudio();

let stageIndex = 0;
let displayAngle = puzzle.ringRotation();
let targetAngle = puzzle.ringRotation();
let turning = false;
let stageLocked = false;
let breathingTimers = [];

// Faint stars behind the ring, placed once so they never flicker.
const stars = [];
{
  let seed = 20261129;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 70; i++) {
    stars.push({ x: next() * 720, y: next() * 720, r: 0.6 + next() * 1.4, a: 0.15 + next() * 0.4 });
  }
}

function stageDim() {
  // How much the scene has dimmed, 0 at Dusk rising to 0.55 at Drift.
  return stageIndex * 0.18;
}

function setStage(index) {
  stageIndex = index;
  document.body.dataset.stage = STAGE_KEYS[index];
  stageNameEl.textContent = STAGE_NAMES[index];
  stageHintEl.textContent = STAGE_HINTS[index];
  puzzle.reset(index);
  // Ease the ring to its new rest position along the shortest path, so
  // the orbs drift softly instead of jumping.
  const rest = puzzle.ringRotation();
  const twoPi = Math.PI * 2;
  let delta = ((rest - displayAngle) % twoPi + twoPi * 1.5) % twoPi - Math.PI;
  targetAngle = displayAngle + delta;
  audio.setStage(index);
}

function settleMoon() {
  audio.chime();
  stageHintEl.textContent = 'Settled. The night deepens…';
  stageLocked = true;
  window.setTimeout(() => {
    stageLocked = false;
    if (stageIndex + 1 < STAGE_NAMES.length) setStage(stageIndex + 1);
    else beginBreathing();
  }, 1500);
}

function turn(dir) {
  if (turning || stageLocked || document.body.dataset.stage === 'breathing') return;
  audio.start();
  const settled = puzzle.turn(dir);
  targetAngle += dir * STEP_ANGLE;
  turning = true;
  if (settled) settleMoon();
}

function beginBreathing() {
  document.body.dataset.stage = 'breathing';
  stageHintEl.textContent = '';
  breathingEl.hidden = false;
  goodNightEl.hidden = true;
  beginAgainBtn.hidden = true;
  breathCountEl.hidden = false;
  let breath = 0;
  const runHalf = (inhale) => {
    if (breath >= BREATHS) {
      breathTextEl.textContent = '';
      breathCountEl.hidden = true;
      goodNightEl.hidden = false;
      beginAgainBtn.hidden = false;
      return;
    }
    breathTextEl.textContent = inhale ? 'breathe in…' : 'breathe out…';
    breathCircleEl.classList.toggle('in', inhale);
    breathCircleEl.classList.toggle('out', !inhale);
    if (inhale) breathCountEl.textContent = `breath ${breath + 1} of ${BREATHS}`;
    breathingTimers.push(window.setTimeout(() => {
      if (!inhale) breath += 1;
      runHalf(!inhale);
    }, BREATH_HALF_MS));
  };
  runHalf(true);
}

function restart() {
  for (const timer of breathingTimers) window.clearTimeout(timer);
  breathingTimers = [];
  breathingEl.hidden = true;
  setStage(0);
}

// ---- input: buttons, arrow keys, and a slow drag on the ring ----

document.getElementById('turnLeft').addEventListener('click', () => turn(-1));
document.getElementById('turnRight').addEventListener('click', () => turn(1));
soundToggleBtn.addEventListener('click', () => {
  audio.start();
  const muted = audio.toggleMute();
  soundToggleBtn.textContent = muted ? 'sound: off' : 'sound: on';
});
beginAgainBtn.addEventListener('click', restart);

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') { event.preventDefault(); turn(-1); }
  if (event.key === 'ArrowRight') { event.preventDefault(); turn(1); }
});

let dragStartX = null;
let dragAccum = 0;
canvas.addEventListener('pointerdown', (event) => {
  dragStartX = event.clientX;
  dragAccum = 0;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (dragStartX === null) return;
  dragAccum += event.clientX - dragStartX;
  dragStartX = event.clientX;
  while (dragAccum >= 60) { dragAccum -= 60; turn(1); }
  while (dragAccum <= -60) { dragAccum += 60; turn(-1); }
});
canvas.addEventListener('pointerup', () => { dragStartX = null; dragAccum = 0; });
canvas.addEventListener('pointercancel', () => { dragStartX = null; dragAccum = 0; });

// ---- rendering ----

function drawCrescent(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 0.18, Math.PI * 1.32);
  ctx.arc(x + r * 0.5, y - r * 0.18, r * 0.8, Math.PI * 1.22, Math.PI * 0.3, true);
  ctx.closePath();
  ctx.fill();
}

function drawOrb(x, y, radius, color, glow, alpha) {
  const gradient = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius * 3.2);
  gradient.addColorStop(0, glow);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function render() {
  ctx.clearRect(0, 0, 720, 720);
  const cx = 360;
  const cy = 360;
  const ringR = 245;
  const dim = stageDim();

  for (const star of stars) {
    ctx.globalAlpha = star.a * (1 - dim * 0.7);
    ctx.fillStyle = '#cdd8f2';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The faint track the orbs travel on.
  ctx.strokeStyle = `rgba(174, 191, 255, ${0.22 * (1 - dim)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // The crescent cradle at the top of the ring.
  const cradleX = cx;
  const cradleY = cy - ringR;
  ctx.fillStyle = `rgba(242, 217, 160, ${0.9 * (1 - dim * 0.5)})`;
  drawCrescent(cradleX, cradleY, 40);

  for (let i = 0; i < ORB_COUNT; i++) {
    const angle = puzzle.orbAngle(i) + displayAngle;
    const x = cx + Math.cos(angle) * ringR;
    const y = cy + Math.sin(angle) * ringR;
    if (puzzle.isMoon(i)) {
      drawOrb(x, y, 27, '#f2d9a0', 'rgba(242, 217, 160, 0.5)', 1 - dim * 0.35);
    } else {
      const shade = i % 2 === 0 ? '#aebfff' : '#7f9de0';
      drawOrb(x, y, 19, shade, 'rgba(140, 165, 230, 0.35)', 1 - dim * 0.55);
    }
  }
}

function frame() {
  // Ease the ring toward its target so every turn drifts, never snaps.
  const diff = targetAngle - displayAngle;
  displayAngle += diff * 0.07;
  if (Math.abs(diff) < 0.004) {
    displayAngle = targetAngle;
    turning = false;
  }
  render();
  requestAnimationFrame(frame);
}

// State for the maker's screenshots and for testing.
window.__lullock = { puzzle, stage: () => STAGE_KEYS[stageIndex] };

setStage(0);
requestAnimationFrame(frame);

<script setup lang="ts">
// Adapted from Inspira UI "Vortex" (MIT). Light mode only; the canvas is idle in dark mode.
// Changes: recoloured for a white page (no additive glow), short fading trails,
// and a small value noise in place of the simplex-noise package.
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

const COUNT = 700;
const RANGE_Y = 220;
const BASE_HUE = 200;
const RANGE_HUE = 100;
const STILL_FRAMES = 60;

type Particle = { x: number; y: number; vx: number; vy: number; life: number; ttl: number; speed: number; width: number; hue: number };

const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const active = ref(false);
let particles: Particle[] = [];
let frame = 0;
let tick = 0;
let observer: MutationObserver | undefined;

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

// Smooth 3D value noise in the range -1..1.
function noise(x: number, y: number, z: number) {
  const [xi, yi, zi] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [ease(x - xi), ease(y - yi), ease(z - zi)];
  const plane = (k: number) =>
    mix(
      mix(hash(xi, yi, k), hash(xi + 1, yi, k), u),
      mix(hash(xi, yi + 1, k), hash(xi + 1, yi + 1, k), u),
      v,
    );
  return mix(plane(zi), plane(zi + 1), w) * 2 - 1;
}

function spawn(): Particle {
  const el = canvas.value!;
  return {
    x: Math.random() * el.width,
    y: el.height / 2 + (Math.random() * 2 - 1) * RANGE_Y,
    vx: 0,
    vy: 0,
    life: 0,
    ttl: 50 + Math.random() * 150,
    speed: 0.3 + Math.random() * 1.5,
    width: 2 + Math.random() * 2.5,
    hue: BASE_HUE + Math.random() * RANGE_HUE,
  };
}

function step(ctx: CanvasRenderingContext2D) {
  const el = canvas.value!;
  tick++;
  // Fade earlier strokes towards transparent to leave short trails.
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "rgba(0, 0, 0, 0.07)";
  ctx.fillRect(0, 0, el.width, el.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.lineCap = "round";

  particles.forEach((p, i) => {
    const angle = noise(p.x * 0.004, p.y * 0.004, tick * 0.004) * Math.PI * 3;
    p.vx = mix(p.vx, Math.cos(angle), 0.5);
    p.vy = mix(p.vy, Math.sin(angle), 0.5);
    const nx = p.x + p.vx * p.speed;
    const ny = p.y + p.vy * p.speed;
    const half = p.ttl / 2;
    const alpha = 1 - Math.abs(p.life - half) / half;

    ctx.lineWidth = p.width;
    ctx.strokeStyle = `hsla(${p.hue}, 90%, 55%, ${Math.max(0, alpha) * 0.75})`;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    p.x = nx;
    p.y = ny;
    p.life++;
    if (p.life > p.ttl || nx < 0 || nx > el.width || ny < 0 || ny > el.height) particles[i] = spawn();
  });
}

function stop() {
  cancelAnimationFrame(frame);
  active.value = false;
}

function start() {
  const el = canvas.value;
  const ctx = el?.getContext("2d");
  if (!el || !ctx) return;
  cancelAnimationFrame(frame);
  active.value = true;
  el.width = window.innerWidth;
  el.height = window.innerHeight;
  particles = Array.from({ length: COUNT }, spawn);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (let i = 0; i < STILL_FRAMES; i++) step(ctx);
    return;
  }
  const loop = () => {
    step(ctx);
    frame = requestAnimationFrame(loop);
  };
  loop();
}

function sync() {
  const light = !document.documentElement.classList.contains("dark");
  if (light && !active.value) start();
  if (!light) stop();
}

function onResize() {
  if (active.value) start();
}

onMounted(() => {
  sync();
  observer = new MutationObserver(sync);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", onResize);
});

onBeforeUnmount(() => {
  stop();
  observer?.disconnect();
  window.removeEventListener("resize", onResize);
});
</script>

<template>
  <canvas v-show="active" ref="canvas" class="pointer-events-none fixed inset-0 size-full bg-white" aria-hidden="true" />
</template>

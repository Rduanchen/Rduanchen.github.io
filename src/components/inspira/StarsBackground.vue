<script setup lang="ts">
// Adapted from Inspira UI "Stars Background" (MIT). Dark mode only: nothing is generated in light mode.
// Changes: drift runs in CSS, and the parallax listens on the window because the layer sits behind the page.
import { onBeforeUnmount, onMounted, ref } from "vue";

const LAYERS = [
  { size: 1, count: 700, seconds: 100 },
  { size: 2, count: 250, seconds: 200 },
  { size: 3, count: 100, seconds: 300 },
];
const PARALLAX = 0.05;

const shadows = ref<string[]>([]);
const offset = ref({ x: 0, y: 0 });
let observer: MutationObserver | undefined;

function stars(count: number) {
  return Array.from({ length: count }, () => {
    const x = Math.floor(Math.random() * 2600) - 100;
    const y = Math.floor(Math.random() * 2000);
    return `${x}px ${y}px #fff`;
  }).join(",");
}

function sync() {
  const dark = document.documentElement.classList.contains("dark");
  if (dark && !shadows.value.length) shadows.value = LAYERS.map((l) => stars(l.count));
  if (!dark) shadows.value = [];
}

function onMove(e: MouseEvent) {
  if (!shadows.value.length) return;
  offset.value = {
    x: -(e.clientX - window.innerWidth / 2) * PARALLAX,
    y: -(e.clientY - window.innerHeight / 2) * PARALLAX,
  };
}

onMounted(() => {
  sync();
  observer = new MutationObserver(sync);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("mousemove", onMove, { passive: true });
});

onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener("mousemove", onMove);
});
</script>

<template>
  <div v-if="shadows.length" class="stars" aria-hidden="true">
    <div class="parallax" :style="{ transform: `translate(${offset.x}px, ${offset.y}px)` }">
      <div v-for="(layer, i) in LAYERS" :key="i" class="layer" :style="{ animationDuration: `${layer.seconds}s` }">
        <div
          v-for="top in [0, 2000]"
          :key="top"
          class="dot"
          :style="{ top: `${top}px`, width: `${layer.size}px`, height: `${layer.size}px`, boxShadow: shadows[i] }"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.stars {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  background: radial-gradient(ellipse at bottom, #262626 0%, #000 100%);
}

.parallax {
  transition: transform 0.6s ease-out;
}

.layer {
  position: absolute;
  inset: 0 0 auto 0;
  height: 2000px;
  animation: drift linear infinite;
}

.dot {
  position: absolute;
  left: 0;
  border-radius: 9999px;
}

@keyframes drift {
  to {
    transform: translateY(-2000px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .layer {
    animation: none;
  }
  .parallax {
    display: contents;
  }
}
</style>

<script setup lang="ts">
// Adapted from Inspira UI "Screw Text" (MIT): each character turns in 3D on hover.
// Changes: the faces draw their letter with CSS so the heading text appears only once in the HTML.
import { stagger, useAnimate } from "motion-v";

const props = withDefaults(defineProps<{ label: string; as?: string }>(), { as: "h2" });

const [scope, animate] = useAnimate();
const words = props.label.split(" ").map((word) => Array.from(word));

const REST = "translateZ(-0.5lh)";

function turn(transform: string) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  animate(".screw-char", { transform }, { type: "spring", stiffness: 160, damping: 25, delay: stagger(0.03) });
}
</script>

<template>
  <component
    :is="as"
    ref="scope"
    class="flex w-fit flex-wrap [perspective:1000px] [transform-style:preserve-3d]"
    @mouseenter="turn('rotateX(90deg)')"
    @mouseleave="turn(REST)"
  >
    <span class="sr-only">{{ label }}</span>
    <span v-for="(word, w) in words" :key="w" class="inline-flex [transform-style:preserve-3d]" aria-hidden="true">
      <span v-for="(char, i) in word" :key="i" class="screw-char" :style="{ transform: REST }">
        <span class="screw-face screw-front" :data-char="char" />
        <span class="screw-face screw-second" :data-char="char" />
      </span>
      <span v-if="w < words.length - 1" class="whitespace-pre">&#160;</span>
    </span>
  </component>
</template>

<style scoped>
.screw-char {
  position: relative;
  display: inline-block;
  transform-style: preserve-3d;
  will-change: transform;
}

.screw-face {
  display: block;
  height: 1lh;
  backface-visibility: hidden;
}

.screw-face::before {
  content: attr(data-char);
}

.screw-front {
  transform: translateZ(0.5lh);
}

.screw-second {
  position: absolute;
  top: 0;
  left: 0;
  transform: rotateX(-90deg) translateZ(0.5lh);
  color: #0369a1;
}

:global(.dark) .screw-second {
  color: #67e8f9;
}
</style>

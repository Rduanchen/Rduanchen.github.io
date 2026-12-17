<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { computed, onMounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"];
    slotClass?: HTMLAttributes["class"];
    gradientSize?: number;
    gradientColor?: string;
    gradientOpacity?: number;
    // Lean towards the pointer. Turn off for cards people read rather than click.
    tilt?: boolean;
  }>(),
  {
    class: "",
    slotClass: "",
    gradientSize: 200,
    gradientColor: "#262626",
    gradientOpacity: 0.8,
    tilt: true,
  },
);

const mouseX = ref(-props.gradientSize * 10);
const mouseY = ref(-props.gradientSize * 10);

const MAX_TILT_DEG = 4;
const tiltStyle = ref("");

function handleMouseMove(e: MouseEvent) {
  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  mouseX.value = e.clientX - rect.left;
  mouseY.value = e.clientY - rect.top;

  if (!props.tilt || window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) return;
  const rx = (0.5 - mouseY.value / rect.height) * MAX_TILT_DEG;
  const ry = (mouseX.value / rect.width - 0.5) * MAX_TILT_DEG;
  tiltStyle.value = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
}

function handleMouseLeave() {
  tiltStyle.value = "";
  mouseX.value = -props.gradientSize * 10;
  mouseY.value = -props.gradientSize * 10;
}

onMounted(() => {
  mouseX.value = -props.gradientSize * 10;
  mouseY.value = -props.gradientSize * 10;
});

const backgroundStyle = computed(() => {
  return `radial-gradient(
    circle at ${mouseX.value}px ${mouseY.value}px,
    ${props.gradientColor} 0%,
    rgba(0, 0, 0, 0) 70%
  )`;
});
</script>

<template>
  <div
    class="group relative flex size-full overflow-hidden rounded-xl border bg-neutral-100 transition-transform duration-200 ease-out text-black dark:bg-neutral-900 dark:text-white"
    :class="[$props.class]"
    :style="{ transform: tiltStyle }"
    @mousemove="handleMouseMove"
    @mouseleave="handleMouseLeave"
  >
    <div class="border-beam" aria-hidden="true" />
    <div
      class="relative z-10"
      :class="[props.slotClass]"
    >
      <slot />
    </div>
    <div
      class="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      :style="{
        background: backgroundStyle,
        opacity: gradientOpacity,
      }"
    />
  </div>
</template>

<style scoped>
/* Light running around the edge on hover (after Inspira UI's Border Beam). */
@property --beam-angle {
  syntax: "<angle>";
  initial-value: 0deg;
  inherits: false;
}

.border-beam {
  position: absolute;
  inset: 0;
  z-index: 20;
  border-radius: inherit;
  padding: 2px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.3s;
  background: conic-gradient(from var(--beam-angle), transparent 0 60%, #22d3ee 75%, #6366f1 87%, #d946ef 95%, transparent);
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
}

.group:hover .border-beam {
  opacity: 1;
  animation: beam 3s linear infinite;
}

@keyframes beam {
  to {
    --beam-angle: 360deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .group:hover .border-beam {
    animation: none;
  }
}
</style>

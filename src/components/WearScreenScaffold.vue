<script setup lang="ts">
import { computed, provide, ref } from "vue";
import { screenKey } from "../context";
import { unitScale, useLogicalSize } from "../measure";
import type { WearScrollInfo } from "../types";

const props = withDefaults(defineProps<{ label?: string; edgeButtonSpacing?: number }>(), {
  edgeButtonSpacing: 16,
});
const scroll = ref<WearScrollInfo>({
  position: 0,
  maximum: 0,
  viewport: 0,
  content: 0,
});
const edge = ref<Element>();
const edgeSize = useLogicalSize(edge);
const edgeSpace = computed(() => edgeSize.height.value || 62);
const viewport = ref<HTMLElement>();
const edgeDistance = computed(() => {
  const element = viewport.value;
  if (!element) return 0;
  const track = element.firstElementChild as HTMLElement;
  const lastItem = track.lastElementChild as HTMLElement | null;
  if (!lastItem) return 0;
  const contentBottom = lastItem.offsetTop + lastItem.offsetHeight - scroll.value.position;
  const available = element.clientHeight - contentBottom;
  return Math.max(0, (edgeSpace.value + props.edgeButtonSpacing) / unitScale(element) - available);
});
let touch: { x: number; y: number; previousY: number; scale: number } | null =
  null;
provide(screenKey, {
  scroll,
  register: (element) => {
    viewport.value = element;
  },
});

function wheel(event: WheelEvent) {
  if (!viewport.value) return;
  viewport.value.scrollTop +=
    event.deltaY *
    (event.deltaMode === 1
      ? 16
      : event.deltaMode === 2
        ? viewport.value.clientHeight
        : 1);
  event.preventDefault();
}

function touchStart(event: TouchEvent) {
  if (!viewport.value || event.touches.length !== 1) return;
  const point = event.touches[0];
  const scale =
    viewport.value.getBoundingClientRect().height / viewport.value.clientHeight || 1;
  touch = {
    x: point.clientX,
    y: point.clientY,
    previousY: point.clientY,
    scale,
  };
}

function touchMove(event: TouchEvent) {
  if (!touch || !viewport.value || event.touches.length !== 1) return;
  const point = event.touches[0];
  const horizontal = Math.abs(point.clientX - touch.x);
  const vertical = Math.abs(point.clientY - touch.y);
  if (horizontal > vertical && horizontal > 8) {
    touch = null;
    return;
  }
  if (vertical < 8 || !event.cancelable) return;
  event.preventDefault();
  event.stopPropagation();
  viewport.value.scrollTop += (touch.previousY - point.clientY) / touch.scale;
  touch.previousY = point.clientY;
}
</script>

<template>
  <section
    class="wear-screen"
    :class="{ 'wear-screen-with-edge': !!$slots.edge }"
    :style="$slots.edge ? { '--wear-edge-space': `calc(${edgeSpace + edgeButtonSpacing} * var(--wear-unit))` } : undefined"
    :aria-label="label"
  >
    <slot :scroll="scroll" />
    <div v-if="$slots.time" class="wear-screen-time">
      <slot name="time" :scroll="scroll" />
    </div>
    <div
      v-if="$slots.edge"
      ref="edge"
      class="wear-screen-edge"
      :data-at-end="scroll.maximum - scroll.position < 8"
      :style="{ '--wear-edge-distance': `${edgeDistance}px` }"
      @wheel="wheel"
      @touchstart.passive="touchStart"
      @touchmove="touchMove"
      @touchend.passive="touch = null"
      @touchcancel.passive="touch = null"
    >
      <slot name="edge" :scroll="scroll" />
    </div>
    <slot name="indicator" :scroll="scroll" />
  </section>
</template>

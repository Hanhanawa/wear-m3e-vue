<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { useWearSwipe } from "../swipe";
import { useReducedMotion } from "../motion";
import { wearEasing } from "../geometry";

const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    swipeEnabled?: boolean;
    edgeOnly?: boolean;
    dismissLabel?: string;
    showDismissButton?: boolean;
  }>(),
  {
    edgeOnly: true,
    dismissLabel: "Back",
    showDismissButton: true,
    swipeEnabled: true,
  },
);
const dismissed = defineModel<boolean>({ default: false });
const emit = defineEmits<{ dismiss: []; progress: [fraction: number] }>();
const root = ref<HTMLElement>();
const direction = ref(1);
const reduceMotion = useReducedMotion();
const settling = ref(0);
let animation = 0;

function dismiss() {
  if (props.disabled) return;
  dismissed.value = true;
  emit("dismiss");
}
const swipe = useWearSwipe(root, {
  direction: () => direction.value,
  enabled: () => !props.disabled && props.swipeEnabled,
  edgeOnly: () => props.edgeOnly,
  finish: (distance, velocity) => {
    const completed =
      distance * direction.value >=
        Math.max(40, (root.value?.clientWidth ?? 200) * 0.3) ||
      (distance * direction.value > 24 && velocity * direction.value > 0.4);
    settle(Math.max(0, distance * direction.value), completed);
  },
});
function settle(from: number, completed: boolean) {
  cancelAnimationFrame(animation);
  if (reduceMotion.value) {
    settling.value = 0;
    if (completed) dismiss();
    return;
  }
  const target = completed ? root.value!.clientWidth : 0;
  const start = performance.now();
  function frame(now: number) {
    const fraction = Math.min(1, (now - start) / 250);
    settling.value = from + (target - from) * wearEasing(fraction, 0.2, 1);
    if (fraction < 1) {
      animation = requestAnimationFrame(frame);
      return;
    }
    if (completed) {
      dismiss();
      return;
    }
    settling.value = 0;
  }
  settling.value = from;
  animation = requestAnimationFrame(frame);
}
function cancel() {
  const distance = Math.max(0, swipe.distance.value * direction.value);
  swipe.reset();
  settle(distance, false);
}
onUnmounted(() => cancelAnimationFrame(animation));
watch(reduceMotion, () => {
  cancelAnimationFrame(animation);
  settling.value = 0;
});
watch(dismissed, (value) => {
  if (value) return;
  cancelAnimationFrame(animation);
  settling.value = 0;
});
const distance = computed(() => swipe.dragging.value
  ? Math.max(0, swipe.distance.value * direction.value) : settling.value);
const progress = computed(() => root.value?.clientWidth
  ? Math.min(1, distance.value / root.value.clientWidth) : 0);
watch(progress, (value) => emit("progress", value));
const transform = computed(() => ({
  transform: `translateX(${distance.value * direction.value}px) scale(${reduceMotion.value ? 1 : 1 - 0.2 * progress.value})`,
}));
function begin(event: TouchEvent) {
  cancelAnimationFrame(animation);
  settling.value = 0;
  direction.value = getComputedStyle(root.value!).direction === "rtl" ? -1 : 1;
  swipe.begin(event);
}
</script>

<template>
  <div
    v-show="!dismissed"
    ref="root"
    class="wear-dismiss"
    :data-dragging="swipe.dragging.value"
    @touchstart.passive="begin"
    @touchmove="swipe.move"
    @touchend.passive="swipe.end"
    @touchcancel.passive="cancel"
    @click.capture="swipe.click"
    @keydown.esc.stop.prevent="dismiss"
  >
    <div class="wear-dismiss-background"><slot name="background" /></div>
    <div class="wear-dismiss-content" :style="transform"><slot /></div>
    <button
      v-if="showDismissButton"
      type="button"
      class="wear-dismiss-access wear-control"
      :disabled="disabled"
      :aria-label="dismissLabel"
      @click="dismiss"
    >
      <span aria-hidden="true">‹</span>
    </button>
  </div>
</template>

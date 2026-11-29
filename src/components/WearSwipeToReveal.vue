<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import WearButton from "./WearButton.vue";
import { useWearSwipe } from "../swipe";
import { useLogicalSize, unitScale } from "../measure";
import { useReducedMotion } from "../motion";
import { clamp, wearEasing } from "../geometry";
import { useWearPress } from "../press";

const props = withDefaults(
  defineProps<{
    primaryLabel: string;
    secondaryLabel?: string;
    moreLabel?: string;
    closeLabel?: string;
    disabled?: boolean;
    undoLabel?: string;
    undone?: boolean;
  }>(),
  { moreLabel: "Actions", closeLabel: "Close actions" },
);
const open = defineModel<boolean>({ default: false });
const emit = defineEmits<{ primary: []; secondary: []; undo: [] }>();
const root = ref<HTMLElement>();
const direction = ref(-1);
const measured = useLogicalSize(root);
const reducedMotion = useReducedMotion();
const position = ref(0);
const actionPress = useWearPress(() => !props.disabled);
const anchor = computed(() => Math.min(measured.width.value, props.secondaryLabel ? 130 : 64));
const width = computed(() => measured.width.value);
let origin = 0;
let animation = 0;
let completing = false;
function settle(target: number, done?: () => void) {
  cancelAnimationFrame(animation);
  const from = position.value;
  if (reducedMotion.value) { position.value = target; done?.(); return; }
  const start = performance.now();
  function tick(now: number) {
    const progress = Math.min(1, (now - start) / 250);
    position.value = from + (target - from) * wearEasing(progress, 0.2, 1);
    if (progress < 1) { animation = requestAnimationFrame(tick); return; }
    done?.();
  }
  animation = requestAnimationFrame(tick);
}
watch([open, anchor], () => { if (!completing) settle(open.value ? anchor.value : 0); });
watch(() => props.undone, () => { position.value = 0; });
watch(reducedMotion, () => { if (!completing) settle(open.value ? anchor.value : 0); });
onUnmounted(() => cancelAnimationFrame(animation));
watch(
  [root, open],
  () => {
    if (root.value)
      direction.value =
        getComputedStyle(root.value).direction === "rtl" ? 1 : -1;
  },
  { flush: "post" },
);
const swipe = useWearSwipe(root, {
  direction: () => direction.value,
  enabled: () => !props.disabled,
  finish: (distance, velocity) => {
    const offset = clamp(origin + distance * direction.value * unitScale(root.value), 0, width.value);
    position.value = offset;
    const full = anchor.value + (width.value - anchor.value) * 0.75;
    if (offset >= full && distance * direction.value > 0) { action("primary"); return; }
    const forward = velocity * direction.value * unitScale(root.value);
    open.value = Math.abs(forward) > 0.8 ? forward > 0 : offset > anchor.value / 2;
    settle(open.value ? anchor.value : 0);
  },
});
const offset = computed(() => swipe.dragging.value
  ? clamp(origin + swipe.distance.value * direction.value * unitScale(root.value), 0, width.value)
  : position.value);
const revealStyle = computed(() => {
  const screen = root.value?.closest<HTMLElement>(".wear-frame");
  const screenWidth = screen ? screen.clientWidth * unitScale(screen) : width.value;
  const iconStart = props.secondaryLabel ? 0.30 : 0.15;
  return {
    "--wear-reveal-direction": direction.value,
    "--wear-reveal-offset": `calc(${offset.value} * var(--wear-unit))`,
    "--wear-reveal-alpha": clamp((offset.value / screenWidth - 0.06) / 0.06, 0, 1),
    "--wear-reveal-icon-alpha": clamp((offset.value / screenWidth - iconStart) / 0.06, 0, 1),
    "--wear-reveal-secondary-weight": clamp((width.value - offset.value) / Math.max(1, width.value - anchor.value), 0, 1),
  };
});

function begin(event: TouchEvent) {
  if (props.undone || completing || event.touches.length !== 1) return;
  direction.value = getComputedStyle(root.value!).direction === "rtl" ? 1 : -1;
  const screen = root.value!.closest<HTMLElement>(".wear-frame")!.getBoundingClientRect();
  const edge = direction.value < 0 ? event.touches[0].clientX - screen.left : screen.right - event.touches[0].clientX;
  if (!open.value && edge < screen.width * 0.15) return;
  cancelAnimationFrame(animation);
  origin = position.value;
  swipe.begin(event);
}
function action(which: "primary" | "secondary") {
  if (props.disabled || completing) return;
  completing = true;
  settle(width.value, () => {
    open.value = false;
    if (which === "primary") emit("primary");
    if (which === "secondary") emit("secondary");
    completing = false;
    settle(0);
  });
}

function cancel() {
  position.value = offset.value;
  swipe.reset();
  settle(open.value ? anchor.value : 0);
}
function escape(event: KeyboardEvent) {
  if (!open.value) return;
  event.stopPropagation();
  event.preventDefault();
  open.value = false;
  root.value
    ?.querySelector<HTMLElement>(".wear-reveal-access")
    ?.focus({ preventScroll: true });
}
</script>

<template>
  <div
    ref="root"
    class="wear-reveal"
    :data-open="open"
    :data-secondary="!!secondaryLabel"
    :data-dragging="swipe.dragging.value"
    :style="revealStyle"
    data-wear-gesture-ignore
    @touchstart.passive="begin"
    @touchmove="swipe.move"
    @pointermove="swipe.move"
    @touchend.passive="swipe.end"
    @touchcancel.passive="cancel"
    @click.capture="swipe.click"
    @keydown.esc="escape"
  >
    <div v-if="undone" class="wear-reveal-undo">
      <slot name="undo"
        ><WearButton variant="tonal" @click="emit('undo')">{{
          undoLabel ?? "Undo"
        }}</WearButton></slot
      >
    </div>
    <template v-else>
      <div class="wear-reveal-actions" :inert="!open || swipe.dragging.value" :aria-hidden="!open">
        <button
          v-if="secondaryLabel"
          type="button"
          v-on="actionPress"
          class="wear-control wear-reveal-secondary"
          :aria-label="secondaryLabel"
          :disabled="disabled"
          @click="action('secondary')"
        >
          <slot name="secondary">{{ secondaryLabel }}</slot>
        </button>
        <button
          type="button"
          v-on="actionPress"
          class="wear-control wear-reveal-primary"
          :aria-label="primaryLabel"
          :disabled="disabled"
          @click="action('primary')"
        >
          <slot name="primary">{{ primaryLabel }}</slot>
        </button>
      </div>
      <div class="wear-reveal-content" :inert="open" :aria-hidden="open">
        <slot />
      </div>
      <button
        type="button"
        class="wear-reveal-access wear-control"
        :disabled="disabled"
        :aria-expanded="open"
        :aria-label="open ? closeLabel : moreLabel"
        @click="open = !open"
      >
        <span class="wear-icon" aria-hidden="true">
          <svg
            v-if="open"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            focusable="false"
          >
            <path d="m7 7 10 10M17 7 7 17" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="currentColor" focusable="false">
            <circle cx="6" cy="12" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="18" cy="12" r="1.5" />
          </svg>
        </span>
      </button>
    </template>
  </div>
</template>

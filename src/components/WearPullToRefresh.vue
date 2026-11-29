<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from "vue";
import { clamp, gestureAxis } from "../geometry";
import { useReducedMotion } from "../motion";
import WearButton from "./WearButton.vue";
import WearProgressIndicator from "./WearProgressIndicator.vue";

const refreshing = defineModel<boolean>({ default: false });
const props = withDefaults(
  defineProps<{ label?: string; loadingLabel?: string; disabled?: boolean }>(),
  { label: "Refresh", loadingLabel: "Refreshing" },
);
const emit = defineEmits<{ refresh: [] }>();
const root = ref<HTMLElement>();
const indicator = ref<HTMLElement>();
const reducedMotion = useReducedMotion();
const threshold = 34;
const maxDistance = 68;
const pull = ref(0);
const travel = ref(refreshing.value ? maxDistance : 0);
const exiting = ref(false);
const distanceFraction = computed(() => travel.value / maxDistance);
const arrow = computed(() => {
  const fraction = distanceFraction.value;
  const adjusted = Math.max(Math.min(1, fraction) - 0.4, 0) * 5 / 3;
  const tension = clamp(fraction - 1, 0, 2);
  const rotation = (-0.25 + 0.4 * adjusted + tension - tension ** 2 / 4) * 0.5;
  return { scale: adjusted, start: rotation * 360, end: (rotation + adjusted * 0.8) * 360, rotation };
});
let start: { id: number; x: number; y: number; unit: number; scroll: Element | null } | undefined;
let requested = false;
let animation = 0;
let exitAnimation: Animation | undefined;

function settle(target: number) {
  cancelAnimationFrame(animation);
  if (reducedMotion.value) { travel.value = target; return; }
  const from = travel.value;
  const started = performance.now();
  const damping = target ? 0.75 : 1;
  const frequency = Math.sqrt(target ? 350 : 500);
  function tick(now: number) {
    const time = (now - started) / 1000;
    const damped = frequency * Math.sqrt(1 - damping ** 2);
    const displacement = damping === 1
      ? (1 + frequency * time) * Math.exp(-frequency * time)
      : Math.exp(-damping * frequency * time) * (Math.cos(damped * time) + damping * frequency / damped * Math.sin(damped * time));
    travel.value = target + (from - target) * displacement;
    if (time < 0.65) { animation = requestAnimationFrame(tick); return; }
    travel.value = target;
  }
  animation = requestAnimationFrame(tick);
}

function reset() {
  start = undefined;
  pull.value = 0;
  settle(refreshing.value ? maxDistance : 0);
}

function begin(event: TouchEvent) {
  if (props.disabled || refreshing.value || event.touches.length !== 1) return;
  cancelAnimationFrame(animation);
  exitAnimation?.cancel();
  exiting.value = false;
  pull.value = 0;
  const touch = event.touches[0];
  const element = root.value!;
  const scale = element.getBoundingClientRect().height / element.clientHeight;
  const unit = parseFloat(getComputedStyle(element).getPropertyValue("--wear-unit"));
  start = {
    id: touch.identifier, x: touch.clientX, y: touch.clientY, unit: unit * scale,
    scroll: (event.target as Element).closest(".wear-list-viewport"),
  };
}

function move(event: TouchEvent) {
  if (!start) return;
  if (props.disabled || refreshing.value || event.defaultPrevented || !event.cancelable || event.touches.length !== 1) {
    reset(); return;
  }
  const touch = event.touches[0];
  if (touch.identifier !== start.id) return;
  if (start.scroll && start.scroll.scrollTop > 0 && pull.value === 0) {
    start.y = touch.clientY;
    return;
  }
  const horizontal = (touch.clientX - start.x) / start.unit;
  const vertical = (touch.clientY - start.y) / start.unit;
  if (pull.value === 0) {
    const axis = gestureAxis(horizontal, vertical, 8);
    if (axis === "x" || vertical < 0) { reset(); return; }
    if (axis !== "y") return;
  }
  event.preventDefault();
  event.stopPropagation();
  pull.value = Math.max(0, vertical) * 0.5;
  const progress = pull.value / threshold;
  const tension = clamp(progress - 1, 0, 2);
  travel.value = maxDistance * (Math.min(progress, 1) + tension - tension ** 2 / 4);
}

function refresh() {
  if (props.disabled || refreshing.value || requested) return;
  requested = true;
  refreshing.value = true;
  emit("refresh");
  void nextTick(() => { requested = false; });
}

function end() {
  if (pull.value > threshold) refresh();
  reset();
}

watch(refreshing, (value, previous) => {
  exitAnimation?.cancel();
  exiting.value = false;
  if (value) { settle(maxDistance); return; }
  if (!previous || reducedMotion.value) { reset(); return; }
  cancelAnimationFrame(animation);
  travel.value = maxDistance;
  exiting.value = true;
  const transform = getComputedStyle(indicator.value!).transform;
  exitAnimation = indicator.value!.animate([
    { transform: `${transform} scale(1)`, opacity: 1 },
    { transform: `${transform} scale(0.2)`, opacity: 0 },
  ], { duration: 250, easing: "cubic-bezier(0.2, 0, 0, 1)" });
  exitAnimation.onfinish = () => { exiting.value = false; travel.value = 0; };
});
watch(() => props.disabled, (value) => { if (value) reset(); });
watch(reducedMotion, () => {
  exitAnimation?.cancel();
  exiting.value = false;
  settle(refreshing.value ? maxDistance : 0);
});
onUnmounted(() => { cancelAnimationFrame(animation); exitAnimation?.cancel(); });
</script>

<template>
  <div ref="root" class="wear-refresh" @touchstart.passive="begin" @touchmove="move"
    @touchend.passive="end" @touchcancel.passive="reset">
    <slot />
    <div class="wear-refresh-overlay" :aria-hidden="exiting || (!refreshing && pull === 0)">
      <div ref="indicator" class="wear-refresh-progress" :data-pulling="pull > 0 && !refreshing"
        :data-exiting="exiting" :style="{ '--wear-refresh-travel': travel }">
        <WearProgressIndicator v-if="refreshing || exiting" :size="16" :stroke="2.5" :label="loadingLabel" />
        <svg v-else viewBox="0 0 40 40" role="progressbar" :aria-label="label"
          aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(Math.min(distanceFraction, 1) * 100)"
          :style="{ opacity: distanceFraction >= 1 ? 1 : 0.3 }">
          <g :transform="`rotate(${arrow.rotation} 20 20)`">
            <circle cx="20" cy="20" r="6.75" pathLength="100" fill="none" stroke="currentColor" stroke-width="2.5"
              :transform="`rotate(${arrow.start} 20 20)`" :stroke-dasharray="`${arrow.scale * 80} 100`" />
            <path :d="`M${26.75 - 5 * arrow.scale} 17.5 l${5 * arrow.scale} ${5 * arrow.scale} l${5 * arrow.scale} ${-5 * arrow.scale}`"
              fill="none" stroke="currentColor" stroke-width="2.5" :transform="`rotate(${arrow.end - 2.5} 20 20)`" />
          </g>
        </svg>
      </div>
    </div>
    <WearButton class="wear-refresh-access" variant="tonal" :disabled="disabled || refreshing" @click="refresh">
      {{ refreshing ? loadingLabel : label }}
    </WearButton>
  </div>
</template>

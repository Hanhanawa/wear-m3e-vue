<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onUnmounted, ref, useId, watch } from "vue";
import type { WearPickerOption } from "../types";
import { useWearRotary } from "../input";
import { pickerGroupKey } from "../context";
import { wearEasing } from "../geometry";
import { useReducedMotion } from "../motion";

const props = withDefaults(defineProps<{
  options: readonly WearPickerOption[];
  label: string;
  disabled?: boolean;
  readOnly?: boolean;
}>(), { readOnly: undefined });
const model = defineModel<string | number>();
const viewport = ref<HTMLElement>();
const id = `wear-picker-${useId()}`;
const group = inject(pickerGroupKey, null);
const reducedMotion = useReducedMotion();
const readOnly = computed(() => props.readOnly ?? (!!group && group.selected.value !== id));
const optionWidth = computed(() => Math.max(1, ...props.options.map((option) => Array.from(option.label).length)));
const selected = computed(() =>
  props.options.findIndex(
    (option) => option.value === model.value && !option.disabled,
  ),
);
const active = computed(() =>
  selected.value >= 0
    ? selected.value
    : props.options.findIndex((option) => !option.disabled),
);
let timer = 0;
let frame = 0;
let resize: ResizeObserver | undefined;

function activate() {
  if (props.disabled) return;
  if (group) group.selected.value = id;
}

function transformOptions() {
  frame = 0;
  const element = viewport.value;
  if (!element) return;
  const height = element.clientHeight;
  for (const option of Array.from(element.children) as HTMLElement[]) {
    const top = option.offsetTop - element.scrollTop;
    const edgeDistance = Math.min(height - top, top + option.offsetHeight);
    const progress = 1 - edgeDistance / (height * 0.45);
    const scale = reducedMotion.value ? 1 : 1 - 0.55 * wearEasing(progress, 0.25, 0.75);
    option.style.setProperty("--wear-option-scale", String(scale));
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(transformOptions);
}

function center(index: number) {
  const element = viewport.value;
  const row = element?.children[index] as HTMLElement | undefined;
  if (element && row) {
    element.scrollTop = index * row.offsetHeight;
    schedule();
  }
}

function select(index: number) {
  const option = props.options[index];
  if (props.disabled || !option || option.disabled) return;
  model.value = option.value;
  center(index);
}

function move(direction: number) {
  let index = active.value + direction;
  while (props.options[index]?.disabled) index += direction;
  select(index);
}

function scrolling() {
  schedule();
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    const element = viewport.value;
    const row = element?.firstElementChild as HTMLElement | undefined;
    if (!element || !row) return;
    const nearest = Math.round(element.scrollTop / row.offsetHeight);
    if (props.options[nearest]?.disabled) {
      center(active.value);
      return;
    }
    select(nearest);
  }, 140);
}

function key(event: KeyboardEvent) {
  if (props.disabled) return;
  activate();
  switch (event.key) {
    case "ArrowUp": move(-1); break;
    case "ArrowDown": move(1); break;
    case "Home": select(props.options.findIndex((option) => !option.disabled)); break;
    case "End": {
      const offset = [...props.options].reverse().findIndex((option) => !option.disabled);
      if (offset >= 0) select(props.options.length - 1 - offset);
      break;
    }
    default: return;
  }
  event.preventDefault();
}

useWearRotary(viewport, (delta) => move(Math.sign(delta)));
watch(
  [active, () => props.options, viewport],
  () => nextTick(() => center(active.value)),
  { flush: "post" },
);
watch(reducedMotion, schedule);
watch(readOnly, () => nextTick(() => center(active.value)));
onMounted(() => {
  if (group && group.selected.value === undefined && !props.disabled) group.selected.value = id;
  resize = new ResizeObserver(() => center(active.value));
  resize.observe(viewport.value!);
  schedule();
});
onUnmounted(() => {
  window.clearTimeout(timer);
  cancelAnimationFrame(frame);
  resize?.disconnect();
});
</script>

<template>
  <div class="wear-picker" :data-disabled="disabled" :data-read-only="readOnly"
    :style="{ '--wear-option-width': optionWidth * 0.75 }"
    data-wear-gesture-ignore @pointerdown="activate" @focusin="activate" @wheel.passive="activate">
    <div
      ref="viewport"
      class="wear-picker-wheel"
      role="listbox"
      :tabindex="disabled ? -1 : 0"
      :aria-label="label"
      :aria-disabled="disabled || undefined"
      :aria-activedescendant="active >= 0 ? `${id}-${active}` : undefined"
      @keydown="key"
      @scroll.passive="scrolling"
    >
      <div
        v-for="(option, index) in options"
        :id="`${id}-${index}`"
        :key="option.value"
        class="wear-picker-option"
        role="option"
        :aria-selected="index === active"
        :aria-disabled="option.disabled || undefined"
        @click="select(index)"
      >
        <span class="wear-picker-option-text">{{ option.label }}</span>
      </div>
    </div>
    <span class="wear-picker-label" aria-hidden="true">{{ label }}</span>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, provide, ref } from "vue";
import { pickerGroupKey } from "../context";
defineProps<{ label: string }>();
provide(pickerGroupKey, { selected: ref<string>() });
const root = ref<HTMLElement>();
let resize: ResizeObserver | undefined;
let mutation: MutationObserver | undefined;

function fitOptions() {
  const group = root.value;
  if (!group) return;
  const columns = Array.from(group.querySelectorAll<HTMLElement>(".wear-picker"));
  if (!columns.length) return;
  group.style.setProperty("--wear-picker-fit", "1");
  const gap = parseFloat(getComputedStyle(group).columnGap);
  const unit = parseFloat(getComputedStyle(group).getPropertyValue("--wear-unit"));
  const available = group.clientWidth - gap * (columns.length - 1);
  const minimum = Math.min(48 * unit, available / columns.length);
  const widths = columns.map((column) => Math.max(0,
    ...Array.from(column.querySelectorAll<HTMLElement>(".wear-picker-option-text"), (text) => text.offsetWidth),
  ));
  // All columns share a font size; reserve the widest localized option in each.
  let low = 0;
  let high = 1;
  for (let step = 0; step < 12; step += 1) {
    const scale = (low + high) / 2;
    const total = widths.reduce((sum, width) => sum + Math.max(minimum, width * scale + 4 * unit), 0);
    if (total > available) { high = scale; continue; }
    low = scale;
  }
  const fit = high === 1 ? 1 : low;
  group.style.setProperty("--wear-picker-fit", String(fit));
  columns.forEach((column, index) => {
    column.style.flexBasis = `${Math.max(minimum, widths[index] * fit + 4 * unit)}px`;
  });
}

onMounted(() => {
  resize = new ResizeObserver(fitOptions);
  resize.observe(root.value!);
  mutation = new MutationObserver(fitOptions);
  mutation.observe(root.value!, { childList: true, subtree: true, characterData: true });
  document.fonts.ready.then(fitOptions);
  document.fonts.addEventListener("loadingdone", fitOptions);
});
onUnmounted(() => {
  resize?.disconnect();
  mutation?.disconnect();
  document.fonts.removeEventListener("loadingdone", fitOptions);
});

function key(event: KeyboardEvent) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const element = event.currentTarget as HTMLElement;
  const options = Array.from(
    element.querySelectorAll<HTMLElement>('[role="listbox"][tabindex="0"]'),
  );
  const index = options.indexOf(event.target as HTMLElement);
  if (index < 0) return;
  const sign = getComputedStyle(element).direction === "rtl" ? -1 : 1;
  const next = options[index + (event.key === "ArrowRight" ? sign : -sign)];
  if (next) {
    event.preventDefault();
    next.focus({ preventScroll: true });
  }
}
</script>

<template>
  <div
    ref="root"
    class="wear-picker-group"
    role="group"
    :aria-label="label"
    @keydown="key"
  >
    <slot />
  </div>
</template>

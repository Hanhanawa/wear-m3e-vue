<script setup lang="ts">
import { inject, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { listTransformation } from "../geometry";
import { appKey, screenKey } from "../context";
import { useWearRotary } from "../input";
import { unitScale } from "../measure";
import { useReducedMotion } from "../motion";
import { wearProgress } from "../tokens";
import type { WearScrollInfo } from "../types";
import WearScrollIndicator from "./WearScrollIndicator.vue";

const props = withDefaults(
  defineProps<{
    label?: string;
    /**
     * Scale a row reaches at the edge. Defaults to 0.9 for a subtle effect;
     * pass a lower value for a stronger transformation.
     */
    edgeScale?: number;
    transform?: boolean;
    indicator?: boolean;
    snap?: boolean;
  }>(),
  { edgeScale: wearProgress.listDefaultEdgeScale, transform: true, indicator: true },
);

const emit = defineEmits<{ scrollInfo: [value: WearScrollInfo] }>();
const screen = inject(screenKey, null);
const app = inject(appKey, null);
/** Theme property or system preference: geometry must honour both. */
const reduceMotion = useReducedMotion();

const viewport = ref<HTMLElement>();
const track = ref<HTMLElement>();
const scroll = ref<WearScrollInfo>();
const positions = new Map<HTMLElement, { top: number; height: number }>();
const observed = new Set<Element>();
let lastScroll = 0;
let resize: ResizeObserver | undefined;
let mutation: MutationObserver | undefined;
let tick = 0;

function transformItems() {
  tick = 0;
  if (!viewport.value || !track.value) return;
  const el = viewport.value;
  const dpScale = unitScale(el);
  const diameter = app?.diameter.value || el.clientHeight * dpScale;
  const shouldTransform = props.transform && !reduceMotion.value &&
    el.closest(".wear-frame")?.getAttribute("data-round") !== "false";
  const delta = el.scrollTop - lastScroll;
  const atStart = el.scrollTop <= 0;
  const atEnd = el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop < 1;
  const gap = parseFloat(getComputedStyle(track.value).rowGap) || 0;
  for (const element of observed) {
    if (track.value.contains(element)) continue;
    resize?.unobserve(element);
    observed.delete(element);
  }
  const rows = Array.from(track.value.children).filter(
    (item): item is HTMLElement => item instanceof HTMLElement,
  ).map((item) => {
    const content = item.classList.contains("wear-list-item")
      ? item.firstElementChild as HTMLElement : item;
    if (!observed.has(content)) {
      resize?.observe(content);
      observed.add(content);
    }
    const height = content.offsetHeight;
    const previous = positions.get(item);
    return {
      item, height,
      top: previous ? previous.top - delta : item.offsetTop - el.scrollTop,
      layoutHeight: previous?.height ?? height,
      scale: 1, alpha: 1,
      transform: shouldTransform && item.classList.contains("wear-list-item") &&
        item.dataset.effect !== "none" && !item.matches(":has(:focus-visible)"),
      minimumHeight: item.dataset.effect === "surface" && content.querySelector("button, input, [role=button]")
        ? 48 / dpScale : 0,
    };
  });
  if (!rows.length) return;
  const anchor = rows.reduce((best, row, index) =>
    Math.abs(row.top + row.layoutHeight / 2 - el.clientHeight / 2) <
    Math.abs(rows[best].top + rows[best].layoutHeight / 2 - el.clientHeight / 2) ? index : best, 0);
  function measure(index: number, top: number) {
    const row = rows[index];
    const effect = row.transform
      ? listTransformation(top * dpScale, row.height * dpScale,
          el.clientHeight * dpScale, diameter, props.edgeScale)
      : { scale: 1, alpha: 1 };
    row.scale = effect.scale;
    row.alpha = effect.alpha;
    row.layoutHeight = Math.max(row.minimumHeight, row.height * effect.scale);
  }
  const center = rows[anchor].top + rows[anchor].layoutHeight / 2;
  measure(anchor, center - rows[anchor].height / 2);
  rows[anchor].top = center - rows[anchor].layoutHeight / 2;
  for (let index = anchor + 1; index < rows.length; index += 1) {
    rows[index].top = rows[index - 1].top + rows[index - 1].layoutHeight + gap;
    measure(index, rows[index].top);
  }
  for (let index = anchor - 1; index >= 0; index -= 1) {
    const bottom = rows[index + 1].top - gap;
    measure(index, bottom - rows[index].height);
    rows[index].top = bottom - rows[index].layoutHeight;
  }
  for (const row of rows) {
    if (!row.item.classList.contains("wear-list-item")) continue;
    row.item.style.setProperty("--wear-item-height", `${row.layoutHeight}px`);
    row.item.style.setProperty("--wear-item-scale", String(row.scale));
    row.item.style.setProperty("--wear-item-alpha", String(row.alpha));
    row.item.style.setProperty("--wear-item-content-alpha", String(row.alpha));
  }
  // Preserve the visible anchor while scaled heights change above it.
  const target = rows[anchor].item.offsetTop - rows[anchor].top;
  el.scrollTop = atStart ? 0 : atEnd ? el.scrollHeight - el.clientHeight : target;
  lastScroll = el.scrollTop;
  positions.clear();
  for (const row of rows)
    positions.set(row.item, { top: row.item.offsetTop - el.scrollTop, height: row.layoutHeight });
  const info = {
    position: el.scrollTop,
    maximum: Math.max(0, el.scrollHeight - el.clientHeight),
    viewport: el.clientHeight,
    content: el.scrollHeight,
  };
  scroll.value = info;
  if (screen) screen.scroll.value = info;
  if (app && !el.closest("[inert]")) app.scrollOffset.value = el.scrollTop * dpScale;
  emit("scrollInfo", info);
}

function schedule() {
  if (!tick) tick = requestAnimationFrame(transformItems);
}

function focus(event: FocusEvent) {
  if (
    !(event.target instanceof HTMLElement) ||
    !event.target.matches(":focus-visible") ||
    !viewport.value
  )
    return;
  const row = event.target.closest(".wear-list-item");
  if (!row || !viewport.value.contains(row)) return;
  schedule();

  const box = row.getBoundingClientRect();
  const el = viewport.value;
  const frame = el.getBoundingClientRect();
  const center = box.top + box.height / 2 - frame.top;
  if (center < frame.height * 0.3 || center > frame.height * 0.7) {
    el.scrollTop += center - frame.height / 2;
  }
}

watch(
  () => [props.edgeScale, props.transform, reduceMotion.value],
  () => nextTick(schedule),
);

onMounted(() => {
  screen?.register(viewport.value);
  resize = new ResizeObserver(schedule);
  if (viewport.value) resize.observe(viewport.value);
  if (track.value) {
    resize.observe(track.value);
    mutation = new MutationObserver(schedule);
    mutation.observe(track.value, { childList: true, subtree: true });
    const frame = viewport.value?.closest(".wear-frame");
    if (frame)
      mutation.observe(frame, {
        attributes: true,
        attributeFilter: ["data-round"],
      });
    let ancestor = viewport.value?.parentElement;
    while (ancestor && ancestor !== frame) {
      mutation.observe(ancestor, {
        attributes: true,
        attributeFilter: ["inert", "data-active"],
      });
      ancestor = ancestor.parentElement;
    }
  }
  schedule();
});

onUnmounted(() => {
  screen?.register(undefined);
  cancelAnimationFrame(tick);
  resize?.disconnect();
  mutation?.disconnect();
});

useWearRotary(viewport, (delta) => {
  if (viewport.value) viewport.value.scrollTop += delta;
});
defineExpose({
  viewport,
  scrollTo: (top: number) => {
    if (viewport.value) viewport.value.scrollTop = top;
  },
  scrollToItem: (index: number) => {
    const row = track.value?.children[index] as HTMLElement | undefined;
    if (row) row.scrollIntoView({ block: "center" });
  },
});
</script>

<template>
  <div class="wear-list" :data-snap="snap">
    <div
      ref="viewport"
      class="wear-list-viewport"
      tabindex="0"
      :role="label ? 'region' : undefined"
      :aria-label="label"
      @scroll.passive="schedule"
      @focusin="focus"
    >
      <div ref="track" class="wear-list-track"><slot /></div>
    </div>
    <WearScrollIndicator
      v-if="indicator && scroll"
      :position="scroll.position"
      :viewport="scroll.viewport"
      :content="scroll.content"
    />
  </div>
</template>

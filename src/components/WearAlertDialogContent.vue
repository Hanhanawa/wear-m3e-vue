<!-- Copyright 2024 The Android Open Source Project. SPDX-License-Identifier: Apache-2.0
     Check/Close paths adapted from Wear Compose Material3 1.7.2 internal/Icons.kt. -->
<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import WearScreenScaffold from "./WearScreenScaffold.vue";
import WearList from "./WearList.vue";
import WearButton from "./WearButton.vue";
import WearScrollIndicator from "./WearScrollIndicator.vue";
const props = withDefaults(
  defineProps<{
    title?: string;
    titleId?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    confirmDisabled?: boolean;
    edge?: boolean;
    layout?: "pair" | "stack";
  }>(),
  { confirmLabel: "Confirm", cancelLabel: "Cancel", layout: "pair" },
);
defineEmits<{ confirm: []; cancel: [] }>();
const root = ref<HTMLElement>();
const scrollable = ref(false);
const scroll = ref({ position: 0, viewport: 0, content: 0 });
let resize: ResizeObserver | undefined;

function measure() {
  const viewport = root.value?.querySelector<HTMLElement>(".wear-alert-scroll:not(.wear-list)");
  if (!viewport || viewport.clientHeight === 0) return;
  const message = viewport.querySelector<HTMLElement>(".wear-alert-message")!;
  const actions = viewport.querySelector<HTMLElement>(".wear-alert-actions")!;
  const style = getComputedStyle(viewport);
  const children = Array.from(message.children) as HTMLElement[];
  const messageHeight = children.reduce((height, child) => height + child.offsetHeight, 0) +
    Math.max(0, children.length - 1) * parseFloat(getComputedStyle(message).rowGap);
  const naturalHeight = messageHeight + actions.offsetHeight + parseFloat(style.rowGap) +
    parseFloat(style.paddingTop) + viewport.clientHeight * 0.1;
  scrollable.value = naturalHeight > viewport.clientHeight + 1;
  scroll.value = { position: viewport.scrollTop, viewport: viewport.clientHeight, content: viewport.scrollHeight };
}

function observe() {
  resize?.disconnect();
  resize = new ResizeObserver(measure);
  for (const element of root.value!.querySelectorAll(".wear-alert-scroll, .wear-alert-message, .wear-alert-message > *, .wear-alert-actions"))
    resize.observe(element);
  measure();
}
onMounted(observe);
watch(() => [props.edge, props.layout], () => nextTick(observe));
onUnmounted(() => resize?.disconnect());
</script>

<template>
  <div ref="root" class="wear-alert-dialog" :data-layout="edge ? 'edge' : layout" :data-icon="!!$slots.icon" :data-scrollable="scrollable">
  <WearScreenScaffold :edge-button-spacing="$slots.default ? 4 : 16">
    <component :is="edge ? WearList : 'div'" class="wear-alert-scroll" :indicator="edge ? true : undefined" @scroll.passive="measure">
      <div class="wear-alert-message">
      <header class="wear-dialog-header">
        <span v-if="$slots.icon" class="wear-dialog-icon" aria-hidden="true"><slot name="icon" /></span>
        <h2 :id="titleId" class="wear-dialog-title"><slot name="title">{{ title }}</slot></h2>
      </header>
      <div v-if="$slots.default" class="wear-dialog-body"><slot /></div>
      </div>
      <footer v-if="!edge" class="wear-alert-actions">
        <WearButton v-if="cancelLabel" class="wear-alert-dismiss" variant="tonal"
          :shape="layout === 'pair' ? 'round' : 'row'" :aria-label="cancelLabel" @click="$emit('cancel')">
          <template v-if="layout === 'pair'" #icon><svg viewBox="0 0 960 960" fill="currentColor" focusable="false"><path
            d="M480.0 416.35 L287.83 224.17 Q275.15 211.5 256.0 211.5 Q236.85 211.5 224.17 224.17 Q211.5 236.85 211.5 256.0
              Q211.5 275.15 224.17 287.83 L416.35 480.0 L224.17 672.17 Q211.5 684.85 211.5 704.0 Q211.5 723.15 224.17 735.83
              Q236.85 748.5 256.0 748.5 Q275.15 748.5 287.83 735.83 L480.0 543.65 L672.17 735.83 Q684.85 748.5 704.0 748.5
              Q723.15 748.5 735.83 735.83 Q748.5 723.15 748.5 704.0 Q748.5 684.85 735.83 672.17 L543.65 480.0 L735.83 287.83
              Q748.5 275.15 748.5 256.0 Q748.5 236.85 735.83 224.17 Q723.15 211.5 704.0 211.5 Q684.85 211.5 672.17 224.17
              L480.0 416.35 Z" /></svg></template>
          <template v-if="layout === 'stack'" #default>{{ cancelLabel }}</template>
        </WearButton>
        <WearButton class="wear-alert-confirm" :shape="layout === 'pair' ? 'round' : 'row'"
          :aria-label="confirmLabel" :disabled="confirmDisabled" @click="$emit('confirm')">
          <template v-if="layout === 'pair'" #icon><svg viewBox="0 0 960 960" fill="currentColor" focusable="false"><path
            d="M382 597.87 L716.7 263.17 Q730.37 249.5 748.76 249.5 Q767.15 249.5 780.83 263.17 Q794.5 276.85 794.5 295.62
              Q794.5 314.39 780.83 328.07 L414.07 695.59 Q400.39 709.26 382 709.26 Q363.61 709.26 349.93 695.59 L178.41
              524.07 Q164.74 510.39 165.12 491.62 Q165.5 472.85 179.17 459.17 Q192.85 445.5 211.62 445.5 Q230.39 445.5
              244.07 459.17 L382 597.87 Z" /></svg></template>
          <template v-if="layout === 'stack'" #default>{{ confirmLabel }}</template>
        </WearButton>
      </footer>
    </component>
    <template v-if="edge" #edge>
      <WearButton
        shape="edge" edge-size="medium"
        :disabled="confirmDisabled"
        :aria-label="confirmLabel"
        @click="$emit('confirm')"
      >
        <template v-if="$slots.confirmIcon" #icon><slot name="confirmIcon" /></template>
        <template v-else #default>{{ confirmLabel }}</template>
      </WearButton>
    </template>
    <template v-if="!edge && scrollable" #indicator>
      <WearScrollIndicator :position="scroll.position" :viewport="scroll.viewport" :content="scroll.content" />
    </template>
  </WearScreenScaffold>
  </div>
</template>

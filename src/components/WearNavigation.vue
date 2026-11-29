<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import WearSwipeToDismissBox from "./WearSwipeToDismissBox.vue";
import type { WearNavigationEntry } from "../types";

const stack = defineModel<WearNavigationEntry[]>({ default: () => [] });
withDefaults(
  defineProps<{
    backLabel?: string;
    swipeEnabled?: boolean;
    showBackButton?: boolean;
  }>(),
  { backLabel: "Back", swipeEnabled: true, showBackButton: true },
);
const emit = defineEmits<{ back: [entry: WearNavigationEntry] }>();
const root = ref<HTMLElement>();
const backProgress = ref(0);
const focused = new Map<string, HTMLElement>();
watch(
  () => stack.value[stack.value.length - 1]?.id,
  async (current, previous) => {
    const active = document.activeElement;
    if (
      previous &&
      active instanceof HTMLElement &&
      root.value?.contains(active)
    )
      focused.set(previous, active);
    await nextTick();
    for (const key of focused.keys())
      if (!stack.value.some((entry) => entry.id === key)) focused.delete(key);
    const saved = current ? focused.get(current) : undefined;
    if (saved?.isConnected && !saved.closest("[inert]")) {
      saved.focus({ preventScroll: true });
      return;
    }
    root.value
      ?.querySelector<HTMLElement>('.wear-navigation-entry[data-active="true"]')
      ?.focus({ preventScroll: true });
  },
);
function leave(element: Element) {
  const panel = element as HTMLElement;
  panel.inert = true;
  panel.setAttribute("aria-hidden", "true");
  panel.dataset.active = "false";
  backProgress.value = 0;
}
function pop() {
  if (stack.value.length <= 1) return;
  const removed = stack.value[stack.value.length - 1];
  stack.value = stack.value.slice(0, -1);
  emit("back", removed);
}
</script>

<template>
  <div ref="root" class="wear-navigation" :data-backing="backProgress > 0"
    :style="{ '--wear-back-progress': backProgress }">
    <TransitionGroup name="wear-navigation-transition" @before-leave="leave">
    <section
      v-for="(entry, index) in stack"
      :key="entry.id"
      class="wear-navigation-entry"
      :inert="index !== stack.length - 1"
      tabindex="-1"
      :aria-hidden="index !== stack.length - 1 ? 'true' : undefined"
      :aria-label="entry.label"
      :data-active="index === stack.length - 1"
      :data-background="index === stack.length - 2"
      @keydown.esc.stop.prevent="pop"
    >
      <WearSwipeToDismissBox
        :model-value="false"
        :disabled="index === 0"
        :swipe-enabled="swipeEnabled"
        :show-dismiss-button="index > 0 && showBackButton"
        :dismiss-label="backLabel"
        @update:model-value="$event && pop()"
        @progress="index === stack.length - 1 && (backProgress = $event)"
      >
        <slot
          :name="entry.route"
          :entry="entry"
          :active="index === stack.length - 1"
          :back="pop"
          ><slot
            :entry="entry"
            :active="index === stack.length - 1"
            :back="pop"
        /></slot>
      </WearSwipeToDismissBox>
    </section>
    </TransitionGroup>
  </div>
</template>

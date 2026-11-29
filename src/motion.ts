/* SPDX-License-Identifier: Apache-2.0 */
import { computed, inject, onMounted, onUnmounted, ref } from "vue";
import { appKey, reduceMotionKey } from "./context";

export function useReducedMotion() {
  const theme = inject(reduceMotionKey, null);
  const app = inject(appKey, null);
  const system = ref(false);
  const media = typeof matchMedia === "undefined"
    ? undefined
    : matchMedia("(prefers-reduced-motion: reduce)");
  function update() { system.value = media?.matches ?? false; }
  update();
  onMounted(() => media?.addEventListener("change", update));
  onUnmounted(() => media?.removeEventListener("change", update));
  return computed(() => system.value || !!theme?.value || !!app?.ambient.value);
}

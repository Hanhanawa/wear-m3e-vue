/* SPDX-License-Identifier: Apache-2.0 */
import { onUnmounted, watch } from "vue";
import { useReducedMotion } from "./motion";

/** Bounded press indication, following Wear Material 3 Ripple.kt (alpha 0.10). */
export function useWearPress(enabled: () => boolean) {
  const reducedMotion = useReducedMotion();
  let layer: HTMLSpanElement | undefined;
  let fade: Animation | undefined;
  let pointer: { id: number; x: number; y: number; slop: number } | undefined;

  function clear() {
    fade?.cancel();
    layer?.remove();
    layer = undefined;
    pointer = undefined;
  }

  function start(event: PointerEvent | KeyboardEvent) {
    if (!enabled()) return;
    const root = event.currentTarget as HTMLElement;
    const target = event.target as Element;
    const surface = root.matches('.wear-selection[data-split="true"]')
      ? target.closest<HTMLElement>(".wear-selection-main, .wear-selection-end")
      : root.querySelector<HTMLElement>(".wear-surface-visual") ?? root;
    if (!surface) return;
    clear();
    const bounds = surface.getBoundingClientRect();
    const isPointer = event instanceof PointerEvent;
    const x = isPointer ? (event.clientX - bounds.left) / bounds.width * surface.clientWidth : surface.clientWidth / 2;
    const y = isPointer ? (event.clientY - bounds.top) / bounds.height * surface.clientHeight : surface.clientHeight / 2;
    const diameter = 2 * Math.hypot(Math.max(x, surface.clientWidth - x), Math.max(y, surface.clientHeight - y));
    layer = document.createElement("span");
    layer.className = "wear-press-ripple";
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--wear-press-x", `${x}px`);
    layer.style.setProperty("--wear-press-y", `${y}px`);
    layer.style.setProperty("--wear-press-size", `${diameter}px`);
    surface.append(layer);
    if (isPointer) pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      slop: 8 * (parseFloat(getComputedStyle(root).getPropertyValue("--wear-unit")) || 1) * bounds.width / surface.clientWidth,
    };
  }

  function release() {
    pointer = undefined;
    if (!layer) return;
    if (reducedMotion.value) {
      clear();
      return;
    }
    fade?.cancel();
    fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" });
    fade.onfinish = clear;
  }

  watch(enabled, (value) => { if (!value) clear(); });
  onUnmounted(clear);

  return {
    pointerdown(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0) return;
      start(event);
    },
    pointermove(event: PointerEvent) {
      if (!pointer || pointer.id !== event.pointerId) return;
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > pointer.slop) release();
    },
    pointerup: release,
    pointercancel: release,
    pointerleave: release,
    focusout(event: FocusEvent) {
      if (pointer && event.relatedTarget instanceof Node &&
          (event.currentTarget as Node).contains(event.relatedTarget)) return;
      clear();
    },
    keydown(event: KeyboardEvent) {
      if (event.repeat || (event.key !== " " && event.key !== "Enter")) return;
      start(event);
    },
    keyup(event: KeyboardEvent) {
      if (event.key === " " || event.key === "Enter") release();
    },
    contextmenu(event: Event) {
      if (layer) event.preventDefault();
    },
  };
}

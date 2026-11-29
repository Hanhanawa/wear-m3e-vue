<!-- Copyright 2024 The Android Open Source Project. SPDX-License-Identifier: Apache-2.0
     Icon paths adapted from Wear Material3 1.7.2 wear_m3c_*_animation.xml final frames. -->
<script setup lang="ts">
import { computed, onUnmounted, ref, useId, useSlots, watch } from "vue";
import WearButton from "./WearButton.vue";
import WearCurvedText from "./WearCurvedText.vue";
import WearProgressIndicator from "./WearProgressIndicator.vue";
import { useLogicalSize } from "../measure";
import { useReducedMotion } from "../motion";

const props = withDefaults(defineProps<{
  title?: string;
  titleId?: string;
  kind?: "neutral" | "success" | "failure" | "phone";
  closeLabel?: string;
  duration?: number;
}>(), { kind: "neutral", duration: 4000 });
defineEmits<{ dismiss: [] }>();
const slots = useSlots();
const linear = computed(() => !!slots.default || !!slots.title || !!props.closeLabel);
const fallbackId = `wear-confirmation-${useId()}`;
const root = ref<Element>();
const size = useLogicalSize(root);
const reducedMotion = useReducedMotion();
const progress = ref(0);
let animation = 0;
watch([() => props.kind, () => props.duration], () => {
  if (typeof window === "undefined") return;
  cancelAnimationFrame(animation);
  progress.value = 0;
  if (props.kind !== "phone" || props.duration <= 0) return;
  const start = performance.now();
  const duration = Math.max(0, props.duration - 500);
  function tick(now: number) {
    progress.value = duration > 0 ? Math.min(1, (now - start) / duration) : 1;
    if (progress.value < 1) animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
}, { immediate: true });
onUnmounted(() => cancelAnimationFrame(animation));
</script>

<template>
  <div ref="root" class="wear-confirmation" :data-kind="kind" :data-linear="linear"
    :data-final="progress === 1" :data-reduced-motion="reducedMotion">
    <div class="wear-confirmation-content">
      <div class="wear-confirmation-hero" aria-hidden="true">
        <div class="wear-confirmation-shape" />
        <WearProgressIndicator v-if="kind === 'phone' && !reducedMotion" class="wear-phone-progress"
          :size="size.width.value * 0.648" :stroke="5" :value="duration > 0 ? progress : undefined" :max="1" />
        <span class="wear-confirmation-icon">
          <slot name="icon">
            <svg v-if="kind === 'neutral' || kind === 'success'" viewBox="0 0 520 520" focusable="false">
              <g transform="translate(252 294) scale(1.05507 1.05556)">
                <path fill="none" stroke="currentColor" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" class="wear-confirmation-check" pathLength="1"
                  d="M-147.5 -20 C-147.5,-20 -51.5,76 -51.5,76 C-51.5,76 151.5,-127 151.5,-127" />
              </g>
            </svg>
            <svg v-else-if="kind === 'failure'" viewBox="0 0 520 520" focusable="false">
              <g transform="translate(264 260) scale(10.57 10.57)">
                <path fill="currentColor"
                  d="M-14.49 17.77 C-14.49,17.77 -14.49,19.61 -14.49,19.61 C-14.49,19.72 -14.45,19.81 -14.38,19.88 C-14.31,19.95
                    -14.22,19.99 -14.11,19.99 C-14.11,19.99 7.78,19.99 7.78,19.99 C7.88,19.99 7.97,19.95 8.05,19.88 C8.12,19.81
                    8.15,19.72 8.15,19.61 C8.15,19.61 8.15,17.77 8.15,17.77 C8.15,17.77 -14.49,17.77 -14.49,17.77z M-14.49 -17.77
                    C-14.49,-17.77 8.15,-17.77 8.15,-17.77 C8.15,-17.77 8.15,-19.61 8.15,-19.61 C8.15,-19.72 8.12,-19.81
                    8.05,-19.88 C7.97,-19.95 7.88,-19.99 7.78,-19.99 C7.78,-19.99 -14.11,-19.99 -14.11,-19.99 C-14.22,-19.99
                    -14.31,-19.95 -14.38,-19.88 C-14.45,-19.81 -14.49,-19.72 -14.49,-19.61 C-14.49,-19.61 -14.49,-17.77
                    -14.49,-17.77z M-14.11 23.29 C-15.12,23.29 -15.99,22.93 -16.71,22.21 C-17.43,21.49 -17.79,20.62 -17.79,19.61
                    C-17.79,19.61 -17.79,-19.61 -17.79,-19.61 C-17.79,-20.62 -17.43,-21.49 -16.71,-22.21 C-15.99,-22.93
                    -15.12,-23.29 -14.11,-23.29 C-14.11,-23.29 7.78,-23.29 7.78,-23.29 C8.79,-23.29 9.65,-22.93 10.38,-22.21
                    C11.1,-21.49 11.46,-20.62 11.46,-19.61 C11.46,-19.61 11.46,-13.32 11.46,-13.32 C11.46,-12.86 11.3,-12.46
                    10.97,-12.13 C10.65,-11.81 10.25,-11.65 9.78,-11.65 C9.31,-11.65 8.91,-11.81 8.59,-12.13 C8.3,-12.46
                    8.15,-12.86 8.15,-13.32 C8.15,-13.32 8.15,-14.46 8.15,-14.46 C8.15,-14.46 -14.49,-14.46 -14.49,-14.46
                    C-14.49,-14.46 -14.49,14.46 -14.49,14.46 C-14.49,14.46 8.15,14.46 8.15,14.46 C8.15,14.46 8.15,13.33 8.15,13.33
                    C8.15,12.86 8.3,12.46 8.59,12.13 C8.91,11.81 9.31,11.65 9.78,11.65 C10.25,11.65 10.65,11.81 10.97,12.13
                    C11.3,12.46 11.46,12.86 11.46,13.33 C11.46,13.33 11.46,19.61 11.46,19.61 C11.46,20.62 11.1,21.49 10.38,22.21
                    C9.65,22.93 8.79,23.29 7.78,23.29 C7.78,23.29 -14.11,23.29 -14.11,23.29z" />
              </g>
              <g transform="translate(250 262) scale(1 1)">
                <path fill="none" stroke="currentColor" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" class="wear-confirmation-check" pathLength="1"
                  d="M55.5 59.5 C55.5,59.5 180,-64.5 180,-64.5" />
              </g>
              <g transform="translate(250 262) scale(1 1)">
                <path fill="none" stroke="currentColor" stroke-width="35" stroke-linecap="round" stroke-linejoin="round" class="wear-confirmation-check" pathLength="1"
                  d="M56 -64.5 C56,-64.5 179.5,59 179.5,59" />
              </g>
            </svg>
            <svg v-else viewBox="0 0 520 520" focusable="false">
              <g transform="translate(222.622 258.963) scale(10.34511 10.34511)">
                <path fill="currentColor"
                  d="M-7.44 23.29 C-8.45,23.29 -9.32,22.93 -10.04,22.21 C-10.76,21.49 -11.13,20.62 -11.13,19.61 C-11.13,19.61
                    -11.13,8.18 -11.13,8.18 C-11.13,7.71 -10.96,7.31 -10.64,6.99 C-10.31,6.66 -9.91,6.5 -9.45,6.5 C-8.98,6.5
                    -8.6,6.66 -8.31,6.99 C-7.98,7.31 -7.82,7.71 -7.82,8.18 C-7.82,8.18 -7.82,14.46 -7.82,14.46 C-7.82,14.46
                    14.82,14.46 14.82,14.46 C14.82,14.46 14.82,-14.46 14.82,-14.46 C14.82,-14.46 -7.82,-14.46 -7.82,-14.46
                    C-7.82,-14.46 -7.82,-8.18 -7.82,-8.18 C-7.82,-7.71 -7.98,-7.31 -8.31,-6.99 C-8.6,-6.66 -8.98,-6.5 -9.45,-6.5
                    C-9.91,-6.5 -10.31,-6.66 -10.64,-6.99 C-10.96,-7.31 -11.13,-7.71 -11.13,-8.18 C-11.13,-8.18 -11.13,-19.61
                    -11.13,-19.61 C-11.13,-20.62 -10.76,-21.49 -10.04,-22.21 C-9.32,-22.93 -8.45,-23.29 -7.44,-23.29 C-7.44,-23.29
                    14.44,-23.29 14.44,-23.29 C15.45,-23.29 16.32,-22.93 17.04,-22.21 C17.76,-21.49 18.12,-20.62 18.12,-19.61
                    C18.12,-19.61 18.12,19.61 18.12,19.61 C18.12,20.62 17.76,21.49 17.04,22.21 C16.32,22.93 15.45,23.29
                    14.44,23.29 C14.44,23.29 -7.44,23.29 -7.44,23.29z M-7.82 17.77 C-7.82,17.77 -7.82,19.61 -7.82,19.61
                    C-7.82,19.72 -7.78,19.81 -7.71,19.88 C-7.64,19.95 -7.55,19.99 -7.44,19.99 C-7.44,19.99 14.44,19.99 14.44,19.99
                    C14.55,19.99 14.64,19.95 14.71,19.88 C14.78,19.81 14.82,19.72 14.82,19.61 C14.82,19.61 14.82,17.77 14.82,17.77
                    C14.82,17.77 -7.82,17.77 -7.82,17.77z M-7.82 -17.77 C-7.82,-17.77 14.82,-17.77 14.82,-17.77 C14.82,-17.77
                    14.82,-19.61 14.82,-19.61 C14.82,-19.72 14.78,-19.81 14.71,-19.88 C14.64,-19.95 14.55,-19.99 14.44,-19.99
                    C14.44,-19.99 -7.44,-19.99 -7.44,-19.99 C-7.55,-19.99 -7.64,-19.95 -7.71,-19.88 C-7.78,-19.81 -7.82,-19.72
                    -7.82,-19.61 C-7.82,-19.61 -7.82,-17.77 -7.82,-17.77z" />
              </g>
              <g transform="translate(252 261.66) scale(1.0492 1.0492)">
                <path fill="currentColor"
                  d="M-48.62 -71.62 C-53.69,-65.57 -52.25,-55.12 -44.87,-48.12 C-34.62,-38.39 -17.69,-20.94 -11.87,-15.25
                    C-5.87,-9.37 -5.19,-2.07 -11.87,4.5 C-19.5,12 -41.69,33.69 -47.44,39.44 C-53.19,45.19 -52.87,58 -47.87,63
                    C-42.87,68 -31.06,70.44 -23.25,62.25 C-15.5,54.13 23.88,13.5 29.88,7.5 C37.5,-0.13 38,-10.75 30.13,-19.12
                    C22.38,-27.37 -8.79,-58.59 -21.25,-70.62 C-32.37,-81.37 -43.5,-77.75 -48.62,-71.62z" />
              </g>
              <g transform="translate(248.177 261.66) scale(1.0492 1.0492)">
                <path fill="currentColor"
                  d="M35.97 -4.95 C35.97,3.12 29.42,9.67 21.35,9.67 C21.35,9.67 -188.85,9.67 -188.85,9.67 C-196.93,9.67
                    -203.48,3.12 -203.48,-4.95 C-203.48,-13.03 -196.93,-19.58 -188.85,-19.58 C-188.85,-19.58 21.35,-19.58
                    21.35,-19.58 C29.42,-19.58 35.97,-13.03 35.97,-4.95z" />
              </g>
            </svg>
          </slot>
        </span>
      </div>
      <div v-if="linear" class="wear-confirmation-text">
        <h2 :id="titleId ?? fallbackId" class="wear-dialog-title"><slot name="title">{{ title }}</slot></h2>
        <div v-if="$slots.default" class="wear-dialog-body"><slot /></div>
        <WearButton v-if="closeLabel" variant="tonal" @click="$emit('dismiss')">{{ closeLabel }}</WearButton>
      </div>
    </div>
    <WearCurvedText v-if="!linear && title" :id="titleId ?? fallbackId" :text="title" position="bottom" size="large" />
  </div>
</template>

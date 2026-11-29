<script setup lang="ts">
import { computed, ref, useId, useSlots } from "vue";
import type { WearButtonVariant } from "../types";
import { edgeGeometry, edgeSizes, type EdgeSize } from "../edge";
import { useLogicalSize } from "../measure";
import { useWearPress } from "../press";

/**
 * The shared button. `variant` selects the colour table, `shape` the geometry
 * family and `size` the icon-button ramp; each family then resolves its own
 * label, detail, icon and border roles in CSS rather than inheriting one
 * generic surface.
 */
const props = withDefaults(
  defineProps<{
    variant?: WearButtonVariant;
    shape?: "row" | "round" | "edge";
    size?: "extra-small" | "small" | "medium" | "large" | "extra-large";
    edgeSize?: EdgeSize;
    compact?: boolean;
    disabled?: boolean;
    type?: "button" | "submit" | "reset";
    pressed?: boolean;
  }>(),
  {
    variant: "filled",
    shape: "row",
    size: "medium",
    edgeSize: "small",
    type: "button",
    pressed: undefined,
  },
);

const slots = useSlots();
const iconOnly = computed(() => !slots.default && !slots.detail);
const edge = ref<Element>();
const measured = useLogicalSize(edge);
const edgeContent = ref<Element>();
const contentSize = useLogicalSize(edgeContent);
const clipId = `wear-edge-${useId()}`;
const hitClipId = `${clipId}-hit`;
const preferred = computed(() => edgeSizes[props.edgeSize]);
const edgeWidth = computed(() => measured.width.value || 192);
const edgeHeight = computed(() => measured.width.value ? measured.height.value : preferred.value);
const geometry = computed(() => edgeGeometry(edgeWidth.value, edgeHeight.value));
const content = computed(() => edgeGeometry(edgeWidth.value, preferred.value));
const contentScale = computed(() => contentSize.width.value > 0
  ? Math.min(1, geometry.value.contentWidth / contentSize.width.value) : 1);
const contentTop = computed(() => Math.max(6,
  (edgeHeight.value - contentSize.height.value * contentScale.value - 2) / 2,
));
const edgeHidden = computed(() => props.shape === "edge" && geometry.value.containerAlpha === 0);
const press = useWearPress(() => !props.disabled && !edgeHidden.value);
</script>

<template>
  <button
    v-on="press"
    class="wear-control wear-button"
    :data-variant="variant"
    :data-shape="shape"
    :data-size="size"
    :data-compact="compact"
    :data-icon-only="iconOnly || undefined"
    :type="type"
    :disabled="disabled"
    :aria-pressed="pressed"
    :inert="edgeHidden"
    :data-collapsed="edgeHidden || undefined"
    :data-edge-size="shape === 'edge' ? edgeSize : undefined"
    :style="shape === 'edge' ? {
      '--wear-edge-height': preferred,
      '--wear-edge-content-width': `calc(${content.contentWidth} * var(--wear-unit))`,
      '--wear-edge-content-scale': contentScale,
      '--wear-edge-content-top': `calc(${contentTop} * var(--wear-unit))`,
      '--wear-edge-alpha': geometry.containerAlpha,
      '--wear-edge-content-alpha': geometry.contentAlpha,
      clipPath: `url(#${hitClipId})`,
    } : undefined"
  >
    <span ref="edge" class="wear-surface-visual wear-button-face"
      :style="shape === 'edge' ? { clipPath: `url(#${clipId})` } : undefined">
      <svg v-if="shape === 'edge' && edgeHeight > 0" class="wear-edge-shape"
        :viewBox="`0 0 ${edgeWidth} ${edgeHeight}`" aria-hidden="true" focusable="false">
        <defs>
          <clipPath :id="clipId" clipPathUnits="objectBoundingBox">
            <path :d="geometry.path" :transform="`scale(${1 / edgeWidth} ${1 / edgeHeight})`" />
          </clipPath>
          <clipPath :id="hitClipId" clipPathUnits="objectBoundingBox">
            <path :d="geometry.path"
              :transform="`translate(0 ${3 / (edgeHeight + 6)}) scale(${1 / edgeWidth} ${1 / (edgeHeight + 6)})`" />
          </clipPath>
        </defs>
        <path :d="geometry.path" />
      </svg>
      <span ref="edgeContent" class="wear-button-content">
      <span v-if="$slots.icon" class="wear-icon wear-button-icon" aria-hidden="true"
        ><slot name="icon"
      /></span>
      <span v-if="$slots.default || $slots.detail" class="wear-copy">
        <span v-if="$slots.default" class="wear-label wear-button-label"
          ><slot
        /></span>
        <span v-if="$slots.detail" class="wear-detail wear-button-detail"
          ><slot name="detail"
        /></span>
      </span>
      </span>
    </span>
  </button>
</template>

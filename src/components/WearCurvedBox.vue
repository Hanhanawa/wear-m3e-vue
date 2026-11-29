<script setup lang="ts">
import { computed, inject } from "vue";
import { curvedKey } from "../curved";
const props = withDefaults(
  defineProps<{
    angle?: number;
    radius?: number;
    size?: number;
    rotate?: boolean;
  }>(),
  { size: 24 },
);
const parent = inject(curvedKey, null);
const style = computed(() => {
  const angle =
    (props.angle ?? parent?.angle() ?? 0) + (parent?.bottom() ? 90 : -90);
  const radius = props.radius ?? parent?.radius() ?? 102;
  return {
    left: `calc(50% + ${radius * Math.cos((angle * Math.PI) / 180)} * var(--wear-unit))`,
    top: `calc(50% + ${radius * Math.sin((angle * Math.PI) / 180)} * var(--wear-unit))`,
    width: `calc(${props.size} * var(--wear-unit))`,
    height: `calc(${props.size} * var(--wear-unit))`,
    transform: `translate(-50%,-50%) rotate(${props.rotate ? angle + 90 : 0}deg)`,
  };
});
</script>

<template>
  <div class="wear-curved-box" :style="style"><slot /></div>
</template>

<script setup lang="ts">
import { provide, ref } from "vue";
import { curvedKey } from "../curved";
import { useLogicalSize } from "../measure";
const props = withDefaults(
  defineProps<{
    radius?: number;
    angle?: number;
    position?: "top" | "bottom";
  }>(),
  { angle: 0, position: "top" },
);
const root = ref<Element>();
const measured = useLogicalSize(root);
provide(curvedKey, {
  radius: () => props.radius ?? Math.min(measured.width.value || 240, measured.height.value || 240) / 2 - 18,
  angle: () => props.angle,
  bottom: () => props.position === "bottom",
});
</script>

<template>
  <div ref="root" class="wear-curved-layout"><slot /></div>
</template>

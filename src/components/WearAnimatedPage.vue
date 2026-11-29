<script setup lang="ts">
import { inject } from "vue";
import { pagerKey } from "../context";
const inPager = inject(pagerKey, false);
withDefaults(defineProps<{ active?: boolean }>(), { active: true });
</script>

<template>
  <div
    class="wear-animated-page"
    :inert="!active"
    :aria-hidden="!active || undefined"
    :data-active="active"
    :data-in-pager="inPager"
  >
    <slot />
  </div>
</template>

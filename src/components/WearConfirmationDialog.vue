<script setup lang="ts">
import { watch } from "vue";
import WearDialog from "./WearDialog.vue";
import WearConfirmationDialogContent from "./WearConfirmationDialogContent.vue";

const open = defineModel<boolean>({ default: false });
const props = withDefaults(
  defineProps<{
    title?: string;
    kind?: "neutral" | "success" | "failure" | "phone";
    duration?: number;
    closeLabel?: string;
  }>(),
  { kind: "neutral", duration: 4000 },
);
const emit = defineEmits<{ dismiss: [] }>();

function dismiss() {
  if (open.value) {
    open.value = false;
    emit("dismiss");
  }
}
watch(
  [open, () => props.duration],
  ([visible, duration], _previous, cleanup) => {
    if (
      !visible ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      typeof window === "undefined"
    )
      return;
    const timer = window.setTimeout(dismiss, duration);
    cleanup(() => window.clearTimeout(timer));
  },
  { immediate: true },
);
</script>

<template>
  <WearDialog v-model="open" @dismiss="emit('dismiss')">
    <template #content="{ titleId, visible }">
      <WearConfirmationDialogContent
        v-if="visible"
        :title="title"
        :title-id="titleId"
        :kind="kind"
        :close-label="closeLabel"
        :duration="duration"
        @dismiss="dismiss"
      >
        <template v-if="$slots.title" #title><slot name="title" /></template>
        <template v-if="$slots.icon" #icon><slot name="icon" /></template>
        <template v-if="$slots.default" #default><slot /></template>
      </WearConfirmationDialogContent>
    </template>
  </WearDialog>
</template>

<script setup lang="ts">
import WearDialog from "./WearDialog.vue";
import WearAlertDialogContent from "./WearAlertDialogContent.vue";

const open = defineModel<boolean>({ default: false });
withDefaults(
  defineProps<{
    title?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    confirmDisabled?: boolean;
    dismissOnEscape?: boolean;
    edge?: boolean;
    layout?: "pair" | "stack";
  }>(),
  {
    confirmLabel: "Confirm",
    cancelLabel: "Cancel",
    dismissOnEscape: true,
  },
);
const emit = defineEmits<{ confirm: []; cancel: [] }>();

function finish(confirmed: boolean) {
  open.value = false;
  if (confirmed) { emit("confirm"); return; }
  emit("cancel");
}
</script>

<template>
  <WearDialog
    v-model="open"
    :dismiss-on-escape="dismissOnEscape"
    @dismiss="emit('cancel')"
  >
    <template #content="{ titleId }">
      <WearAlertDialogContent
        :title="title"
        :title-id="titleId"
        :confirm-label="confirmLabel"
        :cancel-label="cancelLabel"
        :confirm-disabled="confirmDisabled"
        :edge="edge"
        :layout="layout"
        @confirm="finish(true)"
        @cancel="finish(false)"
      >
        <template v-if="$slots.title" #title><slot name="title" /></template>
        <template v-if="$slots.icon" #icon><slot name="icon" /></template>
        <template v-if="$slots.confirmIcon" #confirmIcon><slot name="confirmIcon" /></template>
        <template v-if="$slots.default" #default><slot /></template>
      </WearAlertDialogContent>
    </template>
  </WearDialog>
</template>

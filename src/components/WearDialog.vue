<script setup lang="ts">
import { inject, nextTick, onMounted, onUnmounted, ref, useId, watch } from "vue";
import WearDialogContent from "./WearDialogContent.vue";
import WearSwipeToDismissBox from "./WearSwipeToDismissBox.vue";
import { appKey } from "../context";
import { useReducedMotion } from "../motion";

const open = defineModel<boolean>({ default: false });
const props = withDefaults(
  defineProps<{ label?: string; dismissOnEscape?: boolean }>(),
  { dismissOnEscape: true },
);
const emit = defineEmits<{ dismiss: [] }>();
const dialog = ref<HTMLDialogElement>();
const content = ref<HTMLElement>();
const reducedMotion = useReducedMotion();
const visible = ref(false);
const swipeDismissed = ref(false);
let animation: Animation | undefined;
const title = `wear-dialog-${useId()}`;
const app = inject(appKey, null);
let frame: HTMLElement | null = null;
let resize: ResizeObserver | undefined;
let opener: HTMLElement | null = null;
let mounted = false;

function align() {
  if (!dialog.value || !frame) return;
  const bounds = frame.getBoundingClientRect();
  const scale = bounds.width / frame.clientWidth;
  dialog.value.style.setProperty("--wear-dialog-scale", String(scale));
  for (const [key, value] of Object.entries({
    left: bounds.left,
    top: bounds.top,
    width: bounds.width / scale,
    height: bounds.height / scale,
  })) {
    dialog.value.style.setProperty(`--wear-dialog-${key}`, `${value}px`);
  }
  dialog.value.dataset.round = frame.dataset.round;
}

function restoreFocus() {
  if (!document.querySelector("dialog:modal") && opener?.isConnected &&
      !opener.closest("[inert], dialog:not([open])"))
    opener.focus({ preventScroll: true });
  opener = null;
}

function closed() {
  if (dialog.value?.open) return;
  animation?.cancel();
  animation = undefined;
  visible.value = false;
  dismiss();
  restoreFocus();
}

async function update() {
  const panel = dialog.value;
  if (!mounted || !panel) return;
  const current = animation && content.value ? getComputedStyle(content.value) : undefined;
  const start = current ? { opacity: current.opacity, transform: current.transform } : undefined;
  animation?.cancel();
  if (open.value && !panel.open) {
    align();
    swipeDismissed.value = false;
    visible.value = true;
    await nextTick();
    if (!open.value || panel.open) return;
    for (const previous of frame?.querySelectorAll<HTMLDialogElement>('.wear-dialog[open][data-closing="true"]') ?? [])
      previous.close();
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.showModal();
  }
  if (!panel.open) return;
  const finish = () => {
    animation = undefined;
    if (open.value) return;
    panel.close();
    closed();
  };
  if (reducedMotion.value) { finish(); return; }
  animation = content.value!.animate([
    start ?? { opacity: open.value ? 0 : 1, transform: open.value ? "scale(1.25)" : "scale(1)" },
    { opacity: open.value ? 1 : 0, transform: open.value ? "scale(1)" : "scale(1.25)" },
  ], { duration: open.value ? 240 : 200, easing: "cubic-bezier(0.2, 0, 0, 1)" });
  animation.onfinish = finish;
}

function dismiss() {
  if (!open.value) return;
  open.value = false;
  emit("dismiss");
}

function cancel(event: Event) {
  event.preventDefault();
  if (props.dismissOnEscape) dismiss();
}

watch(open, update, { flush: "post" });
watch(reducedMotion, update, { flush: "post" });
onMounted(() => {
  mounted = true;
  frame = dialog.value?.closest<HTMLElement>(".wear-frame") ?? null;
  if (frame) {
    resize = new ResizeObserver(align);
    resize.observe(frame);
  }
  window.addEventListener("resize", align);
  window.addEventListener("scroll", align, true);
  update();
});
onUnmounted(() => {
  animation?.cancel();
  resize?.disconnect();
  window.removeEventListener("resize", align);
  window.removeEventListener("scroll", align, true);
  restoreFocus();
});
</script>

<template>
  <dialog
    ref="dialog"
    class="wear-dialog"
    :inert="app?.ambient.value || (visible && !open)"
    :data-closing="visible && !open || undefined"
    :aria-label="label"
    :aria-labelledby="
      !label && ($slots.title || $slots.content) ? title : undefined
    "
    @cancel="cancel"
    @close="closed"
  >
    <div ref="content" class="wear-dialog-content">
    <WearSwipeToDismissBox v-model="swipeDismissed" :show-dismiss-button="false" @dismiss="dismiss"
      @keydown.esc.capture="!dismissOnEscape && $event.stopPropagation()">
    <slot name="content" :close="dismiss" :title-id="title" :visible="visible">
      <WearDialogContent :title-id="title">
        <template v-if="$slots.title" #title><slot name="title" /></template>
        <template v-if="$slots.icon" #icon><slot name="icon" /></template>
        <template v-if="$slots.default" #default><slot :close="dismiss" /></template>
        <template v-if="$slots.actions" #actions
          ><slot name="actions" :close="dismiss"
        /></template>
      </WearDialogContent>
    </slot>
    </WearSwipeToDismissBox>
    </div>
  </dialog>
</template>

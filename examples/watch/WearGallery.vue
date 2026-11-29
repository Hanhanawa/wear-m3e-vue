<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import {
  WearScaffold,
  WearMaterialTheme,
  WearTimeText,
  WearScreenScaffold,
  WearList,
  WearListItem,
  WearListHeader,
  WearListSubHeader,
  WearButton,
  WearFilledTonalButton,
  WearOutlinedButton,
  WearChildButton,
  WearCompactButton,
  WearButtonGroup,
  WearIconButton,
  WearFilledIconButton,
  WearFilledTonalIconButton,
  WearOutlinedIconButton,
  WearTextButton,
  WearEdgeButton,
  WearIconToggleButton,
  WearTextToggleButton,
  WearSwitchButton,
  WearSplitSwitchButton,
  WearCheckboxButton,
  WearSplitCheckboxButton,
  WearRadioButton,
  WearSplitRadioButton,
  WearRadioGroup,
  WearCard,
  WearAppCard,
  WearTitleCard,
  WearOutlinedCard,
  WearText,
  WearIcon,
  WearAnimatedText,
  WearFadingExpandingLabel,
  WearPlaceholder,
  WearExpandableItem,
  WearSlider,
  WearStepper,
  WearCircularProgressIndicator,
  WearLinearProgressIndicator,
  WearSegmentedCircularProgressIndicator,
  WearArcProgressIndicator,
  WearStepperLevelIndicator,
  WearPicker,
  WearPickerGroup,
  WearDatePicker,
  WearTimePicker,
  WearDurationPicker,
  WearAlertDialog,
  WearDialog,
  WearPickerScreen,
  WearConfirmationDialog,
  WearSuccessConfirmationDialog,
  WearFailureConfirmationDialog,
  WearOpenOnPhoneDialog,
  WearHorizontalPagerScaffold,
  WearVerticalPagerScaffold,
  WearAnimatedPage,
  WearTransformingLazyColumn,
  WearSwipeToReveal,
  WearNavigation,
  WearPullToRefresh,
  WearAmbientMode,
  WearOneHandedGesture,
  WearCurvedLayout,
  WearCurvedText,
  dispatchWearGesture,
  WearCurvedRow,
  WearOneHandedGestureClickIndicator,
  type WearNavigationEntry,
} from "@hanhanawa/wear-m3e-vue";

const query = new URLSearchParams(location.search);

/**
 * A demo brand palette, not an official one. Two input paths are exercised on
 * purpose: the default passes a broad scheme, while `?theme=basic` passes only
 * the four roles this catalog overrode before the audit and relies on
 * `resolveColorScheme()` to derive `primaryDim`, the surface container ramp and
 * the indicator tones. Both must produce a readable screen.
 */
const brand = {
  primary: "#c4ec72",
  onPrimary: "#253500",
  primaryContainer: "#344b10",
  onPrimaryContainer: "#e1f8b4",
  secondary: "#b6d096",
  secondaryContainer: "#36491b",
  onSecondaryContainer: "#d7f0b6",
  tertiary: "#8fd8d0",
  tertiaryContainer: "#00504a",
  onTertiaryContainer: "#aef4ec",
  surfaceContainerLow: "#141a0c",
  surfaceContainer: "#202618",
  surfaceContainerHigh: "#2b3222",
  onSurface: "#e1e5d4",
  onSurfaceVariant: "#c1c9b5",
  outline: "#8b9381",
  outlineVariant: "#5e6655",
  error: "#ff897d",
  errorContainer: "#683127",
  onErrorContainer: "#ffdad4",
};
const colors = computed(() =>
  query.get("theme") === "basic"
    ? {
        primary: brand.primary,
        onPrimary: brand.onPrimary,
        primaryContainer: brand.primaryContainer,
        onPrimaryContainer: brand.onPrimaryContainer,
      }
    : brand,
);
const categories = [
  ["buttons", "Buttons", "Actions & shapes"],
  ["selection", "Selection", "Switches, checks, radios"],
  ["cards", "Cards", "App, title & outlined"],
  ["slider", "Adjust", "Slider & stepper"],
  ["progress", "Progress", "Rings & linear bars"],
  ["levels", "Levels", "Stepper & level indicator"],
  ["pickers", "Pickers", "Date, time & duration"],
  ["dialogs", "Dialogs", "Confirm & communicate"],
  ["horizontal", "Horizontal pages", "Swipe between pages"],
  ["vertical", "Vertical pages", "Swipe up and down"],
  ["lazy", "Long lists", "200 measured rows"],
  ["gestures", "Gestures", "Reveal, expand, refresh"],
  ["type", "Text & ambient", "Curved type & animation"],
];
const initial = query.get("section");
const stack = ref<WearNavigationEntry[]>([
  { id: "menu", route: "menu", label: "Component catalog" },
]);
if (initial && categories.some(([route]) => route === initial))
  stack.value.push({ id: initial, route: initial, label: initial });
const buttonCount = ref(0);
const enabled = ref(true);
const checked = ref(false);
const splitEnabled = ref(false);
const splitChecked = ref(true);
const selected = ref<string | number>("balanced");
const details = ref(0);
const toggle = ref(false);
const slider = ref(40);
const stepper = ref(3);
const level = ref(60);
const levelSide = ref<"start" | "end">("start");
const picker = ref<string | number>(2);
const secondPicker = ref<string | number>("min");
const date = ref("2024-01-31");
const time = ref("23:58:30");
const duration = ref(3661);
const dialog = ref("");
const alertVariant = ref("alert");
watch(dialog, value => {
  if (["alert", "alert-edge", "alert-stack"].includes(value)) alertVariant.value = value;
});
const confirmed = ref(0);
const horizontal = ref(0);
const vertical = ref(0);
const expanded = ref(false);
const revealed = ref(false);
const removed = ref(false);
const refresh = ref(false);
const refreshes = ref(0);
const ambient = ref(false);
let refreshTimer: number | undefined;
let ambientTimer: number | undefined;
const count = ref(72);
const gesture = ref<HTMLElement>();
const hints = ref(0);
const loading = ref(true);
const lazy = ref<{ scrollToIndex: (index: number) => void }>();
const rows = Array.from({ length: 200 }, (_, index) => ({
  id: index,
  name: `Record ${index + 1}`,
  detail:
    index % 3 === 0
      ? "Variable height content on a circular watch screen"
      : "Ready",
}));
const pages = [
  { id: "first", label: "First" },
  { id: "second", label: "Second" },
  { id: "third", label: "Third" },
];
const settings = computed(() => ({
  enabled: enabled.value,
  checked: checked.value,
  splitEnabled: splitEnabled.value,
  selected: selected.value,
  details: details.value,
}));
function navigate(route: string, label: string) {
  stack.value.push({ id: `${route}-${stack.value.length}`, route, label });
}
function finishRefresh() {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    refresh.value = false;
    refreshes.value += 1;
  }, 500);
}
function stimulate() {
  if (gesture.value) dispatchWearGesture(gesture.value, "click");
}
function previewAmbient() {
  ambient.value = true;
  window.clearTimeout(ambientTimer);
  ambientTimer = window.setTimeout(() => {
    ambient.value = false;
  }, 1500);
}
onUnmounted(() => {
  window.clearTimeout(refreshTimer);
  window.clearTimeout(ambientTimer);
});
</script>

<template>
  <WearMaterialTheme :colors="colors">
    <WearScaffold
      :round="query.get('round') !== 'false'"
      :host-scale="Number(query.get('scale')) || 1"
      :font-scale="Number(query.get('text')) || 1"
      :dir="query.get('dir') === 'rtl' ? 'rtl' : 'ltr'"
      :ambient="ambient"
    >
      <template #time
        ><WearTimeText
          :date="new Date('2026-11-25T21:06:00')"
          hour-cycle="h23"
          scroll-away
      /></template>
      <WearNavigation v-model="stack">
        <template #menu>
          <WearScreenScaffold>
            <WearList label="Components">
              <WearListItem
                ><WearListHeader :level="1"
                  >Wear M3E</WearListHeader
                ></WearListItem
              >
              <WearListItem
                v-for="[route, label, detail] in categories"
                :key="route"
                effect="surface"
              >
                <WearFilledTonalButton @click="navigate(route, label)"
                  >{{ label
                  }}<template #detail>{{
                    detail
                  }}</template></WearFilledTonalButton
                >
              </WearListItem>
            </WearList>
          </WearScreenScaffold>
        </template>

        <template #buttons>
          <WearScreenScaffold>
            <WearList label="Button examples">
              <WearListItem
                ><WearListHeader :level="1"
                  >Buttons</WearListHeader
                ></WearListItem
              >
              <WearListItem effect="surface"
                ><WearButton @click="buttonCount++"
                  >Start workout<template #detail
                    >{{ buttonCount }} activities started</template
                  ></WearButton
                ></WearListItem
              >
              <WearListItem effect="surface"
                ><WearFilledTonalButton
                  >Continue</WearFilledTonalButton
                ></WearListItem
              >
              <WearListItem effect="surface"
                ><WearOutlinedButton
                  >View details</WearOutlinedButton
                ></WearListItem
              >
              <WearListItem effect="surface"
                ><WearChildButton>Learn more</WearChildButton></WearListItem
              >
              <WearListItem effect="surface"
                ><WearCompactButton
                  >Compact action</WearCompactButton
                ></WearListItem
              >
              <WearListItem
                ><WearButton disabled>Unavailable</WearButton></WearListItem
              >
              <WearListItem
                ><WearListSubHeader
                  >Icon variants</WearListSubHeader
                ></WearListItem
              >
              <WearListItem
                ><WearButtonGroup label="Icon buttons"
                  ><WearIconButton aria-label="Add">+</WearIconButton
                  ><WearFilledIconButton aria-label="Play"
                    >▶</WearFilledIconButton
                  ><WearFilledTonalIconButton aria-label="Pause"
                    >Ⅱ</WearFilledTonalIconButton
                  ></WearButtonGroup
                ></WearListItem
              >
              <WearListItem
                ><WearButtonGroup label="Round buttons"
                  ><WearOutlinedIconButton aria-label="Stop"
                    >■</WearOutlinedIconButton
                  ><WearTextButton>Go</WearTextButton></WearButtonGroup
                ></WearListItem
              >
              <WearListItem
                ><WearButtonGroup label="Toggle buttons"
                  ><WearIconToggleButton v-model="toggle" aria-label="Favorite"
                    >♥</WearIconToggleButton
                  ><WearTextToggleButton v-model="toggle"
                    >A</WearTextToggleButton
                  ></WearButtonGroup
                ></WearListItem
              >
            </WearList>
            <template #edge
              ><WearEdgeButton @click="buttonCount++"
                >Done</WearEdgeButton
              ></template
            >
          </WearScreenScaffold>
        </template>

        <template #selection>
          <WearScreenScaffold
            ><WearList
              label="Settings"
              :data-settings="JSON.stringify(settings)"
            >
              <WearListItem
                ><WearListHeader :level="1"
                  >Settings</WearListHeader
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearSwitchButton v-model="enabled"
                  >Notifications<template #detail
                    >Alerts on your watch</template
                  ></WearSwitchButton
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearSplitSwitchButton
                  v-model="splitEnabled"
                  control-label="Enable connectivity"
                  @action="details++"
                  >Connectivity<template #detail
                    >{{ details }} details opened</template
                  ></WearSplitSwitchButton
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearCheckboxButton v-model="checked"
                  >Sync over Wi-Fi</WearCheckboxButton
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearCheckboxButton :model-value="false" disabled
                  >Disabled check</WearCheckboxButton
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearCheckboxButton :model-value="false" indeterminate
                  >Mixed selection</WearCheckboxButton
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearSplitCheckboxButton
                  v-model="splitChecked"
                  control-label="Select backup"
                  @action="details++"
                  >Backup details</WearSplitCheckboxButton
                ></WearListItem
              >
              <WearListItem
                ><WearListSubHeader>Power mode</WearListSubHeader></WearListItem
              >
              <WearListItem effect="none"
                ><WearRadioGroup v-model="selected" label="Power mode">
                  <WearRadioButton value="balanced">Balanced</WearRadioButton
                  ><WearRadioButton value="performance"
                    >Performance</WearRadioButton
                  >
                  <WearSplitRadioButton
                    value="custom"
                    control-label="Select custom mode"
                    @action="details++"
                    >Custom mode</WearSplitRadioButton
                  >
                </WearRadioGroup></WearListItem
              >
            </WearList></WearScreenScaffold
          >
        </template>

        <template #cards>
          <WearScreenScaffold
            ><WearList label="Card examples">
              <WearListItem
                ><WearListHeader :level="1">Cards</WearListHeader></WearListItem
              >
              <WearListItem effect="surface"
                ><WearAppCard
                  ><template #icon><span>☀</span></template
                  ><template #name>Weather</template
                  ><template #time>Now</template
                  ><template #title>Clear skies</template>18° · Sunset at
                  5:42</WearAppCard
                ></WearListItem
              >
              <WearListItem effect="surface"
                ><WearTitleCard actionable @click="buttonCount++"
                  ><template #title>Daily activity</template
                  ><template #subtitle>Almost there</template>6,400
                  steps</WearTitleCard
                ></WearListItem
              >
              <WearListItem effect="surface"
                ><WearOutlinedCard
                  ><template #title>Recovery</template>Take a short
                  walk.</WearOutlinedCard
                ></WearListItem
              >
              <WearListItem effect="surface"
                ><WearCard variant="filled"
                  ><template #title>Goal reached</template>Well done
                  today.</WearCard
                ></WearListItem
              >
            </WearList></WearScreenScaffold
          >
        </template>

        <template #slider>
          <WearScreenScaffold
            ><WearList label="Adjust values">
              <WearListItem
                ><WearListHeader :level="1"
                  >Adjust</WearListHeader
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearSlider
                  v-model="slider"
                  label="Volume"
                  :step="10"
                  segmented
              /></WearListItem>
              <WearListItem
                ><WearText>Volume {{ slider }}%</WearText></WearListItem
              >
              <WearListItem effect="none"
                ><WearSlider
                  :model-value="50"
                  disabled
                  label="Unavailable slider"
              /></WearListItem>
              <WearListItem effect="none"
                ><WearStepper
                  v-model="stepper"
                  label="Repetitions"
                  :min="1"
                  :max="5"
                /></WearListItem
              >
            </WearList></WearScreenScaffold
          >
        </template>

        <template #progress>
          <WearScreenScaffold
            ><WearList label="Progress examples">
              <WearListItem
                ><WearListHeader :level="1"
                  >Progress</WearListHeader
                ></WearListItem
              >
              <WearListItem
                ><div class="gallery-rings">
                  <WearCircularProgressIndicator
                    :value="65"
                    :size="80"
                    label="Activity"
                  /><WearSegmentedCircularProgressIndicator
                    :value="60"
                    :size="80"
                    stroke="small"
                    label="Daily goals"
                    :segments="5"
                  /></div
              ></WearListItem>
              <WearListItem
                ><WearLinearProgressIndicator :value="65" label="Download"
              /></WearListItem>
              <WearListItem
                ><WearLinearProgressIndicator
                  :value="20"
                  :stroke="8"
                  label="Compact download"
              /></WearListItem>
              <WearListItem
                ><WearListSubHeader>Loading</WearListSubHeader></WearListItem
              >
              <WearListItem
                ><div class="gallery-rings">
                  <WearCircularProgressIndicator
                    label="Loading activity"
                  /><WearArcProgressIndicator label="Connecting" /></div
              ></WearListItem>
              <WearListItem
                ><WearLinearProgressIndicator label="Syncing"
              /></WearListItem>
              <WearListItem
                ><WearListSubHeader
                  >Levels moved to their own screen: a full-screen arc needs
                  its own space</WearListSubHeader
                ></WearListItem
              >
              <WearListItem
                ><WearPlaceholder :loading="loading" label="Loading card"
                  ><WearCard>Loaded</WearCard></WearPlaceholder
                ></WearListItem
              >
              <WearListItem
                ><WearButton @click="loading = !loading"
                  >Toggle loading</WearButton
                ></WearListItem
              > </WearList
          ></WearScreenScaffold>
        </template>

        <template #levels>
          <WearScreenScaffold label="Level examples">
            <div class="gallery-level">
              <WearStepper
                v-model="level"
                label="Volume"
                :min="0"
                :max="100"
                :step="5"
              />
              <div class="gallery-level-actions">
                <WearCompactButton @click="levelSide = levelSide === 'start' ? 'end' : 'start'"
                  >{{ levelSide === "start" ? "Start side" : "End side" }}</WearCompactButton
                >
              </div>
            </div>
            <WearStepperLevelIndicator
              :value="level"
              :min="0"
              :max="100"
              :side="levelSide"
              label="Volume level"
            />
          </WearScreenScaffold>
        </template>

        <template #pickers>
          <WearScreenScaffold
            ><WearList label="Picker examples">
              <WearListItem
                ><WearListHeader :level="1"
                  >Pickers</WearListHeader
                ></WearListItem
              >
              <WearListItem effect="none"
                ><WearPickerGroup label="Timer"
                  ><WearPicker
                    v-model="picker"
                    label="Amount"
                    :options="[
                      { value: 1, label: '1' },
                      { value: 2, label: '2' },
                      { value: 3, label: '3' },
                      { value: 4, label: '4', disabled: true },
                      { value: 5, label: '5' },
                    ]" /><WearPicker
                    v-model="secondPicker"
                    label="Unit"
                    :options="[
                      { value: 'min', label: 'min' },
                      { value: 'hour', label: 'hour' },
                    ]" /></WearPickerGroup
              ></WearListItem>
              <WearListItem
                ><WearButton @click="dialog = 'date'"
                  >Date<template #detail>{{ date }}</template></WearButton
                ></WearListItem
              >
              <WearListItem
                ><WearButton @click="dialog = 'time'"
                  >Time<template #detail>{{ time }}</template></WearButton
                ></WearListItem
              >
              <WearListItem
                ><WearButton @click="dialog = 'duration'"
                  >Duration<template #detail
                    >{{ duration }} seconds</template
                  ></WearButton
                ></WearListItem
              >
            </WearList></WearScreenScaffold
          >
        </template>

        <template #dialogs>
          <WearScreenScaffold
            ><WearList label="Dialog examples">
              <WearListItem
                ><WearListHeader :level="1"
                  >Dialogs</WearListHeader
                ></WearListItem
              >
              <WearListItem
                ><WearButton @click="dialog = 'alert'"
                  >Confirm changes<template #detail
                    >{{ confirmed }} confirmed</template
                  ></WearButton
                ></WearListItem
              >
              <WearListItem
                ><WearFilledTonalButton @click="dialog = 'alert-location'"
                  >Location access</WearFilledTonalButton
                ></WearListItem
              >
              <WearListItem
                ><WearFilledTonalButton @click="dialog = 'alert-edge'"
                  >Edge confirmation</WearFilledTonalButton
                ></WearListItem
              >
              <WearListItem
                ><WearFilledTonalButton @click="dialog = 'alert-stack'"
                  >Stacked actions</WearFilledTonalButton
                ></WearListItem
              >
              <WearListItem
                ><WearFilledTonalButton @click="dialog = 'success'"
                  >Success</WearFilledTonalButton
                ></WearListItem
              >
              <WearListItem
                ><WearFilledTonalButton @click="dialog = 'failure'"
                  >Failure</WearFilledTonalButton
                ></WearListItem
              >
              <WearListItem
                ><WearFilledTonalButton @click="dialog = 'phone'"
                  >Open on phone</WearFilledTonalButton
                ></WearListItem
              >
              <WearListItem
                ><WearFilledTonalButton @click="dialog = 'confirmation'"
                  >Confirmation</WearFilledTonalButton
                ></WearListItem
              >
            </WearList></WearScreenScaffold
          >
        </template>

        <template #horizontal>
          <WearHorizontalPagerScaffold
            v-model="horizontal"
            :pages="pages"
            label="Horizontal catalog"
          >
            <template
              v-for="entry in pages"
              :key="entry.id"
              #[entry.id]="{ active }"
              ><WearAnimatedPage :active="active"
                ><div class="gallery-center">
                  <WearText variant="display">{{ entry.label }}</WearText
                  ><WearText variant="detail">Swipe left or right</WearText>
                </div></WearAnimatedPage
              ></template
            >
          </WearHorizontalPagerScaffold>
        </template>
        <template #vertical>
          <WearVerticalPagerScaffold
            v-model="vertical"
            :pages="pages"
            label="Vertical catalog"
          >
            <template
              v-for="entry in pages"
              :key="entry.id"
              #[entry.id]="{ active }"
              ><WearAnimatedPage :active="active"
                ><div class="gallery-center">
                  <WearText variant="display">{{ entry.label }}</WearText
                  ><WearText variant="detail">Swipe up or down</WearText>
                </div></WearAnimatedPage
              ></template
            >
          </WearVerticalPagerScaffold>
        </template>

        <template #lazy>
          <WearScreenScaffold
            ><WearTransformingLazyColumn
              ref="lazy"
              :items="rows"
              :item-key="(row) => row.id"
              label="Records"
            >
              <template #header
                ><WearListHeader :level="1">Records</WearListHeader
                ><WearCompactButton @click="lazy?.scrollToIndex(150)"
                  >Jump to record 151</WearCompactButton
                ></template
              >
              <template #default="{ item }"
                ><WearTitleCard
                  ><template #title>{{ item.name }}</template
                  >{{ item.detail }}</WearTitleCard
                ></template
              >
            </WearTransformingLazyColumn></WearScreenScaffold
          >
        </template>

        <template #gestures>
          <WearScreenScaffold
            ><WearPullToRefresh v-model="refresh" @refresh="finishRefresh"
              ><WearList label="Gesture examples">
                <WearListItem
                  ><WearListHeader :level="1"
                    >Gestures</WearListHeader
                  ></WearListItem
                >
                <WearListItem effect="none"
                  ><WearSwipeToReveal
                    v-model="revealed"
                    primary-label="Delete"
                    secondary-label="Archive"
                    :undone="removed"
                    @primary="removed = true"
                    @secondary="details++"
                    @undo="removed = false"
                  >
                    <template #secondary>
                      <span class="wear-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="1.8"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          focusable="false"
                        >
                          <path d="M4 9h16v11H4zM3 4h18v5H3zM9 13h6" />
                        </svg>
                      </span>
                    </template>
                    <template #primary>
                      <span class="wear-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="1.8"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          focusable="false"
                        >
                          <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />
                        </svg>
                      </span>
                    </template>
                    <WearTitleCard>
                      <template #title>Morning walk</template>
                      <WearText variant="detail">Swipe to see actions</WearText>
                    </WearTitleCard>
                  </WearSwipeToReveal></WearListItem
                >
                <WearListItem effect="none"
                  ><WearExpandableItem
                    v-model="expanded"
                    label="Show activity details"
                    ><WearText
                      >42 minutes · 3.2 km</WearText
                    ></WearExpandableItem
                  ></WearListItem
                >
                <WearListItem
                  ><WearButton
                    :disabled="refresh"
                    @click="
                      refresh = true;
                      finishRefresh();
                    "
                    >Refresh data<template #detail
                      >{{ refreshes }} updates</template
                    ></WearButton
                  ></WearListItem
                >
                <WearListItem
                  ><WearOneHandedGesture
                    label="Host gesture available"
                    hint
                    @gesture="hints++"
                    ><div ref="gesture">
                      <WearButton
                        aria-label="Simulate gesture"
                        @click="stimulate"
                        ><WearOneHandedGestureClickIndicator
                          :key="hints"
                          :hint="hints > 0"
                          >Simulate gesture</WearOneHandedGestureClickIndicator
                        ><template #detail
                          >{{ hints }} received</template
                        ></WearButton
                      >
                    </div></WearOneHandedGesture
                  ></WearListItem
                >
              </WearList></WearPullToRefresh
            ></WearScreenScaffold
          >
        </template>

        <template #type>
          <WearAmbientMode :active="ambient"
            ><WearScreenScaffold
              ><WearList label="Text examples">
                <WearListItem
                  ><WearListHeader :level="1"
                    >Typography</WearListHeader
                  ></WearListItem
                >
                <WearListItem
                  ><WearAnimatedText :value="count" variant="display"
                /></WearListItem>
                <WearListItem
                  ><WearButton @click="count++"
                    >Animate number</WearButton
                  ></WearListItem
                >
                <WearListItem
                  ><WearText variant="title">Title</WearText
                  ><WearText as="p"
                    >Body content follows the font scale.</WearText
                  ><WearText variant="detail"
                    >Supporting information</WearText
                  ></WearListItem
                >
                <WearListItem
                  ><WearFadingExpandingLabel
                    text="A long label with additional information"
                    :expanded="expanded"
                /></WearListItem>
                <WearListItem
                  ><WearButton @click="expanded = !expanded"
                    >Expand label</WearButton
                  ></WearListItem
                >
                <WearListItem
                  ><WearButton @click="previewAmbient"
                    >Preview ambient</WearButton
                  ></WearListItem
                > </WearList
              ><WearCurvedLayout position="bottom"
                ><WearCurvedText text="Wear Material 3" /><WearCurvedRow
                  :angle="55"
                  :spacing="20"
                  ><WearIcon label="Heart">♥</WearIcon
                  ><WearIcon label="Star">★</WearIcon></WearCurvedRow
                ></WearCurvedLayout
              ></WearScreenScaffold
            ></WearAmbientMode
          >
        </template>
      </WearNavigation>

      <WearAlertDialog
        :model-value="['alert', 'alert-edge', 'alert-stack'].includes(dialog)"
        :edge="alertVariant === 'alert-edge'"
        :layout="alertVariant === 'alert-stack' ? 'stack' : 'pair'"
        title="Save changes?"
        confirm-label="Save changes"
        @update:model-value="!$event && (dialog = '')"
        @confirm="confirmed++"
      >
        Your updated settings will apply to this watch.
        <template v-if="alertVariant === 'alert-edge'" #confirmIcon>
          <svg viewBox="0 0 960 960" fill="currentColor" focusable="false">
            <path d="M382 597.87 L716.7 263.17 Q730.37 249.5 748.76 249.5 Q767.15 249.5 780.83 263.17 Q794.5 276.85 794.5 295.62
              Q794.5 314.39 780.83 328.07 L414.07 695.59 Q400.39 709.26 382 709.26 Q363.61 709.26 349.93 695.59 L178.41
              524.07 Q164.74 510.39 165.12 491.62 Q165.5 472.85 179.17 459.17 Q192.85 445.5 211.62 445.5 Q230.39 445.5
              244.07 459.17 L382 597.87 Z" />
          </svg>
        </template>
      </WearAlertDialog>
      <WearAlertDialog
        :model-value="dialog === 'alert-location'"
        title="Give Maps access to your location?"
        confirm-label="Allow location access"
        cancel-label="Deny location access"
        @update:model-value="!$event && (dialog = '')"
      >
        <template #icon>
          <svg viewBox="0 0 24 24" fill="currentColor" focusable="false">
            <path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1 6a1 1 0 0 1 2 0v4a1 1 0 0 1-2 0V8Zm1 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
          </svg>
        </template>
      </WearAlertDialog>
      <WearSuccessConfirmationDialog
        :model-value="dialog === 'success'"
        title="Saved"
        @update:model-value="!$event && (dialog = '')"
      />
      <WearFailureConfirmationDialog
        :model-value="dialog === 'failure'"
        title="Try again"
        @update:model-value="!$event && (dialog = '')"
        >Check your connection.</WearFailureConfirmationDialog
      >
      <WearOpenOnPhoneDialog
        :model-value="dialog === 'phone'"
        title="Continue on phone"
        :duration="0"
        @update:model-value="!$event && (dialog = '')"
      />
      <WearConfirmationDialog
        :model-value="dialog === 'confirmation'"
        title="Completed"
        @update:model-value="!$event && (dialog = '')"
      />
      <WearDialog
        :model-value="['date', 'time', 'duration'].includes(dialog)"
        :label="`${dialog} picker`"
        @update:model-value="!$event && (dialog = '')"
      >
        <template #content="{ titleId }"
          ><WearPickerScreen
            :title="
              dialog === 'date'
                ? 'Choose a date'
                : dialog === 'time'
                  ? 'Choose a time'
                  : 'Set duration'
            "
            :title-id="titleId"
            @confirm="dialog = ''"
          >
            <WearDatePicker
              v-if="dialog === 'date'"
              v-model="date"
              locale="en-GB"
              :min-year="2020"
              :max-year="2030"
            />
            <WearTimePicker v-if="dialog === 'time'" v-model="time" seconds />
            <WearDurationPicker
              v-if="dialog === 'duration'"
              v-model="duration"
            /> </WearPickerScreen
        ></template>
      </WearDialog>
    </WearScaffold>
  </WearMaterialTheme>
</template>

<style>
.gallery-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(8 * var(--wear-unit));
  height: 100%;
  padding: 20% 16%;
  text-align: center;
}
.gallery-rings {
  display: flex;
  flex-wrap: wrap;
  gap: calc(16 * var(--wear-unit));
  justify-content: center;
  padding-block: calc(12 * var(--wear-unit));
}
/*
 * A level indicator is a full-screen arc, so it gets a screen of its own and
 * the content keeps a clear band on both sides: 72° of arc at radius
 * (D - 2 - 6)/2 reaches about 24 dp in from the edge, and the stepper's own
 * 60 dp control column stays inside the remainder.
 */
.gallery-level {
  display: grid;
  grid-template-rows: 1fr auto;
  align-items: stretch;
  height: 100%;
  padding-inline: calc(28 * var(--wear-unit));
}
.gallery-level-actions {
  display: flex;
  justify-content: center;
  padding-block-end: calc(10 * var(--wear-unit));
}
.gallery-level-actions .wear-button {
  inline-size: auto;
  min-inline-size: calc(52 * var(--wear-unit));
}
</style>

# Component reference and catalog

The package includes Wear-oriented selection rows, buttons, cards, dialogs, pickers,
progress indicators, paging, gestures, curved layout and virtual lists. The baseline
is the published AndroidX Wear Compose 1.7.2 source. Duration selection and pull to
refresh additionally follow the 1.8.0-alpha04 component concepts.

Run `corepack pnpm catalog` and open `http://127.0.0.1:5174/` to browse the interactive catalog.
Open a particular family with `/?section=selection`. Other sections are
`buttons`, `cards`, `slider`, `progress`, `levels`, `pickers`, `dialogs`, `horizontal`,
`vertical`, `lazy`, `gestures`, and `type`. The existing `scale`, `text`, `dir`, and
`round=false` query parameters apply to the catalog. `?theme=basic` reduces the
catalog palette to the four accent roles, which is the compatibility path
described under Theme below. The Dialogs section includes `Location access`,
a title-and-icon confirmation example that inherits the current theme.
`Edge confirmation` uses an icon action and keeps the Edge layout during exit.

## Design tokens

`src/tokens.ts` is the single source for the values the components consume: the
29 Wear `ColorScheme` roles, the type scale (display, title, label, body, numeral
and arc roles with their size, line height, weight and tracking), shapes
4/8/18/26/36/full, motion specs, the screen padding fractions and the disabled
container/content alphas. `src/arcs.ts` holds the progress and indicator
geometry. Both are exported, so an application can draw against the same
contract.

Sizes are logical dp everywhere. DOM uses `calc(<dp> * var(--wear-unit))`; SVG
uses a `viewBox` sized to the component's measured dp, so one user unit is one
dp and a stroke, dot or arc text does not change thickness with the screen
diameter or the host scale. Measurements use pre-transform layout boxes, because
a row inside the list transform would otherwise measure its shrunken visual
size.


## Layout primitives

| Component                      | Interface                                                                                                                                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WearScaffold`                 | Sets round clipping, safe areas and design tokens. `round`, `dir`, `host-scale`, and `font-scale` configure shape, direction and scale. The `time` slot stays above the scrolling content.                                       |
| `WearTimeText`                 | Curved visual time with one semantic HTML `time`. Supports `locale`, `hour-cycle`, a controlled `date`, and a straight `arc=false` placement.                                                                                    |
| `WearPager`                    | Pass unique stable `{ id, label }` pages and a named slot per ID. Optional zero-based `v-model`, `change`, `label`, `labels`, `dir`, `edge-guard` (dp), and `indicator`. Slots receive `active` and continuous `progress`. Paging uses direction-aware scaling and scrim; nested `WearAnimatedPage` shares the pager rendering.                                 |
| `WearPageIndicator`            | Passive SVG lower arc, also exported separately. Supports `count`, `index`, interpolated `progress`, and `dir`.                                                                                                                  |
| `WearList`                     | Native vertical scroller. Optional `label`, `edge-scale`, `transform`, and `indicator`. `edge-scale` defaults to 0.9 on all screen sizes (at most 10% shrink), while central rows stay at full size and the container and content alpha reach 0.5 at the edge. The published `scroll-info` stays in CSS pixels while the app-level scroll offset used by `WearTimeText` is in logical dp. Rows use the transformed height for placement, with a visible anchor retained during relayout. Interactive surface rows keep at least 48dp of layout space for their hit regions. |
| `WearListItem`                 | `effect="content"` transforms the row contents. Use `effect="surface"` with the exported card and alert to keep action targets unscaled within their row; interactive surface rows reserve at least 48dp and clip hit regions at the row boundary. Use `effect="none"` for editable or other arbitrary interactive content. |
| `WearTitle`                    | A centered semantic heading with `level` from 1 to 6.                                                                                                                                                                            |
| `WearStatusCard` / `WearAlert` | Visible copy and optional `icon` slot. Cards have a `detail` slot. `actionable` renders a native button and supports `disabled`; attach a normal click listener. Use descriptive text for static status and warnings.            |

## Selection rows

```vue
<script setup lang="ts">
import { ref } from "vue";
import {
  WearSwitchButton,
  WearSplitSwitchButton,
  WearCheckboxButton,
  WearRadioGroup,
  WearRadioButton,
} from "@hanhanawa/wear-m3e-vue";

const enabled = ref(true);
const backup = ref(false);
const mode = ref<string | number>("balanced");
const showNotificationSettings = ref(false);
</script>

<template>
  <WearSwitchButton v-model="enabled">
    Notifications
    <template #detail>Alerts on your watch</template>
  </WearSwitchButton>
  <WearSplitSwitchButton
    v-model="enabled"
    control-label="Enable notifications"
    @action="showNotificationSettings = true"
  >
    Notification settings
  </WearSplitSwitchButton>
  <WearCheckboxButton v-model="backup">Back up data</WearCheckboxButton>
  <WearRadioGroup v-model="mode" label="Power mode">
    <WearRadioButton value="balanced">Balanced</WearRadioButton>
    <WearRadioButton value="performance">Performance</WearRadioButton>
  </WearRadioGroup>
</template>
```

A split row draws two containers with the 4dp inner corners where they meet: the
body takes the row container role and the tail takes `surfaceContainerHigh`, or
`primaryContainer` with a 12% `onPrimaryContainer` overlay once checked. The
switch track, thumb and tick, and the checkbox box and checkmark each resolve
their own role, and a disabled row resolves those layers separately.

Selection components accept `disabled`, `name`, `value`, and `control-label`.
The `icon` and `detail` slots are optional. `action` on a split row only activates
the body. The end control owns its independent state and accessible label.
Checkboxes also support `indeterminate`. Use `WearRadioGroup` to coordinate radio
values and native keyboard behavior. Place editable selection rows in
`WearListItem effect="none"` to preserve their physical targets.

Buttons, actionable cards, and selection rows use a bounded press ripple at 10%
content-color opacity. It stays visible while held and fades on release or scroll
cancellation. Split rows indicate only the pressed zone. Static cards and disabled
controls have no press feedback. These surfaces do not draw focus outlines.

## Families and API

| Family                    | Exports and usage                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Buttons                   | `WearButton`, `WearFilledTonalButton`, `WearOutlinedButton`, `WearChildButton`, `WearCompactButton`, `WearIconButton`, `WearFilledIconButton`, `WearFilledTonalIconButton`, `WearOutlinedIconButton`, `WearTextButton`, `WearEdgeButton`. Common props include `variant` (`filled`, `tonal`, `outlined`, `child` or `text`), `shape` (`row`, `round`, `edge`), `size` (`extra-small`, `small`, `medium`, `large` for the 32/48/52/60dp icon ramp), `compact`, `disabled`, `type`, and `pressed`. `edge-size` selects `extra-small` / `small` / `medium` / `large` (46/56/70/96dp visible height; default `small`), independently of icon-button `size`. Edge buttons include 3dp top/bottom padding and use the screen-width outline and content window. Their hit area follows the outline; fully collapsed buttons are hidden and inert. In the screen edge slot, height follows the space below the last list item with a 16dp gap. Each family resolves its own container, label, detail, icon and border roles: a text button is transparent with `onSurface` content, a tonal row puts the icon on `primary` and the detail on `onSurfaceVariant`, and a disabled control resolves its container and content layers instead of fading the group. Row labels are labelMedium 15sp with labelSmall 13sp details; compact faces are 32dp inside a 48dp target with 18dp corners. |
| Button groups and toggles | `WearButtonGroup` requires an accessible `label`. `WearIconToggleButton`, `WearTextToggleButton`, and `WearToggleButton` use boolean `v-model`. Supply an `aria-label` to icon-only buttons.                                                                                                                                                                                                     |
| Selection                 | `WearSwitchButton`, `WearSplitSwitchButton`, `WearCheckboxButton`, `WearSplitCheckboxButton`, `WearRadioButton`, `WearSplitRadioButton`, `WearRadioGroup`.                                                                                                                                                                                                                                       |
| Cards                     | `WearCard`, `WearAppCard`, `WearTitleCard`, `WearOutlinedCard`. Slots are `icon`, `name`, `time`, `title`, `subtitle`, `media`, and the default body. `layout` selects the arrangement — `standard`, `title` (title and time on one row) or `app` (app header above the title) — and `WearAppCard`/`WearTitleCard` are the corresponding presets. Content padding is 12x12dp, the app icon 18dp, and the slots use titleSmall/titleMedium/labelMedium-tertiary/bodyLarge/bodyMedium. `actionable` makes the whole card a button. Keep nested controls in a non-actionable card. The `media` slot is a top image; the native image *background* with contrast handling is not implemented. |
| Text and loading          | `WearText` supports the legacy `variant` values `display`, `title`, `label`, `body`, and `detail`, and `role` for an exact Wear type role (`titleMedium`, `labelSmall`, `numeralMedium`, `arcMedium`, …) which brings its own size, line height, weight and tracking. `as` and optional line clamping with `lines` still apply. `WearIcon` takes optional `label`. `WearAnimatedText` animates changes to `value`. `WearFadingExpandingLabel` takes `text` and `expanded`. `WearPlaceholder` takes `loading`, `shimmer`, and an optional status `label`.                                             |
| List headings             | `WearListHeader` and `WearListSubHeader` accept semantic heading `level` and an optional icon slot. `WearExpandableItem` has boolean `v-model`, `label`, and expandable default content.                                                                                                                                                                                                         |
| Ranges                    | `WearSlider` and `WearStepper` have numeric `v-model`, `label`, `min`, `max`, `step`, `disabled`, `decrease-label`, and `increase-label`. The minus/plus buttons move one step per tap and repeat when held. The slider track supports keyboard and assistive input. `segmented` adds divisions. The stepper default slot receives `value` and `ratio`.                                          |
| Progress                  | `WearCircularProgressIndicator`, `WearSegmentedCircularProgressIndicator`, `WearArcProgressIndicator`, `WearLinearProgressIndicator`, `WearLevelIndicator`, `WearStepperLevelIndicator`. `value` is from `min` to `max` (default 0 to 100); omitting it enables indeterminate progress. Geometry is exposed per family: `size` (dp box, default 48, or 24 for an indeterminate circular indicator), `stroke` (`"large"`, `"small"` or an explicit dp number; large and small follow the screen size the way the native defaults do), `gap` (dp between stroke caps), `start-angle`/`end-angle`, `segments`, `sweep-angle`, `side` (`"start"` or `"end"`, the level indicator's edge), `reverse`, `overflow` (wrap values above `max` and paint the remainder with the overflow track) and `disabled`. Rings keep a real gap between the active arc and the remaining track, segments are drawn individually with round caps, linear bars are 12dp (8dp small) with the 2dp endpoint dot, and a level indicator is a 72° arc on the start side growing from the bottom. A level indicator is a full-screen arc: give it its own screen with clear edge space rather than overlaying a scrolling list.             |
| Scrolling                 | `WearScrollIndicator` takes CSS-pixel `position`, `viewport`, and `content`. `WearList` adds `snap`, a `scroll-info` event, and exposed `scrollTo(top)` and `scrollToItem(index)` methods.                                                                                                                                                                                                       |
| Virtual lists             | `WearTransformingLazyColumn` accepts `items`, stable `item-key(item,index)`, `estimated-height` in dp, `overscan`, and `edge-scale` (default 0.9, shared by visible rows and offscreen spacers). The default slot receives `item` and `index`. Header/footer slots and `scrollToIndex(index)` are available. Rows are measured and only the visible range plus overscan is mounted. Offscreen spacers use the edge scale; a requested row is centered once mounted and measured. Store item state outside row components.                                               |
| Picker wheels             | `WearPicker` accepts `options: { value, label, disabled? }[]`, `label`, `disabled`, and string/number `v-model`. Use `WearPickerGroup` for left/right keyboard focus between wheels. Only the active column shows surrounding options; inactive columns show their selected value. Touch, wheel, or focus activates a column. `read-only` overrides this presentation. Up/down skips disabled options. Touch scrolling snaps to a selected row. Grouped columns share a measured font size, with no selected capsule.                                                                                                                                    |
| Dates and times           | `WearDatePicker` uses `YYYY-MM-DD`, `locale`, `min-year`, `max-year`, and optional column `labels`. `WearTimePicker` uses `HH:mm` or `HH:mm:ss`, optional `seconds`, and `hour-cycle="h12"` or `"h23"`. `WearDurationPicker` uses integer seconds with configurable `hours`, `seconds`, and `max-hours`. Values normalize when changed through the control.                                      |
| Picker screens            | Compose wheels inside `WearPickerScreen` with `title`, `confirm-label`, and `@confirm`. It provides compact round-screen positioning. It can occupy a screen or the `content` slot of `WearDialog`.                                                                                                                                                                                              |
| Dialogs                   | `WearDialog`, `WearAlertDialog`, `WearConfirmationDialog`, `WearSuccessConfirmationDialog`, `WearFailureConfirmationDialog`, `WearOpenOnPhoneDialog` use boolean `v-model`. Dialogs provide browser focus containment, Escape and edge-swipe dismissal, opener focus restoration after exit, and scrollable round-screen content. Entry/exit fades and scales between 1.25 and 1; reduced motion skips the animation. Top-layer geometry preserves host scaling. Opening a replacement completes any closing dialog in the same watch frame before entering the modal layer; exiting content is inert. Give a generic dialog a `label` or `title` slot.                                          |
| Dialog content            | `WearDialogContent`, `WearAlertDialogContent`, `WearConfirmationDialogContent`, `WearSuccessConfirmationDialogContent`, `WearFailureConfirmationDialogContent`, `WearOpenOnPhoneDialogContent` render the corresponding content within an existing screen or overlay.                                                                                                                            |
| Confirmation              | Alert dialogs emit `confirm` / `cancel` and accept `confirm-label`, `cancel-label`, `confirm-disabled`, and `dismiss-on-escape`. The default `layout="pair"` centers the message and labeled icon actions as one group, separated by 16dp. Titles with an icon have a 128dp width cap; `layout="stack"` shows text buttons. `edge` uses one medium EdgeButton in the screen slot, with Escape/swipe dismissal. Short messages center above it; long content scrolls with a 4dp layout gap (16dp without body content). The `confirmIcon` slot replaces its visible text while `confirm-label` remains its accessible name. Confirmation dialogs use `title`, `duration` in milliseconds (default 4000, 0 for manual dismissal), optional `close-label`, and `dismiss`. Short titles follow the lower arc; title/body slots or an explicit close label use linear content. Set `close-label="Close"` to display a close button. The phone dialog shows a timed progress ring, or a pending ring at duration 0; the application owns the handoff.                                           |
| Scaffolds and pages       | `WearAppScaffold` aliases `WearScaffold`. `WearScreenScaffold` coordinates list scrolling, time, and the `edge` slot. `edge-button-spacing` sets the layout gap in logical dp, default 16; the EdgeButton adds its own 3dp visible top padding. `WearHorizontalPager`, `WearVerticalPager`, both `*PagerScaffold` variants, and both `*PageIndicator` variants share `WearPager` / `WearPageIndicator` APIs. `WearAnimatedPage` takes `active`.                                                                            |
| Swipe actions             | `WearSwipeToReveal` uses boolean `v-model`, `primary-label`, optional `secondary-label`, and `primary` / `secondary` events. The actions expand and fade with the gesture in the existing row, or open from the accessible actions button. A complete swipe commits the primary action once; cancellation returns to the previous anchor. Card actions can grow to 84dp high. The Web close-action target remains at least 48dp. The `primary` and `secondary` slots can supply icons. Set `undone` to show the `undo` slot/button and handle the `undo` event.                                               |
| Dismiss and navigation    | `WearSwipeToDismissBox` and `WearBasicSwipeToDismissBox` use boolean `v-model` for dismissal, `edge-only`, `disabled`, and `dismiss-label`. `WearNavigation` takes an array of `{ id, route, label }` entries in `v-model`, caches stacked screens, exposes named route slots, and animates entry/return while preserving the outgoing page until the transition finishes. Back drags reveal the previous screen and animate completion or cancellation. Integrate the stack with application routing as needed.                    |
| Curved layout             | `WearCurvedLayout` provides `radius`, `angle`, and top/bottom `position`. `WearCurvedText` takes `text` and overrides those settings. `WearCurvedBox` places ordinary content with `angle`, `radius`, `size`, and optional rotation. `WearCurvedRow` distributes children by angle, `WearCurvedColumn` by radius, using `spacing`. `WearCurvedText` takes `size` (`large`, `medium`, `small`) for the arc role, its radius is a dp distance from the screen centre, and the glyph size and arc tracking follow `arcLarge`/`arcMedium`/`arcSmall` rather than the screen scale.                              |
| Theme and ambient         | `WearMaterialTheme` accepts `colors` (any subset of the 29 roles, camelCase or kebab-case, plus the legacy `surface` alias), the typed `colorScheme` alias of the same data, `typography`, `font-family`, and `reduced-motion`. A partial input is *completed*, never left half-applied: `surface` maps onto `surfaceContainer` and derives the low/high container ramp, each accent's `…Dim` role follows its anchor, and the indicator tones follow `onBackground`; anything not supplied and not derivable keeps its Wear token. `reduced-motion` sets one state that both CSS and the list geometry read, alongside the system preference. `WearScaffold ambient` and `WearAmbientMode active` render an inert monochrome state and stop animations. `WearAmbientMode` emits minute-aligned `tick` events while active. Android dynamic colour and font delivery remain host responsibilities.                                                                                                                            |
| Host gestures             | `WearOneHandedGesture` receives `wear-gesture` custom events and emits `gesture`. The four `WearOneHandedGesture*Indicator` variants render temporary gesture hints followed by click content, a scroll indicator, or a page indicator. Props include `hint`, `duration`, and `label`, plus corresponding indicator data.                                                                        |
| Refresh                   | `WearPullToRefresh` takes boolean `v-model` for the refreshing state and emits `refresh`. Its top-center indicator follows a downward pull with 50% resistance, a 34dp adjusted threshold, and 68dp travel at the refresh anchor. The arrow grows after 40% progress. Complete asynchronous work and set the model to false to shrink/fade the indicator in place. A keyboard-accessible button is included.                                                                                                                                                     |

See the [integration guide](integration.md) for screen composition, picker bounds, and host wiring.

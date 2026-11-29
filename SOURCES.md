# Specification and implementation notes

The Vue and CSS implementation is original and licensed under Apache-2.0. The Kotlin implementations and samples below were read for behavior and design. The package contains original implementation and fixture artwork and uses system fonts. The only runtime peer is Vue, distributed separately under its MIT license. The local BakaSU Wear Manager checkout at `02d36177` and the reviewed native four-page mock served as visual references.

| Wear guidance and AndroidX reference                                                                                                                                                                                                                                                                                                                                       | Implementation and limit                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Official Wear Compose skill](https://developer.android.com/agents/skills/wear/wear-compose-m3/skill), [Wear M3E design language](https://developer.android.com/design/ui/wear/guides/get-started/design-language) and AndroidX Wear Material3 1.7.2 tokens (`tokens/ColorTokens.kt`, `tokens/TypeScaleTokens.kt`, `tokens/ShapeTokens.kt`, `tokens/MotionTokens.kt`), transcribed into `src/tokens.ts`                                                                                                                | Semantic colors, distinct warning and primary emphasis, rounded tonal surfaces, separate title, label and detail sizes. The host may supply its palette. Android dynamic colors and fonts require delivery by the host.                                                                                                                                                                         |
| [Wear app quality and 48dp targets](https://developer.android.com/develop/adaptive-apps/quality-guidelines/wear-app-quality), [screen sizes](https://developer.android.com/training/wearables/compose/screen-size), [adaptive layouts](https://developer.android.com/design/ui/wear/guides/foundations/adaptive-design) and the AndroidX `ScreenScaffold` padding guidance | Round frame uses a square bounded by both container axes. The list reserves percentage-based top, side and bottom space and scrolls at large font sizes. Built-in actionable surfaces provide a minimum target of 48dp at rest, converted by the externally supplied scale. Content entering or leaving the circular clip may be partly visible; move the action to the central band to use it. |
| [Wear paging](https://developer.android.com/training/wearables/compose/pagination), AndroidX `HorizontalPagerScaffold`, `AnimatedPage`, `HorizontalPageIndicator` and local BakaSU `WearHorizontalPageIndicator`                                                                                                                                                           | A passive dot arc moves along a circular track, while sibling DOM pages retain their state. Touch recognizes axis intent and guards starts near host edges; keyboard handles RTL. The CSS easing and fling threshold approximate native motion. Android gesture arbitration and hardware back are host responsibilities.                                                                        |
| [Wear lists](https://developer.android.com/training/wearables/compose/lists), AndroidX `TransformingLazyColumn`, `ResponsiveTransformationSpec` and `SurfaceTransformation`                                                                                                                                                                                                | A native DOM scroller drives symmetric edge scaling and circle-chord narrowing in a single animation-frame pass. The list retains laid-out row heights rather than virtualizing or remeasuring transformed AndroidX items. Native scroll physics, rotary detents and snap behavior remain under the browser or host. The pager reserves wheel input for the scroller and host.                  |
| [Wear Compose codelab](https://developer.android.com/codelabs/compose-for-wear-os), AndroidX `AppScaffold` and `TimeText`                                                                                                                                                                                                                                                  | A localized minute-updated SVG clock occupies a fixed overlay, with semantic HTML time and a separate body heading. The typography is based on Wear roles. The app does not receive Android ambient-mode, system accessibility-font, or watch-shell clock callbacks automatically.                                                                                                              |

## Browser and host boundary

The build targets Chromium/WebView 120 as an engineering floor for ESM, container units, `:has()`, `:dir()` and inert panels and the other APIs used. The build target is verified in Chrome for Testing 120.0.6099.109. Browser regression also runs on recent Chromium. Separately, the production consumer ran in the isolated API 37 Wear WebView 145.0.7632.218. There is no dependency on CSS scroll timelines, the Permissions API, remote fonts, or external services.

BakaSU uses a native zoom factor of 0.6, 0.8 or 1 and sizes the WebView around that transform. The browser suite models the resulting logical viewport and external zoom. The separate Android harness displays the compiled Vue consumer in a clipped WebView. Browser automation covers native vertical wheel scrolling and the accessibility tree. The AVD virtual rotary event left the list and page indicator unchanged in this preview shell. Actual BakaSU shell gestures, zoom controls, hardware rotary input, TalkBack, and WebView 120 on Android need host or device checks.

## Expanded Wear component implementation

The component catalog was implemented against the Google Maven source artifacts
for `androidx.wear.compose:compose-material3:1.7.2`, `compose-foundation:1.7.2`,
and `compose-navigation3:1.7.2`, with the sibling Material 2.5 and material-core
sources used to cross-check selection controls and migration mappings. Components
use original Vue, HTML, CSS and SVG implementations.

The baseline includes all Material 3 visual component families, their named button,
selection, card, progress and dialog variants, and the associated paging and
scroll scaffolds. Reusable content functions map to exported dialog-content
components. Kotlin state/default objects map to Vue models, props, scoped slots,
composables and semantic CSS properties. DurationPicker and PullToRefresh use the
additional 1.8.0-alpha04 source as a reference.

| Source family                                                                                                                                         | Web implementation and scope                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button.kt`, `IconButton.kt`, `TextButton.kt`, `ButtonGroup.kt`, `EdgeButton.kt`                                                                      | Row, compact, circular and edge variants with shared targets, roles, disabled states and press shape transitions. Edge actions have a compact visual state during scrolling and expand at the end.                   |
| `SwitchButton.kt`, `CheckboxButton.kt`, `RadioButton.kt`                                                                                              | Full-width and split rows, input semantics, three-line primary labels, two-line secondary labels, state colors and independent split events. Switch artwork uses a 32 by 22 dp track inside a 48 dp input target.    |
| `Slider.kt`, `Stepper.kt`, `Picker.kt`, `PickerGroup.kt`, `DatePicker.kt`, `TimePicker.kt`                                                            | Wear plus/minus controls, segmented progress, keyboard and host rotary handling, snapping wheel lists, date rollover and 12/24-hour values. `WearPickerScreen` composes the wheels with title and edge confirmation. |
| `Dialog.kt`, `AlertDialog.kt`, `ConfirmationDialog.kt`, `OpenOnPhoneDialog.kt`                                                                        | Native browser modal lifecycle, round frame clipping, focus restoration, content/action slots and success/failure/phone artwork. Actual phone handoff belongs to the application.                                    |
| `CircularProgressIndicator.kt`, `LinearProgressIndicator.kt`, `ArcProgressIndicator.kt`, `SegmentedCircularProgressIndicator.kt`, `LevelIndicator.kt` | Each family keeps its own drawing contract in `src/arcs.ts`: cap gaps computed as `2·asin((stroke+gap)/(D−stroke))` with `gap = stroke/3`, separate track and active pieces with sub-gap segments degrading to a shrinking dot and a merged gap at completion, per-segment round caps instead of a dash mask, a 12/8 dp linear bar with its endpoint dot and 4 dp fade, and a 72° level arc on the start side growing from the bottom with a screen-derived radius. Indeterminate rotation follows the native 5000 ms keyframe structure. A linear or level indicator with no value is a Web extension, not a native API.                                                                                                                       |
| `TransformingLazyColumn.kt`, `ResponsiveTransformationSpec.kt`                                                                                        | Edge transformation uses the native transition areas with a gentler Web default scale of 0.9; the native reference values are 0.7 at 192dp and 0.6 at 240dp. Container and content alpha reach 0.5 at the edge, with one reduced-motion state shared by CSS and geometry plus a measured virtual list with stable keys and overscan. Rows now participate in layout at their transformed height, retain a visible anchor and use scaled virtual spacers. Interactive surface rows reserve a 48dp minimum hit region as a Web adaptation.                                            |
| [Wear Material 3 `ScrollIndicator`](https://developer.android.com/reference/kotlin/androidx/wear/compose/material3/ScrollIndicator.composable), AndroidX 1.7.2 `ScrollIndicator.kt` | A short, edge-aligned arc with separate track segments and a 3 dp gap around the thumb. Thumb size uses the browser's viewport-to-content ratio, bounded to 30–70%. CSS LCH approximates the native theme tones. |
| `PagerScaffold.kt`, `PageIndicator.kt`, foundation `Pager.kt`                                                                                         | Horizontal and vertical touch paging with continuous 1-to-0.55 scale, direction-dependent pivots and scrim up to 0.5; state-preserving panels, inert inactive pages, keyboard navigation and arc indicators. Web easing approximates the native spring timing. Wheel input continues to belong to scrolling controls.                                  |
| `SwipeToReveal.kt`, `SwipeToDismissBox.kt`, `SwipeDismissableSceneStrategy.kt`                                                                        | Touch reveal/dismiss, accessible action alternatives, undo state and a Vue navigation stack. Navigation uses the slide/scale/fade endpoints in Navigation3 `PredictiveBackScene.kt`; dismissal completes or cancels from the current drag position. Application navigation can synchronize its route stack with `v-model`.                                                  |
| `CurvedLayout.kt`, `CurvedText.kt`, `TimeText.kt`                                                                                                     | Arc text paths and angular/radial positioning for ordinary children. Native font warping and dynamic font registry behavior are approximated with SVG text and CSS transitions.                                      |
| `LocalAmbientModeManager.kt`, `OneHandedGesture*Indicator.kt`, `rotaryScrollable`                                                                     | Host-driven ambient state, minute ticks, gesture indicators and custom-event input integration. Native lifecycle and hardware discovery require an embedding host.                                                   |

Google Material Web 2.5.0 and other general MD3 libraries were reviewed in a
separate temporary harness. This package keeps Vue as its only runtime peer and
implements Wear-specific geometry and interactions directly.

The number of exported names is not evidence of implemented behavior: the 98
public entry points are call sites, several of them aliases of one component,
and only the per-family contracts above describe what is actually drawn.
`docs/remediation.md` records, item by item against the audit, which contracts
are now met and measured, which remain approximations, and which are open. The
component family coverage describes browser behavior, with actual-device motion
fidelity, haptics, system accessibility and power behavior requiring Wear OS
testing. No native golden comparison or device run has been performed.

`src/edge.ts` adapts `ShapeHelper` and `EdgeButtonShape` from the Apache-2.0
AndroidX Wear Compose Material 3 1.7.2 `EdgeButton.kt`: the tangent-connected
outline, content window, four size tiers and height-dependent fades.
`src/geometry.ts` implements the transition areas and easing from
`lazy/ResponsiveTransformationSpec.kt`; DOM placement preserves a visible anchor.

`src/press.ts` follows `Ripple.kt` pressed alpha (0.10) and the bounded press
indications used by `Button.kt`, `Card.kt` and split selection controls. Picker
columns use `Picker.kt`'s 0.45 edge scale and 0.33 gradient with active-column
colors from the Date/Time tokens. Dialog shape dimensions and color roles come
from `AlertDialog.kt`, `ConfirmationDialog.kt` and `OpenOnPhoneDialog.kt` in 1.7.2.
Alert action SVG paths are adapted from the same release's Apache-2.0
`internal/Icons.kt` (`Check` and `Close`). The Web pair layout follows the supplied
visual reference: one centered message/action group, 16dp action spacing, and a
128dp width cap for titles with an icon, rather than the native fixed-footer variant.
`WearSwipeToReveal.vue` uses 64/130dp anchors and the source's action/icon fade
fractions; it retains a Web actions/close button and localized swipe direction.
`WearPullToRefresh.vue` adapts the distance, tension, arrow and settle equations
from the Apache-2.0 `PullToRefresh.kt` in 1.8.0-alpha04 (34dp threshold, 0.5 drag
multiplier, 68dp indicator travel). Confirmation icon final-frame paths are adapted from the Apache-2.0 1.7.2 AAR
resources `wear_m3c_check_animation.xml`, `wear_m3c_failure_animation.xml` and
`wear_m3c_open_on_phone_animation.xml`. Path morph timing and spring curves
remain approximated by SVG, CSS and browser animation.

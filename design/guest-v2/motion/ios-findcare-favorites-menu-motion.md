# UTSW MyCare – Find Care, Favorites and Menu Motion · iOS

Engineering handoff for every animation in three areas of the app:

- **Find Care:** the Find Care tab, typing suggestions, results loading, the results list, filters and sort, removing a filter, and the clinician profile.
- **Favorites:** the heart, the tab badge, the Clinicians / Locations switch, removing a saved item, and Undo.
- **Menu:** the hamburger menu, its contents, the 3D companion switch and the Appearance control.

Every duration, delay, curve and distance is the value the current prototype runs (`design/guest-v2/guest-flow.html`). Units are **points**; CSS px map 1:1 at a 390-wide iPhone.

Target: SwiftUI, iOS 16+ (iOS 17 APIs noted where they help). Companion docs, which use the same tokens:

- `ios-splash-onboarding-motion.md`
- `ios-home-motion.md`: screen changes, the tab bar, sheets, toasts, press feedback and the scroll-linked module motion are defined there and referenced here as **Home §n**.

---

## 1. Tokens

```swift
extension Animation {
    static func settle(_ ms: Double) -> Animation   { .timingCurve(0.32, 0.72, 0, 1, duration: ms / 1000) } // anything that travels
    static func out(_ ms: Double) -> Animation      { .timingCurve(0.2, 0, 0, 1, duration: ms / 1000) }     // small reveals
    static func standard(_ ms: Double) -> Animation { .timingCurve(0.4, 0, 0.2, 1, duration: ms / 1000) }   // color, expand/collapse
    static func exitIn(_ ms: Double) -> Animation   { .timingCurve(0.42, 0, 1, 1, duration: ms / 1000) }    // things leaving
}
func easeOutQuart(_ t: Double) -> Double { 1 - pow(1 - t, 4) }   // count-up numbers
enum Dur { static let fast = 150.0, base = 200.0, slow = 300.0 }
```

**Travel rule:** nothing overshoots or bounces (no springs with bounce). Movement uses `settle`; fades use `standard`, `out` or `exitIn`.

**Reduce Motion** (`@Environment(\.accessibilityReduceMotion)`):
- No entrances, staggers, list glides, count-ups, rolling numbers or heart fill. Content appears in place and numbers change instantly.
- No scroll-linked transforms on the profile.
- The menu and sheets appear without scaling.
- Color and state changes still happen, but instantly.

---

## 2. Find Care tab

### 2.1 Arriving on the tab

This uses the standard tab switch (Home §2): the outgoing screen fades out over **200 ms**, and the new one fades in with scale **0.94→1** over **420 ms** `settle`.

Then the on-screen blocks rise in:

| Element | From → To | Duration | Delay | Curve |
|---|---|---|---|---|
| Blue header (search field, location button) | opacity 0→1, offset y +32→0 | 720 | 120 | `settle` |
| Each section on screen: **Recent searches**, **Browse by specialty** | same | 720 | **120 + n × 55** (n = order on screen, capped at 7) | `settle` |

The base delay is 120 ms after a tab switch and 200 ms after a push. Sections below the fold use the scroll-linked rise from Home §5.1–5.2.

### 2.2 Typing (suggestions)

| Moment | Motion |
|---|---|
| First character (idle → suggestions) and clearing the field (suggestions → idle) | The new content rises in: section labels, the notice, the suggestion card and chips each go opacity 0→1, offset y +12→0, **440 ms** `settle`, delay **i × 32 ms** (first 10, starting at 0). |
| Each further keystroke | The list updates in place with **no** animation (`.transaction { $0.animation = nil }`). Matched letters are highlighted instantly. |
| Clear (×) button | Appears or disappears instantly with the text. Press scale 0.94 (§8). |
| Rows (a specialty, a suggestion, All doctors) | Pressed background `tint`, **150 ms** `standard`; no scale. |

### 2.3 Location button and location sheet

The location button opens the location sheet (Home §8: dimming 400 ms; sheet fade 240 ms + scale 0.94→1 over 420 ms; the screen behind steps back over 500 ms).

While "Use my location" is working, the button shows a **sonar**: two 2 pt cyan rings scale **1→1.5** while fading 0.8→0, **1.6 s** `out`, repeating forever (the second ring is offset by half a cycle).

---

## 3. Results

### 3.1 Opening results (run a search, tap a specialty)

1. **Push** to Results (Home §2).
2. **Loading:** three skeleton cards plus a summary bar. Each skeleton has a **shimmer**: a white 70% highlight band sweeps left to right, offset x −100% → 100% of the width, **1 s** `standard`, repeating. Use `.redacted(reason: .placeholder)` plus a gradient mask. The prototype loads for **700 ms**, or 2.6 s with "slow network".
3. **Results in:**
   - The skeletons are replaced in place, with no cross-fade.
   - The cards on screen rise in: opacity 0→1, offset y +32→0, **720 ms** `settle`, delay **n × 55 ms** (n capped at 7, base 0).
   - Cards below the fold use the scroll-linked rise (Home §5.1).
4. **Count-up:** the number in "**N** doctors" runs from 0 to N over **600 ms** with ease-out-quart, but only when N ≥ 2. Drive it with a `TimelineView`, or use iOS 17's `.contentTransition(.numericText(value:))` with `.animation(.out(600))` for a close match.

### 3.2 Toolbar and filter chips

| Element | Motion |
|---|---|
| Filters / Sort / Location buttons | Press scale 0.98 (§8). They open sheets (Home §8). |
| Filters count badge | Appears or updates instantly. |
| Active filter chip (×) | Removing one re-sorts the list with a **list glide** (§3.4), and the count rolls (§3.5). Focus moves to the next chip, or to Filters. |

### 3.3 Filters sheet

| Part | Motion |
|---|---|
| Open / close | Large detent sheet, Home §8. |
| Options (chips, toggles, radio) | Selection fill and color change **150 ms** `standard`. Toggle: the system `Toggle` with the tint set to `ctl` (it matches: the thumb slides about 200 ms). |
| Footer button "Show **N** doctors" | **Rolling number** (§3.5) each time an option changes the match count. |
| Show N doctors | Sheet closes (460 ms), then the results reload: skeleton → results (§3.1), without a push. |
| Clear all | Options reset instantly; the footer number rolls. |

### 3.4 Sort (list glide)

Picking a sort closes the sheet and then reorders the list:

| Card | Motion |
|---|---|
| Already on screen, moved | Slides from its old position to its new one, **560 ms** `settle`. A `ForEach` with stable ids inside `withAnimation(.settle(560))` gives exactly this. |
| Newly shown | opacity 0→1, scale **0.96→1**, **420 ms** `settle`, delay **140 ms**: `.transition(.scale(scale: 0.96).combined(with: .opacity).animation(.settle(420).delay(0.14)))`. |
| Count | Rolls if it changed (§3.5). |
| Toast | "Sorted by …" (Home §12). |

### 3.5 Rolling number

This is used for the results count after a filter or sort change, the filters footer count, and the Favorites tab badge.

The old value slides out while the new one slides in, with the text clipped to its line:
- **Value goes up:** the new number comes from below and the old one leaves upward.
- **Value goes down:** the reverse.
- Both use offset ±100% of the line height plus opacity, **440 ms** `settle`.

```swift
Text("\(count)")
    .contentTransition(.numericText(value: Double(count)))   // iOS 17: rolls per digit, direction from the value change
    .animation(.settle(440), value: count)
```

On iOS 16, stack the old and new `Text` in a clipped `ZStack` and animate their offsets ±lineHeight.

### 3.6 Doctor cards

| Interaction | Motion |
|---|---|
| Tap card | Push to the profile (Home §2). |
| Heart | §5.1. |

---

## 4. Clinician profile

| Moment | Motion |
|---|---|
| Push in | Home §2. Then the identity block (name, specialty, tags) and the action buttons rise: opacity 0→1, offset y +12→0, **440 ms** `settle`, delay **220 + i × 50 ms** (first 12). |
| Sections below | On-screen sections rise like Results (720 ms, +32 pt, 55 ms stagger, base 200); sections below the fold use the scroll-linked rise (Home §5.1). |

**Scrolling (linked to position, `y` = scroll offset clamped to 0…200 pt):**

| Element | Value |
|---|---|
| Identity block | offset y = **0.3 × y** (light parallax); opacity = **1 − y / 160** |
| Avatar | scale = **1 − (y / 200) × 0.22** (down to 0.78), anchor `.leading` |
| Navigation bar title | When the identity block has scrolled under the bar, the screen title ("Profile") moves up and out (offset 0→−16, opacity 1→0) while the **doctor's name** comes up from below (+16→0, opacity 0→1). Opacity **260 ms** `standard`, movement **360 ms** `settle`. Reverses when scrolling back. |

Read the scroll offset with `onScrollGeometryChange` (iOS 18), a `GeometryReader` preference (iOS 16), or `scrollTransition` for the identity block (iOS 17).

| Control | Motion |
|---|---|
| "Read more" (biography) | The height animates from 4 lines to the full text, **440 ms** `settle` (toggle `lineLimit(4)` ↔ `nil` inside `withAnimation`); same to collapse. |
| Save (heart) in the profile header | Same as §5.1. |
| Related doctors row (cards) | Press scale 0.97 (§8); tap pushes another profile. |

---

## 5. Favorites

### 5.1 Heart (save / unsave): everywhere a heart appears

| State change | Motion |
|---|---|
| **Save** | The filled heart **grows out from the middle** of the outline: a circular mask from radius 0% to 75%, centered at (50%, 58%), **460 ms** `settle`. At the same time the icon **pops**: scale **0.82→1**, **300 ms** `out`. |
| **Unsave** | The fill is removed instantly (outline only). No pop. |
| Toast | "Dr … saved to Favorites" or "… removed from Favorites", with **Undo** (5 s, hairline timer, Home §12). |
| Haptic (recommended; the web prototype has none) | `.sensoryFeedback(.success, trigger: saved)` on save (iOS 17), or `UINotificationFeedbackGenerator().notificationOccurred(.success)`. |

```swift
ZStack {
    Image(systemName: "heart")
    Image(systemName: "heart.fill")
        .mask(Circle().scale(saved ? 1.5 : 0.001).offset(y: size * 0.08))   // grows from the middle
}
.scaleEffect(pop ? 1 : 0.82)
.animation(saved ? .settle(460) : nil, value: saved)
```

Use the Material Symbols Rounded "favorite" glyphs from the design, not SF Symbols, so the shape matches.

### 5.2 Tab badge (Favorites count)

| Change | Motion |
|---|---|
| First item saved (badge appears) | scale **0.82→1**, **320 ms** `settle`. |
| Count changes | Rolling number (§3.5): up when saving, down when removing. |
| Last item removed | The badge disappears instantly. |

### 5.3 Favorites screen

| Moment | Motion |
|---|---|
| Arrive on the tab | Tab switch (Home §2), then the on-screen blocks rise (720 ms, +32 pt, 55 ms stagger, base 120). |
| **Clinicians / Locations** segmented control | The selected segment's fill and text color change **150 ms** `standard`, with no sliding pill; this is a custom control, not `Picker(.segmented)`. The list below re-renders, and its on-screen items rise in (720 ms, +32 pt, 55 ms stagger, base 0). Segment counts update instantly. |
| Empty state (no saved clinicians / locations) | Rises like any block. The button inside uses press scale 0.98. |

### 5.4 Removing an item on the Favorites screen

Tapping the filled heart on a saved clinician card or location row runs two phases:

1. **Zoom out:** opacity 1→0, scale **1→0.94**, **240 ms** `exitIn`.
2. **Collapse:** the height goes from full to 0 and the top spacing from 0 to −12 pt, **320 ms** `settle`. The items below glide up as the space closes.

The list then settles, the "N saved" summary updates, and the tab badge rolls down. **Undo** puts the item back; it rises in with the list.

```swift
.transition(.asymmetric(insertion: .opacity,
                        removal: .scale(scale: 0.94).combined(with: .opacity).animation(.exitIn(240))))
// then the remaining rows move up with withAnimation(.settle(320).delay(0.24))
```

---

## 6. Menu (hamburger, top-right)

### 6.1 Open and close

| Part | Motion |
|---|---|
| Dimming | opacity 0→1, **400 ms** `standard`. Tap it to close. |
| Panel (trailing edge; 86% wide, max 336 pt; leading corners 24 pt; shadow x −8, blur 32, 24%) | opacity 0→1 **240 ms** ease-out + scale **0.94→1**, **420 ms** `settle`, anchor center. **No slide**: it zooms in place at the trailing edge. |
| Contents | Section labels, cards, the social row and the footnote rise: opacity 0→1, offset y +12→0, **440 ms** `settle`, delay **140 + i × 40 ms** (first 10). The list always opens scrolled to the top. |
| Close (×, dimming, swipe toward the trailing edge) | Reverse: opacity 240 ms, scale back to 0.94 over 420 ms. The layer is removed after **460 ms**, and VoiceOver focus returns to the menu button. |

```swift
if menuOpen {
    MenuPanel()
        .transition(.asymmetric(
            insertion: .scale(scale: 0.94).animation(.settle(420)).combined(with: .opacity.animation(.easeOut(duration: 0.24))),
            removal:   .scale(scale: 0.94).animation(.settle(420)).combined(with: .opacity.animation(.easeOut(duration: 0.24)))))
}
```

### 6.2 Choosing a row

| Row type | Motion |
|---|---|
| Opens a screen (Inbox, Locations, Wayfinding, MedBlog, profile, Sign in) | The menu starts closing (460 ms); at the same time the app pushes the screen (Home §2) or switches tab (Favorites). |
| Opens a website or another app (external icon) | The menu closes; a toast confirms (Home §12). |
| Rows | Pressed background `tint`, **150 ms**. Social buttons use press scale 0.97 (§8). |

### 6.3 Controls inside the menu

| Control | Motion |
|---|---|
| **3D companion** toggle | System `Toggle`, tint `ctl`. **On** while at a facility: the menu closes, and the 3D companion opens over Home 480 ms later (full screen: opacity 0→1 over 240 ms ease-out + scale 0.98→1 over 420 ms `settle`; it closes the same way in 320 ms). **On** elsewhere: toast "It opens when you arrive…". **Off:** toast "3D companion is off". |
| **Appearance** (Light / Dark / System) | Segment fill **150 ms** `standard`. The theme change itself is instant (set `preferredColorScheme`), with no cross-fade, and the 3D map re-colors on its next frame. |
| Inbox "N new" pill | Static. |

---

## 7. Toasts on these screens

All toasts follow Home §12: in (opacity 240 ms, rise 16 pt over 420 ms), stay 2.6 s, or 5 s with Undo plus a shrinking hairline timer. They sit 16 pt above the tab bar.

---

## 8. Press feedback (these screens)

| Control | Pressed scale | Press | Release |
|---|---|---|---|
| Cards with `press` (related doctors, social buttons) | **0.97** | 120 ms | 320 ms `settle` |
| Buttons (Show N doctors, Find a doctor, Filters, Sort) | **0.98** | 150 ms `standard` | 150 ms |
| Icon buttons (heart, clear ×, menu ×, menu button) | **0.94** | 150 ms | 150 ms |
| List rows | background `tint`, 150 ms | – | – |

Use the `PressScale` button style from Home §13.

---

## 9. Accessibility

- Everything respects Reduce Motion (§1).
- **Count changes are announced** (`AccessibilityNotification.Announcement`), for example "12 doctors found", "8 doctors match" in Filters, and "Filter removed. 9 doctors."
- The heart button exposes its state (`.accessibilityAddTraits(.isSelected)` when saved, plus a "Save" / "Remove from saved" label). Save and remove are announced by the toast, and Undo stays reachable for 5 s.
- Removing a favorite: move VoiceOver focus to the next item, or to the segmented control (recommended; the prototype re-renders the list).
- The menu is modal (`.accessibilityAddTraits(.isModal)`) and returns focus to the menu button on close.
- At rest, nothing stays hidden or offset (the profile identity block is fully visible at scroll 0).

## 10. Acceptance checklist

- [ ] Find Care: the header and sections rise in on arrival; suggestions stagger only when switching between idle and typing.
- [ ] Results: shimmer skeletons, then cards rise with a 55 ms stagger; the count runs up over 600 ms.
- [ ] Sort and filter removal glide cards to their new places (560 ms); new cards fade and scale in from 0.96.
- [ ] The results count, the filters footer and the Favorites badge roll their numbers (440 ms).
- [ ] Profile: the identity block rises in on push, gets parallax and fades on scroll; the avatar shrinks to 0.78; the navigation title swaps to the doctor's name.
- [ ] Heart: the fill grows from the center (460 ms) with a 0.82→1 pop; unsave is instant; the toast has Undo.
- [ ] Favorites: removing zooms out (240 ms), then the gap collapses (320 ms); the badge rolls down.
- [ ] Menu: the dimming fades over 400 ms, the panel zooms in from 0.94 (420 ms), and the contents stagger; it closes in 460 ms.
- [ ] The 3D companion toggle opens the companion when at a facility; the Appearance change is instant.
- [ ] Reduce Motion: everything appears in place.
- [ ] Smooth at 120 Hz on ProMotion devices.

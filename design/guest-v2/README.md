# UTSW MyCare – guest flow v2 (Home and Find care)

Interactive prototype of the **guest** experience only: guest Home, the global search, and the Find care clinician flow (search → results → filters and sort → clinician profile → save and share → Favorites with clinicians and locations), contextual wayfinding,, including loading, empty, service-error, offline, and location-denied states.

- `guest-flow.html` – the built prototype (publish this file).
- `guest-flow.src.html` – markup and styles. `guest-flow.src.js` – behavior and fictional sample data.
- `build.py` – `python3 build.py` inlines the script, the logo SVGs from `../../mycare-logo/` (unchanged), and the Material Symbols Rounded icons listed in `../icons/manifest.json`.

Tokens, iconography, and logo rules are shared with the home screen prototype; see `../TOKENS.md` and `../icons/README.md`. The right-hand panels of the prototype list the new rules for this flow (filters, plain-language search, location fallback, favorites, share, missing profile data) and map each Find care and Home requirement to a state you can jump to.

All clinicians, locations, phone numbers (555 numbers), and links (`mycare.example`) are fictional. Favorites (clinicians and locations) and recent searches are stored in the browser's local storage, standing in for on-device storage.

## Signed-in mode (MyChart)

The same prototype has a signed-in mode next to the unchanged guest flow. Switch it with **Prototype controls › Account** or the jumps **Sign in (signed-in flow)**, **Signed-in home**, **Signed in at the facility**, **Appointment details**, **Profile** and **MyChart tab (signed in)**. Every guest jump starts as a guest.

- **Sign in:** the existing MyChart sign-in → “Signing in” → simulated iOS prompt “Use Face ID to sign in?” → signed in. Sign out from Profile (with a confirm prompt) returns to the guest app.
- **Demo accounts** (password `mycare2026`; the prototype accepts any password):
  - `alex.rivera` – signed-in Home (next visit, For you).
  - `alex.facility` – signed in **at the hospital** for today’s visit: the 3D map, where to go now, and what’s next in the building.
  - Any other filled-in username signs in like `alex.rivera`.
- **Home:** greeting (“Good afternoon, Alex”), the Find Care search, **Your next visit** (from MyChart: time, clinician, place, eCheck-in status, Get directions, Visit details), **For you** (personalized from the record: A1C due, flu shot due, a new result), Quick links with MyChart counts (2 new messages, 1 new result, $45.00 due) that open MyChart directly. The MyChart sign-in card is hidden.
- **At the facility of today’s visit:** the 3D map first, then **You’re here for your 2:30 p.m. visit** (checked in online → Elevator B to Floor 2 → Suite 200, Start 3D directions), **After your visit** in the same building (lab for the ordered A1C, pharmacy for the flu shot, back to the garage), then guest nearby lists.
- **Appointment details:** date and time, check-in status, clinician, where (or video visit), before-your-visit prep, add to calendar, reschedule and cancel in MyChart.
- **Profile:** basic details (date of birth, phone, email, address, language), care team, preferred pharmacy, insurance, emergency contact, Edit in MyChart, Sign out.
- **MyChart tab:** after sign-in, MyChart shows its own third-party (Epic) screens, which this app cannot redesign. The tab is a hand-off only: “Continue in MyChart” with **Open MyChart**, plus the Profile row.

The patient (Alex Rivera) and appointments are sample data standing in for MyChart.

## MedBlog article page

Every MedBlog story (Home row, the MedBlog list, related stories) opens an article page in the app: topic art, category, title, date and read time, a short summary, key points, and a full-width **Read full article** button that opens the full article on the MedBlog website. Related stories follow. Summaries are sample text.

## 3D companion (at a facility)

When location puts you at a UTSW facility, a full-screen **3D companion** opens over Home, for guests and signed-in patients:

- A 3D person stands where you are (in place of the blue dot) and walks the route; the camera follows behind and turns with you, and nearby places (café, elevators, chapel, information desk, rooms) stay labeled around you.
- **Step-by-step guide** (top left). Signed in: ✓ Confirm appointment, ✓ Fill out forms, **Navigate to Suite 200**, Rate your doctor, with a live “About N ft to Elevator B” line. Guest: ✓ You’ve arrived, **Head down the main hall**, Pick where you’re going.
- **Bottom card:** signed in, your doctor today (rating, suite and floor); guest, the information desk.
- **Tap a place** (a pin on the map or a chip in the **Nearby** row above the bottom card): the person turns and walks there along a drawn route, the guide's current step becomes “Walk to …” with a live distance, and the bottom card shows the place (floor, hours) with **Details** (opens the place page, or 3D directions for places without one). Tap the chip again to go back.
- **Arrow button:** starts full 3D directions to the picked place, or else to the visit (signed in) or Wayfinding (guest).
- **× closes it and turns it off.** Turn it back on with **Menu › 3D companion**; at a facility it opens right away. Back (Android) or Escape closes it without turning it off.

Demo: the jumps **3D companion (guest)** and **3D companion (signed in)**, or sign in as `alex.facility` (also in the Android test build). The other facility jumps show Home itself, without the companion.

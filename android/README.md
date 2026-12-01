# UTSW MyCare – Android test build

A test APK of the design prototype (`design/guest-v2/guest-flow.html`): the prototype runs full screen in an Android WebView, guest and signed-in flows included. It is a prototype for review, not the production app.

- **App:** “MyCare Test”, package `edu.utsw.mycare.prototype`, version `0.1.0-test`, Android 8.0+ (API 26), target API 35.
- **Inside the APK:** the prototype (`assets/www/index.html`) and three.js r128 for the 3D map (MIT, license included). Only the Inter font loads over the network; without it the system font is used.
- **App mode:** only the phone screen is shown; the real Android status bar replaces the prototype’s simulated one; the review panel and notes are hidden. The prototype file itself is not changed.
- **Back button:** closes a pop-up first (system prompt, menu, sheet, search), then goes back a screen, then returns to the Home tab; on Home it leaves the app.

## Build

Needs JDK 17+, Gradle 8.9+ and the Android SDK (platform 35, build tools 35).

```bash
python3 android/tools/prepare_assets.py         # copies the prototype into app/src/main/assets/www
node android/tools/make_icons.js                # launcher icons from mycare-logo/app-icon.svg (already committed)
cd android && gradle assembleRelease            # → app/build/outputs/apk/release/app-release.apk
```

Set `sdk.dir` in `android/local.properties` (or `ANDROID_HOME`).

## Signing

The release build is signed with the key named in `android/keystore.properties`:

```properties
storeFile=keystore/utsw-mycare-test.jks
storePassword=…
keyAlias=mycare-test
keyPassword=…
```

The test keystore and its passwords are **not in git** (`keystore/`, `keystore.properties` and `*.jks` are ignored); they are shared separately with the people who build the app. Without `keystore.properties` the release build falls back to the Android debug key.

Use this key for test builds only. A store release needs its own upload key, kept by UTSW (Play App Signing).

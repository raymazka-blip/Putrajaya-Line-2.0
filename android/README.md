# Putrajaya Line — Native Android App (Android Studio)

This folder (`android/`) is a complete, standalone single-module native Android project using **Kotlin, Jetpack Compose, Material 3, MVVM, Room, WorkManager, Android Keystore (ECDSA + HMAC-SHA256), Host Card Emulation (AID `F0010203040506`), IsoDep, CameraX + ML Kit QR scanning, and ZXing QR generation**.

## Run in Android Studio on a Virtual Device (AVD)

1. Export/download this project folder to your computer.
2. Open **Android Studio** (Jellyfish, Ladybug, or newer) → **Open** → select the `android/` directory.
3. Wait for Gradle Sync to finish (it uses AGP `8.7.3`, Kotlin `2.0.21`, compileSdk `35`, minSdk `26`).
4. Open **Device Manager** → start an Android Virtual Device (e.g., Pixel 8, API 34 or 35).
5. Click **Run (`▶`)** on the `app` configuration.

## Run Unit Tests

In Android Studio, right-click `app/src/test/java/com/putrajayaline/transit/TransitRulesTest.kt` → **Run 'TransitRulesTest'**.

## Staff Access

Go to **Account → Settings → Staff access** and enter the default PIN **`2026`** (can be changed inside Staff Mode).

- Devices/emulators without NFC or camera hardware run cleanly with built-in fallbacks.
- All money, coins, notes, and payment tokens are simulated.

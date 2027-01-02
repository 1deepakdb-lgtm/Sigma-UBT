# ExamJK — Google Play Store Release & Listing Guide

## 1. Release Build Files (Version 1.2.4 / versionCode 7)
- **Google Play Store Bundle (`.aab`):** `android/app/build/outputs/bundle/release/app-release.aab`
- **Direct Mobile Install (`.apk`):** `android/app/build/outputs/apk/release/app-release.apk` (also copied to `public/ExamJK.apk` and `public/downloads/ExamJK.apk`)
- **Application ID (Package Name):** `com.examjk.app`
- **Target URL:** `https://examjk.com` (100% identical to the live running Sigma UBT / ExamJK web app — same links, audio, PDFs, Google Sign-In, Voice Studio, Admin & Student portals)
- **Keystore:** `android/app/examjk-release.jks` (configured in `android/keystore.properties`)

## 2. Privacy Policy
- **Live URL:** `https://examjk.com/privacy-policy`
- **Source File:** `src/app/privacy-policy/page.jsx`

## 3. Store Graphics & Screenshots (in `playstore-assets/`)
- **App Icon (512×512):** `playstore-assets/playstore-icon-512x512.png`
- **Feature Graphic (1024×500):** `playstore-assets/feature-graphic-1024x500.png`
- **Phone Screenshots (1080×1920):**
  - `playstore-assets/phone-1-home-1080x1920.png`
  - `playstore-assets/phone-2-about-1080x1920.png`
- **Tablet Screenshots (1920×1080):**
  - `playstore-assets/tablet-1-home-1920x1080.png`
  - `playstore-assets/tablet-2-about-1920x1080.png`

## 4. Store Listing Text
- **App Name:** ExamJK — Exam Japanese and Korean
- **Short Description (≤80 chars):** Japanese & Korean CBT/UBT mock exams, EPS-TOPIK, JLPT/JFT books & voice studio.
- **Category:** Education
- **Full Description:**
  ExamJK (Exam Japanese and Korean) is a complete CBT & UBT examination and learning portal for EPS-TOPIK (Korean) and JLPT/JFT (Japanese) students and training institutes.

  Key Features:
  - Authentic UBT & CBT mock exams with real exam timing and instant scoring
  - Listening & pronunciation practice with AI Voice Studio
  - Interactive Japanese & Korean study books, PDFs, and smart dictionary
  - Offline caching support for study materials and faster loading
  - Student, Staff, and Institute Admin portals synchronized with examjk.com

## 5. Data Safety & Permissions Summary
- **Encrypted in transit:** Yes (HTTPS / TLS)
- **Data collected:** Name, phone/email, account credentials (hashed), exam attempts & scores
- **Data deletion:** Supported via contact (`+977-9868736491`, `+977-9806100148`) as stated in `https://examjk.com/privacy-policy`
- **Permissions used:**
  - `INTERNET`, `ACCESS_NETWORK_STATE`: Load examjk.com and sync exam data
  - `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`: Voice Studio & pronunciation practice
  - `CAMERA`: Document/profile upload when requested by user

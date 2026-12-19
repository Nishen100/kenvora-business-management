# Phase 1 Firebase Setup & Hosting Guide (Spark Plan — Ventora)

## 1. Architecture Summary (Phase 1)
- **Frontend**: React + TypeScript + Vite SPA built into `dist/`
- **Authentication**: Firebase Authentication (Email & Password)
- **Database**: Cloud Firestore (`(default)` database on `ventora-4bbd9`)
- **Hosting**: Firebase Hosting on the **Spark (free) plan** (`ventora-4bbd9.web.app`)
- **Excluded in Phase 1**: No Cloud Run, no Cloud Functions, no Paystack integration, no paid AI APIs, and no service-account secrets in frontend code.

## 2. Required Firebase Authentication Console Configuration
Ensure Email/Password authentication is enabled in the Firebase Console before registering users:
1. Open the [Firebase Console](https://console.firebase.google.com/) and select project **`ventora-4bbd9`** (Ventora).
2. Go to **Build -> Authentication -> Sign-in method**.
3. Click **Email/Password**, toggle **Enable** on, and click **Save** (leave "Email link (passwordless)" off unless desired).
4. Under **Authentication -> Settings -> Authorized domains**, confirm that `localhost`, your AI Studio preview domain, and your Firebase Hosting domains (`ventora-4bbd9.web.app` and `ventora-4bbd9.firebaseapp.com`) are listed.

## 3. Public Firebase Configuration
Public client configuration is read from `firebase-applet-config.json` (and can optionally be overridden with `VITE_FIREBASE_*` environment variables defined in `.env.example`). Never place service-account JSON files, private keys, or payment secrets in `src/` or `VITE_*` variables.

## 4. Build & Deploy to Firebase Hosting (Spark Free Plan)
Run these commands from the project root using Firebase CLI (`npm install -g firebase-tools`):

```bash
# 1. Authenticate with Firebase CLI
firebase login

# 2. Verify active project matches .firebaserc (ventora-4bbd9)
firebase use

# 3. Build the production SPA bundle
npm run build

# 4. Lint Firestore security rules
npx eslint firestore.rules

# 5. Deploy Hosting and Firestore rules on the Spark plan
firebase deploy --only hosting,firestore:rules
```

Note: Because `firebase.json` configures `"rewrites": [{ "source": "**", "destination": "/index.html" }]`, direct visits to `/login`, `/register`, `/forgot-password`, `/setup`, `/dashboard`, and all placeholder routes resolve cleanly in production.

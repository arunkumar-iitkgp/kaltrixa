# Pro purchases setup (Google Play + react-native-iap)

This app sells two Google Play products through `react-native-iap`:

- `monthly_pro_499` — monthly subscription at ₹499/month
- `lifetime_pro_1499` — one-time product at ₹1,499

The app verifies every purchase token with a Firebase Function before it grants
Pro or acknowledges the purchase. The existing topics stay available; the Pro
panel currently shows membership status and handles buying and restoring.

## 1. Dependencies and Android build

The repo is on Expo SDK 57 / React Native 0.86. `react-native-iap` 15 and newer
end Expo dev-client support, so this project pins the last Expo-compatible
release:

```bash
npm install react-native-iap@14.7.20 react-native-nitro-modules@0.35.10
npx expo install expo-build-properties
```

Already configured in `app.json`:

- `react-native-iap` config plugin (adds `com.android.vending.BILLING`)
- explicit `android.permissions: ["com.android.vending.BILLING"]`
- `expo-build-properties` with `android.kotlinVersion: "2.2.0"`

The plugin adds `io.github.hyochan.openiap:openiap-google:1.3.28`, which pulls
Google Play Billing Library **8.3.0**. The project targets Android API 24
minimum (Expo SDK 57 / RN 0.86 minimum, above the required API 23+).

Check the generated native project (CNG builds from `app.json`):

```bash
npx expo prebuild --platform android --clean
```

Confirm:

- `android/app/src/main/AndroidManifest.xml` contains
  `<uses-permission android:name="com.android.vending.BILLING" />`
- `android/app/build.gradle` contains
  `io.github.hyochan.openiap:openiap-google:1.3.28`
- `android/gradle.properties` / build output reports Kotlin 2.2.0

`android/` is git-ignored. Build a development or production client; Expo Go
cannot load the native billing module:

```bash
npx expo run:android
# or: eas build --profile development --platform android
```

## 2. Google Play Console

In the `kaltrixa` app (`com.aruntechlabs.kaltrixa`):

1. **Subscription**: create product ID `monthly_pro_499`; add an active base
   plan (for example `monthly`) with a monthly billing period and price
   ₹499/month; activate the base plan and product.
2. **One-time product**: create product ID `lifetime_pro_1499`; set price
   ₹1,499; activate it.
3. Upload a signed AAB to an internal testing track so the products can be
   fetched.
4. Add license testers under **Settings → License testing** (or **Setup →
   License testing**). Testers must open the internal-test opt-in link and use
   the same Google account in the Play Store. Their test purchases are free.

Product IDs are case-sensitive. The app reads the localized price from the Play
Store and falls back to “₹499 / month” and “₹1,499 one time” only for display.

## 3. Verification backend

`functions/index.js` exports the callable function `verifyPurchase`. It:

- requires a signed-in Firebase user
- accepts only `monthly_pro_499` and `lifetime_pro_1499`
- calls `purchases.subscriptionsv2.get` for the subscription and
  `purchases.products.get` for the lifetime product
- returns `{ valid, active, plan, productId, expiresAt }`

Enable **Google Play Android Developer API** in the `kaltrixa` Google Cloud
project. In **Play Console → Users and permissions**, invite the Firebase
Functions runtime service account (find the email in Cloud Functions details)
and grant:

- View app information (read-only)
- View financial data, orders, and cancellation survey responses
- Manage orders and subscriptions

The function uses Application Default Credentials from its runtime service
account; no service account JSON key is stored in the app.

Deploy:

```bash
npm --prefix functions install
npx firebase-tools deploy --only functions --project kaltrixa
```

Set `PLAY_PACKAGE_NAME` on the function only if the package name changes; the
default is `com.aruntechlabs.kaltrixa`.

## 4. App flow

- `src/lib/iap.native.js`: lazily loads `react-native-iap` on Android; runs
  `initConnection`, fetches the subscription offer and one-time product, listens
  to `purchaseUpdatedListener` and `purchaseErrorListener`, requests purchases,
  and calls `finishTransaction({ purchase, isConsumable: false })` after
  verification.
- `src/hooks/usePro.js`: connects when the user signs in, restores active
  purchases on launch, verifies tokens with the backend, saves the verified
  entitlement in AsyncStorage, and handles buy/restore/pending/cancel states.
- `src/lib/purchaseApi.js`: calls the Firebase callable `verifyPurchase`.
- `src/components/ProPanel.jsx`: the **Pro membership** section in Settings.
- `src/lib/iap.web.js`: web/non-Android fallback; shows Pro as Android-only.

A purchase is granted only after the backend says it is verified and active.
Only then does the app acknowledge it. If verification or acknowledgement fails,
the purchase stays unacknowledged and is retried on the next launch or
**Restore purchases** action, before Google's 3-day auto-refund deadline.

## 5. Testing checklist

1. Build and install an Android dev/production build with a license tester
   account.
2. Open **Settings → Pro membership**; confirm both plans load with store
   prices.
3. Buy the monthly plan, then cancel the flow, then buy again. A cancel must not
   show an error or leave the button busy.
4. Complete a test purchase for each product. Confirm the panel shows Active
   and the Functions log shows a successful `verifyPurchase` call.
5. Clear app data or reinstall, sign in with the same Google account, and tap
   **Restore purchases**. The plan must come back.
6. Stop/break the verification function, make a test purchase, and confirm Pro
   is not granted and no acknowledgement is sent until verification succeeds.
7. Check pending purchases (if available in your test setup): the UI shows the
   pending notice and does not grant Pro until Google reports `purchased`.

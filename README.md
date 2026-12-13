# Foreground location access for React Native

[简体中文](./README.zh-CN.md) · Android · TypeScript · MIT

A single file for apps that need foreground location permission on Android. **Checking access never opens a prompt.** An explicit request accepts approximate location and shares one pending decision across repeated taps.

On a fresh install, a failed permission check can look like a prior denial. Sending people straight to Settings can skip the first system prompt. This helper keeps those cases separate. It reads permission state only. It never reads coordinates, initializes a map, requests background access or sends data over the network.

## Try it without a phone

Use Node.js 24 or newer in the repository root. No install, API key, account or network connection is required.

```sh
node --test test/location.test.mjs
```

The tests simulate the native permission API. To see the actual Android dialog, use the [example screen](./example/App.tsx) in a React Native Android build.

## Add it to an Android app

1. Copy [src/location.ts](./src/location.ts) into your app. There are no package dependencies.
2. In the app's Android manifest, place these declarations directly under `<manifest>`. For an Expo project using generated native files, set the same permissions in the Android app config and rebuild the native app.
3. Create one instance per permission flow. Only call `request()` after the user chooses a location feature.

```xml
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

```ts
import { AppState, PermissionsAndroid } from 'react-native';
import { createLocationAccess } from './src/location';

const location = createLocationAccess(
  PermissionsAndroid,
  () => AppState.currentState === 'active',
);

export const onScreenFocus = () => location.check();
export const onLocationPress = () => location.request();
```

For a working screen, copy both `src/location.ts` and `example/App.tsx` with their relative paths intact, then render the example's default export in your Android app. The screen handles native errors, rechecks access on return from Settings and ignores late responses after unmount. On other platforms it shows an informational message.

## Interpret the result

| Result | Meaning | Recommended UI |
| --- | --- | --- |
| `precise` | Fine permission granted | Continue with the requested feature |
| `approximate` | Only coarse permission granted | Continue without prompting for greater precision |
| `ungranted` | No grant confirmed, including before a first request | Keep an explicit request button available |
| `denied` | Android returned at least one denial and no grant | Offer a manual alternative and let the user retry |
| `blocked` | Both permissions returned `never_ask_again` in an actual request | Offer an optional shortcut to Settings |

`check()` returns only the first three states. `request()` rechecks before prompting and skips the prompt if access is already sufficient. The optional second argument to `createLocationAccess` is evaluated immediately before prompting. Return false when the screen is no longer active. Native failures reject the promise. The next explicit request can retry.

For an existing AMap or Expo map screen, run the permission check separately from the location lookup. Allow search and manual selection after denial. Treat the device location switch, provider errors and map configuration independently from permission state.

## Verify on a device

| Situation | Expected behavior |
| --- | --- |
| Fresh installation | No automatic prompt. The first tap can reach Android's dialog |
| Approximate access only | Another tap does not request precise access |
| Denial | The user may retry or continue without location |
| Both permissions blocked | The screen offers Settings without opening it automatically |
| Change permission in Settings | Returning to the app refreshes the displayed state |
| Rapid taps or navigation away | One pending request per instance. Stale results do not replace newer UI state |

These are manual test steps. The included automated tests do not exercise an Android device. React Native 0.86.3 and TypeScript 6.0.3 were used for a local type check. See [Android runtime permissions](https://developer.android.com/training/permissions/requesting) and [React Native PermissionsAndroid](https://reactnative.dev/docs/permissionsandroid).

## Contribute

Please include the Android and React Native versions, the initial permission state, the steps and the expected and observed results. A small test with a mocked reply is especially helpful. Omit coordinates, identifiers, keys and unredacted logs.

[MIT license](./LICENSE)

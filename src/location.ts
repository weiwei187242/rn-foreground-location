// Pass React Native's PermissionsAndroid on Android. No SDK initialization.
const fine = 'android.permission.ACCESS_FINE_LOCATION';
const coarse = 'android.permission.ACCESS_COARSE_LOCATION';

type Permission = typeof fine | typeof coarse;
type Decision = 'granted' | 'denied' | 'never_ask_again';
type Results = Partial<Record<Permission, Decision>>;

export interface AndroidPermissions {
  check(permission: Permission): Promise<boolean>;
  requestMultiple(permissions: Permission[]): Promise<Results>;
}

export type Access = 'precise' | 'approximate' | 'ungranted' | 'denied' | 'blocked';

function accuracy(precise: boolean, approximate: boolean) {
  return precise ? 'precise' : approximate ? 'approximate' : 'ungranted';
}

/** One instance per permission flow. Call request() only on a user action. */
export function createLocationAccess(api: AndroidPermissions, canPrompt = () => true) {
  let pending: Promise<Access> | undefined;

  // A passive check cannot distinguish a first install from a denial.
  async function check() {
    const [f, c] = await Promise.all([api.check(fine), api.check(coarse)]);
    return accuracy(f === true, c === true);
  }

  async function ask(): Promise<Access> {
    const current = await check();
    if (current !== 'ungranted' || !canPrompt()) return current;

    const reply = await api.requestMultiple([fine, coarse]);
    const f = reply[fine], c = reply[coarse];
    const allowed = accuracy(f === 'granted', c === 'granted');
    if (allowed !== 'ungranted') return allowed;
    if (f === 'never_ask_again' && c === 'never_ask_again') return 'blocked';
    if (f === 'denied' || c === 'denied') return 'denied';
    return 'ungranted';
  }

  function request() {
    // Share the entire preflight and prompt. Release the lock even on rejection.
    pending ??= ask().finally(() => { pending = undefined; });
    return pending;
  }

  return { check, request };
}

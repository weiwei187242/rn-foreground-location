import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState, Linking, PermissionsAndroid, Platform, Pressable,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { createLocationAccess, type Access } from '../src/location';

const labels = {
  checking: 'Checking access…',
  precise: 'Precise location allowed',
  approximate: 'Approximate location allowed',
  ungranted: 'Location access is off',
  denied: 'Permission declined',
  blocked: 'Review access in Settings',
  error: 'Unable to check access',
};

function AndroidExample() {
  const [state, setState] = useState<Access | 'checking' | 'error'>('checking');
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  const asking = useRef(false);
  const openingSettings = useRef(false);
  const sequence = useRef(0);
  const access = useMemo(() => createLocationAccess(
    PermissionsAndroid,
    () => mounted.current && AppState.currentState === 'active',
  ), []);

  useEffect(() => {
    mounted.current = true;
    async function refresh() {
      if (asking.current) return;
      const id = ++sequence.current;
      const result = await access.check().catch(() => 'error' as const);
      if (id === sequence.current) setState(result);
    }
    void refresh();
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') void refresh();
    });
    return () => {
      mounted.current = false;
      sequence.current++;
      sub.remove();
    };
  }, [access]);

  const allowed = state === 'precise' || state === 'approximate';
  async function act() {
    if (asking.current || openingSettings.current || !mounted.current) return;
    if (state === 'blocked') {
      const id = ++sequence.current;
      openingSettings.current = true;
      try { await Linking.openSettings(); }
      catch { if (id === sequence.current) setState('error'); }
      finally { openingSettings.current = false; }
      return;
    }

    const id = ++sequence.current;
    asking.current = true;
    setBusy(true);
    try {
      const result = await (allowed ? access.check() : access.request());
      if (id === sequence.current) setState(result);
    } catch {
      if (id === sequence.current) setState('error');
    } finally {
      asking.current = false;
      if (id === sequence.current) setBusy(false);
    }
  }

  const action = state === 'blocked' ? 'Open app settings'
    : allowed ? 'Check again' : 'Request location access';

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <View style={s.panel}>
        <Text style={s.kicker}>ANDROID   /   FOREGROUND</Text>
        <Text style={s.heading} accessibilityLiveRegion="polite">{labels[state]}</Text>
        <Text style={s.body}>
          This demo checks permission only. It never reads your coordinates.
          Approximate access is enough. You can decline and keep using the app.
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={act}
          style={({ pressed }) => [s.action, (busy || pressed) && s.dim]}
        >
          <Text style={s.button}>{busy ? 'Waiting for Android…' : action}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

export default function App() {
  return Platform.OS === 'android' ? <AndroidExample /> : (
    <View style={s.screen}><Text style={s.body}>Open this example on Android.</Text></View>
  );
}

const s = StyleSheet.create({
  screen: { flexGrow: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F4F6F3' },
  panel: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 20 },
  kicker: { color: '#226453', letterSpacing: 1.5, fontSize: 12, fontWeight: '700' },
  heading: { fontSize: 34, fontWeight: '700', color: '#16322C' },
  body: { fontSize: 17, lineHeight: 26, color: '#3B514B' },
  action: { padding: 17, borderRadius: 14, backgroundColor: '#095847' },
  dim: { opacity: 0.7 },
  button: { color: '#FFFFFF', textAlign: 'center', fontSize: 16, fontWeight: '600' },
});

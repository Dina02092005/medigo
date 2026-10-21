import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { LOCATION_TASK } from './backgroundLocation';

type Order = { id: string; publicId: string; status: string; customer?: { name?: string; phone?: string }; address?: { line1: string; area: string; city: string } };
type Session = { accessToken: string; user: { role: string; email: string } };
const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

async function api<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, { ...options, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...options.headers } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

export default function App() {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { void SecureStore.getItemAsync('medigo-token').then((saved) => { if (saved) setToken(saved); }); }, []);
  useEffect(() => { if (token) void load(); }, [token]);

  async function load() {
    setBusy(true);
    try { const result = await api<{ data: Order[] }>('/orders?page=1&limit=50', token); setOrders(result.data); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load assignments'); }
    finally { setBusy(false); }
  }

  async function signIn() {
    setBusy(true);
    try {
      const result = await fetch(`${apiBase}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const session = await result.json() as Session & { message?: string };
      if (!result.ok) throw new Error(session.message || 'Sign in failed');
      if (session.user.role !== 'DELIVERY') throw new Error('Sign in with a delivery partner account');
      await SecureStore.setItemAsync('medigo-token', session.accessToken);
      setToken(session.accessToken);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
    finally { setBusy(false); }
  }

  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    if (status === 'DELIVERED') {
      const confirmed = await new Promise<boolean>((resolve) => Alert.alert('Confirm delivery', 'Confirm that the order was handed to the customer using your approved verification procedure.', [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: 'Confirm handoff', onPress: () => resolve(true) }]));
      if (!confirmed) return;
    }
    try {
      await api(`/orders/${order.id}/status`, token, { method: 'POST', body: JSON.stringify({ status, note: status === 'DELIVERED' ? 'Delivery partner confirmed handoff' : undefined }) });
      if (status === 'IN_DELIVERY') await SecureStore.setItemAsync('active-delivery-id', order.id);
      if (status !== 'IN_DELIVERY' && await SecureStore.getItemAsync('active-delivery-id') === order.id) {
        await stopTracking();
        await SecureStore.deleteItemAsync('active-delivery-id');
      }
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Status update failed'); }
  }

  async function startTracking(order: Order) {
    try {
      const foreground = await Location.requestForegroundPermissionsAsync();
      if (foreground.status !== 'granted') throw new Error('Allow location access while using the app to start tracking');
      const background = await Location.requestBackgroundPermissionsAsync();
      if (background.status !== 'granted') throw new Error('Allow background location to keep updates active during this delivery');
      if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
        const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Allow notifications for the active delivery tracking service');
      }
      await SecureStore.setItemAsync('active-delivery-id', order.id);
      const running = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
      if (running) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 15000,
        distanceInterval: 50,
        foregroundService: { notificationTitle: 'MediGo delivery active', notificationBody: `Sharing location for ${order.publicId}`, killServiceOnDestroy: true },
      });
      setError('Location is shared only while this delivery is in progress. Android may pause updates if the app is force-stopped or battery restrictions apply.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start tracking'); }
  }

  async function stopTracking() {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    await SecureStore.deleteItemAsync('pending-location-updates');
  }

  async function signOut() {
    try { await api('/auth/logout', token, { method: 'POST', body: '{}' }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record sign out'); }
    finally {
      await stopTracking();
      await SecureStore.deleteItemAsync('active-delivery-id');
      await SecureStore.deleteItemAsync('medigo-token');
      setToken('');
    }
  }

  if (!token) return <ScrollView contentContainerStyle={styles.screen}><Text style={styles.kicker}>MEDIGO DELIVERY</Text><Text style={styles.title}>Your assigned deliveries</Text><TextInput autoCapitalize="none" keyboardType="email-address" placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} /><TextInput secureTextEntry placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} />{error ? <Text style={styles.notice}>{error}</Text> : null}<Pressable style={styles.primary} disabled={busy} onPress={() => void signIn()}><Text style={styles.primaryText}>{busy ? 'Signing in…' : 'Sign in'}</Text></Pressable></ScrollView>;

  return <ScrollView contentContainerStyle={styles.screen}><View style={styles.header}><View><Text style={styles.kicker}>MEDIGO DELIVERY</Text><Text style={styles.title}>My assignments</Text></View><Pressable onPress={() => void signOut()}><Text style={styles.link}>Sign out</Text></Pressable></View>{error ? <Text style={styles.notice}>{error}</Text> : null}<View style={styles.actions}><Pressable style={styles.secondary} onPress={() => void load()}><Text>Refresh</Text></Pressable><Pressable style={styles.secondary} onPress={() => void Linking.openSettings()}><Text>Location settings</Text></Pressable></View>{busy ? <ActivityIndicator color="#26735c" /> : orders.map((order) => <View style={styles.card} key={order.id}><Text style={styles.heading}>{order.publicId}</Text><Text style={styles.status}>{order.status.replaceAll('_', ' ')}</Text><Text style={styles.copy}>{order.customer?.name || 'Customer'} · {order.customer?.phone || ''}</Text><Text style={styles.copy}>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ')}</Text><Pressable style={styles.secondary} onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', '))}`)}><Text>Open address in Maps</Text></Pressable>{order.status === 'READY' && <Pressable style={styles.primary} onPress={() => void updateStatus(order, 'IN_DELIVERY')}><Text style={styles.primaryText}>Picked up · Start delivery</Text></Pressable>}{order.status === 'IN_DELIVERY' && <><Pressable style={styles.secondary} onPress={() => void startTracking(order)}><Text>Share active delivery location</Text></Pressable><View style={styles.actions}><Pressable style={styles.primary} onPress={() => void updateStatus(order, 'DELIVERED')}><Text style={styles.primaryText}>Confirm handoff</Text></Pressable><Pressable style={styles.secondary} onPress={() => void updateStatus(order, 'FAILED_DELIVERY')}><Text>Report issue</Text></Pressable></View></>}</View>)}</ScrollView>;
}

const styles = StyleSheet.create({ screen: { flexGrow: 1, backgroundColor: '#f5f8f6', padding: 20, paddingTop: 54, gap: 14 }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, kicker: { color: '#26735c', fontWeight: '700', letterSpacing: 1.2, fontSize: 11 }, title: { color: '#1b3228', fontWeight: '800', fontSize: 27, marginTop: 6 }, heading: { color: '#1b3228', fontWeight: '700', fontSize: 17 }, copy: { color: '#728278', fontSize: 13, lineHeight: 20 }, card: { backgroundColor: '#fff', padding: 17, borderRadius: 14, gap: 12, borderWidth: 1, borderColor: '#e5ece7' }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11 }, primary: { backgroundColor: '#26735c', padding: 12, borderRadius: 8, alignItems: 'center' }, primaryText: { color: '#fff', fontWeight: '700' }, secondary: { padding: 11, borderRadius: 8, borderWidth: 1, borderColor: '#dce6df', alignItems: 'center' }, link: { color: '#26735c', fontWeight: '700' }, notice: { color: '#9a544d', backgroundColor: '#fbefee', padding: 10, borderRadius: 8, lineHeight: 19 }, status: { color: '#26735c', fontWeight: '700' }, actions: { flexDirection: 'row', gap: 8 } });

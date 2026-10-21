import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { ApiError, api } from './api';
import { LOCATION_TASK } from './backgroundLocation';

type Order = { id: string; publicId: string; status: string; createdAt?: string; updatedAt?: string; customer?: { name?: string; phone?: string }; address?: { line1: string; area: string; city: string }; pharmacyAssignments?: Array<{ assignedAt: string; pharmacy?: { name: string; area: string } }>; deliveryAssignments?: Array<{ assignedAt: string }> };
type Profile = { id: string; name: string; phone: string; email: string; active: boolean };
type Session = { accessToken: string; user: { role: string; email: string } };
type Filter = 'ALL' | 'READY' | 'IN_DELIVERY' | 'COMPLETED';
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1, refetchOnWindowFocus: false } } });
const locationIntervalMs = Number(Constants.expoConfig?.extra?.locationIntervalMs) || 20_000;
const locationDistanceMeters = Number(Constants.expoConfig?.extra?.locationDistanceMeters) || 75;

export default function App() { return <QueryClientProvider client={queryClient}><DeliveryApp /></QueryClientProvider>; }

function DeliveryApp() {
  const cache = useQueryClient();
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [screen, setScreen] = useState<'home' | 'account'>('home');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [locationStatus, setLocationStatus] = useState('Checking location permission…');
  const [lastLocationAt, setLastLocationAt] = useState<string | null>(null);

  useEffect(() => { void SecureStore.getItemAsync('medigo-token').then((saved) => { if (saved) setToken(saved); }); }, []);
  useEffect(() => { const subscription = NetInfo.addEventListener((state) => setOnline(state.isConnected !== false && state.isInternetReachable !== false)); return () => subscription(); }, []);
  useEffect(() => { if (!token) return; void SecureStore.getItemAsync('last-location-at').then(setLastLocationAt); void Location.getForegroundPermissionsAsync().then((permission) => setLocationStatus(permission.granted ? 'Location permission allowed' : 'Location permission not granted')); }, [token]);
  useEffect(() => { if (!token) return; const refresh = () => { void SecureStore.getItemAsync('last-location-at').then(setLastLocationAt); }; const timer = setInterval(refresh, 15_000); return () => clearInterval(timer); }, [token]);

  const ordersQuery = useQuery({ queryKey: ['delivery-orders', token], queryFn: async () => (await api<{ data: Order[] }>('/orders?page=1&limit=100', token)).data, enabled: !!token, refetchInterval: online ? 60_000 : false });
  const profileQuery = useQuery({ queryKey: ['delivery-profile', token], queryFn: () => api<Profile>('/delivery/profile', token), enabled: !!token });
  const orders = ordersQuery.data || [];
  const selectedOrder = orders.find((order) => order.id === selectedOrderId);
  const visibleOrders = useMemo(() => orders.filter((order) => filter === 'ALL' || (filter === 'COMPLETED' ? ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'].includes(order.status) : order.status === filter)), [orders, filter]);

  useEffect(() => {
    const error = ordersQuery.error || profileQuery.error;
    if (error instanceof ApiError && error.status === 401) {
      setError('Your session expired. Sign in again.');
      void signOut();
    } else if (error) setError(error.message);
  }, [ordersQuery.error, profileQuery.error]);

  async function signIn() {
    setError(''); setNotice('');
    try {
      const session = await api<Session>('/auth/login', '', { method: 'POST', body: JSON.stringify({ email: email.trim(), password }) });
      if (session.user.role !== 'DELIVERY') throw new Error('Sign in with an approved delivery partner account.');
      await SecureStore.setItemAsync('medigo-token', session.accessToken);
      setToken(session.accessToken); setPassword('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
  }

  async function stopTracking() {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    await SecureStore.deleteItemAsync('pending-location-updates');
  }

  async function signOut() {
    try {
      if (token) await api('/auth/logout', token, { method: 'POST', body: '{}' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record sign out');
    }
    finally {
      await stopTracking();
      await SecureStore.deleteItemAsync('active-delivery-id');
      await SecureStore.deleteItemAsync('medigo-token');
      setToken(''); setPassword(''); setScreen('home');
      cache.clear();
    }
  }

  const statusMutation = useMutation({
    mutationFn: async ({ order, status }: { order: Order; status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY' }) => api(`/orders/${order.id}/status`, token, { method: 'POST', body: JSON.stringify({ status, note: status === 'DELIVERED' ? 'Delivery partner confirmed handoff' : undefined }) }),
    onSuccess: async (_data, variables) => {
      if (variables.status === 'IN_DELIVERY') await SecureStore.setItemAsync('active-delivery-id', variables.order.id);
      else if (await SecureStore.getItemAsync('active-delivery-id') === variables.order.id) { await stopTracking(); await SecureStore.deleteItemAsync('active-delivery-id'); }
      setNotice(variables.status === 'IN_DELIVERY' ? 'Delivery started. Start location sharing while completing this delivery.' : variables.status === 'DELIVERED' ? 'Handoff confirmed by the server.' : 'Delivery issue reported.');
      await cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Status update failed. The server did not confirm this action.'),
  });

  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    if (status === 'DELIVERED') {
      const confirmed = await new Promise<boolean>((resolve) => Alert.alert('Confirm delivery', 'Confirm the order was handed to the customer using the currently approved procedure.', [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: 'Confirm handoff', onPress: () => resolve(true) }]));
      if (!confirmed) return;
    }
    setError(''); setNotice(''); statusMutation.mutate({ order, status });
  }

  async function startTracking(order: Order) {
    setError('');
    try {
      const foreground = await Location.requestForegroundPermissionsAsync();
      if (foreground.status !== 'granted') throw new Error('Allow location while using the app to share an active delivery location.');
      const background = await Location.requestBackgroundPermissionsAsync();
      if (background.status !== 'granted') throw new Error('Allow background location for tracking while the app is minimized. You can still use the app in the foreground.');
      if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
        const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Allow notifications so Android can show the active location service.');
      }
      await SecureStore.setItemAsync('active-delivery-id', order.id);
      if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      await Location.startLocationUpdatesAsync(LOCATION_TASK, { accuracy: Location.Accuracy.Balanced, timeInterval: locationIntervalMs, distanceInterval: locationDistanceMeters, pausesUpdatesAutomatically: true, foregroundService: { notificationTitle: 'MediGo delivery active', notificationBody: `Sharing location for ${order.publicId}`, killServiceOnDestroy: true } });
      setLocationStatus('Tracking this active delivery');
      setNotice('Location is shared for this active delivery only. Android may pause updates because of force-stop, permission, GPS, or battery restrictions.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start location tracking'); }
  }

  function openMaps(address: string) {
    if (!address.trim()) { setError('This location is unavailable.'); return; }
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`).catch(() => setError('Could not open a maps app on this device.'));
  }

  if (!token) return <ScrollView contentContainerStyle={styles.login}><Text style={styles.kicker}>MEDIGO DELIVERY</Text><Text style={styles.title}>Your deliveries, in one place.</Text><Text style={styles.copy}>Sign in with your approved delivery partner account.</Text><TextInput autoCapitalize="none" keyboardType="email-address" autoComplete="username" accessibilityLabel="Email" placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} /><TextInput secureTextEntry autoComplete="current-password" accessibilityLabel="Password" placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} />{error ? <Text accessibilityRole="alert" style={styles.notice}>{error}</Text> : null}<Pressable accessibilityRole="button" style={styles.primary} onPress={() => void signIn()}><Text style={styles.primaryText}>Sign in</Text></Pressable></ScrollView>;

  const activeCount = orders.filter((order) => order.status === 'IN_DELIVERY').length;
  const pickupCount = orders.filter((order) => order.status === 'READY').length;
  const completedToday = orders.filter((order) => order.status === 'DELIVERED' && order.updatedAt && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length;

  return <ScrollView contentContainerStyle={styles.screen}>
    <View style={styles.header}><View><Text style={styles.kicker}>MEDIGO DELIVERY</Text><Text style={styles.title}>{screen === 'account' ? 'Account' : selectedOrder ? 'Delivery details' : 'My deliveries'}</Text></View><Pressable accessibilityRole="button" onPress={() => screen === 'account' ? setScreen('home') : selectedOrder ? setSelectedOrderId(null) : setScreen('account')}><Text style={styles.link}>{screen === 'account' || selectedOrder ? 'Back' : 'Account'}</Text></Pressable></View>
    {!online && <Text style={styles.warning}>You’re offline. Showing the last assignments loaded in this session. Actions need a server connection.</Text>}
    {error ? <Text accessibilityRole="alert" style={styles.notice}>{error}</Text> : null}{notice ? <Text style={styles.success}>{notice}</Text> : null}
    {screen === 'account' ? <View style={styles.card}><Text style={styles.heading}>{profileQuery.data?.name || 'Delivery partner'}</Text><Text style={styles.copy}>{profileQuery.data?.email || ''}</Text><Text style={styles.copy}>Phone · {profileQuery.data?.phone || 'Not available'}</Text><Text style={styles.copy}>Partner ID · {profileQuery.data?.id || 'Not available'}</Text><Text style={styles.copy}>Account · {profileQuery.data?.active ? 'Active' : 'Unavailable'}</Text><Text style={styles.copy}>GPS · {locationStatus}</Text><Text style={styles.copy}>Last location update · {lastLocationAt ? new Date(lastLocationAt).toLocaleTimeString() : 'Not recorded'}</Text><Pressable style={styles.secondary} onPress={() => void Linking.openSettings()}><Text>Open permission settings</Text></Pressable><Text style={styles.copy}>App version · {Constants.expoConfig?.version || 'Development'}</Text><Text style={styles.copy}>Help · Contact your MediGo administrator for delivery support.</Text><Text style={styles.copy}>Privacy · Location is shared only during an active delivery when you enable tracking.</Text><Pressable style={styles.secondary} onPress={() => void signOut()}><Text>Sign out</Text></Pressable></View> : selectedOrder ? <DeliveryCard order={selectedOrder} onMaps={openMaps} onStatus={updateStatus} onTrack={startTracking} onDetails={() => undefined} busy={statusMutation.isPending} detailed /> : <>
      <View style={styles.summary}><View style={styles.stat}><Text style={styles.statValue}>{pickupCount}</Text><Text style={styles.copy}>Await pickup</Text></View><View style={styles.stat}><Text style={styles.statValue}>{activeCount}</Text><Text style={styles.copy}>In progress</Text></View><View style={styles.stat}><Text style={styles.statValue}>{completedToday}</Text><Text style={styles.copy}>Completed today*</Text></View></View>
      <Text style={styles.copy}>Completion count uses the order’s last updated time.</Text>
      <View style={styles.actions}><Pressable style={styles.secondary} onPress={() => void ordersQuery.refetch()}><Text>Refresh</Text></Pressable><Pressable style={styles.secondary} onPress={() => void Linking.openSettings()}><Text>Location settings</Text></Pressable></View>
      <View style={styles.actions}>{(['ALL', 'READY', 'IN_DELIVERY', 'COMPLETED'] as Filter[]).map((item) => <Pressable key={item} style={filter === item ? styles.filterSelected : styles.filter} onPress={() => setFilter(item)}><Text style={filter === item ? styles.primaryText : styles.copy}>{item === 'ALL' ? 'All' : item === 'READY' ? 'Await pickup' : item === 'IN_DELIVERY' ? 'In progress' : 'History'}</Text></Pressable>)}</View>
      {(ordersQuery.isLoading || ordersQuery.isFetching && !orders.length) ? <ActivityIndicator color="#26735c" /> : visibleOrders.length ? visibleOrders.map((order) => <DeliveryCard key={order.id} order={order} onMaps={openMaps} onStatus={updateStatus} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending} />) : <View style={styles.card}><Text style={styles.heading}>{orders.length ? 'No deliveries in this view' : 'No assigned deliveries yet'}</Text><Text style={styles.copy}>{orders.length ? 'Choose another filter or refresh your assignments.' : 'New assignments from dispatch will appear here.'}</Text><Pressable style={styles.secondary} onPress={() => void ordersQuery.refetch()}><Text>Refresh assignments</Text></Pressable></View>}
    </>}
  </ScrollView>;
}

function DeliveryCard({ order, onMaps, onStatus, onTrack, onDetails, busy, detailed = false }: { order: Order; onMaps: (address: string) => void; onStatus: (order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') => void; onTrack: (order: Order) => void; onDetails: () => void; busy: boolean; detailed?: boolean }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.area].filter(Boolean).join(', ');
  const dropoff = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const customerPhone = order.customer?.phone;
  const assignedAt = order.deliveryAssignments?.[0]?.assignedAt || order.createdAt;
  return <View style={styles.card}><View style={styles.row}><Text style={styles.heading}>{order.publicId}</Text><Text style={styles.status}>{order.status.replaceAll('_', ' ')}</Text></View>{assignedAt && <Text style={styles.copy}>Assigned {new Date(assignedAt).toLocaleString()}</Text>}<Text style={styles.label}>PICKUP</Text><Text style={styles.copy}>{pickupAddress || 'Pickup details unavailable'}</Text>{pickupAddress && <Pressable style={styles.secondary} onPress={() => onMaps(pickupAddress)}><Text>Open pharmacy area in Maps</Text></Pressable>}<Text style={styles.label}>CUSTOMER</Text><Text style={styles.copy}>{order.customer?.name || 'Customer'}{customerPhone ? ` · ${customerPhone}` : ''}</Text><Text style={styles.copy}>{dropoff || 'Delivery address unavailable'}</Text>{dropoff && <Pressable style={styles.secondary} onPress={() => onMaps(dropoff)}><Text>Navigate to customer</Text></Pressable>}{detailed && customerPhone && <Pressable style={styles.secondary} onPress={() => void Linking.openURL(`tel:${customerPhone}`).catch(() => undefined)}><Text>Call customer</Text></Pressable>}{detailed && <Text style={styles.copy}>Use the order reference for pharmacy handoff. The current backend does not provide pickup codes or customer OTP verification.</Text>}{!detailed && <Pressable style={styles.secondary} onPress={onDetails}><Text>View delivery details</Text></Pressable>}{order.status === 'READY' && <Pressable accessibilityRole="button" disabled={busy} style={styles.primary} onPress={() => onStatus(order, 'IN_DELIVERY')}><Text style={styles.primaryText}>Picked up · Start delivery</Text></Pressable>}{order.status === 'IN_DELIVERY' && <><Pressable style={styles.secondary} onPress={() => onTrack(order)}><Text>Share active delivery location</Text></Pressable><View style={styles.actions}><Pressable accessibilityRole="button" disabled={busy} style={styles.primary} onPress={() => onStatus(order, 'DELIVERED')}><Text style={styles.primaryText}>Confirm handoff</Text></Pressable><Pressable disabled={busy} style={styles.secondary} onPress={() => onStatus(order, 'FAILED_DELIVERY')}><Text>Report issue</Text></Pressable></View></>}</View>;
}

const styles = StyleSheet.create({ screen: { flexGrow: 1, backgroundColor: '#f5f8f6', padding: 20, paddingTop: 54, gap: 14 }, login: { flexGrow: 1, justifyContent: 'center', backgroundColor: '#f5f8f6', padding: 24, gap: 14 }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, kicker: { color: '#26735c', fontWeight: '700', letterSpacing: 1.2, fontSize: 11 }, title: { color: '#1b3228', fontWeight: '800', fontSize: 27, marginTop: 6 }, heading: { color: '#1b3228', fontWeight: '700', fontSize: 17 }, label: { color: '#26735c', fontSize: 11, fontWeight: '800', letterSpacing: 1 }, copy: { color: '#56695e', fontSize: 13, lineHeight: 20 }, card: { backgroundColor: '#fff', padding: 17, borderRadius: 14, gap: 12, borderWidth: 1, borderColor: '#e5ece7' }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 13 }, primary: { backgroundColor: '#26735c', padding: 14, borderRadius: 8, alignItems: 'center', justifyContent: 'center', minHeight: 48 }, primaryText: { color: '#fff', fontWeight: '700' }, secondary: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#dce6df', alignItems: 'center', justifyContent: 'center', minHeight: 44 }, link: { color: '#26735c', fontWeight: '700', padding: 8 }, notice: { color: '#9a443e', backgroundColor: '#fbefee', padding: 12, borderRadius: 8, lineHeight: 19 }, success: { color: '#26735c', backgroundColor: '#edf7f0', padding: 12, borderRadius: 8 }, warning: { color: '#72591d', backgroundColor: '#fff5d8', padding: 12, borderRadius: 8, lineHeight: 19 }, status: { color: '#26735c', backgroundColor: '#edf7f0', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, fontSize: 11, fontWeight: '700' }, actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, summary: { flexDirection: 'row', gap: 8 }, stat: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e5ece7', gap: 5 }, statValue: { color: '#1b3228', fontSize: 23, fontWeight: '800' }, filter: { padding: 9, borderRadius: 18, borderWidth: 1, borderColor: '#dce6df' }, filterSelected: { padding: 9, borderRadius: 18, backgroundColor: '#26735c' } });

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Image, Linking, PermissionsAndroid, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import * as Location from 'expo-location';
import Constants from 'expo-constants';
import { ApiError, api } from './api';
import { LOCATION_TASK } from './backgroundLocation';

const mascot = require('../assets/medigo-mascot.png');
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string };
  pharmacyAssignments?: Array<{ assignedAt: string; pharmacy?: { name: string; area: string; addressLine1?: string; city?: string; state?: string; postalCode?: string } }>;
  deliveryAssignments?: Array<{ assignedAt: string; status: string; packageIntegrityConfirmed?: boolean; handoverTemperature?: number | null }>;
  deliveryAttempts?: Array<{ outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
  handlingInstructions?: string | null;
  requiresTemperatureControl?: boolean;
  packageIntegrityConfirmed?: boolean;
  handoverTemperature?: number | null;
};
type Profile = { id: string; name: string; phone: string; email: string; area?: string | null; vehicleType?: string | null; active: boolean; available: boolean };
type DeliveryNotification = { id: string; type: string; title: string; message: string; readAt?: string | null; resourceType?: string | null; resourceId?: string | null; createdAt: string };
type Session = { accessToken: string; user: { role: string; email: string } };
type Tab = 'home' | 'deliveries' | 'history' | 'earnings' | 'support' | 'notifications' | 'profile';
type SupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; createdAt: string; resourceId?: string | null };
type PayoutRecord = { id: string; payoutReference: string; amount: number; currency: string; status: string; settlementReference?: string | null; paidAt?: string | null; createdAt: string };
type DisputeRecord = { id: string; reason: string; description: string; status: string; resolutionNotes?: string | null; earningId?: string | null; payoutId?: string | null; createdAt: string; resolvedAt?: string | null };
type EarningsRecord = { id: string; orderReference: string; amount: number; currency: string; status: string; payoutReference?: string | null; createdAt: string };
type EarningsStatus = {
  ledgerConfigured: boolean;
  payoutsConfigured: boolean;
  currency: string;
  today: number;
  week: number;
  month: number;
  pendingSettlement: number;
  inProcessing: number;
  totalSettled: number;
  disputedAmount: number;
  records: EarningsRecord[];
  payouts: PayoutRecord[];
  disputes: DisputeRecord[];
  message: string;
};
type Filter = 'ALL' | 'READY' | 'IN_DELIVERY';
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1, refetchOnWindowFocus: false } } });
const locationIntervalMs = Number(Constants.expoConfig?.extra?.locationIntervalMs) || 20_000;
const locationDistanceMeters = Number(Constants.expoConfig?.extra?.locationDistanceMeters) || 75;
const terminal = ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'];
const text = (value: unknown, fallback = '—') => typeof value === 'string' && value.trim() ? value : fallback;
const label = (status: unknown) => text(status, 'Unknown').replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
const dateTime = (value: unknown) => {
  const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
};
const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];

export default function App() { return <QueryClientProvider client={queryClient}><DeliveryApp /></QueryClientProvider>; }

function DeliveryApp() {
  const cache = useQueryClient();
  const [splash, setSplash] = useState(true);
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyStatus, setHistoryStatus] = useState('ALL');
  const [tab, setTab] = useState<Tab>('home');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [failureReasonOrderId, setFailureReasonOrderId] = useState('');
  const [verificationOrderId, setVerificationOrderId] = useState('');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');

  // Special handling handover state
  const [handoverOrderId, setHandoverOrderId] = useState('');
  const [handoverIntegrityChecked, setHandoverIntegrityChecked] = useState(false);
  const [handoverTempInput, setHandoverTempInput] = useState('');

  // Earnings dispute state
  const [disputeTarget, setDisputeTarget] = useState<{ earningId?: string; payoutId?: string; reference: string } | null>(null);
  const [disputeReason, setDisputeReason] = useState<'INCORRECT_AMOUNT' | 'MISSING_PAYOUT' | 'DELAYED_SETTLEMENT' | 'OTHER'>('INCORRECT_AMOUNT');
  const [disputeDescription, setDisputeDescription] = useState('');

  const [supportCategory, setSupportCategory] = useState('DELIVERY_PROBLEM');
  const [supportMessage, setSupportMessage] = useState('');
  const [locationStatus, setLocationStatus] = useState('Checking permission');
  const introX = useRef(new Animated.Value(-120)).current;
  const introBounce = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const splashOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(introX, { toValue: 0, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(introBounce, { toValue: -8, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(introBounce, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(brandOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
    void SecureStore.getItemAsync('medigo-token').then((stored) => {
      if (stored) setToken(stored);
      setTimeout(() => {
        Animated.timing(splashOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setSplash(false));
      }, 1450);
    });
  }, []);

  const ordersQuery = useQuery({ queryKey: ['delivery-orders', token], queryFn: () => api<{ data?: unknown }>('/orders', token).then((res) => list<Order>(res.data)), enabled: !!token });
  const profileQuery = useQuery({ queryKey: ['delivery-profile', token], queryFn: () => api<Profile>('/delivery/profile', token), enabled: !!token });
  const notificationsQuery = useQuery({ queryKey: ['delivery-notifications', token], queryFn: () => api<{ data: DeliveryNotification[]; unreadCount: number }>('/delivery/notifications', token), enabled: !!token, refetchInterval: tab === 'notifications' ? 30_000 : false });
  const supportQuery = useQuery({ queryKey: ['delivery-support', token], queryFn: () => api<unknown>('/delivery/support', token).then((res) => list<SupportTicket>(Array.isArray(res) ? res : (res as { data?: unknown })?.data)), enabled: !!token && tab === 'support' });
  const earningsQuery = useQuery({ queryKey: ['delivery-earnings', token], queryFn: () => api<EarningsStatus>('/delivery/earnings', token), enabled: !!token && tab === 'earnings' });

  const orders = useMemo(() => ordersQuery.data || [], [ordersQuery.data]);
  const activeOrders = useMemo(() => orders.filter((order) => ['READY', 'IN_DELIVERY'].includes(order.status)), [orders]);
  const currentFilterOrders = useMemo(() => tab === 'history' ? orders.filter((order) => terminal.includes(text(order.status, '')) && text(order.publicId, '').toLowerCase().includes(historyQuery.trim().toLowerCase()) && (!historyDate || order.updatedAt?.slice(0, 10) === historyDate) && (historyStatus === 'ALL' || order.status === historyStatus)) : orders.filter((order) => filter === 'ALL' || order.status === filter), [orders, tab, filter, historyQuery, historyDate, historyStatus]);
  useEffect(() => { const cause = ordersQuery.error || profileQuery.error; if (cause instanceof ApiError && cause.status === 401) { setError('Your session expired. Sign in again.'); void signOut(); } else if (cause) setError(cause.message); }, [ordersQuery.error, profileQuery.error]);
  useEffect(() => { if (!token) return; void Location.getForegroundPermissionsAsync().then((permission) => setLocationStatus(permission.granted ? 'Location permission allowed' : 'Location permission not granted')); }, [token]);

  async function signIn() {
    setError('');
    try {
      const response = await api<Session>('/auth/login', '', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), password }) });
      if (response.user.role !== 'DELIVERY') throw new Error('Use your approved delivery partner account to sign in.');
      await SecureStore.setItemAsync('medigo-token', response.accessToken);
      setToken(response.accessToken);
      setPassword('');
      setTab('home');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
  }
  async function stopTracking() { if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK); await SecureStore.deleteItemAsync('pending-location-updates'); await SecureStore.deleteItemAsync('active-delivery-id'); }
  async function signOut() {
    try { if (token) await api('/auth/logout', token, { method: 'POST', body: '{}' }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record sign out'); }
    finally { await stopTracking(); await SecureStore.deleteItemAsync('medigo-token'); setToken(''); setPassword(''); setTab('home'); setSelectedOrderId(''); cache.clear(); }
  }
  const availabilityMutation = useMutation({ mutationFn: (available: boolean) => api<{ available: boolean }>('/delivery/availability', token, { method: 'PATCH', body: JSON.stringify({ available }) }), onSuccess: async (result) => { await cache.setQueryData(['delivery-profile', token], (old: Profile | undefined) => old ? { ...old, available: result.available } : old); setNotice(result.available ? 'You’re available for assignments.' : 'You’re offline and won’t receive new assignments.'); setError(''); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not update availability') });
  const statusMutation = useMutation({ mutationFn: ({ order, status, failureReason, verificationCode }: { order: Order; status: 'DELIVERED' | 'FAILED_DELIVERY'; failureReason?: string; verificationCode?: string }) => api(`/orders/${order.id}/status`, token, { method: 'POST', body: JSON.stringify({ status, failureReason, verificationCode, note: status === 'DELIVERED' ? 'Customer handoff code verified' : undefined }) }), onSuccess: async (_data, variables) => { setNotice(variables.status === 'DELIVERED' ? 'Handoff code verified and delivery completed.' : 'Delivery issue reported and saved.'); await stopTracking(); setVerificationOrderId(''); setVerificationCodeInput(''); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'The server did not confirm this action.') });
  const arrivalMutation = useMutation({ mutationFn: (order: Order) => api(`/delivery/orders/${order.id}/arrive`, token, { method: 'POST', body: '{}' }), onSuccess: async () => { setNotice('Arrival at the pharmacy recorded. Confirm the package handover when staff gives you the sealed order.'); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not record pharmacy arrival.') });

  const pickupMutation = useMutation({
    mutationFn: ({ order, temperature }: { order: Order; temperature?: number }) =>
      api(`/delivery/orders/${order.id}/pickup`, token, {
        method: 'POST',
        body: JSON.stringify({ packageIntegrityConfirmed: true, temperature }),
      }),
    onSuccess: async () => {
      setNotice('Package handover recorded. Delivery is now in progress.');
      setError('');
      setHandoverOrderId('');
      await cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not confirm package handover.')
  });

  const assignmentMutation = useMutation({ mutationFn: ({ order, decision }: { order: Order; decision: 'accept' | 'reject' }) => api(`/delivery/orders/${order.id}/${decision}`, token, { method: 'POST', body: '{}' }), onSuccess: async (_data, variables) => { setNotice(variables.decision === 'accept' ? `${variables.order.publicId} accepted. Confirm pickup when you reach the pharmacy.` : `${variables.order.publicId} declined.`); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'This assignment could not be updated.') });
  const supportMutation = useMutation({ mutationFn: () => api('/delivery/support', token, { method: 'POST', body: JSON.stringify({ category: supportCategory, message: supportMessage.trim() }) }), onSuccess: async () => { setNotice('Support request submitted.'); setSupportMessage(''); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-support', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not save support request') });

  const disputeMutation = useMutation({
    mutationFn: () =>
      api('/delivery/earnings/disputes', token, {
        method: 'POST',
        body: JSON.stringify({
          earningId: disputeTarget?.earningId || undefined,
          payoutId: disputeTarget?.payoutId || undefined,
          reason: disputeReason,
          description: disputeDescription.trim(),
        }),
      }),
    onSuccess: async () => {
      setNotice('Earnings dispute submitted. Admin notified.');
      setDisputeTarget(null);
      setDisputeDescription('');
      setError('');
      await cache.invalidateQueries({ queryKey: ['delivery-earnings', token] });
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not submit dispute'),
  });

  function decideAssignment(order: Order, decision: 'accept' | 'reject') {
    if (decision === 'reject') { Alert.alert('Decline assignment', `Decline ${order.publicId}? Dispatch can assign it to another available partner.`, [{ text: 'Keep assignment', style: 'cancel' }, { text: 'Decline', style: 'destructive', onPress: () => assignmentMutation.mutate({ order, decision }) }]); return; }
    assignmentMutation.mutate({ order, decision });
  }
  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    if (status === 'IN_DELIVERY') { arrivalMutation.mutate(order); return; }
    if (status === 'DELIVERED') { setVerificationOrderId(order.id); setVerificationCodeInput(''); return; }
    if (status === 'FAILED_DELIVERY') {
      setFailureReasonOrderId(order.id);
      return;
    }
    setError(''); setNotice(''); statusMutation.mutate({ order, status });
  }
  function returnDamagedPackage(order: Order) {
    Alert.alert('Return package to pharmacy', 'Confirm the package has physically been handed back to pharmacy staff. Pharmacy review is required before another dispatch.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm handover', onPress: () => { void api(`/delivery/orders/${order.id}/return`, token, { method: 'POST', body: '{}' }).then(async () => { setNotice('Return recorded. Pharmacy review is required before dispatch.'); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not record package return.')); } },
    ]);
  }
  async function startTracking(order: Order) {
    setError('');
    try { const foreground = await Location.requestForegroundPermissionsAsync(); if (foreground.status !== 'granted') throw new Error('Allow location while using the app to share an active delivery location.'); const background = await Location.requestBackgroundPermissionsAsync(); if (background.status !== 'granted') throw new Error('Allow background location to share your location while the app is minimized.'); if (Platform.OS === 'android' && Number(Platform.Version) >= 33) { const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS); if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Allow notifications so Android can show the active location service.'); } await SecureStore.setItemAsync('active-delivery-id', order.id); if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK); await Location.startLocationUpdatesAsync(LOCATION_TASK, { accuracy: Location.Accuracy.Balanced, timeInterval: locationIntervalMs, distanceInterval: locationDistanceMeters, pausesUpdatesAutomatically: true, foregroundService: { notificationTitle: 'MediGo delivery active', notificationBody: `Sharing location for ${order.publicId}`, killServiceOnDestroy: true } }); setLocationStatus('Tracking this active delivery'); setNotice('Location is shared for this active delivery only.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start location tracking'); }
  }
  function openMaps(address: string) { if (!address.trim()) { setError('This location is unavailable.'); return; } void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`).catch(() => setError('Could not open a maps app on this device.')); }
  const selected = orders.find((order) => order.id === selectedOrderId) || null;
  const profile = profileQuery.data;
  const unreadCount = notificationsQuery.data?.unreadCount || 0;

  if (splash) return <Animated.View style={[styles.splash, { opacity: splashOpacity }]}><StatusBar barStyle="dark-content" /><Animated.View style={{ transform: [{ translateX: introX }, { translateY: introBounce }] }}><Image source={mascot} style={styles.splashImage} resizeMode="contain" /></Animated.View><Animated.View style={{ opacity: brandOpacity, alignItems: 'center' }}><Text style={styles.brand}>MEDIGO</Text><Text style={styles.tagline}>Your Health, Delivered with Care.</Text></Animated.View><View style={styles.splashLoader}><ActivityIndicator color={C.green} size="small" /><Text style={styles.muted}>Connecting with MediGo.</Text></View></Animated.View>;
  if (!token) return <SafeAreaView style={styles.auth}><StatusBar barStyle="dark-content" /><ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled"><Image source={mascot} style={styles.authLogo} resizeMode="contain" /><Text style={styles.eyebrow}>DELIVERY PARTNER</Text><Text style={styles.authTitle}>Welcome Back</Text><Text style={styles.authSubtitle}>Your next delivery starts here.</Text><Text style={styles.fieldLabel}>Email address</Text><TextInput autoCapitalize="none" keyboardType="email-address" autoComplete="username" accessibilityLabel="Email" placeholder="you@example.com" value={email} onChangeText={setEmail} style={styles.input} /><Text style={styles.fieldLabel}>Password</Text><TextInput secureTextEntry autoComplete="current-password" accessibilityLabel="Password" placeholder="Enter your password" value={password} onChangeText={setPassword} style={styles.input} />{error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}<Pressable accessibilityRole="button" disabled={!email.trim() || !password} style={[styles.primary, (!email.trim() || !password) && styles.disabled]} onPress={() => void signIn()}><Text style={styles.primaryText}>Sign in</Text></Pressable><Text style={styles.authFoot}>Use your approved delivery partner account.</Text></ScrollView></SafeAreaView>;

  const pickupCount = orders.filter((order) => order.status === 'READY').length;
  const activeCount = orders.filter((order) => order.status === 'IN_DELIVERY').length;
  const completedToday = orders.filter((order) => order.status === 'DELIVERED' && order.updatedAt && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length;
  const issueCount = orders.filter((order) => order.status === 'FAILED_DELIVERY').length;

  return <SafeAreaView style={styles.safe}><StatusBar barStyle="dark-content" /><View style={styles.app}><View style={styles.topbar}><View style={styles.brandSmall}><View style={styles.logoTile}><Image source={mascot} style={styles.topLogo} resizeMode="contain" /></View><View><Text style={styles.brandSmallText}>MEDIGO</Text><Text style={styles.brandSmallSub}>DELIVERY PARTNER</Text></View></View><View style={styles.topActions}><Pressable style={[styles.notificationBell, tab === 'notifications' && styles.notificationBellActive]} onPress={() => { setTab('notifications'); setSelectedOrderId(''); }} accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}><Text style={[styles.bellIcon, tab === 'notifications' && styles.bellIconActive]}>🔔</Text>{unreadCount > 0 && <View style={styles.notificationDot}><Text style={styles.notificationDotText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View>}</Pressable><Pressable style={[styles.avatar, tab === 'profile' && styles.avatarActive]} onPress={() => { setTab('profile'); setSelectedOrderId(''); }} accessibilityLabel="Profile"><Text style={[styles.avatarText, tab === 'profile' && styles.avatarTextActive]}>{(profile?.name || 'D').slice(0, 1).toUpperCase()}</Text></Pressable></View></View><ScrollView contentContainerStyle={styles.content}>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      {notice ? <Text style={styles.success} accessibilityRole="status">{notice}</Text> : null}
      {tab === 'home' && <>
        <View style={styles.headingRow}><View><Text style={styles.eyebrow}>OVERVIEW</Text><Text style={styles.title}>Welcome back</Text></View><Pressable onPress={() => void ordersQuery.refetch()} style={styles.refresh}><Text style={styles.link}>↻</Text></Pressable></View>
        <View style={styles.availability}><View style={styles.availabilityLeft}><View style={[styles.dot, profile?.available && styles.dotOnline]} /><View><Text style={styles.availabilityTitle}>{profile?.available ? 'You’re online' : 'You’re offline'}</Text><Text style={styles.availabilityText}>{profile?.available ? 'Ready for medicine delivery assignments' : 'Turn on to receive order assignments'}</Text></View></View><Switch value={!!profile?.available} disabled={availabilityMutation.isPending || !profile?.active} onValueChange={(val) => availabilityMutation.mutate(val)} thumbColor="#fff" trackColor={{ false: '#d7ded9', true: C.green }} /></View>
        <View style={styles.statGrid}>
          <View style={styles.stat}><Text style={styles.statValue}>{pickupCount}</Text><Text style={styles.statLabel}>Ready for pickup</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>{activeCount}</Text><Text style={styles.statLabel}>Out for delivery</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>{completedToday}</Text><Text style={styles.statLabel}>Completed today</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>{issueCount}</Text><Text style={styles.statLabel}>Needs attention</Text></View>
        </View>
        <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Active assignments</Text><Pressable onPress={() => setTab('deliveries')}><Text style={styles.link}>See all ({orders.length})</Text></Pressable></View>
        {ordersQuery.isLoading && !orders.length ? <View style={styles.empty}><ActivityIndicator color={C.green} /><Text style={styles.body}>Loading assignments…</Text></View> : activeOrders.length ? activeOrders.slice(0, 2).map((order) => <OrderCard key={order.id} order={order} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending} />) : <Empty title="No active deliveries" copy="New assignments will appear here when available." onRetry={() => void ordersQuery.refetch()} />}
      </>}
      {tab === 'deliveries' && <><View style={styles.headingRow}><View><Text style={styles.eyebrow}>ASSIGNMENTS</Text><Text style={styles.title}>My deliveries</Text><Text style={styles.subtitle}>Pickup, progress, and handoff details.</Text></View><Pressable onPress={() => void ordersQuery.refetch()} style={styles.refresh}><Text style={styles.link}>↻</Text></Pressable></View><View style={styles.filterRow}>{(['ALL', 'READY', 'IN_DELIVERY'] as Filter[]).map((item) => <Pressable key={item} style={filter === item ? styles.filterActive : styles.filter} onPress={() => setFilter(item)}><Text style={filter === item ? styles.filterTextActive : styles.filterText}>{item === 'ALL' ? 'All' : item === 'READY' ? 'Ready' : 'In progress'}</Text></Pressable>)}</View>{currentFilterOrders.length ? currentFilterOrders.map((order) => <OrderCard key={order.id} order={order} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending} />) : <Empty title="No assignments in this view" copy="Assigned delivery work will appear here when available." onRetry={() => void ordersQuery.refetch()} />}</>}
      {tab === 'history' && <><Text style={styles.eyebrow}>PAST WORK</Text><Text style={styles.title}>Delivery history</Text><Text style={[styles.subtitle, styles.bottomGap]}>Completed and reported deliveries.</Text><TextInput value={historyQuery} onChangeText={setHistoryQuery} placeholder="Search delivery ID" style={styles.input} accessibilityLabel="Search by delivery ID" /><TextInput value={historyDate} onChangeText={setHistoryDate} placeholder="Date · YYYY-MM-DD" style={styles.input} accessibilityLabel="Filter history by date" /><View style={styles.filterRow}>{(['ALL', 'DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'] as const).map((item) => <Pressable key={item} style={historyStatus === item ? styles.filterActive : styles.filter} onPress={() => setHistoryStatus(item)}><Text style={historyStatus === item ? styles.filterTextActive : styles.filterText}>{item === 'ALL' ? 'All' : item === 'FAILED_DELIVERY' ? 'Failed' : item === 'DELIVERED' ? 'Delivered' : 'Cancelled'}</Text></Pressable>)}</View>{currentFilterOrders.length ? currentFilterOrders.map((order) => <OrderCard key={order.id} order={order} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending} history />) : <Empty title="No deliveries match these filters" copy="Try another search, date, or status." onRetry={() => void ordersQuery.refetch()} />}</>}
      {tab === 'earnings' && <>
        <Text style={styles.eyebrow}>PAYMENTS & SETTLEMENTS</Text>
        <Text style={styles.title}>Earnings & payouts</Text>
        {earningsQuery.data?.ledgerConfigured ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Total settled · {earningsQuery.data.currency} {earningsQuery.data.totalSettled?.toFixed(2) || '0.00'}</Text>
              <Text style={styles.body}>Pending settlement · {earningsQuery.data.currency} {earningsQuery.data.pendingSettlement?.toFixed(2) || '0.00'}</Text>
              <Text style={styles.body}>In processing · {earningsQuery.data.currency} {earningsQuery.data.inProcessing?.toFixed(2) || '0.00'}</Text>
              <Text style={styles.muted}>This month · {earningsQuery.data.currency} {earningsQuery.data.month?.toFixed(2) || '0.00'}</Text>
            </View>
            <Text style={styles.body}>{earningsQuery.data.message}</Text>

            {earningsQuery.data.payouts?.length ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionTitle}>Confirmed payouts</Text>
                {earningsQuery.data.payouts.map((payout) => (
                  <View key={payout.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.cardTitle}>{payout.payoutReference}</Text>
                      <Text style={styles.status}>{label(payout.status)}</Text>
                    </View>
                    <Text style={styles.body}>{payout.currency} {payout.amount.toFixed(2)}{payout.settlementReference ? ` · Ref: ${payout.settlementReference}` : ''}</Text>
                    <Text style={styles.muted}>{new Date(payout.createdAt).toLocaleDateString()}</Text>
                    <Pressable
                      style={styles.secondary}
                      onPress={() => {
                        setDisputeTarget({ payoutId: payout.id, reference: payout.payoutReference });
                        setDisputeDescription('');
                      }}
                    >
                      <Text style={styles.secondaryText}>Dispute payout</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            {earningsQuery.data.records.length ? (
              <View style={{ gap: 8, marginTop: 8 }}>
                <Text style={styles.sectionTitle}>Delivery credits</Text>
                {earningsQuery.data.records.map((record) => (
                  <View key={record.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.cardTitle}>{record.orderReference}</Text>
                      <Text style={styles.status}>{label(record.status)}</Text>
                    </View>
                    <Text style={styles.body}>{record.currency} {record.amount.toFixed(2)}{record.payoutReference ? ` · Payout: ${record.payoutReference}` : ''}</Text>
                    <Text style={styles.muted}>{new Date(record.createdAt).toLocaleString()}</Text>
                    {record.status !== 'DISPUTED' && (
                      <Pressable
                        style={styles.secondary}
                        onPress={() => {
                          setDisputeTarget({ earningId: record.id, reference: record.orderReference });
                          setDisputeDescription('');
                        }}
                      >
                        <Text style={styles.secondaryText}>Dispute credit</Text>
                      </Pressable>
                    )}
                  </View>
                ))}
              </View>
            ) : (
              <Empty title="No delivery credits yet" copy="Completed deliveries will appear here after they are credited." onRetry={() => void earningsQuery.refetch()} />
            )}

            {earningsQuery.data.disputes?.length ? (
              <View style={{ gap: 8, marginTop: 8 }}>
                <Text style={styles.sectionTitle}>Disputes & resolutions</Text>
                {earningsQuery.data.disputes.map((dispute) => (
                  <View key={dispute.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.cardTitle}>{dispute.reason.replaceAll('_', ' ')}</Text>
                      <Text style={styles.status}>{dispute.status}</Text>
                    </View>
                    <Text style={styles.body}>{dispute.description}</Text>
                    {dispute.resolutionNotes ? (
                      <Text style={styles.warning}>Admin note: {dispute.resolutionNotes}</Text>
                    ) : null}
                    <Text style={styles.muted}>Submitted {new Date(dispute.createdAt).toLocaleString()}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Dispute Modal/Form */}
            {disputeTarget ? (
              <View style={[styles.card, { borderColor: C.green, borderWidth: 1.5 }]}>
                <Text style={styles.eyebrow}>RAISE DISPUTE</Text>
                <Text style={styles.cardTitle}>Inquiry for {disputeTarget.reference}</Text>
                <Text style={styles.fieldLabel}>Dispute reason</Text>
                {[
                  ['Incorrect amount', 'INCORRECT_AMOUNT'],
                  ['Missing payout', 'MISSING_PAYOUT'],
                  ['Delayed settlement', 'DELAYED_SETTLEMENT'],
                  ['Other inquiry', 'OTHER'],
                ].map(([lbl, val]) => (
                  <Pressable
                    key={val}
                    style={disputeReason === val ? styles.filterActive : styles.filter}
                    onPress={() => setDisputeReason(val as any)}
                  >
                    <Text style={disputeReason === val ? styles.filterTextActive : styles.filterText}>{lbl}</Text>
                  </Pressable>
                ))}
                <Text style={styles.fieldLabel}>Details</Text>
                <TextInput
                  value={disputeDescription}
                  onChangeText={setDisputeDescription}
                  placeholder="Explain the discrepancy..."
                  multiline
                  style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
                />
                <Primary
                  title="Submit dispute"
                  busy={disputeMutation.isPending}
                  onPress={() => {
                    if (disputeDescription.trim().length < 5) {
                      setError('Enter at least five characters describing the dispute.');
                      return;
                    }
                    disputeMutation.mutate();
                  }}
                />
                <Pressable style={styles.secondary} onPress={() => setDisputeTarget(null)}>
                  <Text style={styles.secondaryText}>Cancel</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Ledger not configured</Text>
            <Text style={styles.body}>{earningsQuery.data?.message || 'Checking the earnings ledger…'}</Text>
          </View>
        )}
      </>}
      {tab === 'support' && <><Text style={styles.eyebrow}>HELP</Text><Text style={styles.title}>Help & support</Text><View style={styles.card}><Text style={styles.fieldLabel}>Issue type</Text>{[['Delivery problem','DELIVERY_PROBLEM'],['Damaged or missing package','PACKAGE_DAMAGED_OR_MISSING'],['Vehicle issue','VEHICLE_ISSUE'],['Earnings discrepancy','EARNINGS_DISCREPANCY'],['Other','OTHER']].map(([lbl,category])=><Pressable key={category} style={supportCategory===category?styles.filterActive:styles.filter} onPress={()=>setSupportCategory(category)}><Text style={supportCategory===category?styles.filterTextActive:styles.filterText}>{lbl}</Text></Pressable>)}<TextInput value={supportMessage} onChangeText={setSupportMessage} placeholder="Describe the issue" multiline maxLength={2000} style={[styles.input,{minHeight:92,textAlignVertical:'top'}]} accessibilityLabel="Support request details" /><Primary title="Submit support request" busy={supportMutation.isPending} onPress={()=>{if(supportMessage.trim().length<5){setError('Add at least five characters describing the issue.');return;}supportMutation.mutate();}} /></View><Text style={styles.sectionTitle}>My support requests</Text>{supportQuery.isLoading?<View style={styles.empty}><ActivityIndicator color={C.green} /><Text style={styles.body}>Loading support requests…</Text></View>:supportQuery.data?.length?supportQuery.data.map((ticket)=><View key={ticket.id} style={styles.card}><Text style={styles.eyebrow}>{label(ticket.category)} · {label(ticket.status)}</Text><Text style={styles.body}>{text(ticket.message, 'No details provided.')}</Text>{ticket.response&&<Text style={styles.body}>Support response: {ticket.response}</Text>}<Text style={styles.muted}>{dateTime(ticket.createdAt)}</Text></View>):<Empty title="No support requests yet" copy="Submit a request and its status will appear here." onRetry={()=>void supportQuery.refetch()} />}</>}
      {tab === 'notifications' && <><Text style={styles.eyebrow}>UPDATES</Text><Text style={styles.title}>Notifications</Text><Text style={styles.subtitle}>{notificationsQuery.data?.unreadCount || 0} unread · Refreshes while this screen is open.</Text>{notificationsQuery.isLoading ? <View style={styles.empty}><ActivityIndicator color={C.green} /><Text style={styles.body}>Loading notifications…</Text></View> : notificationsQuery.data?.data.length ? notificationsQuery.data.data.map((item) => <View key={item.id} style={styles.card}><Text style={styles.eyebrow}>{new Date(item.createdAt).toLocaleString()}</Text><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.body}>{item.message}</Text>{item.resourceType === 'Order' && item.resourceId && <Pressable style={styles.secondary} onPress={() => { setTab('deliveries'); setSelectedOrderId(item.resourceId!); void api(`/delivery/notifications/${item.id}/read`, token, { method: 'PATCH', body: '{}' }).then(() => cache.invalidateQueries({ queryKey: ['delivery-notifications', token] })); void ordersQuery.refetch(); }}><Text style={styles.secondaryText}>View delivery</Text></Pressable>}{!item.readAt && <Pressable style={styles.secondary} onPress={() => void api(`/delivery/notifications/${item.id}/read`, token, { method: 'PATCH', body: '{}' }).then(() => cache.invalidateQueries({ queryKey: ['delivery-notifications', token] })).catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not mark as read'))}><Text style={styles.secondaryText}>Mark as read</Text></Pressable>}</View>) : <Empty title="You’re all caught up" copy="New assignments and delivery changes will appear here." onRetry={() => void notificationsQuery.refetch()} />}</>}
      {tab === 'profile' && <><Text style={styles.eyebrow}>YOUR ACCOUNT</Text><Text style={styles.title}>Profile</Text><View style={styles.card}><View style={styles.profileHead}><View style={[styles.avatar, styles.avatarLarge]}><Text style={styles.avatarText}>{(profile?.name || 'D').slice(0, 1).toUpperCase()}</Text></View><View><Text style={styles.cardTitle}>{profile?.name || 'Delivery partner'}</Text><Text style={styles.body}>{profile?.active ? 'Active account' : 'Account unavailable'}</Text></View></View><Info label="Partner ID" value={profile?.id || '—'} /><Info label="Registered email" value={profile?.email || '—'} /><Info label="Phone" value={profile?.phone || 'Not available'} /><Info label="Vehicle" value={profile?.vehicleType?.replaceAll('_', ' ') || 'Not provided'} /><Info label="Service area" value={profile?.area || 'Not provided'} /><Info label="Availability" value={profile?.available ? 'Online' : 'Offline'} /><Info label="GPS permission" value={locationStatus} /><Pressable style={styles.secondary} onPress={() => void Linking.openSettings()}><Text style={styles.secondaryText}>Location settings</Text></Pressable><Text style={styles.body}>Location is shared only during an active delivery after you enable tracking.</Text><Pressable style={styles.secondary} onPress={() => void signOut()}><Text style={styles.secondaryText}>Sign out</Text></Pressable></View></>}

      {/* Selected Order Details */}
      {selected && (
        <View style={styles.card}>
          <View style={styles.sectionHead}>
            <View>
              <Text style={styles.eyebrow}>DELIVERY DETAILS</Text>
              <Text style={styles.sectionTitle}>{selected.publicId}</Text>
            </View>
            <Pressable onPress={() => { setSelectedOrderId(''); setFailureReasonOrderId(''); setVerificationOrderId(''); setHandoverOrderId(''); }}>
              <Text style={styles.link}>Close</Text>
            </Pressable>
          </View>
          <OrderInfo order={selected} onMaps={openMaps} detailed />

          {selected.status === 'READY' && selected.deliveryAssignments?.[0]?.status === 'ASSIGNED' && (
            <>
              <Primary title="Accept delivery" busy={assignmentMutation.isPending} onPress={() => decideAssignment(selected, 'accept')} />
              <Pressable style={styles.secondary} onPress={() => decideAssignment(selected, 'reject')}>
                <Text style={styles.secondaryText}>Decline assignment</Text>
              </Pressable>
            </>
          )}

          {selected.status === 'READY' && selected.deliveryAssignments?.[0]?.status === 'ACCEPTED' && (
            <Primary title="Confirm arrival at pharmacy" busy={arrivalMutation.isPending} onPress={() => arrivalMutation.mutate(selected)} />
          )}

          {selected.status === 'READY' && selected.deliveryAssignments?.[0]?.status === 'ARRIVED_AT_PHARMACY' && (
            <Primary
              title="Inspect & confirm package handover"
              busy={pickupMutation.isPending}
              onPress={() => {
                setHandoverOrderId(selected.id);
                setHandoverIntegrityChecked(false);
                setHandoverTempInput('');
              }}
            />
          )}

          {/* Handover Inspection Box */}
          {handoverOrderId === selected.id && (
            <View style={[styles.card, { borderColor: C.green, borderWidth: 1.5 }]}>
              <Text style={styles.eyebrow}>HANDOVER INSPECTION</Text>
              <Text style={styles.cardTitle}>Verify package before pickup</Text>

              {selected.handlingInstructions ? (
                <Text style={styles.warning}>Special handling: {selected.handlingInstructions}</Text>
              ) : null}

              {selected.requiresTemperatureControl ? (
                <Text style={[styles.body, { color: '#0277bd', fontWeight: '700' }]}>❄ Cold Chain Item · Temperature monitored</Text>
              ) : null}

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
                <Switch
                  value={handoverIntegrityChecked}
                  onValueChange={setHandoverIntegrityChecked}
                  trackColor={{ false: '#d7ded9', true: C.green }}
                />
                <Text style={[styles.body, { flex: 1, fontWeight: '700' }]}>
                  Package seal is intact and undamaged
                </Text>
              </View>

              {selected.requiresTemperatureControl ? (
                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Handover Temperature (°C)</Text>
                  <TextInput
                    value={handoverTempInput}
                    onChangeText={setHandoverTempInput}
                    keyboardType="numeric"
                    placeholder="e.g. 4.0"
                    style={styles.input}
                  />
                </View>
              ) : null}

              <Primary
                title="Confirm handover & start delivery"
                busy={pickupMutation.isPending}
                onPress={() => {
                  if (!handoverIntegrityChecked) {
                    setError('You must confirm package integrity before accepting handover.');
                    return;
                  }
                  let temp: number | undefined;
                  if (handoverTempInput.trim()) {
                    const parsed = parseFloat(handoverTempInput);
                    if (isNaN(parsed) || parsed < -50 || parsed > 50) {
                      setError('Enter a valid temperature between -50°C and 50°C.');
                      return;
                    }
                    temp = parsed;
                  }
                  pickupMutation.mutate({ order: selected, temperature: temp });
                }}
              />
              <Pressable style={styles.secondary} onPress={() => setHandoverOrderId('')}>
                <Text style={styles.secondaryText}>Cancel</Text>
              </Pressable>
            </View>
          )}

          {selected.status === 'IN_DELIVERY' && (
            <>
              <Pressable style={styles.secondary} onPress={() => startTracking(selected)}>
                <Text style={styles.secondaryText}>Share location for this delivery</Text>
              </Pressable>
              <Primary title="Confirm delivery" busy={statusMutation.isPending} onPress={() => updateStatus(selected, 'DELIVERED')} />
              <Pressable style={styles.secondary} onPress={() => updateStatus(selected, 'FAILED_DELIVERY')}>
                <Text style={styles.secondaryText}>Report delivery issue</Text>
              </Pressable>

              {verificationOrderId === selected.id && (
                <View>
                  <Text style={styles.fieldLabel}>Enter the customer’s six-digit delivery code</Text>
                  <TextInput value={verificationCodeInput} onChangeText={setVerificationCodeInput} keyboardType="number-pad" maxLength={6} accessibilityLabel="Customer delivery code" style={styles.input} />
                  <Primary title="Verify code and complete" busy={statusMutation.isPending} onPress={() => { if (!/^\d{6}$/.test(verificationCodeInput)) { setError('Enter the six-digit customer delivery code.'); return; } statusMutation.mutate({ order: selected, status: 'DELIVERED', verificationCode: verificationCodeInput }); }} />
                  <Pressable style={styles.secondary} onPress={() => setVerificationOrderId('')}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                </View>
              )}

              {failureReasonOrderId === selected.id && (
                <View>
                  <Text style={styles.fieldLabel}>Select failure reason</Text>
                  {[
                    ['Customer unavailable', 'CUSTOMER_UNAVAILABLE'],
                    ['Incorrect address', 'INCORRECT_ADDRESS'],
                    ['Customer refused', 'CUSTOMER_REFUSED'],
                    ['OTP verification failed', 'OTP_FAILURE'],
                    ['Package damaged', 'PACKAGE_DAMAGED'],
                    ['Package missing', 'PACKAGE_MISSING'],
                    ['Other', 'OTHER'],
                  ].map(([lbl, reason]) => (
                    <Pressable key={reason} style={styles.secondary} disabled={statusMutation.isPending} onPress={() => { setFailureReasonOrderId(''); statusMutation.mutate({ order: selected, status: 'FAILED_DELIVERY', failureReason: reason }); }}>
                      <Text style={styles.secondaryText}>{lbl}</Text>
                    </Pressable>
                  ))}
                  <Pressable style={styles.secondary} onPress={() => setFailureReasonOrderId('')}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                </View>
              )}
            </>
          )}

          {selected.status === 'FAILED_DELIVERY' && ['PACKAGE_DAMAGED', 'PACKAGE_MISSING'].includes(selected.deliveryAttempts?.[0]?.reason || '') && (
            <Primary title="Confirm return to pharmacy" busy={statusMutation.isPending} onPress={() => returnDamagedPackage(selected)} />
          )}
        </View>
      )}
    </ScrollView>
    <View style={styles.bottomNav}>
      {(['home', 'deliveries', 'history', 'earnings', 'support'] as const).map((item) => (
        <Pressable key={item} style={styles.navButton} onPress={() => { setTab(item); setSelectedOrderId(''); }}>
          <Text style={[styles.navIcon, tab === item && styles.navActive]}>{({ home: '⌂', deliveries: '▣', history: '◷', earnings: '₹', support: '?' })[item]}</Text>
          <Text style={[styles.navLabel, tab === item && styles.navActive]}>{({ home: 'Home', deliveries: 'Deliveries', history: 'History', earnings: 'Earn', support: 'Help' })[item]}</Text>
        </Pressable>
      ))}
    </View>
  </View></SafeAreaView>;
}

const C = { green: '#176447', dark: '#0f4430', soft: '#e8f5ed', ink: '#182c28', muted: '#78877f', border: '#e5ece7', bg: '#f5f8f5' };
function Empty({ title, copy, onRetry }: { title: string; copy: string; onRetry: () => void }) { return <View style={styles.empty}><Text style={styles.emptyIcon}>✓</Text><Text style={styles.cardTitle}>{title}</Text><Text style={styles.body}>{copy}</Text><Pressable style={styles.secondary} onPress={onRetry}><Text style={styles.secondaryText}>Refresh assignments</Text></Pressable></View>; }
function Primary({ title, busy, onPress }: { title: string; busy: boolean; onPress: () => void }) { return <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={onPress}><Text style={styles.primaryText}>{busy ? 'Updating…' : title}</Text></Pressable>; }
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

function OrderInfo({ order, onMaps, detailed = false }: { order: Order; onMaps: (address: string) => void; detailed?: boolean }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const dropoff = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const phone = order.customer?.phone;
  return <>
    {order.requiresTemperatureControl ? (
      <Text style={[styles.body, { color: '#0277bd', fontWeight: '700' }]}>❄ Temperature-Controlled Item</Text>
    ) : null}
    {order.handlingInstructions ? (
      <Text style={styles.warning}>Handling: {order.handlingInstructions}</Text>
    ) : null}
    {order.handoverTemperature !== null && order.handoverTemperature !== undefined ? (
      <Text style={[styles.body, { color: '#0277bd' }]}>Handover recorded temp: {order.handoverTemperature}°C</Text>
    ) : null}
    <View style={styles.route}><View style={styles.routeDot}><Text style={styles.routeNumber}>1</Text></View><View style={styles.routeInfo}><Text style={styles.routeLabel}>PICKUP</Text><Text style={styles.body}>{pickupAddress || 'Pickup details unavailable'}</Text><Pressable onPress={() => onMaps(pickupAddress)}><Text style={styles.link}>Navigate to pharmacy ↗</Text></Pressable></View></View>
    <View style={styles.route}><View style={styles.routeDot}><Text style={styles.routeNumber}>2</Text></View><View style={styles.routeInfo}><Text style={styles.routeLabel}>DROP-OFF</Text><Text style={styles.cardTitle}>{order.customer?.name || 'Customer'}</Text>{detailed && phone && <Pressable onPress={() => void Linking.openURL(`tel:${phone}`)}><Text style={styles.link}>Call customer · {phone}</Text></Pressable>}<Text style={styles.body}>{dropoff || 'Delivery address unavailable'}</Text><Pressable onPress={() => onMaps(dropoff)}><Text style={styles.link}>Navigate to customer ↗</Text></Pressable></View></View>
    {detailed && <Text style={styles.body}>Assigned {new Date(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt || Date.now()).toLocaleString()}{'\n'}Order reference · {order.publicId}</Text>}
  </>;
}

function OrderCard({ order, onMaps, onStatus, onPickup, onDecision, onTrack, onDetails, busy, history = false }: { order: Order; onMaps: (address: string) => void; onStatus: (order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') => void; onPickup: (order: Order) => void; onDecision: (order: Order, decision: 'accept' | 'reject') => void; onTrack: (order: Order) => void; onDetails: () => void; busy: boolean; history?: boolean }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const dropoff = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const assignmentStatus = order.deliveryAssignments?.[0]?.status || 'ASSIGNED';
  return <View style={styles.card}>
    <View style={styles.cardTop}>
      <View>
        <Text style={styles.routeLabel}>ORDER REFERENCE</Text>
        <Text style={styles.cardTitle}>{text(order.publicId, 'Order unavailable')}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {order.requiresTemperatureControl ? <Text style={{ fontSize: 9, color: '#0277bd', fontWeight: '700' }}>❄ Cold</Text> : null}
        <Text style={styles.status}>{label(order.status)}</Text>
      </View>
    </View>
    {order.handlingInstructions ? (
      <Text style={styles.warning}>Handling: {order.handlingInstructions}</Text>
    ) : null}
    <Text style={styles.body}>Assigned {dateTime(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt)}</Text>
    <OrderInfo order={order} onMaps={onMaps} />
    <View style={styles.buttonRow}>
      <Pressable style={styles.secondary} onPress={onDetails}>
        <Text style={styles.secondaryText}>{history ? 'View summary' : 'View details'}</Text>
      </Pressable>
      {!history && order.status === 'READY' && assignmentStatus === 'ASSIGNED' && (
        <>
          <Primary title="Accept delivery" busy={busy} onPress={() => onDecision(order, 'accept')} />
          <Pressable disabled={busy} style={styles.secondary} onPress={() => onDecision(order, 'reject')}>
            <Text style={styles.secondaryText}>Decline</Text>
          </Pressable>
        </>
      )}
      {!history && order.status === 'READY' && assignmentStatus === 'ACCEPTED' && (
        <Primary title="Confirm arrival at pharmacy" busy={busy} onPress={() => onStatus(order, 'IN_DELIVERY')} />
      )}
      {!history && order.status === 'READY' && assignmentStatus === 'ARRIVED_AT_PHARMACY' && (
        <Primary title="Inspect & confirm handover" busy={busy} onPress={() => onPickup(order)} />
      )}
      {!history && order.status === 'IN_DELIVERY' && (
        <>
          <Pressable style={styles.secondary} onPress={() => onTrack(order)}>
            <Text style={styles.secondaryText}>Share location</Text>
          </Pressable>
          <Primary title="Confirm delivery" busy={busy} onPress={() => onStatus(order, 'DELIVERED')} />
        </>
      )}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0, backgroundColor: '#fff' }, app: { flex: 1, backgroundColor: C.bg }, splash: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }, splashImage: { width: 190, height: 150 }, splashLoader: { position: 'absolute', bottom: 48, alignItems: 'center', gap: 8 }, brand: { marginTop: 11, color: C.green, fontSize: 31, fontWeight: '900', letterSpacing: 3 }, tagline: { marginTop: 4, color: '#5e7569', fontSize: 13, fontWeight: '600' },
  auth: { flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0, backgroundColor: C.bg }, authContent: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 }, authLogo: { alignSelf: 'center', width: 92, height: 82, marginBottom: 5 }, eyebrow: { color: C.green, fontSize: 9, fontWeight: '800', letterSpacing: 1.35 }, authTitle: { color: C.ink, textAlign: 'center', fontSize: 26, fontWeight: '800' }, authSubtitle: { marginTop: -7, marginBottom: 10, color: C.muted, textAlign: 'center', fontSize: 12 }, fieldLabel: { color: '#52675b', fontSize: 11, fontWeight: '700' }, input: { minHeight: 46, paddingHorizontal: 12, borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, backgroundColor: '#fff', color: C.ink }, authFoot: { marginTop: 4, color: '#8b978f', textAlign: 'center', fontSize: 10 },
  topbar: { height: 58, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.border }, brandSmall: { flexDirection: 'row', alignItems: 'center', gap: 9 }, logoTile: { width: 39, height: 39, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }, topLogo: { width: 40, height: 40 }, brandSmallText: { color: C.ink, fontSize: 16, fontWeight: '900', letterSpacing: .1 }, brandSmallSub: { marginTop: 2, color: '#829188', fontSize: 7, fontWeight: '800', letterSpacing: 1.15 }, topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 }, notificationBell: { position: 'relative', width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce6df', alignItems: 'center', justifyContent: 'center' }, notificationBellActive: { backgroundColor: C.soft, borderColor: C.green }, bellIcon: { fontSize: 16, color: '#607168' }, bellIconActive: { color: C.green }, notificationDot: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#e74c3c', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }, notificationDotText: { color: '#fff', fontSize: 8, fontWeight: '800', lineHeight: 10 }, avatar: { width: 36, height: 36, borderRadius: 20, backgroundColor: C.soft, borderWidth: 1, borderColor: '#d9ebdf', alignItems: 'center', justifyContent: 'center' }, avatarActive: { backgroundColor: C.green, borderColor: C.green }, avatarText: { color: C.green, fontWeight: '800', fontSize: 13 }, avatarTextActive: { color: '#fff' }, content: { paddingHorizontal: 16, paddingTop: 13, paddingBottom: 25, gap: 13 }, headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { marginTop: 4, color: C.ink, fontSize: 24, fontWeight: '800' }, subtitle: { marginTop: 4, color: C.muted, fontSize: 11, lineHeight: 17 }, refresh: { width: 38, height: 38, borderRadius: 9, backgroundColor: '#fff', borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }, link: { color: C.green, fontSize: 11, fontWeight: '700' },
  availability: { minHeight: 63, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, availabilityLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 }, dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#bdc7c0' }, dotOnline: { backgroundColor: '#70b94b' }, availabilityTitle: { color: C.ink, fontSize: 12, fontWeight: '700' }, availabilityText: { marginTop: 3, color: C.muted, fontSize: 9 }, statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, stat: { width: '48%', minHeight: 81, padding: 11, borderWidth: 1, borderColor: C.border, borderRadius: 9, backgroundColor: '#fff' }, statValue: { color: C.ink, fontSize: 21, fontWeight: '800' }, statLabel: { marginTop: 4, color: C.muted, fontSize: 9 }, sectionHead: { marginTop: 6, marginBottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { marginTop: 4, color: C.ink, fontSize: 16, fontWeight: '700' },
  card: { gap: 10, padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 11, backgroundColor: '#fff' }, cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, cardTitle: { color: C.ink, fontSize: 13, fontWeight: '700' }, body: { color: '#687a70', fontSize: 10, lineHeight: 16 }, status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 15, backgroundColor: C.soft, color: C.green, fontSize: 9, fontWeight: '700' }, route: { flexDirection: 'row', gap: 10, paddingTop: 5 }, routeDot: { width: 21, height: 21, borderRadius: 11, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }, routeNumber: { color: C.green, fontSize: 9, fontWeight: '800' }, routeInfo: { flex: 1, gap: 4 }, routeLabel: { color: '#94a199', fontSize: 8, fontWeight: '800', letterSpacing: 1 }, buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, primary: { minHeight: 42, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 8, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: '#fff', fontSize: 10, fontWeight: '700', textAlign: 'center' }, disabled: { opacity: .55 }, secondary: { minHeight: 38, paddingHorizontal: 11, paddingVertical: 9, borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, secondaryText: { color: '#365548', fontSize: 10, fontWeight: '700' },
  filterRow: { flexDirection: 'row', gap: 7 }, filter: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#dce6df', borderRadius: 20, backgroundColor: '#fff' }, filterActive: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.green, borderRadius: 20, backgroundColor: C.green }, filterText: { color: '#617269', fontSize: 9, fontWeight: '600' }, filterTextActive: { color: '#fff', fontSize: 9, fontWeight: '700' }, empty: { minHeight: 170, padding: 19, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 9 }, emptyIcon: { color: C.green, fontSize: 21 }, bottomGap: { marginBottom: 5 },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 13, borderBottomWidth: 1, borderColor: '#edf1ee' }, avatarLarge: { width: 52, height: 52, borderRadius: 26 }, info: { paddingVertical: 10, borderBottomWidth: 1, borderColor: '#f0f3f1', flexDirection: 'row', justifyContent: 'space-between', gap: 8 }, infoLabel: { color: '#859189', fontSize: 10 }, infoValue: { flexShrink: 1, color: '#34493d', fontSize: 10, fontWeight: '600', textAlign: 'right' }, warning: { padding: 11, borderRadius: 8, backgroundColor: '#fff5d8', color: '#72591d', fontSize: 10, lineHeight: 16 }, error: { padding: 11, borderRadius: 8, backgroundColor: '#fbefee', color: '#9c4944', fontSize: 10, lineHeight: 16 }, success: { padding: 11, borderRadius: 8, backgroundColor: '#edf7f0', color: C.green, fontSize: 10 }, muted: { color: C.muted, fontSize: 10 }, bottomNav: { minHeight: 59, paddingHorizontal: 3, paddingTop: 6, paddingBottom: 4, borderTopWidth: 1, borderColor: C.border, backgroundColor: '#fff', flexDirection: 'row', justifyContent: 'space-around' }, navButton: { minWidth: 0, flex: 1, alignItems: 'center', gap: 2 }, navIcon: { color: '#829087', fontSize: 18 }, navLabel: { color: '#829087', fontSize: 7 }, navActive: { color: C.green, fontWeight: '800' },
});

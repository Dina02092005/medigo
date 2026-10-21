import { useEffect, useState, type FormEvent } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

type Medicine = { id: string; name: string; strength: string; dosageForm: string };
type Pharmacy = { id: string; name: string; area: string };
type Order = { id: string; publicId: string; status: string; createdAt: string; items: Array<{ id: string; description: string; quantity: number }>; estimates: Array<{ id: string; total: string; version: number }> };
type User = { id: string; role: string; email: string };
type Upload = { uri: string; name: string; mimeType: string };

const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

async function api<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const response = await fetch(`${apiBase}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

export default function App() {
  const [token, setToken] = useState('');
  const [user, setUser] = useState<User>();
  const [orders, setOrders] = useState<Order[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [selectedMedicine, setSelectedMedicine] = useState('');
  const [selectedPharmacy, setSelectedPharmacy] = useState('');
  const [upload, setUpload] = useState<Upload>();
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Chennai');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { void SecureStore.getItemAsync('medigo-token').then((saved) => { if (saved) setToken(saved); }); }, []);
  useEffect(() => { if (token) void load(); }, [token]);

  async function load() {
    setBusy(true);
    try {
      const [orderResult, medicineResult, pharmacyResult] = await Promise.all([
        api<{ data: Order[] }>('/orders?page=1&limit=50', token),
        api<Medicine[]>('/medicines', token),
        api<Pharmacy[]>('/pharmacies', token),
      ]);
      setOrders(orderResult.data);
      setMedicines(medicineResult);
      setPharmacies(pharmacyResult);
      setSelectedMedicine((current) => current || medicineResult[0]?.id || '');
      setSelectedPharmacy((current) => current || pharmacyResult[0]?.id || '');
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load your account'); }
    finally { setBusy(false); }
  }

  async function signIn(form: FormData) {
    setBusy(true);
    try {
      const result = await fetch(`${apiBase}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      const session = await result.json();
      if (!result.ok) throw new Error(session.message || 'Sign in failed');
      if (session.user.role !== 'CUSTOMER') throw new Error('Sign in with a customer account');
      await SecureStore.setItemAsync('medigo-token', session.accessToken);
      setUser(session.user);
      setToken(session.accessToken);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
    finally { setBusy(false); }
  }

  async function createOrder() {
    if (!selectedMedicine && !upload) { setError('Choose a medicine or attach a prescription'); return; }
    const data = new FormData();
    data.append('phone', phone);
    data.append('line1', line1);
    data.append('area', area);
    data.append('city', city);
    data.append('pharmacyId', selectedPharmacy);
    data.append('items', JSON.stringify(selectedMedicine ? [{ medicineId: selectedMedicine, quantity: 1 }] : []));
    if (upload) data.append('prescription', { uri: upload.uri, name: upload.name, type: upload.mimeType } as unknown as Blob);
    try {
      await api('/customer/orders', token, { method: 'POST', body: data });
      setUpload(undefined);
      setError('Order submitted. Pharmacy review remains a professional decision.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit the order'); }
  }

  async function choosePrescription() {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true });
    if (!result.canceled) {
      const file = result.assets[0];
      setUpload({ uri: file.uri, name: file.name, mimeType: file.mimeType || 'application/octet-stream' });
    }
  }

  async function decide(order: Order, decision: 'APPROVED' | 'CANCELLED') {
    const estimate = order.estimates[0];
    if (!estimate) return;
    try { await api(`/orders/${order.id}/decision`, token, { method: 'POST', body: JSON.stringify({ estimateId: estimate.id, decision }) }); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record your decision'); }
  }

  async function signOut() { await SecureStore.deleteItemAsync('medigo-token'); setToken(''); setUser(undefined); }

  if (!token) return <ScrollView contentContainerStyle={styles.screen}><Text style={styles.kicker}>MEDIGO CUSTOMER</Text><Text style={styles.title}>Order medicines from trusted pharmacies</Text><Text style={styles.copy}>Sign in to create an order and follow pharmacy updates.</Text><LoginForm busy={busy} error={error} onSubmit={signIn} /></ScrollView>;

  return <ScrollView contentContainerStyle={styles.screen}><View style={styles.header}><View><Text style={styles.kicker}>MEDIGO CUSTOMER</Text><Text style={styles.title}>Your orders</Text></View><Pressable onPress={() => void signOut()}><Text style={styles.link}>Sign out</Text></Pressable></View><Text style={styles.copy}>{user?.email || 'Your private order history'}</Text>{error ? <Text style={styles.notice}>{error}</Text> : null}
    <View style={styles.card}><Text style={styles.heading}>Place an order</Text><TextInput placeholder="Phone number" keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={styles.input} /><TextInput placeholder="Delivery address" value={line1} onChangeText={setLine1} style={styles.input} /><TextInput placeholder="Area" value={area} onChangeText={setArea} style={styles.input} /><TextInput placeholder="City" value={city} onChangeText={setCity} style={styles.input} />
      <Text style={styles.label}>Medicine</Text>{medicines.slice(0, 40).map((medicine) => <Pressable key={medicine.id} onPress={() => setSelectedMedicine(medicine.id)} style={selectedMedicine === medicine.id ? styles.choiceActive : styles.choice}><Text>{medicine.name} {medicine.strength} · {medicine.dosageForm}</Text></Pressable>)}
      <Text style={styles.label}>Pharmacy</Text>{pharmacies.map((pharmacy) => <Pressable key={pharmacy.id} onPress={() => setSelectedPharmacy(pharmacy.id)} style={selectedPharmacy === pharmacy.id ? styles.choiceActive : styles.choice}><Text>{pharmacy.name} · {pharmacy.area}</Text></Pressable>)}
      <Pressable style={styles.secondary} onPress={() => void choosePrescription()}><Text>{upload?.name || 'Attach prescription (PDF, JPG, PNG)'}</Text></Pressable><Pressable style={styles.primary} onPress={() => void createOrder()}><Text style={styles.primaryText}>Submit order</Text></Pressable>
    </View>
    <View style={styles.header}><Text style={styles.heading}>Order history</Text><Pressable onPress={() => void load()}><Text style={styles.link}>Refresh</Text></Pressable></View>{busy ? <ActivityIndicator color="#26735c" /> : orders.map((order) => <View style={styles.card} key={order.id}><Text style={styles.heading}>{order.publicId}</Text><Text style={styles.status}>{order.status.replaceAll('_', ' ')}</Text>{order.items.map((item) => <Text style={styles.copy} key={item.id}>{item.description} × {item.quantity}</Text>)}{order.estimates?.[0] && <><Text style={styles.copy}>Estimate v{order.estimates[0].version} · ₹{order.estimates[0].total}</Text>{order.status === 'ESTIMATED' && <View style={styles.actions}><Pressable style={styles.primary} onPress={() => void decide(order, 'APPROVED')}><Text style={styles.primaryText}>Approve estimate</Text></Pressable><Pressable style={styles.secondary} onPress={() => void decide(order, 'CANCELLED')}><Text>Cancel</Text></Pressable></View>}</>}</View>)}
  </ScrollView>;
}

function LoginForm({ busy, error, onSubmit }: { busy: boolean; error: string; onSubmit: (form: FormData) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return <View style={styles.card}><TextInput autoCapitalize="none" keyboardType="email-address" placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} /><TextInput secureTextEntry placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} />{error ? <Text style={styles.notice}>{error}</Text> : null}<Pressable style={styles.primary} disabled={busy} onPress={() => { const form = new FormData(); form.append('email', email); form.append('password', password); onSubmit(form); }}><Text style={styles.primaryText}>{busy ? 'Signing in…' : 'Sign in'}</Text></Pressable></View>;
}

const styles = StyleSheet.create({ screen: { flexGrow: 1, backgroundColor: '#f5f8f6', padding: 20, paddingTop: 54, gap: 14 }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, kicker: { color: '#26735c', fontWeight: '700', letterSpacing: 1.2, fontSize: 11 }, title: { color: '#1b3228', fontWeight: '800', fontSize: 27, marginTop: 6 }, heading: { color: '#1b3228', fontWeight: '700', fontSize: 17 }, copy: { color: '#728278', fontSize: 13, lineHeight: 20 }, card: { backgroundColor: '#fff', padding: 17, borderRadius: 14, gap: 11, borderWidth: 1, borderColor: '#e5ece7' }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11 }, label: { color: '#607268', fontWeight: '700', marginTop: 5 }, choice: { padding: 10, borderWidth: 1, borderColor: '#e2eae4', borderRadius: 8 }, choiceActive: { padding: 10, borderWidth: 1, borderColor: '#26735c', borderRadius: 8, backgroundColor: '#eff7f1' }, primary: { backgroundColor: '#26735c', padding: 12, borderRadius: 8, alignItems: 'center' }, primaryText: { color: '#fff', fontWeight: '700' }, secondary: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#dce6df', alignItems: 'center' }, link: { color: '#26735c', fontWeight: '700' }, notice: { color: '#9a544d', backgroundColor: '#fbefee', padding: 10, borderRadius: 8 }, status: { color: '#26735c', fontWeight: '700' }, actions: { flexDirection: 'row', gap: 8 } });

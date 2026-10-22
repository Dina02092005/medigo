import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const mascotLogo = require('../assets/medigo-mascot.png');

type Medicine = { id: string; name: string; strength: string; dosageForm: string };
type Pharmacy = { id: string; name: string; area: string };
type EstimateItem = { id: string; description: string; quantity: number; unitPrice: string; lineTotal: string };
type Estimate = { id: string; version: number; total: string; items: EstimateItem[]; expiresAt?: string; note?: string };
type DeliveryLocation = { latitude: string | number; longitude: string | number; recordedAt: string };
type DeliveryPartner = { id: string; name: string; phone: string };
type DeliveryAssignment = { partner: DeliveryPartner; locations?: DeliveryLocation[] };
type OrderItem = { id: string; description: string; quantity: number };
type StatusHistory = { toStatus: string; createdAt: string; note?: string };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  items: OrderItem[];
  estimates: Estimate[];
  pharmacyAssignments?: Array<{ pharmacy: Pharmacy }>;
  deliveryAssignments?: DeliveryAssignment[];
  statusHistory?: StatusHistory[];
  address?: { line1: string; area: string; city: string; postalCode?: string };
};
type User = { id: string; role: string; email: string; name?: string };
type Upload = { uri: string; name: string; mimeType: string; size?: number };
type SelectedMedicineItem = { medicine: Medicine; quantity: number };

const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

async function api<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const response = await fetch(`${apiBase}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error: any = new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
    error.status = response.status;
    throw error;
  }
  return body as T;
}

export default function App() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [token, setToken] = useState('');
  const [user, setUser] = useState<User>();
  const [activeTab, setActiveTab] = useState<'home' | 'pharmacies' | 'request' | 'orders' | 'tracking'>('home');
  const [orders, setOrders] = useState<Order[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState('');
  const [medicineCart, setMedicineCart] = useState<SelectedMedicineItem[]>([]);
  const [upload, setUpload] = useState<Upload>();
  const [uploadValidation, setUploadValidation] = useState<'idle' | 'checking' | 'verified' | 'error'>('idle');
  const [uploadError, setUploadError] = useState('');

  // Delivery details
  const [customerName, setCustomerName] = useState('Customer');
  const [phone, setPhone] = useState('9876543210');
  const [line1, setLine1] = useState('12, Gandhi Street');
  const [area, setArea] = useState('Adyar');
  const [city, setCity] = useState('Chennai');
  const [postalCode, setPostalCode] = useState('600020');
  const [orderNotes, setOrderNotes] = useState('');

  // Modals & Sheets
  const [selectedOrderForEstimate, setSelectedOrderForEstimate] = useState<Order | null>(null);
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [supportVisible, setSupportVisible] = useState(false);

  // States
  const [busy, setBusy] = useState(false);
  const [errorNotice, setErrorNotice] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  useEffect(() => {
    void SecureStore.getItemAsync('medigo-token').then((saved) => {
      if (saved) {
        setToken(saved);
        void load(saved);
      }
    });
  }, []);

  async function load(authToken = token) {
    if (!authToken) return;
    setBusy(true);
    try {
      const [orderResult, medicineResult, pharmacyResult, profileResult] = await Promise.all([
        api<{ data: Order[] }>('/orders?page=1&limit=50', authToken),
        api<Medicine[]>('/medicines', authToken),
        api<Pharmacy[]>('/pharmacies', authToken),
        api<{ customer: { name?: string; phone?: string }; address?: { line1?: string; area?: string; city?: string; postalCode?: string } }>('/customer/profile', authToken).catch(() => null),
      ]);
      setOrders(orderResult.data);
      setMedicines(medicineResult);
      setPharmacies(pharmacyResult);

      if (!selectedPharmacyId && pharmacyResult[0]) {
        setSelectedPharmacyId(pharmacyResult[0].id);
      }
      if (profileResult) {
        if (profileResult.customer?.name) setCustomerName(profileResult.customer.name);
        if (profileResult.customer?.phone) setPhone(profileResult.customer.phone.replace('+91', ''));
        if (profileResult.address) {
          if (profileResult.address.line1) setLine1(profileResult.address.line1);
          if (profileResult.address.area) setArea(profileResult.address.area);
          if (profileResult.address.city) setCity(profileResult.address.city);
          if (profileResult.address.postalCode) setPostalCode(profileResult.address.postalCode);
        }
      }

      // Automatically set active tracking order if there is an in-delivery order
      const inDelivery = orderResult.data.find((o) => o.status === 'IN_DELIVERY' || o.status === 'READY');
      if (inDelivery) {
        setActiveTrackingOrder(inDelivery);
      } else if (orderResult.data[0]) {
        setActiveTrackingOrder(orderResult.data[0]);
      }
    } catch (cause: any) {
      const msg = cause instanceof Error ? cause.message : 'Failed to synchronize with Medigo server';
      if (cause?.status === 401 || msg.toLowerCase().includes('session') || msg.toLowerCase().includes('unauthorized')) {
        await signOut();
        setErrorNotice('Your session has expired. Please sign in again.');
        return;
      }
      setErrorNotice(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleLoginSuccess(newToken: string, sessionUser: User) {
    await SecureStore.setItemAsync('medigo-token', newToken);
    setToken(newToken);
    setUser(sessionUser);
    await load(newToken);
  }

  async function signOut() {
    await SecureStore.deleteItemAsync('medigo-token');
    setToken('');
    setUser(undefined);
    setOrders([]);
    setProfileModalVisible(false);
  }

  async function handlePrescriptionPick() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets[0]) {
        const file = result.assets[0];
        setUploadValidation('checking');
        setUploadError('');

        // Simulate local file validation check
        setTimeout(() => {
          if (file.size && file.size > 5 * 1024 * 1024) {
            setUploadValidation('error');
            setUploadError('Prescription file exceeds maximum allowed limit of 5MB.');
            return;
          }
          setUpload({
            uri: file.uri,
            name: file.name,
            mimeType: file.mimeType || 'application/octet-stream',
            size: file.size,
          });
          setUploadValidation('verified');
        }, 600);
      }
    } catch {
      setUploadValidation('error');
      setUploadError('Could not open document picker. Please check file permissions.');
    }
  }

  function addMedicineToCart(med: Medicine) {
    const existingIndex = medicineCart.findIndex((item) => item.medicine.id === med.id);
    if (existingIndex >= 0) {
      const updated = [...medicineCart];
      updated[existingIndex].quantity += 1;
      setMedicineCart(updated);
    } else {
      setMedicineCart([...medicineCart, { medicine: med, quantity: 1 }]);
    }
  }

  function updateMedicineQuantity(id: string, delta: number) {
    const updated = medicineCart
      .map((item) => {
        if (item.medicine.id === id) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      })
      .filter(Boolean) as SelectedMedicineItem[];
    setMedicineCart(updated);
  }

  async function submitMedicineRequest() {
    if (!medicineCart.length && !upload) {
      Alert.alert('Required Information', 'Please select at least one medicine or attach a valid prescription document.');
      return;
    }
    if (!selectedPharmacyId) {
      Alert.alert('Select Pharmacy', 'Please choose a participating pharmacy for this order.');
      return;
    }
    if (!line1.trim() || !area.trim() || !city.trim()) {
      Alert.alert('Incomplete Address', 'Please provide delivery address line, area, and city.');
      return;
    }

    setBusy(true);
    setErrorNotice('');
    setSuccessNotice('');

    const formattedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/[^0-9]/g, '')}`;
    const itemsPayload = medicineCart.map((i) => ({
      medicineId: i.medicine.id,
      quantity: i.quantity,
    }));

    const data = new FormData();
    data.append('phone', formattedPhone);
    data.append('line1', line1);
    data.append('area', area);
    data.append('city', city);
    data.append('postalCode', postalCode);
    data.append('pharmacyId', selectedPharmacyId);
    data.append('items', JSON.stringify(itemsPayload));

    if (upload) {
      data.append('prescription', {
        uri: upload.uri,
        name: upload.name,
        type: upload.mimeType,
      } as unknown as Blob);
    }

    try {
      const newOrder = await api<Order>('/customer/orders', token, { method: 'POST', body: data });
      setMedicineCart([]);
      setUpload(undefined);
      setUploadValidation('idle');
      setSuccessNotice(`Medicine request ${newOrder.publicId} submitted! Assigned to pharmacy for review.`);
      await load();
      setActiveTab('orders');
    } catch (cause: any) {
      const msg = cause instanceof Error ? cause.message : 'Could not submit medicine request';
      if (cause?.status === 401 || msg.toLowerCase().includes('session') || msg.toLowerCase().includes('unauthorized')) {
        await signOut();
        setErrorNotice('Your session has expired. Please sign in again.');
        return;
      }
      setErrorNotice(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleEstimateDecision(orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') {
    setBusy(true);
    try {
      await api(`/orders/${orderId}/decision`, token, {
        method: 'POST',
        body: JSON.stringify({ estimateId, decision }),
      });
      setSelectedOrderForEstimate(null);
      setSuccessNotice(decision === 'APPROVED' ? 'Estimate approved! Pharmacy is preparing your medicines.' : 'Order estimate cancelled.');
      await load();
    } catch (cause: any) {
      const msg = cause instanceof Error ? cause.message : 'Could not submit decision';
      if (cause?.status === 401 || msg.toLowerCase().includes('session') || msg.toLowerCase().includes('unauthorized')) {
        await signOut();
        setErrorNotice('Your session has expired. Please sign in again.');
        return;
      }
      Alert.alert('Error', msg);
    } finally {
      setBusy(false);
    }
  }

  if (splashVisible) {
    return <SplashScreen onFinish={() => setSplashVisible(false)} />;
  }

  if (!token) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <StatusBar barStyle="dark-content" />
        <AuthScreen
          onLoginSuccess={handleLoginSuccess}
          initialError={errorNotice}
          onClearError={() => setErrorNotice('')}
        />
      </SafeAreaView>
    );
  }

  const selectedPharmacy = pharmacies.find((p) => p.id === selectedPharmacyId);
  const activeOrdersCount = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
  const pendingEstimates = orders.filter((o) => o.status === 'ESTIMATED');
  const inDeliveryOrders = orders.filter((o) => o.status === 'IN_DELIVERY' || o.status === 'READY');

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Header Bar */}
      <View style={styles.topNav}>
        <View style={styles.topNavBrand}>
          <Image source={mascotLogo} style={styles.topNavLogo} resizeMode="contain" />
          <View>
            <Text style={styles.brandTitle}>MEDIGO</Text>
            <Pressable style={styles.locationSelector} onPress={() => setProfileModalVisible(true)}>
              <Text style={styles.locationPin}>📍</Text>
              <Text style={styles.locationText} numberOfLines={1}>
                {line1}, {area}
              </Text>
              <Text style={styles.locationDropdown}>▼</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.topNavActions}>
          <Pressable style={styles.iconButton} onPress={() => setNotificationsVisible(true)}>
            <Text style={styles.iconSymbol}>🔔</Text>
            {pendingEstimates.length > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>{pendingEstimates.length}</Text>
              </View>
            )}
          </Pressable>
          <Pressable style={styles.avatarButton} onPress={() => setProfileModalVisible(true)}>
            <Text style={styles.avatarText}>{customerName.charAt(0).toUpperCase() || 'C'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Notice Banners */}
      {errorNotice ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorNotice}</Text>
          {errorNotice.toLowerCase().includes('session') ? (
            <Pressable onPress={() => void signOut()} style={styles.bannerActionBtn}>
              <Text style={styles.bannerActionText}>Sign In</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => setErrorNotice('')}>
              <Text style={styles.bannerClose}>✕</Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {successNotice ? (
        <View style={styles.successBanner}>
          <Text style={styles.successBannerText}>{successNotice}</Text>
          <Pressable onPress={() => setSuccessNotice('')}>
            <Text style={styles.bannerClose}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Main Tab Screens */}
      <View style={styles.contentContainer}>
        {activeTab === 'home' && (
          <HomeScreen
            customerName={customerName}
            orders={orders}
            pharmacies={pharmacies}
            pendingEstimates={pendingEstimates}
            inDeliveryOrders={inDeliveryOrders}
            onNavigate={(tab) => setActiveTab(tab)}
            onSelectEstimate={(order) => setSelectedOrderForEstimate(order)}
            onSelectTracking={(order) => {
              setActiveTrackingOrder(order);
              setActiveTab('tracking');
            }}
          />
        )}

        {activeTab === 'pharmacies' && (
          <PharmaciesScreen
            pharmacies={pharmacies}
            selectedPharmacyId={selectedPharmacyId}
            onSelectPharmacy={(pharmacy) => {
              setSelectedPharmacyId(pharmacy.id);
              setActiveTab('request');
            }}
          />
        )}

        {activeTab === 'request' && (
          <MedicineRequestScreen
            pharmacies={pharmacies}
            selectedPharmacyId={selectedPharmacyId}
            onSelectPharmacyId={setSelectedPharmacyId}
            medicines={medicines}
            cart={medicineCart}
            onAddMedicine={addMedicineToCart}
            onUpdateQuantity={updateMedicineQuantity}
            upload={upload}
            uploadValidation={uploadValidation}
            uploadError={uploadError}
            onPickPrescription={handlePrescriptionPick}
            onRemovePrescription={() => {
              setUpload(undefined);
              setUploadValidation('idle');
            }}
            phone={phone}
            onChangePhone={setPhone}
            line1={line1}
            onChangeLine1={setLine1}
            area={area}
            onChangeArea={setArea}
            city={city}
            onChangeCity={setCity}
            postalCode={postalCode}
            onChangePostalCode={setPostalCode}
            orderNotes={orderNotes}
            onChangeOrderNotes={setOrderNotes}
            onSubmit={submitMedicineRequest}
            busy={busy}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersScreen
            orders={orders}
            busy={busy}
            onRefresh={() => void load()}
            onOpenEstimate={(order) => setSelectedOrderForEstimate(order)}
            onOpenTracking={(order) => {
              setActiveTrackingOrder(order);
              setActiveTab('tracking');
            }}
            onViewDetails={(order) => setSelectedOrderForDetails(order)}
          />
        )}

        {activeTab === 'tracking' && (
          <LiveTrackingScreen
            orders={orders}
            activeOrder={activeTrackingOrder}
            onSelectOrder={setActiveTrackingOrder}
            onRefresh={() => void load()}
          />
        )}
      </View>

      {/* Bottom Navigation Bar */}
      <View style={styles.bottomNav}>
        <Pressable style={styles.navItem} onPress={() => setActiveTab('home')}>
          <Text style={[styles.navIcon, activeTab === 'home' && styles.navIconActive]}>🏠</Text>
          <Text style={[styles.navLabel, activeTab === 'home' && styles.navLabelActive]}>Home</Text>
        </Pressable>
        <Pressable style={styles.navItem} onPress={() => setActiveTab('pharmacies')}>
          <Text style={[styles.navIcon, activeTab === 'pharmacies' && styles.navIconActive]}>🏥</Text>
          <Text style={[styles.navLabel, activeTab === 'pharmacies' && styles.navLabelActive]}>Pharmacies</Text>
        </Pressable>
        <Pressable style={[styles.navItem, styles.navItemHighlight]} onPress={() => setActiveTab('request')}>
          <View style={styles.navRequestPill}>
            <Text style={styles.navRequestPlus}>＋</Text>
            <Text style={styles.navRequestText}>Request</Text>
          </View>
        </Pressable>
        <Pressable style={styles.navItem} onPress={() => setActiveTab('orders')}>
          <View>
            <Text style={[styles.navIcon, activeTab === 'orders' && styles.navIconActive]}>📋</Text>
            {pendingEstimates.length > 0 && <View style={styles.navDotBadge} />}
          </View>
          <Text style={[styles.navLabel, activeTab === 'orders' && styles.navLabelActive]}>Orders</Text>
        </Pressable>
        <Pressable style={styles.navItem} onPress={() => setActiveTab('tracking')}>
          <Text style={[styles.navIcon, activeTab === 'tracking' && styles.navIconActive]}>🛵</Text>
          <Text style={[styles.navLabel, activeTab === 'tracking' && styles.navLabelActive]}>Tracking</Text>
        </Pressable>
      </View>

      {/* Price Estimate Review Modal */}
      {selectedOrderForEstimate && (
        <PriceEstimateModal
          order={selectedOrderForEstimate}
          visible={!!selectedOrderForEstimate}
          onClose={() => setSelectedOrderForEstimate(null)}
          onApprove={(orderId, estimateId) => void handleEstimateDecision(orderId, estimateId, 'APPROVED')}
          onCancel={(orderId, estimateId) => void handleEstimateDecision(orderId, estimateId, 'CANCELLED')}
          busy={busy}
        />
      )}

      {/* Order Details Modal */}
      {selectedOrderForDetails && (
        <OrderDetailsModal
          order={selectedOrderForDetails}
          visible={!!selectedOrderForDetails}
          onClose={() => setSelectedOrderForDetails(null)}
          onTrack={(order) => {
            setSelectedOrderForDetails(null);
            setActiveTrackingOrder(order);
            setActiveTab('tracking');
          }}
        />
      )}

      {/* Customer Profile & Address Modal */}
      <Modal visible={profileModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Customer Profile</Text>
              <Pressable onPress={() => setProfileModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalScroll}>
              <View style={styles.profileBadge}>
                <View style={styles.profileBigAvatar}>
                  <Text style={styles.profileBigAvatarText}>{customerName.charAt(0).toUpperCase()}</Text>
                </View>
                <Text style={styles.profileName}>{customerName}</Text>
                <Text style={styles.profileSub}>{user?.email || 'customer@medigo.local'}</Text>
                <Text style={styles.profileRole}>Verified Medigo Customer</Text>
              </View>

              <Text style={styles.formSectionHeader}>Saved Delivery Address</Text>
              <TextInput style={styles.input} placeholder="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              <TextInput style={styles.input} placeholder="Door / Street / Apartment" value={line1} onChangeText={setLine1} />
              <TextInput style={styles.input} placeholder="Area / Locality" value={area} onChangeText={setArea} />
              <TextInput style={styles.input} placeholder="City" value={city} onChangeText={setCity} />
              <TextInput style={styles.input} placeholder="Pincode" value={postalCode} onChangeText={setPostalCode} keyboardType="numeric" />

              <Pressable
                style={styles.primaryButton}
                onPress={async () => {
                  try {
                    await api('/customer/profile', token, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        phone: `+91${phone.replace(/[^0-9]/g, '')}`,
                        line1,
                        area,
                        city,
                        postalCode,
                      }),
                    });
                    Alert.alert('Saved', 'Your delivery details have been updated.');
                    setProfileModalVisible(false);
                    await load();
                  } catch (e) {
                    Alert.alert('Update Failed', e instanceof Error ? e.message : 'Could not save profile');
                  }
                }}
              >
                <Text style={styles.primaryButtonText}>Save Details</Text>
              </Pressable>

              <Pressable style={styles.supportButton} onPress={() => { setProfileModalVisible(false); setSupportVisible(true); }}>
                <Text style={styles.supportButtonText}>🎧 Help & Customer Support</Text>
              </Pressable>

              <Pressable style={styles.signOutButton} onPress={() => void signOut()}>
                <Text style={styles.signOutText}>Sign Out</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Notifications Modal */}
      <Modal visible={notificationsVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notifications & Updates</Text>
              <Pressable onPress={() => setNotificationsVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalScroll}>
              {pendingEstimates.map((order) => (
                <View key={order.id} style={styles.notifCard}>
                  <Text style={styles.notifIcon}>💰</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitle}>Price Estimate Ready · {order.publicId}</Text>
                    <Text style={styles.notifBody}>Pharmacy submitted estimate v{order.estimates[0]?.version || 1} for ₹{order.estimates[0]?.total}. Tap to approve.</Text>
                    <Pressable
                      style={styles.notifAction}
                      onPress={() => {
                        setNotificationsVisible(false);
                        setSelectedOrderForEstimate(order);
                      }}
                    >
                      <Text style={styles.notifActionText}>Review Estimate →</Text>
                    </Pressable>
                  </View>
                </View>
              ))}

              {inDeliveryOrders.map((order) => (
                <View key={order.id} style={styles.notifCard}>
                  <Text style={styles.notifIcon}>🛵</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitle}>Out for Delivery · {order.publicId}</Text>
                    <Text style={styles.notifBody}>Delivery partner is en route to your address with your medicine package.</Text>
                    <Pressable
                      style={styles.notifAction}
                      onPress={() => {
                        setNotificationsVisible(false);
                        setActiveTrackingOrder(order);
                        setActiveTab('tracking');
                      }}
                    >
                      <Text style={styles.notifActionText}>Track Delivery →</Text>
                    </Pressable>
                  </View>
                </View>
              ))}

              {!pendingEstimates.length && !inDeliveryOrders.length && (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyEmoji}>✨</Text>
                  <Text style={styles.emptyTitle}>All Caught Up</Text>
                  <Text style={styles.emptySubtitle}>You have no pending updates or urgent actions right now.</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Support Modal */}
      <Modal visible={supportVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Help & Support</Text>
              <Pressable onPress={() => setSupportVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalScroll}>
              <View style={styles.supportBox}>
                <Text style={styles.supportHeading}>How Prescription Verification Works</Text>
                <Text style={styles.supportParagraph}>
                  Uploaded prescriptions are inspected for file validity and forwarded to a registered medical pharmacist at your chosen shop. The pharmacist evaluates drug authenticity and legality before preparing any schedule medicines.
                </Text>

                <Text style={styles.supportHeading}>Price Estimates & Approvals</Text>
                <Text style={styles.supportParagraph}>
                  You are never billed blindly. Once the pharmacist inputs verified batch prices, you will receive an itemized estimate. You retain complete control to accept or cancel.
                </Text>

                <Text style={styles.supportHeading}>Need Immediate Assistance?</Text>
                <Pressable
                  style={styles.helplineButton}
                  onPress={() => Linking.openURL('tel:+919840144320').catch(() => null)}
                >
                  <Text style={styles.helplineButtonText}>📞 Call Pharmacy Helpline (+91 98401 44320)</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* =========================================================================
   1. ANIMATED STARTUP SPLASH SCREEN
   ========================================================================= */
function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const { width } = Dimensions.get('window');
  const scooterX = useRef(new Animated.Value(-width * 0.9)).current;
  const scooterBounce = useRef(new Animated.Value(0)).current;
  const speedLinesOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkY = useRef(new Animated.Value(20)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const progressWidth = useRef(new Animated.Value(0)).current;
  const splashOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // 1. Scooter enters from left and drives to center with speed lines
    Animated.parallel([
      Animated.timing(scooterX, {
        toValue: 0,
        duration: 1200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(speedLinesOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.delay(600),
        Animated.timing(speedLinesOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]),
      // Suspension bounce animation
      Animated.sequence([
        Animated.timing(scooterBounce, { toValue: -12, duration: 250, useNativeDriver: true }),
        Animated.timing(scooterBounce, { toValue: 0, duration: 250, useNativeDriver: true }),
        Animated.timing(scooterBounce, { toValue: -8, duration: 200, useNativeDriver: true }),
        Animated.timing(scooterBounce, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]),
    ]).start(() => {
      // 2. Reveal Wordmark and Tagline
      Animated.parallel([
        Animated.timing(wordmarkOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(wordmarkY, { toValue: 0, duration: 500, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
        Animated.timing(taglineOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(progressWidth, { toValue: 140, duration: 700, easing: Easing.linear, useNativeDriver: false }),
      ]).start(() => {
        // 3. Smooth transition into App
        setTimeout(() => {
          Animated.timing(splashOpacity, {
            toValue: 0,
            duration: 350,
            useNativeDriver: true,
          }).start(() => onFinish());
        }, 500);
      });
    });
  }, []);

  return (
    <Animated.View style={[styles.splashContainer, { opacity: splashOpacity }]}>
      <StatusBar barStyle="dark-content" />

      {/* Mascot Animated Delivery Scooter */}
      <View style={styles.splashMascotStage}>
        {/* Animated Speed Lines */}
        <Animated.View style={[styles.speedLinesContainer, { opacity: speedLinesOpacity }]}>
          <View style={[styles.speedLine, { width: 44, top: 20 }]} />
          <View style={[styles.speedLine, { width: 62, top: 45 }]} />
          <View style={[styles.speedLine, { width: 36, top: 70 }]} />
        </Animated.View>

        <Animated.View
          style={{
            transform: [{ translateX: scooterX }, { translateY: scooterBounce }],
          }}
        >
          <Image source={mascotLogo} style={styles.splashMascotImage} resizeMode="contain" />
        </Animated.View>
      </View>

      {/* Animated Brand Wordmark */}
      <Animated.View style={{ opacity: wordmarkOpacity, transform: [{ translateY: wordmarkY }], alignItems: 'center' }}>
        <Text style={styles.splashBrand}>MEDIGO</Text>
        <Text style={styles.splashTagline}>Your Health, Delivered with Care.</Text>
      </Animated.View>

      {/* Animated Loading Indicator at bottom */}
      <View style={styles.splashLoadingBox}>
        <View style={styles.splashLoadingTrack}>
          <Animated.View style={[styles.splashLoadingFill, { width: progressWidth }]} />
        </View>
        <Text style={styles.splashLoadingText}>Connecting with trusted pharmacies…</Text>
      </View>
    </Animated.View>
  );
}

/* =========================================================================
   2. AUTHENTICATION (LOGIN & REGISTRATION) SCREEN
   ========================================================================= */
function AuthScreen({
  onLoginSuccess,
  initialError,
  onClearError,
}: {
  onLoginSuccess: (token: string, user: User) => void;
  initialError?: string;
  onClearError?: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('customer@medigo.local');
  const [password, setPassword] = useState('ChangeMe123!');
  const [name, setName] = useState('Priya Raman');
  const [phone, setPhone] = useState('9876543210');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError || '');

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  async function handleAuth() {
    setBusy(true);
    setError('');
    onClearError?.();
    try {
      if (mode === 'login') {
        const result = await fetch(`${apiBase}/auth/login`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        const data = await result.json();
        if (!result.ok) throw new Error(data.message || 'Invalid email or password');
        if (data.user?.role !== 'CUSTOMER') throw new Error('Please sign in with a customer account.');
        onLoginSuccess(data.accessToken, data.user);
      } else {
        const normalizedPhone = `+91${phone.replace(/[^0-9]/g, '')}`;
        const result = await fetch(`${apiBase}/auth/signup`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            phone: normalizedPhone,
            role: 'CUSTOMER',
          }),
        });
        const data = await result.json();
        if (!result.ok) throw new Error(data.message || 'Could not complete registration');

        // Automatically log in newly created user
        const loginRes = await fetch(`${apiBase}/auth/login`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        const loginData = await loginRes.json();
        if (loginRes.ok && loginData.accessToken) {
          onLoginSuccess(loginData.accessToken, loginData.user);
        } else {
          setMode('login');
          Alert.alert('Account Created', 'Please sign in with your credentials.');
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Authentication failed. Please check credentials.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.authScroll}>
      <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center' }}>
        <View style={styles.authHeader}>
          <Image source={mascotLogo} style={styles.authLogo} resizeMode="contain" />
          <Text style={styles.authTitle}>Welcome to Medigo</Text>
          <Text style={styles.authSubtitle}>Your medicines, just a few taps away.</Text>
        </View>

        {/* Mode Toggle */}
        <View style={styles.authToggle}>
          <Pressable
            style={[styles.authToggleBtn, mode === 'login' && styles.authToggleBtnActive]}
            onPress={() => { setMode('login'); setError(''); onClearError?.(); }}
          >
            <Text style={[styles.authToggleText, mode === 'login' && styles.authToggleTextActive]}>Sign In</Text>
          </Pressable>
          <Pressable
            style={[styles.authToggleBtn, mode === 'register' && styles.authToggleBtnActive]}
            onPress={() => { setMode('register'); setError(''); onClearError?.(); }}
          >
            <Text style={[styles.authToggleText, mode === 'register' && styles.authToggleTextActive]}>Register</Text>
          </Pressable>
        </View>

        <View style={styles.authCard}>
          {error ? (
            <View style={styles.authErrorNotice}>
              <Text style={styles.authErrorText}>{error}</Text>
            </View>
          ) : null}

          {mode === 'register' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput style={styles.input} placeholder="e.g. Priya Raman" value={name} onChangeText={setName} />
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={styles.inputLabel}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="customer@medigo.local"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          {mode === 'register' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Indian Mobile Number</Text>
              <View style={styles.phoneInputRow}>
                <View style={styles.phonePrefix}>
                  <Text style={styles.phonePrefixText}>🇮🇳 +91</Text>
                </View>
                <TextInput
                  style={[styles.input, { flex: 1, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }]}
                  placeholder="9876543210"
                  keyboardType="phone-pad"
                  maxLength={10}
                  value={phone}
                  onChangeText={setPhone}
                />
              </View>
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
            />
          </View>

          <Pressable style={styles.primaryButton} disabled={busy} onPress={handleAuth}>
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          <Text style={styles.termsNotice}>
            By continuing, you agree to Medigo’s <Text style={styles.linkText}>Terms of Service</Text> &{' '}
            <Text style={styles.linkText}>Privacy Policy</Text>.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* =========================================================================
   3. HOME DASHBOARD
   ========================================================================= */
function HomeScreen({
  customerName,
  orders,
  pharmacies,
  pendingEstimates,
  inDeliveryOrders,
  onNavigate,
  onSelectEstimate,
  onSelectTracking,
}: {
  customerName: string;
  orders: Order[];
  pharmacies: Pharmacy[];
  pendingEstimates: Order[];
  inDeliveryOrders: Order[];
  onNavigate: (tab: 'home' | 'pharmacies' | 'request' | 'orders' | 'tracking') => void;
  onSelectEstimate: (order: Order) => void;
  onSelectTracking: (order: Order) => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.scrollScreen}>
      {/* Welcome Banner */}
      <View style={styles.welcomeBanner}>
        <View style={{ flex: 1 }}>
          <Text style={styles.welcomeSalutation}>Hello, {customerName}! 👋</Text>
          <Text style={styles.welcomeTitle}>What medicines do you need today?</Text>
          <Text style={styles.welcomeSubtitle}>
            Choose your pharmacy, request your medicines, and review the price before confirming.
          </Text>
          <Pressable style={styles.welcomeCta} onPress={() => onNavigate('request')}>
            <Text style={styles.welcomeCtaText}>Request Medicines →</Text>
          </Pressable>
        </View>
      </View>

      {/* Action Required: In-Flight Deliveries or Estimates */}
      {pendingEstimates.length > 0 && (
        <View style={styles.alertCard}>
          <View style={styles.alertHeaderRow}>
            <Text style={styles.alertBadge}>ACTION REQUIRED</Text>
            <Text style={styles.alertTime}>Valid 24h</Text>
          </View>
          <Text style={styles.alertTitle}>Price Estimate Ready · {pendingEstimates[0].publicId}</Text>
          <Text style={styles.alertBody}>
            The pharmacy verified your medicines and submitted an itemized estimate for ₹{pendingEstimates[0].estimates[0]?.total}.
          </Text>
          <Pressable style={styles.alertButton} onPress={() => onSelectEstimate(pendingEstimates[0])}>
            <Text style={styles.alertButtonText}>Review & Approve Estimate →</Text>
          </Pressable>
        </View>
      )}

      {inDeliveryOrders.length > 0 && (
        <View style={styles.deliveryCardHighlight}>
          <View style={styles.deliveryRow}>
            <Text style={styles.deliveryScooterEmoji}>🛵</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.deliveryStatusKicker}>OUT FOR DELIVERY</Text>
              <Text style={styles.deliveryPublicId}>{inDeliveryOrders[0].publicId}</Text>
              <Text style={styles.deliveryRiderName}>
                Delivery Partner: {inDeliveryOrders[0].deliveryAssignments?.[0]?.partner?.name || 'Assigned Partner'}
              </Text>
            </View>
            <Pressable style={styles.trackPill} onPress={() => onSelectTracking(inDeliveryOrders[0])}>
              <Text style={styles.trackPillText}>Live Track</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Quick Action Grid (4 cards) */}
      <Text style={styles.sectionHeading}>Quick Actions</Text>
      <View style={styles.actionGrid}>
        <Pressable style={styles.actionCard} onPress={() => onNavigate('pharmacies')}>
          <View style={[styles.actionIconBox, { backgroundColor: '#E8F5ED' }]}>
            <Text style={styles.actionIconEmoji}>🏥</Text>
          </View>
          <Text style={styles.actionCardTitle}>Select Pharmacy</Text>
          <Text style={styles.actionCardSub}>{pharmacies.length} Verified Shops</Text>
        </Pressable>

        <Pressable style={styles.actionCard} onPress={() => onNavigate('orders')}>
          <View style={[styles.actionIconBox, { backgroundColor: '#EBF5FB' }]}>
            <Text style={styles.actionIconEmoji}>📋</Text>
          </View>
          <Text style={styles.actionCardTitle}>My Requests</Text>
          <Text style={styles.actionCardSub}>{orders.length} Total Orders</Text>
        </Pressable>

        <Pressable style={styles.actionCard} onPress={() => onNavigate('orders')}>
          <View style={[styles.actionIconBox, { backgroundColor: '#FEF9E7' }]}>
            <Text style={styles.actionIconEmoji}>💰</Text>
          </View>
          <Text style={styles.actionCardTitle}>Price Estimates</Text>
          <Text style={styles.actionCardSub}>{pendingEstimates.length} Waiting Review</Text>
        </Pressable>

        <Pressable style={styles.actionCard} onPress={() => onNavigate('tracking')}>
          <View style={[styles.actionIconBox, { backgroundColor: '#F4ECF7' }]}>
            <Text style={styles.actionIconEmoji}>🛵</Text>
          </View>
          <Text style={styles.actionCardTitle}>Track Delivery</Text>
          <Text style={styles.actionCardSub}>{inDeliveryOrders.length} In Transit</Text>
        </Pressable>
      </View>

      {/* Participating Pharmacies Section */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeading}>Participating Pharmacies</Text>
        <Pressable onPress={() => onNavigate('pharmacies')}>
          <Text style={styles.seeAllText}>View All →</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
        {pharmacies.map((pharmacy) => (
          <View key={pharmacy.id} style={styles.pharmacyMiniCard}>
            <View style={styles.pharmacyMiniBadge}>
              <Text style={styles.pharmacyMiniIcon}>⚕️</Text>
              <Text style={styles.verifiedTag}>Verified</Text>
            </View>
            <Text style={styles.pharmacyMiniName}>{pharmacy.name}</Text>
            <Text style={styles.pharmacyMiniArea}>📍 {pharmacy.area}</Text>
            <Text style={styles.pharmacyMiniHours}>Open Now · Home Delivery</Text>
            <Pressable
              style={styles.pharmacySelectMiniBtn}
              onPress={() => onNavigate('request')}
            >
              <Text style={styles.pharmacySelectMiniBtnText}>Choose Shop</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      {/* Recent Orders Preview */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeading}>Recent Requests</Text>
        <Pressable onPress={() => onNavigate('orders')}>
          <Text style={styles.seeAllText}>History →</Text>
        </Pressable>
      </View>
      {orders.slice(0, 3).map((order) => (
        <View key={order.id} style={styles.orderCard}>
          <View style={styles.orderHeaderRow}>
            <Text style={styles.orderPublicId}>{order.publicId}</Text>
            <View style={[styles.statusPill, getStatusPillStyle(order.status)]}>
              <Text style={[styles.statusPillText, getStatusTextStyle(order.status)]}>
                {order.status.replaceAll('_', ' ')}
              </Text>
            </View>
          </View>
          <Text style={styles.orderPharmacyName}>
            {order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Assigned Pharmacy'}
          </Text>
          <Text style={styles.orderItemsSummary}>
            {order.items.map((i) => `${i.description} × ${i.quantity}`).join(', ') || 'Prescription order'}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

/* =========================================================================
   4. SELECT PHARMACY PAGE
   ========================================================================= */
function PharmaciesScreen({
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacy,
}: {
  pharmacies: Pharmacy[];
  selectedPharmacyId: string;
  onSelectPharmacy: (pharmacy: Pharmacy) => void;
}) {
  const [search, setSearch] = useState('');
  const [filterArea, setFilterArea] = useState('ALL');

  const areas = ['ALL', ...new Set(pharmacies.map((p) => p.area))];

  const filtered = pharmacies.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.area.toLowerCase().includes(search.toLowerCase());
    const matchesArea = filterArea === 'ALL' || p.area === filterArea;
    return matchesSearch && matchesArea;
  });

  return (
    <ScrollView contentContainerStyle={styles.scrollScreen}>
      <Text style={styles.pageTitle}>Participating Pharmacies</Text>
      <Text style={styles.pageSubtitle}>
        Select a verified local pharmacy. Licensed pharmacists will inspect and dispatch your order.
      </Text>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by shop name or locality…"
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <Pressable onPress={() => setSearch('')}>
            <Text style={styles.searchClear}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Area Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipRow}>
        {areas.map((a) => (
          <Pressable
            key={a}
            style={[styles.filterChip, filterArea === a && styles.filterChipActive]}
            onPress={() => setFilterArea(a)}
          >
            <Text style={[styles.filterChipText, filterArea === a && styles.filterChipTextActive]}>
              {a === 'ALL' ? 'All Areas' : a}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Pharmacy Cards */}
      {filtered.map((pharmacy) => {
        const isSelected = pharmacy.id === selectedPharmacyId;
        return (
          <View key={pharmacy.id} style={[styles.pharmacyCard, isSelected && styles.pharmacyCardSelected]}>
            <View style={styles.pharmacyCardHeader}>
              <View style={styles.pharmacyLogoBadge}>
                <Text style={styles.pharmacyLogoEmoji}>⚕️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pharmacyCardName}>{pharmacy.name}</Text>
                <Text style={styles.pharmacyCardAddress}>📍 {pharmacy.area}, Chennai</Text>
              </View>
              <View style={styles.openNowTag}>
                <Text style={styles.openNowText}>Open Now</Text>
              </View>
            </View>

            <View style={styles.pharmacyServicesRow}>
              <Text style={styles.serviceItem}>✔ Prescription Rx</Text>
              <Text style={styles.serviceItem}>✔ 1–2 km Distance</Text>
              <Text style={styles.serviceItem}>✔ Cold-Chain Available</Text>
            </View>

            <Pressable
              style={[styles.selectPharmacyBtn, isSelected && styles.selectPharmacyBtnSelected]}
              onPress={() => onSelectPharmacy(pharmacy)}
            >
              <Text style={[styles.selectPharmacyBtnText, isSelected && styles.selectPharmacyBtnTextSelected]}>
                {isSelected ? '✓ Selected Medical Shop' : 'Select This Pharmacy →'}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

/* =========================================================================
   5. MEDICINE REQUEST & PRESCRIPTION UPLOAD PAGE
   ========================================================================= */
function MedicineRequestScreen({
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacyId,
  medicines,
  cart,
  onAddMedicine,
  onUpdateQuantity,
  upload,
  uploadValidation,
  uploadError,
  onPickPrescription,
  onRemovePrescription,
  phone,
  onChangePhone,
  line1,
  onChangeLine1,
  area,
  onChangeArea,
  city,
  onChangeCity,
  postalCode,
  onChangePostalCode,
  orderNotes,
  onChangeOrderNotes,
  onSubmit,
  busy,
}: {
  pharmacies: Pharmacy[];
  selectedPharmacyId: string;
  onSelectPharmacyId: (id: string) => void;
  medicines: Medicine[];
  cart: SelectedMedicineItem[];
  onAddMedicine: (m: Medicine) => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  upload?: Upload;
  uploadValidation: 'idle' | 'checking' | 'verified' | 'error';
  uploadError?: string;
  onPickPrescription: () => void;
  onRemovePrescription: () => void;
  phone: string;
  onChangePhone: (p: string) => void;
  line1: string;
  onChangeLine1: (l: string) => void;
  area: string;
  onChangeArea: (a: string) => void;
  city: string;
  onChangeCity: (c: string) => void;
  postalCode: string;
  onChangePostalCode: (pc: string) => void;
  orderNotes: string;
  onChangeOrderNotes: (n: string) => void;
  onSubmit: () => void;
  busy: boolean;
}) {
  const [medicineSearch, setMedicineSearch] = useState('');
  const selectedPharmacy = pharmacies.find((p) => p.id === selectedPharmacyId);

  const matchedMedicines = medicines
    .filter((m) => m.name.toLowerCase().includes(medicineSearch.toLowerCase()) || m.strength.toLowerCase().includes(medicineSearch.toLowerCase()))
    .slice(0, 10);

  return (
    <ScrollView contentContainerStyle={styles.scrollScreen}>
      <Text style={styles.pageTitle}>Request Medicines</Text>
      <Text style={styles.pageSubtitle}>
        Choose medicines from catalog, upload an optional doctor prescription, and select your pharmacy.
      </Text>

      {/* Selected Pharmacy Picker Box */}
      <View style={styles.formCard}>
        <Text style={styles.formSectionHeader}>1. Selected Pharmacy</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pharmacySelectPills}>
          {pharmacies.map((p) => {
            const isSel = p.id === selectedPharmacyId;
            return (
              <Pressable
                key={p.id}
                style={[styles.pharmacyPill, isSel && styles.pharmacyPillActive]}
                onPress={() => onSelectPharmacyId(p.id)}
              >
                <Text style={[styles.pharmacyPillText, isSel && styles.pharmacyPillTextActive]}>
                  {p.name} ({p.area})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Medicine Catalog Selection */}
      <View style={styles.formCard}>
        <Text style={styles.formSectionHeader}>2. Add Medicines from Catalog</Text>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>💊</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search medicine name (e.g. Paracetamol, Amoxicillin)…"
            value={medicineSearch}
            onChangeText={setMedicineSearch}
          />
        </View>

        {medicineSearch.length > 0 && (
          <View style={styles.catalogDropdown}>
            {matchedMedicines.map((med) => (
              <Pressable
                key={med.id}
                style={styles.catalogItem}
                onPress={() => {
                  onAddMedicine(med);
                  setMedicineSearch('');
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.catalogItemName}>{med.name} {med.strength}</Text>
                  <Text style={styles.catalogItemForm}>{med.dosageForm} · Verified formulation</Text>
                </View>
                <Text style={styles.addMedicineBtn}>+ Add</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Selected Medicines List */}
        {cart.length > 0 ? (
          <View style={styles.selectedMedsList}>
            <Text style={styles.selectedMedsTitle}>Selected Items ({cart.length}):</Text>
            {cart.map((item) => (
              <View key={item.medicine.id} style={styles.cartRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cartItemName}>{item.medicine.name} {item.medicine.strength}</Text>
                  <Text style={styles.cartItemForm}>{item.medicine.dosageForm}</Text>
                </View>
                <View style={styles.quantityControl}>
                  <Pressable style={styles.qtyBtn} onPress={() => onUpdateQuantity(item.medicine.id, -1)}>
                    <Text style={styles.qtyBtnText}>−</Text>
                  </Pressable>
                  <Text style={styles.qtyValue}>{item.quantity}</Text>
                  <Pressable style={styles.qtyBtn} onPress={() => onUpdateQuantity(item.medicine.id, 1)}>
                    <Text style={styles.qtyBtnText}>+</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.noItemsNotice}>No catalog medicines added yet. You can also attach a prescription below.</Text>
        )}
      </View>

      {/* Prescription Upload & Validation (Section 6) */}
      <View style={styles.formCard}>
        <Text style={styles.formSectionHeader}>3. Doctor's Prescription (Optional / Required for Rx)</Text>
        <Text style={styles.prescriptionNotice}>
          Accepted formats: PDF, JPG, PNG (Max 5MB). Professional verification will be performed by the licensed pharmacist.
        </Text>

        {upload ? (
          <View style={styles.prescriptionPreviewBox}>
            <Text style={styles.prescriptionFileIcon}>📄</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.prescriptionFileName} numberOfLines={1}>{upload.name}</Text>
              <Text style={styles.prescriptionFileSize}>
                {upload.size ? `${(upload.size / 1024).toFixed(1)} KB` : 'Verified attachment'} · {upload.mimeType}
              </Text>

              {uploadValidation === 'checking' && (
                <View style={styles.validationRow}>
                  <ActivityIndicator size="small" color="#176447" />
                  <Text style={styles.validationText}>Inspecting document integrity…</Text>
                </View>
              )}

              {uploadValidation === 'verified' && (
                <View style={styles.validationSuccessRow}>
                  <Text style={styles.validationSuccessIcon}>✔</Text>
                  <Text style={styles.validationSuccessText}>Document Checks Completed · Awaiting Pharmacist Review</Text>
                </View>
              )}

              {uploadValidation === 'error' && (
                <Text style={styles.validationErrorText}>{uploadError}</Text>
              )}
            </View>

            <Pressable style={styles.removeUploadBtn} onPress={onRemovePrescription}>
              <Text style={styles.removeUploadBtnText}>✕</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.uploadDottedBox} onPress={onPickPrescription}>
            <Text style={styles.uploadBigIcon}>📎</Text>
            <Text style={styles.uploadBoxTitle}>Tap to Upload Prescription</Text>
            <Text style={styles.uploadBoxSub}>Select PDF or Image from device</Text>
          </Pressable>
        )}

        <View style={styles.legalNoticeBox}>
          <Text style={styles.legalNoticeText}>
            ⚖️ <Text style={{ fontWeight: '700' }}>Medical Notice:</Text> Successful upload does not automatically verify authenticity. A licensed pharmacist validates all prescription medications prior to estimate generation and packing.
          </Text>
        </View>
      </View>

      {/* Delivery Address & Contact */}
      <View style={styles.formCard}>
        <Text style={styles.formSectionHeader}>4. Delivery Destination</Text>
        <View style={styles.phoneInputRow}>
          <View style={styles.phonePrefix}><Text style={styles.phonePrefixText}>🇮🇳 +91</Text></View>
          <TextInput
            style={[styles.input, { flex: 1, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }]}
            placeholder="Mobile Number"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={onChangePhone}
          />
        </View>
        <TextInput style={styles.input} placeholder="Address Line (Street, Flat, Bldg)" value={line1} onChangeText={onChangeLine1} />
        <TextInput style={styles.input} placeholder="Area / Locality" value={area} onChangeText={onChangeArea} />
        <TextInput style={styles.input} placeholder="City" value={city} onChangeText={onChangeCity} />
        <TextInput style={styles.input} placeholder="Postal Code" value={postalCode} onChangeText={onChangePostalCode} keyboardType="numeric" />
        <TextInput style={styles.input} placeholder="Special delivery instructions or notes" value={orderNotes} onChangeText={onChangeOrderNotes} />
      </View>

      {/* Summary Box & Submit */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Review Request Summary</Text>
        <View style={styles.summaryLine}>
          <Text style={styles.summaryLabel}>Selected Pharmacy:</Text>
          <Text style={styles.summaryValue}>{selectedPharmacy?.name || 'Not chosen'}</Text>
        </View>
        <View style={styles.summaryLine}>
          <Text style={styles.summaryLabel}>Medicines:</Text>
          <Text style={styles.summaryValue}>{cart.length} item(s) selected</Text>
        </View>
        <View style={styles.summaryLine}>
          <Text style={styles.summaryLabel}>Prescription:</Text>
          <Text style={styles.summaryValue}>{upload ? 'Attached ✔' : 'None attached'}</Text>
        </View>
        <View style={styles.summaryLine}>
          <Text style={styles.summaryLabel}>Destination:</Text>
          <Text style={styles.summaryValue}>{line1 ? `${line1}, ${area}` : 'Incomplete'}</Text>
        </View>

        <Pressable
          style={[styles.primaryButton, { marginTop: 16 }]}
          disabled={busy}
          onPress={onSubmit}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>Submit Medicine Request →</Text>}
        </Pressable>
      </View>
    </ScrollView>
  );
}

/* =========================================================================
   6. ORDERS & REQUESTS MANAGEMENT PAGE
   ========================================================================= */
function OrdersScreen({
  orders,
  busy,
  onRefresh,
  onOpenEstimate,
  onOpenTracking,
  onViewDetails,
}: {
  orders: Order[];
  busy: boolean;
  onRefresh: () => void;
  onOpenEstimate: (order: Order) => void;
  onOpenTracking: (order: Order) => void;
  onViewDetails: (order: Order) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | 'REVIEW' | 'ESTIMATE' | 'PREPARING' | 'DELIVERY' | 'COMPLETED'>('ALL');

  const filteredOrders = orders.filter((order) => {
    if (filter === 'ALL') return true;
    if (filter === 'REVIEW') return ['NEW', 'ASSIGNED', 'REVIEWING'].includes(order.status);
    if (filter === 'ESTIMATE') return order.status === 'ESTIMATED';
    if (filter === 'PREPARING') return ['APPROVED', 'PREPARING'].includes(order.status);
    if (filter === 'DELIVERY') return ['READY', 'IN_DELIVERY'].includes(order.status);
    if (filter === 'COMPLETED') return order.status === 'DELIVERED';
    return true;
  });

  return (
    <View style={{ flex: 1 }}>
      {/* Filter Tabs */}
      <View style={styles.orderFilterTabs}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {[
            { key: 'ALL', label: 'All Orders' },
            { key: 'ESTIMATE', label: 'Estimates Ready 💰' },
            { key: 'REVIEW', label: 'In Review' },
            { key: 'PREPARING', label: 'Preparing' },
            { key: 'DELIVERY', label: 'Out for Delivery 🛵' },
            { key: 'COMPLETED', label: 'Delivered' },
          ].map((tab) => (
            <Pressable
              key={tab.key}
              style={[styles.orderFilterTab, filter === tab.key && styles.orderFilterTabActive]}
              onPress={() => setFilter(tab.key as any)}
            >
              <Text style={[styles.orderFilterTabText, filter === tab.key && styles.orderFilterTabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        refreshing={busy}
        onRefresh={onRefresh}
        contentContainerStyle={[styles.scrollScreen, { paddingBottom: 100 }]}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>📦</Text>
            <Text style={styles.emptyTitle}>No Orders Found</Text>
            <Text style={styles.emptySubtitle}>You don't have any requests under this filter.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isEstimated = item.status === 'ESTIMATED';
          const isInDelivery = item.status === 'IN_DELIVERY' || item.status === 'READY';
          const estimate = item.estimates?.[0];

          return (
            <View style={[styles.orderCard, isEstimated && styles.orderCardEstimated]}>
              <View style={styles.orderHeaderRow}>
                <View>
                  <Text style={styles.orderPublicId}>{item.publicId}</Text>
                  <Text style={styles.orderDate}>{new Date(item.createdAt).toLocaleDateString()} · {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                </View>
                <View style={[styles.statusPill, getStatusPillStyle(item.status)]}>
                  <Text style={[styles.statusPillText, getStatusTextStyle(item.status)]}>
                    {item.status.replaceAll('_', ' ')}
                  </Text>
                </View>
              </View>

              <Text style={styles.orderPharmacyName}>
                🏥 {item.pharmacyAssignments?.[0]?.pharmacy?.name || 'Selected Pharmacy'}
              </Text>

              <Text style={styles.orderItemsSummary}>
                {item.items.map((i) => `${i.description} × ${i.quantity}`).join(', ') || 'Prescription medications'}
              </Text>

              {isEstimated && estimate && (
                <View style={styles.estimateBannerInline}>
                  <Text style={styles.estimateBannerText}>
                    Estimate v{estimate.version} Ready: <Text style={{ fontWeight: '800' }}>₹{estimate.total}</Text>
                  </Text>
                  <Pressable style={styles.estimateActionBtn} onPress={() => onOpenEstimate(item)}>
                    <Text style={styles.estimateActionBtnText}>Review & Decide →</Text>
                  </Pressable>
                </View>
              )}

              <View style={styles.orderCardFooter}>
                {isInDelivery && (
                  <Pressable style={styles.orderTrackBtn} onPress={() => onOpenTracking(item)}>
                    <Text style={styles.orderTrackBtnText}>🛵 Live Tracking</Text>
                  </Pressable>
                )}
                <Pressable style={styles.orderDetailBtn} onPress={() => onViewDetails(item)}>
                  <Text style={styles.orderDetailBtnText}>View Details</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

/* =========================================================================
   7. PRICE ESTIMATE MODAL (SECTION 7)
   ========================================================================= */
function PriceEstimateModal({
  order,
  visible,
  onClose,
  onApprove,
  onCancel,
  busy,
}: {
  order: Order;
  visible: boolean;
  onClose: () => void;
  onApprove: (orderId: string, estimateId: string) => void;
  onCancel: (orderId: string, estimateId: string) => void;
  busy: boolean;
}) {
  const estimate = order.estimates?.[0];
  if (!estimate) return null;

  function confirmApproval() {
    Alert.alert(
      'Confirm Price Estimate',
      `Approve estimate of ₹${estimate?.total} for order ${order.publicId}? The pharmacy will proceed to pack and dispatch your medicines.`,
      [
        { text: 'Review More', style: 'cancel' },
        { text: 'Approve & Confirm', style: 'default', onPress: () => onApprove(order.id, estimate!.id) },
      ]
    );
  }

  function confirmCancellation() {
    Alert.alert(
      'Cancel Order Request',
      `Are you sure you want to cancel order request ${order.publicId}?`,
      [
        { text: 'Back', style: 'cancel' },
        { text: 'Cancel Request', style: 'destructive', onPress: () => onCancel(order.id, estimate!.id) },
      ]
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.estimateBadge}>PRICE ESTIMATE READY</Text>
              <Text style={styles.modalTitle}>{order.publicId}</Text>
            </View>
            <Pressable onPress={onClose}><Text style={styles.modalClose}>✕</Text></Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalScroll}>
            <Text style={styles.estimatePharmacyHeader}>
              Pharmacy: {order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Assigned Pharmacy'}
            </Text>

            <View style={styles.estimateTable}>
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableCol, { flex: 2, fontWeight: '700' }]}>Medicine / Description</Text>
                <Text style={[styles.tableCol, { flex: 1, textAlign: 'center', fontWeight: '700' }]}>Qty</Text>
                <Text style={[styles.tableCol, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>Unit Price</Text>
                <Text style={[styles.tableCol, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>Total</Text>
              </View>

              {estimate.items?.map((item, idx) => (
                <View key={item.id || idx} style={styles.tableDataRow}>
                  <Text style={[styles.tableCol, { flex: 2 }]}>{item.description}</Text>
                  <Text style={[styles.tableCol, { flex: 1, textAlign: 'center' }]}>{item.quantity}</Text>
                  <Text style={[styles.tableCol, { flex: 1, textAlign: 'right' }]}>₹{item.unitPrice}</Text>
                  <Text style={[styles.tableCol, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>₹{item.lineTotal || (Number(item.unitPrice) * item.quantity).toFixed(2)}</Text>
                </View>
              ))}
            </View>

            <View style={styles.billBreakdown}>
              <View style={styles.billLine}>
                <Text style={styles.billLabel}>Subtotal</Text>
                <Text style={styles.billVal}>₹{estimate.total}</Text>
              </View>
              <View style={styles.billLine}>
                <Text style={styles.billLabel}>Doorstep Delivery Fee</Text>
                <Text style={[styles.billVal, { color: '#176447' }]}>FREE</Text>
              </View>
              <View style={[styles.billLine, styles.billLineTotal]}>
                <Text style={styles.billTotalLabel}>Final Amount</Text>
                <Text style={styles.billTotalVal}>₹{estimate.total}</Text>
              </View>
            </View>

            <View style={styles.estimateDisclaimerBox}>
              <Text style={styles.disclaimerText}>
                🛡️ Verified by certified pharmacist. Valid for 24 hours. Your decision records customer authorization prior to order preparation.
              </Text>
            </View>

            <View style={styles.estimateActionRow}>
              <Pressable
                style={[styles.primaryButton, { flex: 2 }]}
                disabled={busy}
                onPress={confirmApproval}
              >
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Approve Estimate (₹{estimate.total})</Text>}
              </Pressable>

              <Pressable
                style={[styles.cancelBtn, { flex: 1 }]}
                disabled={busy}
                onPress={confirmCancellation}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* =========================================================================
   8. ORDER DETAILS MODAL
   ========================================================================= */
function OrderDetailsModal({
  order,
  visible,
  onClose,
  onTrack,
}: {
  order: Order;
  visible: boolean;
  onClose: () => void;
  onTrack: (order: Order) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>{order.publicId}</Text>
              <Text style={styles.orderDate}>{new Date(order.createdAt).toLocaleString()}</Text>
            </View>
            <Pressable onPress={onClose}><Text style={styles.modalClose}>✕</Text></Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={[styles.statusPill, getStatusPillStyle(order.status), { alignSelf: 'flex-start', marginBottom: 12 }]}>
              <Text style={[styles.statusPillText, getStatusTextStyle(order.status)]}>{order.status.replaceAll('_', ' ')}</Text>
            </View>

            <Text style={styles.formSectionHeader}>Medicines Requested</Text>
            {order.items.map((i) => (
              <View key={i.id} style={styles.detailItemRow}>
                <Text style={styles.detailItemName}>{i.description}</Text>
                <Text style={styles.detailItemQty}>Qty: {i.quantity}</Text>
              </View>
            ))}

            <Text style={[styles.formSectionHeader, { marginTop: 16 }]}>Pharmacy & Delivery</Text>
            <Text style={styles.detailLine}>Pharmacy: {order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Assigned Pharmacy'}</Text>
            <Text style={styles.detailLine}>Destination: {order.address?.line1 || 'Chennai'}, {order.address?.area}</Text>

            {order.deliveryAssignments?.[0]?.partner && (
              <View style={styles.riderDetailBox}>
                <Text style={styles.riderDetailTitle}>🛵 Delivery Partner</Text>
                <Text style={styles.riderDetailName}>{order.deliveryAssignments[0].partner.name}</Text>
                <Text style={styles.riderDetailPhone}>Phone: {order.deliveryAssignments[0].partner.phone}</Text>
              </View>
            )}

            {(order.status === 'IN_DELIVERY' || order.status === 'READY') && (
              <Pressable style={[styles.primaryButton, { marginTop: 20 }]} onPress={() => onTrack(order)}>
                <Text style={styles.primaryButtonText}>🛵 Open Live Tracking</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* =========================================================================
   9. LIVE DELIVERY TRACKING SCREEN (SECTION 9)
   ========================================================================= */
function LiveTrackingScreen({
  orders,
  activeOrder,
  onSelectOrder,
  onRefresh,
}: {
  orders: Order[];
  activeOrder: Order | null;
  onSelectOrder: (order: Order) => void;
  onRefresh: () => void;
}) {
  const activeOrders = orders.filter((o) => ['READY', 'IN_DELIVERY', 'PREPARING', 'ESTIMATED', 'ASSIGNED'].includes(o.status));
  const order = activeOrder || activeOrders[0] || orders[0];

  if (!order) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>🛵</Text>
        <Text style={styles.emptyTitle}>No Active Delivery</Text>
        <Text style={styles.emptySubtitle}>When your order is dispatched, you can follow your delivery partner right here.</Text>
      </View>
    );
  }

  const latestLocation = order.deliveryAssignments?.[0]?.locations?.[0];
  const partner = order.deliveryAssignments?.[0]?.partner;

  // Timeline Step Status
  const isConfirmed = ['APPROVED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].includes(order.status);
  const isPreparing = ['PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].includes(order.status);
  const isReady = ['READY', 'IN_DELIVERY', 'DELIVERED'].includes(order.status);
  const isOut = ['IN_DELIVERY', 'DELIVERED'].includes(order.status);
  const isDelivered = order.status === 'DELIVERED';

  return (
    <ScrollView contentContainerStyle={styles.scrollScreen}>
      <View style={styles.trackingHeaderRow}>
        <View>
          <Text style={styles.pageTitle}>Live Delivery Tracking</Text>
          <Text style={styles.pageSubtitle}>Order {order.publicId}</Text>
        </View>
        <Pressable style={styles.refreshIconBtn} onPress={onRefresh}>
          <Text style={styles.refreshIcon}>🔄</Text>
        </Pressable>
      </View>

      {/* Interactive Map Visual Stage */}
      <View style={styles.mapStage}>
        {/* Stylized Map Background Roads */}
        <View style={styles.mapRoadHorizontal} />
        <View style={styles.mapRoadVertical} />

        {/* Pharmacy Origin Marker */}
        <View style={styles.mapMarkerPharmacy}>
          <Text style={styles.mapMarkerIcon}>🏥</Text>
          <Text style={styles.mapMarkerLabel}>Pharmacy (Adyar)</Text>
        </View>

        {/* Live Rider Moving Marker */}
        <View style={[styles.mapMarkerRider, isOut && styles.mapMarkerRiderActive]}>
          <Text style={styles.mapMarkerIcon}>🛵</Text>
          <Text style={styles.mapMarkerRiderLabel}>{partner?.name || 'Rider'}</Text>
        </View>

        {/* Destination Customer Marker */}
        <View style={styles.mapMarkerDestination}>
          <Text style={styles.mapMarkerIcon}>🏠</Text>
          <Text style={styles.mapMarkerLabel}>Your Address</Text>
        </View>

        {/* GPS Coordinates Badge */}
        <View style={styles.gpsCoordsBadge}>
          {latestLocation ? (
            <Text style={styles.gpsCoordsText}>
              ● Real-time GPS: {Number(latestLocation.latitude).toFixed(4)}°N, {Number(latestLocation.longitude).toFixed(4)}°E (Updated: {new Date(latestLocation.recordedAt).toLocaleTimeString()})
            </Text>
          ) : (
            <Text style={styles.gpsCoordsText}>
              ● Status: {order.status === 'IN_DELIVERY' ? 'Rider is en route with medicine package' : 'Order packing at pharmacy'}
            </Text>
          )}
        </View>
      </View>

      {/* Estimated Arrival Banner */}
      <View style={styles.etaBanner}>
        <View style={{ flex: 1 }}>
          <Text style={styles.etaTitle}>Estimated Arrival: ~15–20 Mins</Text>
          <Text style={styles.etaSubtitle}>
            {order.status === 'IN_DELIVERY'
              ? 'Medicines collected and in transit with cold-chain protection.'
              : 'Pharmacy is packing and verifying batch seals.'}
          </Text>
        </View>
        <Text style={styles.etaIcon}>⏱️</Text>
      </View>

      {/* Delivery Partner Contact Card */}
      {partner && (
        <View style={styles.partnerContactCard}>
          <View style={styles.partnerAvatarCircle}>
            <Text style={styles.partnerAvatarEmoji}>👨‍✈️</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.partnerNameText}>{partner.name}</Text>
            <Text style={styles.partnerRoleText}>Verified Medigo Delivery Partner</Text>
            <Text style={styles.partnerPhoneText}>📞 {partner.phone}</Text>
          </View>
          <Pressable
            style={styles.callPartnerBtn}
            onPress={() => Linking.openURL(`tel:${partner.phone}`).catch(() => null)}
          >
            <Text style={styles.callPartnerBtnText}>Call</Text>
          </Pressable>
        </View>
      )}

      {/* Delivery Timeline Sequence (Section 9) */}
      <Text style={[styles.sectionHeading, { marginTop: 18 }]}>Delivery Timeline</Text>
      <View style={styles.timelineBox}>
        <TimelineStep label="Order Confirmed" done={isConfirmed} active={order.status === 'APPROVED'} time="Step 1" />
        <TimelineStep label="Preparing at Medical Shop" done={isPreparing} active={order.status === 'PREPARING'} time="Step 2" />
        <TimelineStep label="Ready for Dispatch" done={isReady} active={order.status === 'READY'} time="Step 3" />
        <TimelineStep label="On the Way (Out for Delivery)" done={isOut} active={order.status === 'IN_DELIVERY'} time="Step 4" />
        <TimelineStep label="Delivered with Care" done={isDelivered} active={order.status === 'DELIVERED'} time="Final" isLast />
      </View>
    </ScrollView>
  );
}

function TimelineStep({
  label,
  done,
  active,
  time,
  isLast = false,
}: {
  label: string;
  done: boolean;
  active: boolean;
  time: string;
  isLast?: boolean;
}) {
  return (
    <View style={styles.timelineStepRow}>
      <View style={styles.timelineColIndicator}>
        <View style={[styles.timelineNode, done && styles.timelineNodeDone, active && styles.timelineNodeActive]}>
          <Text style={styles.timelineNodeText}>{done ? '✓' : ''}</Text>
        </View>
        {!isLast && <View style={[styles.timelineLine, done && styles.timelineLineDone]} />}
      </View>
      <View style={styles.timelineContent}>
        <Text style={[styles.timelineLabel, (done || active) && styles.timelineLabelActive]}>{label}</Text>
        <Text style={styles.timelineTime}>{time}</Text>
      </View>
    </View>
  );
}

function getStatusPillStyle(status: string) {
  switch (status) {
    case 'ESTIMATED': return { backgroundColor: '#FEF9E7', borderColor: '#F5B041' };
    case 'IN_DELIVERY':
    case 'READY': return { backgroundColor: '#E8F5ED', borderColor: '#26735c' };
    case 'DELIVERED': return { backgroundColor: '#EAFAF1', borderColor: '#2ECC71' };
    case 'CANCELLED': return { backgroundColor: '#FDEDEC', borderColor: '#E74C3C' };
    default: return { backgroundColor: '#F4F6F7', borderColor: '#BDC3C7' };
  }
}

function getStatusTextStyle(status: string) {
  switch (status) {
    case 'ESTIMATED': return { color: '#B9770E' };
    case 'IN_DELIVERY':
    case 'READY': return { color: '#176447' };
    case 'DELIVERED': return { color: '#27AE60' };
    case 'CANCELLED': return { color: '#C0392B' };
    default: return { color: '#5D6D7E' };
  }
}

/* =========================================================================
   STYLESHEET
   ========================================================================= */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F8F5' },
  authContainer: { flex: 1, backgroundColor: '#F5F8F5' },
  scrollScreen: { padding: 18, paddingBottom: 110, gap: 14 },
  contentContainer: { flex: 1 },

  // Top Nav Bar
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2ECE5',
  },
  topNavBrand: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  topNavLogo: { width: 38, height: 38 },
  brandTitle: { fontSize: 16, fontWeight: '900', color: '#176447', letterSpacing: 1.2 },
  locationSelector: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, maxWidth: 200 },
  locationPin: { fontSize: 11 },
  locationText: { fontSize: 12, color: '#5E7569', fontWeight: '600' },
  locationDropdown: { fontSize: 8, color: '#8B9E94' },
  topNavActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconButton: { padding: 6, position: 'relative' },
  iconSymbol: { fontSize: 20 },
  notificationBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#D9534F',
    borderRadius: 99,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  avatarButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#176447',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  // Bottom Nav Bar
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2ECE5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  navItem: { alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  navItemHighlight: { transform: [{ translateY: -4 }] },
  navRequestPill: {
    backgroundColor: '#176447',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  navRequestPlus: { color: '#fff', fontWeight: '900', fontSize: 14 },
  navRequestText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  navIcon: { fontSize: 20, opacity: 0.65 },
  navIconActive: { opacity: 1 },
  navLabel: { fontSize: 10, fontWeight: '600', color: '#5E7569', marginTop: 2 },
  navLabelActive: { color: '#176447', fontWeight: '800' },
  navDotBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D9534F',
  },

  // Splash Screen Styles
  splashContainer: {
    flex: 1,
    backgroundColor: '#F5F8F5',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  splashMascotStage: { width: 240, height: 180, justifyContent: 'center', alignItems: 'center' },
  splashMascotImage: { width: 190, height: 150 },
  speedLinesContainer: { position: 'absolute', left: -20, top: 40 },
  speedLine: { height: 3, backgroundColor: '#176447', borderRadius: 2, position: 'absolute' },
  splashBrand: { fontSize: 34, fontWeight: '900', color: '#176447', letterSpacing: 3, marginTop: 14 },
  splashTagline: { fontSize: 14, color: '#5E7569', marginTop: 6, fontWeight: '600' },
  splashLoadingBox: { position: 'absolute', bottom: 50, alignItems: 'center' },
  splashLoadingTrack: { width: 140, height: 4, backgroundColor: '#E2ECE5', borderRadius: 2, overflow: 'hidden' },
  splashLoadingFill: { height: '100%', backgroundColor: '#176447', borderRadius: 2 },
  splashLoadingText: { fontSize: 11, color: '#8B9E94', marginTop: 10, fontWeight: '600' },

  // Auth Screen
  authScroll: { flex: 1, backgroundColor: '#F5F8F5' },
  authHeader: { alignItems: 'center', marginBottom: 20 },
  authLogo: { width: 88, height: 88, marginBottom: 10 },
  authTitle: { fontSize: 24, fontWeight: '800', color: '#123829' },
  authSubtitle: { fontSize: 13, color: '#5E7569', marginTop: 4 },
  authToggle: {
    flexDirection: 'row',
    backgroundColor: '#E2ECE5',
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
  },
  authToggleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  authToggleBtnActive: { backgroundColor: '#FFFFFF', elevation: 2 },
  authToggleText: { fontSize: 13, fontWeight: '600', color: '#5E7569' },
  authToggleTextActive: { color: '#176447', fontWeight: '800' },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: '#E2ECE5',
  },
  fieldGroup: { gap: 6 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#123829' },
  input: {
    backgroundColor: '#F9FBF9',
    borderWidth: 1,
    borderColor: '#DCE6DF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#123829',
  },
  phoneInputRow: { flexDirection: 'row', alignItems: 'center' },
  phonePrefix: {
    backgroundColor: '#E8F5ED',
    borderWidth: 1,
    borderColor: '#DCE6DF',
    borderRightWidth: 0,
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  phonePrefixText: { fontSize: 13, fontWeight: '700', color: '#176447' },
  primaryButton: {
    backgroundColor: '#176447',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  termsNotice: { fontSize: 11, color: '#8B9E94', textAlign: 'center', lineHeight: 16, marginTop: 4 },
  linkText: { color: '#176447', fontWeight: '700' },
  authErrorNotice: { backgroundColor: '#FDF2F2', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#F5C6CB' },
  authErrorText: { color: '#D9534F', fontSize: 12, fontWeight: '600' },

  // Home Dashboard
  welcomeBanner: {
    backgroundColor: '#176447',
    borderRadius: 18,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  welcomeSalutation: { color: '#8BCF45', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  welcomeTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 4, lineHeight: 26 },
  welcomeSubtitle: { color: '#D5E8DD', fontSize: 12, marginTop: 6, lineHeight: 17 },
  welcomeCta: {
    backgroundColor: '#8BCF45',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 14,
  },
  welcomeCtaText: { color: '#123829', fontWeight: '800', fontSize: 12 },
  alertCard: {
    backgroundColor: '#FEF9E7',
    borderWidth: 1,
    borderColor: '#F9E79F',
    borderRadius: 14,
    padding: 16,
  },
  alertHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  alertBadge: { backgroundColor: '#F39C12', color: '#fff', fontSize: 10, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  alertTime: { fontSize: 11, color: '#B9770E', fontWeight: '600' },
  alertTitle: { fontSize: 15, fontWeight: '800', color: '#7D6608', marginTop: 6 },
  alertBody: { fontSize: 12, color: '#7D6608', marginTop: 4, lineHeight: 17 },
  alertButton: { backgroundColor: '#176447', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, marginTop: 10, alignSelf: 'flex-start' },
  alertButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  deliveryCardHighlight: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#176447',
    borderRadius: 14,
    padding: 14,
  },
  deliveryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  deliveryScooterEmoji: { fontSize: 28 },
  deliveryStatusKicker: { fontSize: 10, fontWeight: '800', color: '#176447', letterSpacing: 0.8 },
  deliveryPublicId: { fontSize: 15, fontWeight: '800', color: '#123829' },
  deliveryRiderName: { fontSize: 12, color: '#5E7569', marginTop: 2 },
  trackPill: { backgroundColor: '#176447', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  trackPillText: { color: '#fff', fontWeight: '700', fontSize: 11 },

  // Section Headers & Quick Actions
  sectionHeading: { fontSize: 16, fontWeight: '800', color: '#123829' },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  seeAllText: { fontSize: 12, fontWeight: '700', color: '#176447' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2ECE5',
  },
  actionIconBox: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  actionIconEmoji: { fontSize: 18 },
  actionCardTitle: { fontSize: 13, fontWeight: '800', color: '#123829' },
  actionCardSub: { fontSize: 11, color: '#5E7569', marginTop: 2 },

  // Horizontal Pharmacies Scroll
  horizontalScroll: { gap: 12, paddingVertical: 4 },
  pharmacyMiniCard: {
    width: 170,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2ECE5',
    gap: 4,
  },
  pharmacyMiniBadge: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pharmacyMiniIcon: { fontSize: 18 },
  verifiedTag: { fontSize: 10, color: '#176447', fontWeight: '700', backgroundColor: '#E8F5ED', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
  pharmacyMiniName: { fontSize: 13, fontWeight: '800', color: '#123829', marginTop: 4 },
  pharmacyMiniArea: { fontSize: 11, color: '#5E7569' },
  pharmacyMiniHours: { fontSize: 10, color: '#8B9E94', marginTop: 2 },
  pharmacySelectMiniBtn: { backgroundColor: '#F5F8F5', borderWidth: 1, borderColor: '#DCE6DF', borderRadius: 6, paddingVertical: 5, alignItems: 'center', marginTop: 6 },
  pharmacySelectMiniBtnText: { fontSize: 11, fontWeight: '700', color: '#176447' },

  // Pharmacy List Page
  pageTitle: { fontSize: 20, fontWeight: '800', color: '#123829' },
  pageSubtitle: { fontSize: 12, color: '#5E7569', lineHeight: 17, marginTop: 2 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCE6DF',
    paddingHorizontal: 12,
  },
  searchIcon: { fontSize: 15, marginRight: 6 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 13, color: '#123829' },
  searchClear: { fontSize: 14, color: '#8B9E94', padding: 4 },
  filterChipRow: { gap: 8, paddingVertical: 4 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE6DF' },
  filterChipActive: { backgroundColor: '#176447', borderColor: '#176447' },
  filterChipText: { fontSize: 12, color: '#5E7569', fontWeight: '600' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '800' },
  pharmacyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2ECE5',
    gap: 10,
  },
  pharmacyCardSelected: { borderColor: '#176447', borderWidth: 1.5, backgroundColor: '#FAFCFA' },
  pharmacyCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pharmacyLogoBadge: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#E8F5ED', justifyContent: 'center', alignItems: 'center' },
  pharmacyLogoEmoji: { fontSize: 20 },
  pharmacyCardName: { fontSize: 15, fontWeight: '800', color: '#123829' },
  pharmacyCardAddress: { fontSize: 12, color: '#5E7569', marginTop: 2 },
  openNowTag: { backgroundColor: '#E8F5ED', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4 },
  openNowText: { color: '#176447', fontSize: 10, fontWeight: '800' },
  pharmacyServicesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  serviceItem: { fontSize: 11, color: '#5E7569', fontWeight: '600' },
  selectPharmacyBtn: { backgroundColor: '#F5F8F5', borderWidth: 1, borderColor: '#176447', borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  selectPharmacyBtnSelected: { backgroundColor: '#176447', borderColor: '#176447' },
  selectPharmacyBtnText: { color: '#176447', fontSize: 12, fontWeight: '800' },
  selectPharmacyBtnTextSelected: { color: '#FFFFFF' },

  // Forms & Request Screen
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2ECE5', gap: 10 },
  formSectionHeader: { fontSize: 14, fontWeight: '800', color: '#123829' },
  pharmacySelectPills: { gap: 8 },
  pharmacyPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#F5F8F5', borderWidth: 1, borderColor: '#DCE6DF' },
  pharmacyPillActive: { backgroundColor: '#E8F5ED', borderColor: '#176447' },
  pharmacyPillText: { fontSize: 12, color: '#5E7569', fontWeight: '600' },
  pharmacyPillTextActive: { color: '#176447', fontWeight: '800' },
  catalogDropdown: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE6DF', borderRadius: 10, marginTop: 4, maxHeight: 180 },
  catalogItem: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, borderBottomColor: '#F5F8F5' },
  catalogItemName: { fontSize: 13, fontWeight: '700', color: '#123829' },
  catalogItemForm: { fontSize: 11, color: '#8B9E94' },
  addMedicineBtn: { color: '#176447', fontWeight: '800', fontSize: 13, paddingHorizontal: 8 },
  selectedMedsList: { marginTop: 8, gap: 6 },
  selectedMedsTitle: { fontSize: 12, fontWeight: '700', color: '#5E7569' },
  cartRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FBF9', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#E2ECE5' },
  cartItemName: { fontSize: 13, fontWeight: '700', color: '#123829' },
  cartItemForm: { fontSize: 11, color: '#5E7569' },
  quantityControl: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#E8F5ED', justifyContent: 'center', alignItems: 'center' },
  qtyBtnText: { fontSize: 16, fontWeight: '800', color: '#176447' },
  qtyValue: { fontSize: 13, fontWeight: '800', color: '#123829', minWidth: 16, textAlign: 'center' },
  noItemsNotice: { fontSize: 12, color: '#8B9E94', fontStyle: 'italic', paddingVertical: 6 },

  // Prescription Upload Widget
  prescriptionNotice: { fontSize: 11, color: '#5E7569', lineHeight: 16 },
  uploadDottedBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#176447',
    borderRadius: 12,
    backgroundColor: '#FAFCFA',
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  uploadBigIcon: { fontSize: 26 },
  uploadBoxTitle: { fontSize: 13, fontWeight: '700', color: '#176447' },
  uploadBoxSub: { fontSize: 11, color: '#8B9E94' },
  prescriptionPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5ED',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C3E3D0',
    gap: 10,
  },
  prescriptionFileIcon: { fontSize: 24 },
  prescriptionFileName: { fontSize: 13, fontWeight: '700', color: '#123829' },
  prescriptionFileSize: { fontSize: 11, color: '#5E7569' },
  validationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  validationText: { fontSize: 11, color: '#176447', fontStyle: 'italic' },
  validationSuccessRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  validationSuccessIcon: { fontSize: 11, color: '#176447', fontWeight: '800' },
  validationSuccessText: { fontSize: 10, fontWeight: '700', color: '#176447' },
  validationErrorText: { fontSize: 11, color: '#D9534F', fontWeight: '700', marginTop: 4 },
  removeUploadBtn: { padding: 6 },
  removeUploadBtnText: { color: '#8B9E94', fontSize: 14, fontWeight: '800' },
  legalNoticeBox: { backgroundColor: '#F5F8F5', padding: 10, borderRadius: 8 },
  legalNoticeText: { fontSize: 11, color: '#5E7569', lineHeight: 16 },

  // Summary Card
  summaryCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2ECE5', gap: 8 },
  summaryTitle: { fontSize: 14, fontWeight: '800', color: '#123829', marginBottom: 4 },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  summaryLabel: { fontSize: 12, color: '#5E7569' },
  summaryValue: { fontSize: 12, fontWeight: '700', color: '#123829' },

  // Order Cards & Orders Screen
  orderFilterTabs: { backgroundColor: '#FFFFFF', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E2ECE5' },
  orderFilterTab: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#F5F8F5', borderWidth: 1, borderColor: '#E2ECE5' },
  orderFilterTabActive: { backgroundColor: '#176447', borderColor: '#176447' },
  orderFilterTabText: { fontSize: 12, color: '#5E7569', fontWeight: '600' },
  orderFilterTabTextActive: { color: '#FFFFFF', fontWeight: '800' },
  orderCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2ECE5', gap: 8 },
  orderCardEstimated: { borderColor: '#F5B041', borderWidth: 1.5 },
  orderHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  orderPublicId: { fontSize: 15, fontWeight: '800', color: '#123829' },
  orderDate: { fontSize: 11, color: '#8B9E94', marginTop: 2 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, borderWidth: 1 },
  statusPillText: { fontSize: 10, fontWeight: '800', textTransform: 'capitalize' },
  orderPharmacyName: { fontSize: 13, fontWeight: '700', color: '#176447' },
  orderItemsSummary: { fontSize: 12, color: '#5E7569', lineHeight: 17 },
  estimateBannerInline: {
    backgroundColor: '#FEF9E7',
    padding: 10,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  estimateBannerText: { fontSize: 12, color: '#7D6608' },
  estimateActionBtn: { backgroundColor: '#176447', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  estimateActionBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  orderCardFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  orderTrackBtn: { backgroundColor: '#E8F5ED', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  orderTrackBtnText: { color: '#176447', fontSize: 11, fontWeight: '700' },
  orderDetailBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  orderDetailBtnText: { color: '#5E7569', fontSize: 11, fontWeight: '700' },

  // Live Tracking Screen
  trackingHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  refreshIconBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE6DF', justifyContent: 'center', alignItems: 'center' },
  refreshIcon: { fontSize: 16 },
  mapStage: {
    height: 220,
    backgroundColor: '#EDF5EF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CBE2D4',
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  mapRoadHorizontal: { position: 'absolute', top: 110, left: 0, right: 0, height: 16, backgroundColor: '#D8E8DC' },
  mapRoadVertical: { position: 'absolute', left: 160, top: 0, bottom: 0, width: 16, backgroundColor: '#D8E8DC' },
  mapMarkerPharmacy: { position: 'absolute', left: 24, top: 75, alignItems: 'center' },
  mapMarkerDestination: { position: 'absolute', right: 24, top: 75, alignItems: 'center' },
  mapMarkerRider: { position: 'absolute', left: 145, top: 65, alignItems: 'center', transform: [{ scale: 1.1 }] },
  mapMarkerRiderActive: { transform: [{ scale: 1.25 }] },
  mapMarkerIcon: { fontSize: 24 },
  mapMarkerLabel: { fontSize: 9, fontWeight: '700', color: '#123829', backgroundColor: '#FFFFFF', paddingHorizontal: 4, borderRadius: 4, marginTop: 2 },
  mapMarkerRiderLabel: { fontSize: 9, fontWeight: '800', color: '#176447', backgroundColor: '#8BCF45', paddingHorizontal: 6, borderRadius: 4, marginTop: 2 },
  gpsCoordsBadge: { position: 'absolute', bottom: 8, left: 8, right: 8, backgroundColor: 'rgba(255,255,255,0.92)', padding: 6, borderRadius: 6 },
  gpsCoordsText: { fontSize: 10, color: '#176447', fontWeight: '700', textAlign: 'center' },
  etaBanner: { backgroundColor: '#176447', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center' },
  etaTitle: { color: '#8BCF45', fontSize: 15, fontWeight: '800' },
  etaSubtitle: { color: '#D5E8DD', fontSize: 12, marginTop: 4 },
  etaIcon: { fontSize: 32 },
  partnerContactCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2ECE5', flexDirection: 'row', alignItems: 'center', gap: 12 },
  partnerAvatarCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#E8F5ED', justifyContent: 'center', alignItems: 'center' },
  partnerAvatarEmoji: { fontSize: 24 },
  partnerNameText: { fontSize: 14, fontWeight: '800', color: '#123829' },
  partnerRoleText: { fontSize: 11, color: '#5E7569' },
  partnerPhoneText: { fontSize: 11, fontWeight: '700', color: '#176447', marginTop: 2 },
  callPartnerBtn: { backgroundColor: '#176447', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  callPartnerBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },

  // Timeline
  timelineBox: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2ECE5' },
  timelineStepRow: { flexDirection: 'row', gap: 12 },
  timelineColIndicator: { alignItems: 'center', width: 24 },
  timelineNode: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#DCE6DF', backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },
  timelineNodeDone: { backgroundColor: '#176447', borderColor: '#176447' },
  timelineNodeActive: { borderColor: '#8BCF45', borderWidth: 3 },
  timelineNodeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  timelineLine: { width: 2, height: 32, backgroundColor: '#E2ECE5' },
  timelineLineDone: { backgroundColor: '#176447' },
  timelineContent: { flex: 1, paddingBottom: 16 },
  timelineLabel: { fontSize: 13, fontWeight: '600', color: '#8B9E94' },
  timelineLabelActive: { color: '#123829', fontWeight: '800' },
  timelineTime: { fontSize: 11, color: '#8B9E94', marginTop: 2 },

  // Modals Overlay & Card
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '85%', paddingBottom: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#E2ECE5' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#123829' },
  modalClose: { fontSize: 18, color: '#8B9E94', padding: 4 },
  modalScroll: { padding: 18, gap: 12 },

  // Estimate Table
  estimateBadge: { fontSize: 10, fontWeight: '800', color: '#B9770E', letterSpacing: 1 },
  estimatePharmacyHeader: { fontSize: 13, fontWeight: '700', color: '#5E7569' },
  estimateTable: { borderWidth: 1, borderColor: '#E2ECE5', borderRadius: 8, overflow: 'hidden' },
  tableHeaderRow: { flexDirection: 'row', backgroundColor: '#F5F8F5', padding: 8, borderBottomWidth: 1, borderBottomColor: '#E2ECE5' },
  tableDataRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#F5F8F5' },
  tableCol: { fontSize: 11, color: '#123829' },
  billBreakdown: { backgroundColor: '#F9FBF9', padding: 12, borderRadius: 8, gap: 6, borderWidth: 1, borderColor: '#E2ECE5' },
  billLine: { flexDirection: 'row', justifyContent: 'space-between' },
  billLabel: { fontSize: 12, color: '#5E7569' },
  billVal: { fontSize: 12, fontWeight: '600', color: '#123829' },
  billLineTotal: { borderTopWidth: 1, borderTopColor: '#E2ECE5', paddingTop: 6, marginTop: 4 },
  billTotalLabel: { fontSize: 14, fontWeight: '800', color: '#123829' },
  billTotalVal: { fontSize: 16, fontWeight: '800', color: '#176447' },
  estimateDisclaimerBox: { backgroundColor: '#E8F5ED', padding: 10, borderRadius: 8 },
  disclaimerText: { fontSize: 11, color: '#176447', lineHeight: 16 },
  estimateActionRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { borderWidth: 1, borderColor: '#D9534F', borderRadius: 10, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { color: '#D9534F', fontSize: 13, fontWeight: '700' },

  // Notifications Modal Items
  notifCard: { flexDirection: 'row', gap: 10, padding: 12, backgroundColor: '#F9FBF9', borderRadius: 10, borderWidth: 1, borderColor: '#E2ECE5' },
  notifIcon: { fontSize: 20 },
  notifTitle: { fontSize: 13, fontWeight: '700', color: '#123829' },
  notifBody: { fontSize: 11, color: '#5E7569', marginTop: 2, lineHeight: 15 },
  notifAction: { marginTop: 6 },
  notifActionText: { fontSize: 11, fontWeight: '700', color: '#176447' },

  // Profile Modal Items
  profileBadge: { alignItems: 'center', paddingVertical: 10, gap: 4 },
  profileBigAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#176447', justifyContent: 'center', alignItems: 'center' },
  profileBigAvatarText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  profileName: { fontSize: 17, fontWeight: '800', color: '#123829' },
  profileSub: { fontSize: 12, color: '#5E7569' },
  profileRole: { fontSize: 11, fontWeight: '700', color: '#176447', backgroundColor: '#E8F5ED', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  supportButton: { backgroundColor: '#F5F8F5', borderWidth: 1, borderColor: '#DCE6DF', borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 6 },
  supportButtonText: { fontSize: 13, fontWeight: '700', color: '#123829' },
  signOutButton: { backgroundColor: '#FDF2F2', borderWidth: 1, borderColor: '#F5C6CB', borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 6 },
  signOutText: { color: '#D9534F', fontSize: 13, fontWeight: '700' },

  // Support & Help Modal Items
  supportBox: { gap: 10 },
  supportHeading: { fontSize: 14, fontWeight: '800', color: '#176447', marginTop: 6 },
  supportParagraph: { fontSize: 12, color: '#5E7569', lineHeight: 18 },
  helplineButton: { backgroundColor: '#176447', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  helplineButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  // Empty states
  emptyContainer: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyEmoji: { fontSize: 36 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#123829' },
  emptySubtitle: { fontSize: 12, color: '#8B9E94', textAlign: 'center', maxWidth: 240 },

  // Notices
  errorBanner: { backgroundColor: '#FDF2F2', padding: 12, marginHorizontal: 16, marginTop: 8, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#F5C6CB' },
  errorBannerText: { color: '#D9534F', fontSize: 12, fontWeight: '600', flex: 1 },
  bannerActionBtn: { backgroundColor: '#D9534F', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, marginLeft: 8 },
  bannerActionText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  successBanner: { backgroundColor: '#E8F5ED', padding: 12, marginHorizontal: 16, marginTop: 8, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#C3E3D0' },
  successBannerText: { color: '#176447', fontSize: 12, fontWeight: '600', flex: 1 },
  bannerClose: { fontSize: 14, color: '#5E7569', paddingLeft: 8 },

  // Detail Modal Rows
  detailItemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F5F8F5' },
  detailItemName: { fontSize: 13, fontWeight: '600', color: '#123829' },
  detailItemQty: { fontSize: 12, color: '#5E7569' },
  detailLine: { fontSize: 12, color: '#5E7569', marginVertical: 2 },
  riderDetailBox: { backgroundColor: '#F5F8F5', padding: 12, borderRadius: 8, marginTop: 10 },
  riderDetailTitle: { fontSize: 12, fontWeight: '800', color: '#176447' },
  riderDetailName: { fontSize: 14, fontWeight: '700', color: '#123829', marginTop: 2 },
  riderDetailPhone: { fontSize: 12, color: '#5E7569', marginTop: 1 },
});

import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import Constants from 'expo-constants';

export const LOCATION_TASK = 'medigo-active-delivery-location';
const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const orderId = await SecureStore.getItemAsync('active-delivery-id');
  const token = await SecureStore.getItemAsync('medigo-token');
  if (!orderId || !token) return;

  const updates = (data as { locations: Location.LocationObject[] }).locations;
  const saved = await SecureStore.getItemAsync('pending-location-updates');
  const pending: Array<{ latitude: number; longitude: number }> = saved ? JSON.parse(saved) : [];
  const points = [...pending, ...updates.map(({ coords }) => ({ latitude: coords.latitude, longitude: coords.longitude }))].slice(-20);
  const delivered: typeof points = [];

  for (const point of points) {
    try {
      const response = await fetch(`${apiBase}/orders/${orderId}/location`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(point),
      });
      if (!response.ok) throw new Error('Location update rejected');
    } catch {
      delivered.push(point);
    }
  }

  if (delivered.length) await SecureStore.setItemAsync('pending-location-updates', JSON.stringify(delivered));
  else await SecureStore.deleteItemAsync('pending-location-updates');
});

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import api from './api';
import { io } from 'socket.io-client';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;
const LOCATION_TRACKING_TASK = 'background-location-tracking';

let socket: any = null;

// Define the background task
TaskManager.defineTask(LOCATION_TRACKING_TASK, async ({ data, error }: any) => {
  if (error) {
    console.error('Location tracking error:', error);
    return;
  }

  if (data) {
    const { locations } = data;
    const location = locations[0];

    if (location) {
      try {
        // Get driver ID from AsyncStorage (we'll need to set this when starting tracking)
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const userId = await AsyncStorage.getItem('user_id');
        
        if (!userId) {
          console.log('No user ID found for location tracking');
          return;
        }

        const locationData = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          address: 'Current Location', // Reverse geocoding can be added later
        };

        // Update location via API
        await api.put(`/users/${userId}/location`, locationData);

        // Also emit via Socket.IO if available
        if (!socket) {
          socket = io(BACKEND_URL, {
            transports: ['websocket', 'polling'],
          });
        }

        if (socket.connected) {
          socket.emit('driver_location_update', {
            driver_id: userId,
            location: locationData,
            status: 'online',
          });
        }

        console.log('Background location updated:', locationData);
      } catch (error) {
        console.error('Failed to update location:', error);
      }
    }
  }
});

export const startLocationTracking = async (userId: string) => {
  try {
    // Request permissions
    const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
    
    if (foregroundStatus !== 'granted') {
      console.log('ℹ️ Foreground location permission not granted. Location tracking disabled in Expo Go.');
      return false;
    }

    // Try background permission (may not work in Expo Go)
    try {
      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      
      if (backgroundStatus !== 'granted') {
        console.log('ℹ️ Background location permission not granted. Limited tracking in Expo Go.');
      }
    } catch (bgError: any) {
      console.log('ℹ️ Background location not supported in Expo Go. Use development build for full functionality.');
    }

    // Store user ID for background task
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    await AsyncStorage.setItem('user_id', userId);

    // Start background location updates
    await Location.startLocationUpdatesAsync(LOCATION_TRACKING_TASK, {
      accuracy: Location.Accuracy.Balanced, // Balanced for battery optimization
      timeInterval: 10000, // Update every 10 seconds
      distanceInterval: 50, // Or when moved 50 meters
      deferredUpdatesInterval: 10000,
      foregroundService: {
        notificationTitle: 'Jupiter Taxi',
        notificationBody: 'Location tracking active',
        notificationColor: '#FFD700',
      },
      pausesUpdatesAutomatically: false,
      activityType: Location.ActivityType.AutomotiveNavigation,
    });

    console.log('✅ Location tracking started');
    return true;
  } catch (error: any) {
    // Handle Expo Go limitations gracefully
    if (error.message?.includes('NSLocation') || error.message?.includes('Info.plist')) {
      console.log('ℹ️ Full location tracking not available in Expo Go. Use development build for production features.');
      return false;
    }
    console.error('Error starting location tracking:', error);
    return false;
  }
};

export const stopLocationTracking = async () => {
  try {
    const hasStarted = await Location.hasStartedLocationUpdatesAsync(LOCATION_TRACKING_TASK);
    
    if (hasStarted) {
      await Location.stopLocationUpdatesAsync(LOCATION_TRACKING_TASK);
      console.log('Location tracking stopped');
    }

    // Disconnect socket
    if (socket) {
      socket.disconnect();
      socket = null;
    }

    return true;
  } catch (error) {
    console.error('Error stopping location tracking:', error);
    throw error;
  }
};

export const isLocationTrackingActive = async (): Promise<boolean> => {
  try {
    return await Location.hasStartedLocationUpdatesAsync(LOCATION_TRACKING_TASK);
  } catch (error) {
    console.error('Error checking location tracking status:', error);
    return false;
  }
};

export const getCurrentLocation = async () => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    
    if (status !== 'granted') {
      throw new Error('Location permission not granted');
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      address: 'Current Location',
    };
  } catch (error) {
    console.error('Error getting current location:', error);
    throw error;
  }
};

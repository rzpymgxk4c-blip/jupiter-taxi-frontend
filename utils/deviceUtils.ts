import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Get unique device identifier
 * - iOS: Uses identifierForVendor (persists across app reinstalls)
 * - Android: Uses androidId (persists across app reinstalls)
 * - Web: Generates and stores a persistent UUID in localStorage
 */
export const getDeviceId = async (): Promise<string> => {
  try {
    if (Platform.OS === 'ios') {
      const id = await Application.getIosIdForVendorAsync();
      return id || 'unknown-ios-' + Date.now();
    } else if (Platform.OS === 'android') {
      return Application.androidId || 'unknown-android-' + Date.now();
    } else {
      // Web or other platforms - use persistent storage
      const storedId = await AsyncStorage.getItem('device_id');
      if (storedId) {
        return storedId;
      }
      
      // Generate new persistent device ID
      const newId = 'web-' + generateUUID();
      await AsyncStorage.setItem('device_id', newId);
      return newId;
    }
  } catch (error) {
    console.error('Error getting device ID:', error);
    return 'fallback-' + Date.now();
  }
};

/**
 * Generate a simple UUID
 */
const generateUUID = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

/**
 * Get comprehensive device information
 */
export const getDeviceInfo = async () => {
  const deviceId = await getDeviceId();
  
  return {
    device_id: deviceId,
    name: Device.modelName || 'Unknown Device',
    os: `${Platform.OS} ${Device.osVersion || 'Unknown'}`,
    brand: Device.brand || 'Unknown',
    model: Device.modelName || 'Unknown',
    manufacturer: Device.manufacturer || 'Unknown',
  };
};

/**
 * Get user-friendly device name for display
 */
export const getDeviceDisplayName = async (): Promise<string> => {
  const brand = Device.brand || '';
  const model = Device.modelName || 'Device';
  
  if (brand && model) {
    return `${brand} ${model}`;
  }
  
  return model || 'This Device';
};

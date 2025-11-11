import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { getDeviceId, getDeviceDisplayName } from '../utils/deviceUtils';

export default function Login() {
  const router = useRouter();
  const { setUser, setToken } = useAuthStore();
  
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTrustedDevice, setIsTrustedDevice] = useState<boolean | null>(null);

  const formatPhoneNumber = (text: string) => {
    // Remove all non-numeric characters
    const cleaned = text.replace(/\D/g, '');
    
    // Format as (XXX) XXX-XXXX
    if (cleaned.length <= 3) {
      return cleaned;
    } else if (cleaned.length <= 6) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
    } else {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
    }
  };

  const handlePhoneChange = (text: string) => {
    const formatted = formatPhoneNumber(text);
    setPhone(formatted);
  };

  const handleLogin = async () => {
    if (!phone) {
      Alert.alert('Error', 'Please enter your phone number');
      return;
    }

    // Extract digits only from formatted phone
    const phoneDigits = phone.replace(/\D/g, '');
    
    if (phoneDigits.length !== 10) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return;
    }

    setLoading(true);
    try {
      // Step 1: Get device information
      const deviceId = await getDeviceId();
      const deviceName = await getDeviceDisplayName();

      // Step 2: Check if device is trusted
      const checkResponse = await api.post('/auth/check-device', {
        phone: phoneDigits,
        device_id: deviceId,
      });

      const { trusted } = checkResponse.data;
      setIsTrustedDevice(trusted);

      if (trusted) {
        // Device is trusted - instant login without OTP
        const loginResponse = await api.post('/auth/login-trusted', {
          phone: phoneDigits,
          device_id: deviceId,
        });

        if (loginResponse.data.token && loginResponse.data.user) {
          // Check if user is a driver
          if (loginResponse.data.user.role !== 'driver' && loginResponse.data.user.role !== 'both') {
            Alert.alert('Error', 'This app is for drivers only');
            setLoading(false);
            return;
          }

          setToken(loginResponse.data.token);
          setUser(loginResponse.data.user);
          
          // Check document status before allowing access
          const docCheck = await api.get(`/drivers/${loginResponse.data.user.id}/document-status`);
          
          if (!docCheck.data.can_work) {
            // Documents expired - block access
            router.replace('/document-warning');
          } else if (docCheck.data.status === 'expiring') {
            // Documents expiring soon - show warning but allow access
            Alert.alert(
              '⚠️ Documents Expiring Soon',
              docCheck.data.message,
              [{ text: 'OK', onPress: () => router.replace('/home') }]
            );
          } else {
            // All documents valid
            router.replace('/home');
          }
        }
      } else {
        // Device is not trusted - send OTP
        await api.post('/auth/send-otp', { phone: phoneDigits });
        
        // Navigate to OTP verification screen
        router.push({
          pathname: '/verify-otp',
          params: {
            phone: phoneDigits,
            device_id: deviceId,
            device_name: deviceName,
          },
        });
      }
    } catch (error: any) {
      console.error('Login error:', error);
      Alert.alert(
        'Login Failed',
        error.response?.data?.detail || 'Unable to process login. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <View style={styles.logoContainer}>
              <Ionicons name="car-sport" size={64} color="#FFD700" />
              <Text style={styles.title}>Driver Login</Text>
              <Text style={styles.subtitle}>Sign in to start accepting rides</Text>
            </View>

            <View style={styles.form}>
              <View style={styles.inputContainer}>
                <Ionicons name="call" size={20} color="#888" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Phone Number"
                  placeholderTextColor="#666"
                  value={phone}
                  onChangeText={handlePhoneChange}
                  keyboardType="phone-pad"
                  maxLength={14}
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity
                style={[styles.loginButton, loading && styles.loginButtonDisabled]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#0a0a0a" />
                ) : (
                  <Text style={styles.loginButtonText}>Continue</Text>
                )}
              </TouchableOpacity>

              <View style={styles.infoBox}>
                <Ionicons name="information-circle" size={20} color="#FFD700" />
                <Text style={styles.infoText}>
                  {isTrustedDevice === null 
                    ? "Enter your phone number to continue"
                    : isTrustedDevice 
                      ? "Logging you in securely..."
                      : "We'll send you a verification code via SMS"
                  }
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFD700',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    marginTop: 8,
    textAlign: 'center',
  },
  form: {
    gap: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    height: 56,
    color: '#fff',
    fontSize: 16,
  },
  loginButton: {
    backgroundColor: '#FFD700',
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#0a0a0a',
    fontSize: 18,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
    marginTop: 24,
  },
  infoText: {
    flex: 1,
    color: '#FFD700',
    fontSize: 14,
    lineHeight: 20,
  },
});

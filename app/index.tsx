import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';

export default function Index() {
  const router = useRouter();
  const { isAuthenticated, loadAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const init = async () => {
      await loadAuth();
      // Wait for next frame to ensure router is ready
      requestAnimationFrame(() => {
        setMounted(true);
      });
    };
    init();
  }, []);

  useEffect(() => {
    if (isAuthenticated && mounted) {
      // Driver app - go straight to home
      setTimeout(() => {
        router.replace('/home');
      }, 0);
    }
  }, [isAuthenticated, mounted]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Ionicons name="car-sport" size={80} color="#FFD700" />
          <Text style={styles.title}>Jupiter Driver</Text>
          <Text style={styles.subtitle}>Driver Application</Text>
        </View>

        <View style={styles.buttonsContainer}>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => router.push('/login')}
          >
            <Text style={styles.buttonText}>Sign In</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.featuresContainer}>
          <View style={styles.feature}>
            <Ionicons name="flash" size={24} color="#FFD700" />
            <Text style={styles.featureText}>Easy Bidding</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="cash" size={24} color="#FFD700" />
            <Text style={styles.featureText}>Fair Earnings</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="navigate" size={24} color="#FFD700" />
            <Text style={styles.featureText}>Smart Routing</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingVertical: 40,
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 60,
  },
  title: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#FFD700',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 18,
    color: '#888',
    marginTop: 8,
  },
  buttonsContainer: {
    gap: 16,
  },
  button: {
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: '#FFD700',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0a0a0a',
  },
  secondaryButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFD700',
  },
  featuresContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 24,
  },
  feature: {
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    color: '#888',
    fontSize: 12,
  },
  adminLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  adminLinkText: {
    color: '#666',
    fontSize: 14,
  },
});
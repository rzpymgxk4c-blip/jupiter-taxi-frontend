import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, getThemeColors } from '../store/themeStore';
import api from '../services/api';

export default function RideDetails() {
  const router = useRouter();
  const { rideId } = useLocalSearchParams();
  const { user } = useAuthStore();
  const { theme, loadTheme } = useThemeStore();
  const colors = getThemeColors(theme);
  const [ride, setRide] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bidAmount, setBidAmount] = useState('');

  useEffect(() => {
    loadTheme();
    loadRideDetails();
  }, [rideId]);

  const loadRideDetails = async () => {
    try {
      const response = await api.get(`/rides/${rideId}`);
      setRide(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load ride details');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptRide = async () => {
    if (!user || !ride) return;

    try {
      await api.post(`/rides/${ride.id}/accept?driver_id=${user.id}`);
      setCurrentRide(ride);
      Alert.alert('Success', 'Ride accepted! Navigate to pickup location.', [
        {
          text: 'OK',
          onPress: () => router.replace('/driver/home'),
        },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to accept ride');
    }
  };

  const handleBidOnRide = async () => {
    if (!user || !ride) return;

    const amount = parseFloat(bidAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Error', 'Please enter a valid bid amount');
      return;
    }

    try {
      await api.post(`/rides/${ride.id}/bid`, {
        ride_id: ride.id,
        driver_id: user.id,
        bid_amount: amount,
      });
      Alert.alert('Success', 'Your bid has been submitted!');
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to submit bid');
    }
  };

  if (loading || !ride) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading ride details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: colors.surface }]}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.warning} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Ride Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content}>
        {/* Trip Details */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Trip Details</Text>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={styles.locationRow}>
              <Ionicons name="ellipse" size={12} color={colors.warning} />
              <View style={styles.locationInfo}>
                <Text style={[styles.locationLabel, { color: colors.textSecondary }]}>Pickup</Text>
                <Text style={[styles.locationText, { color: colors.text }]}>{ride.pickup_location.address}</Text>
              </View>
            </View>
            <View style={[styles.locationDivider, { backgroundColor: colors.border }]} />
            <View style={styles.locationRow}>
              <Ionicons name="location" size={16} color={colors.error} />
              <View style={styles.locationInfo}>
                <Text style={[styles.locationLabel, { color: colors.textSecondary }]}>Dropoff</Text>
                <Text style={[styles.locationText, { color: colors.text }]}>{ride.dropoff_location.address}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Ride Info */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Ride Information</Text>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={styles.infoRow}>
              <View style={styles.infoItem}>
                <Ionicons name="people" size={24} color={colors.warning} />
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Passengers</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{ride.num_passengers}</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.infoItem}>
                <Ionicons name="car-sport" size={24} color={colors.warning} />
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Vehicle</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{ride.vehicle_class.toUpperCase()}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Notes */}
        {ride.notes && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Rider Notes</Text>
            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <Text style={[styles.notesText, { color: colors.text }]}>{ride.notes}</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Action Buttons */}
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.acceptButton, { backgroundColor: colors.warning }]}
          onPress={handleAcceptRide}
        >
          <Text style={[styles.acceptButtonText, { color: theme === 'dark' ? colors.text : '#0a0a0a' }]}>Accept Ride</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  fareCard: {
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginTop: 16,
    borderWidth: 2,
  },
  fareLabel: {
    fontSize: 14,
  },
  fareAmount: {
    fontSize: 48,
    fontWeight: 'bold',
    marginTop: 8,
  },
  fareBreakdown: {
    width: '100%',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    gap: 8,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  fareRowLabel: {
    fontSize: 14,
  },
  fareRowValue: {
    fontSize: 14,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  card: {
    borderRadius: 12,
    padding: 16,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  locationInfo: {
    flex: 1,
  },
  locationLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  locationText: {
    fontSize: 14,
  },
  locationDivider: {
    height: 24,
    width: 2,
    marginLeft: 5,
    marginVertical: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  divider: {
    width: 1,
    height: 60,
  },
  infoLabel: {
    fontSize: 12,
  },
  infoValue: {
    fontSize: 18,
    fontWeight: '600',
  },
  notesText: {
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  acceptButton: {
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButtonText: {
    fontSize: 18,
    fontWeight: '600',
  },
});
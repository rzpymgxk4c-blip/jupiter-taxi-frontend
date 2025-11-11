import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, getThemeColors } from '../store/themeStore';
import api from '../services/api';
import { format } from 'date-fns';

interface Ride {
  _id: string;
  pickup_location: { address: string };
  dropoff_location: { address: string };
  pickup_time: string;
  passengers: number;
  vehicle_class: string;
  estimated_fare: number;
  status: string;
  customer?: { name: string; phone: string };
  notes?: string;
}

export default function FutureRides() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { isDarkMode } = useThemeStore();
  const colors = getThemeColors(isDarkMode);
  
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadFutureRides();
  }, []);

  const loadFutureRides = async () => {
    if (!user?._id) return;
    
    try {
      const response = await api.get(`/drivers/${user._id}/future-rides`);
      setRides(response.data.rides || []);
    } catch (error) {
      console.error('Failed to load future rides:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadFutureRides();
  };

  const renderRideCard = ({ item }: { item: Ride }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.surface }]}
      onPress={() => {
        // Navigate to ride details
      }}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.statusBadge, { backgroundColor: 'rgba(33, 150, 243, 0.2)' }]}>
          <Text style={[styles.statusText, { color: '#2196F3' }]}>Scheduled</Text>
        </View>
        <Text style={[styles.fareText, { color: colors.primary }]}>
          ${item.estimated_fare.toFixed(2)}
        </Text>
      </View>

      <View style={styles.timeContainer}>
        <Ionicons name="calendar" size={16} color={colors.textSecondary} />
        <Text style={[styles.timeText, { color: colors.text }]}>
          {format(new Date(item.pickup_time), 'MMM dd, yyyy - h:mm a')}
        </Text>
      </View>

      <View style={styles.locationContainer}>
        <View style={styles.locationRow}>
          <Ionicons name="location" size={20} color="#4CAF50" />
          <Text style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
            {item.pickup_location.address}
          </Text>
        </View>
        <View style={styles.locationDivider} />
        <View style={styles.locationRow}>
          <Ionicons name="flag" size={20} color="#FF6B6B" />
          <Text style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
            {item.dropoff_location.address}
          </Text>
        </View>
      </View>

      <View style={styles.detailsRow}>
        <View style={styles.detailItem}>
          <Ionicons name="people" size={16} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.textSecondary }]}>
            {item.passengers} passengers
          </Text>
        </View>
        <View style={styles.detailItem}>
          <Ionicons name="car" size={16} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.textSecondary }]}>
            {item.vehicle_class}
          </Text>
        </View>
      </View>

      {item.notes && (
        <View style={[styles.notesContainer, { backgroundColor: colors.background }]}>
          <Ionicons name="document-text" size={14} color={colors.textSecondary} />
          <Text style={[styles.notesText, { color: colors.textSecondary }]}>
            {item.notes}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: colors.surface }]}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Future Rides</Text>
        <View style={styles.placeholder} />
      </View>

      {rides.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="calendar-outline" size={64} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No scheduled rides
          </Text>
          <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
            Scheduled rides will appear here
          </Text>
        </View>
      ) : (
        <FlatList
          data={rides}
          renderItem={renderRideCard}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    fontWeight: 'bold',
  },
  placeholder: {
    width: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
  },
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fareText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  timeText: {
    fontSize: 14,
    fontWeight: '500',
  },
  locationContainer: {
    gap: 8,
    marginBottom: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  locationDivider: {
    width: 2,
    height: 16,
    backgroundColor: '#2a2a2a',
    marginLeft: 9,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 12,
  },
  notesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  notesText: {
    flex: 1,
    fontSize: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
});

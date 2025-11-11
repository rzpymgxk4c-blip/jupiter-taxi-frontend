import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, getThemeColors } from '../store/themeStore';
import api from '../services/api';

interface HistoryRide {
  id: string;
  pickup_address: string;
  dropoff_address: string;
  pickup_borough: string;
  dropoff_borough: string;
  status: string;
  scheduled_time?: string;
  completed_at?: string;
  cancelled_at?: string;
  updated_at: string;
  estimated_fare?: number;
  final_fare?: number;
  payment_method?: string;
  rider_name: string;
  num_passengers: number;
  vehicle_class: string;
  cancellation_reason?: string;
}

export default function DriverHistory() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, loadTheme } = useThemeStore();
  const colors = getThemeColors(theme);
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rides, setRides] = useState<HistoryRide[]>([]);
  const [filter, setFilter] = useState<'all' | 'completed' | 'cancelled' | 'no_show'>('all');

  useEffect(() => {
    loadTheme();
    loadHistory();
  }, []);

  const loadHistory = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const response = await api.get(`/drivers/${user.id}/ride-history?days=7`);
      setRides(response.data.rides || []);
    } catch (error) {
      console.error('Error loading ride history:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadHistory();
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const isToday = date.toDateString() === today.toDateString();
    const isYesterday = date.toDateString() === yesterday.toDateString();
    
    const timeStr = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    
    if (isToday) return `Today, ${timeStr}`;
    if (isYesterday) return `Yesterday, ${timeStr}`;
    return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${timeStr}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return colors.success;
      case 'cancelled':
        return colors.error;
      case 'no_show':
        return colors.warning;
      default:
        return colors.textSecondary;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return 'checkmark-circle';
      case 'cancelled':
        return 'close-circle';
      case 'no_show':
        return 'alert-circle';
      default:
        return 'help-circle';
    }
  };

  const filteredRides = rides.filter(ride => {
    if (filter === 'all') return true;
    return ride.status === filter;
  });

  const stats = {
    total: rides.length,
    completed: rides.filter(r => r.status === 'completed').length,
    cancelled: rides.filter(r => r.status === 'cancelled').length,
    no_show: rides.filter(r => r.status === 'no_show').length,
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading history...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Ride History</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <TouchableOpacity
          style={[
            styles.statCard,
            { backgroundColor: colors.surface, borderColor: filter === 'all' ? colors.primary : 'transparent' }
          ]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.statNumber, { color: colors.text }]}>{stats.total}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.statCard,
            { backgroundColor: colors.surface, borderColor: filter === 'completed' ? colors.success : 'transparent' }
          ]}
          onPress={() => setFilter('completed')}
        >
          <Text style={[styles.statNumber, { color: colors.success }]}>{stats.completed}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Completed</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.statCard,
            { backgroundColor: colors.surface, borderColor: filter === 'cancelled' ? colors.error : 'transparent' }
          ]}
          onPress={() => setFilter('cancelled')}
        >
          <Text style={[styles.statNumber, { color: colors.error }]}>{stats.cancelled}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Cancelled</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.statCard,
            { backgroundColor: colors.surface, borderColor: filter === 'no_show' ? colors.warning : 'transparent' }
          ]}
          onPress={() => setFilter('no_show')}
        >
          <Text style={[styles.statNumber, { color: colors.warning }]}>{stats.no_show}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>No-Show</Text>
        </TouchableOpacity>
      </View>

      {/* Ride List */}
      <ScrollView
        style={styles.ridesList}
        contentContainerStyle={styles.ridesContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {filteredRides.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={64} color={colors.inactive} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {filter === 'all' ? 'No ride history in the last 7 days' : `No ${filter} rides`}
            </Text>
          </View>
        ) : (
          filteredRides.map((ride) => (
            <View key={ride.id} style={[styles.rideCard, { backgroundColor: colors.surface }]}>
              {/* Header with status and date */}
              <View style={styles.rideHeader}>
                <View style={styles.statusBadge}>
                  <Ionicons name={getStatusIcon(ride.status)} size={16} color={getStatusColor(ride.status)} />
                  <Text style={[styles.statusText, { color: getStatusColor(ride.status) }]}>
                    {ride.status.toUpperCase().replace('_', '-')}
                  </Text>
                </View>
                <Text style={[styles.rideDate, { color: colors.textTertiary }]}>
                  {formatDate(ride.completed_at || ride.cancelled_at || ride.updated_at)}
                </Text>
              </View>

              {/* Locations */}
              <View style={styles.locationContainer}>
                <View style={styles.locationRow}>
                  <Ionicons name="location" size={16} color={colors.primary} />
                  <Text style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
                    {ride.pickup_address}
                  </Text>
                </View>
                <View style={styles.locationRow}>
                  <Ionicons name="flag" size={16} color={colors.error} />
                  <Text style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
                    {ride.dropoff_address}
                  </Text>
                </View>
              </View>

              {/* Details */}
              <View style={styles.rideDetails}>
                <View style={styles.detailItem}>
                  <Ionicons name="person" size={14} color={colors.textSecondary} />
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                    {ride.rider_name}
                  </Text>
                </View>
                <View style={styles.detailItem}>
                  <Ionicons name="people" size={14} color={colors.textSecondary} />
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                    {ride.num_passengers} pax
                  </Text>
                </View>
                <View style={styles.detailItem}>
                  <Ionicons name="card" size={14} color={colors.textSecondary} />
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                    {ride.payment_method === 'prepaid' ? 'Prepaid' : 'Cash'}
                  </Text>
                </View>
              </View>

              {/* Fare */}
              <View style={styles.fareContainer}>
                <Text style={[styles.fareLabel, { color: colors.textSecondary }]}>Fare:</Text>
                <Text style={[styles.fareAmount, { color: colors.text }]}>
                  ${(ride.final_fare || ride.estimated_fare || 0).toFixed(2)}
                </Text>
              </View>

              {/* Cancellation reason if applicable */}
              {ride.status === 'cancelled' && ride.cancellation_reason && (
                <View style={[styles.reasonContainer, { backgroundColor: theme === 'dark' ? '#3E2723' : '#ffebee' }]}>
                  <Text style={[styles.reasonText, { color: theme === 'dark' ? '#FFAB91' : '#c62828' }]}>
                    Reason: {ride.cancellation_reason}
                  </Text>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
  },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  ridesList: {
    flex: 1,
  },
  ridesContent: {
    padding: 16,
  },
  rideCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  rideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rideDate: {
    fontSize: 12,
  },
  locationContainer: {
    gap: 8,
    marginBottom: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
  },
  rideDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 12,
  },
  fareContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  fareLabel: {
    fontSize: 14,
  },
  fareAmount: {
    fontSize: 18,
    fontWeight: '700',
  },
  reasonContainer: {
    marginTop: 12,
    padding: 8,
    borderRadius: 6,
  },
  reasonText: {
    fontSize: 12,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
});

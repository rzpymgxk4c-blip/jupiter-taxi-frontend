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
  tolls?: number;
  payment_method?: string;
  rider_name: string;
  num_passengers: number;
  vehicle_class: string;
  cancellation_reason?: string;
}

interface DailySummary {
  total_rides: number;
  total_earnings: number;
  total_tolls: number;
  net_earnings: number;
  completed_rides: number;
  cancelled_rides: number;
}

export default function DriverHistory() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, loadTheme } = useThemeStore();
  const colors = getThemeColors(theme);
  
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [rides, setRides] = useState<HistoryRide[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null);

  useEffect(() => {
    loadTheme();
    generateAvailableDates();
  }, []);

  const generateAvailableDates = () => {
    const dates: string[] = [];
    const today = new Date();
    
    // Generate last 7 days excluding today
    for (let i = 1; i <= 7; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      dates.push(date.toISOString().split('T')[0]); // YYYY-MM-DD format
    }
    
    setAvailableDates(dates);
  };

  const loadRidesForDate = async (date: string) => {
    if (!user) return;
    
    setLoading(true);
    try {
      // Parse date to get start and end of day
      const startDate = new Date(date + 'T00:00:00Z');
      const endDate = new Date(date + 'T23:59:59Z');
      
      const response = await api.get(`/drivers/${user.id}/ride-history`, {
        params: {
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString(),
        }
      });
      
      const fetchedRides = response.data.rides || [];
      setRides(fetchedRides);
      
      // Calculate daily summary
      calculateDailySummary(fetchedRides);
    } catch (error) {
      console.error('Error loading rides:', error);
      setRides([]);
      setDailySummary(null);
    } finally {
      setLoading(false);
    }
  };

  const calculateDailySummary = (ridesData: HistoryRide[]) => {
    const completed = ridesData.filter(r => r.status === 'completed');
    const cancelled = ridesData.filter(r => r.status === 'cancelled' || r.status === 'no_show');
    
    const totalEarnings = completed.reduce((sum, ride) => sum + (ride.final_fare || 0), 0);
    const totalTolls = completed.reduce((sum, ride) => sum + (ride.tolls || 0), 0);
    
    setDailySummary({
      total_rides: ridesData.length,
      completed_rides: completed.length,
      cancelled_rides: cancelled.length,
      total_earnings: totalEarnings,
      total_tolls: totalTolls,
      net_earnings: totalEarnings - totalTolls,
    });
  };

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    loadRidesForDate(date);
  };

  const onRefresh = () => {
    if (selectedDate) {
      setRefreshing(true);
      loadRidesForDate(selectedDate).finally(() => setRefreshing(false));
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatFullDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return colors.success;
      case 'cancelled':
      case 'no_show':
        return colors.error;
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
        return 'person-remove';
      default:
        return 'help-circle';
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Ride History</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Date Selector */}
      <View style={styles.dateSelectorContainer}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Select a Date
        </Text>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateScroller}
        >
          {availableDates.map((date) => {
            const isSelected = date === selectedDate;
            return (
              <TouchableOpacity
                key={date}
                style={[
                  styles.dateCard,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => handleDateSelect(date)}
              >
                <Text
                  style={[
                    styles.dateText,
                    { color: isSelected ? '#fff' : colors.text },
                  ]}
                >
                  {formatDate(date)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Content */}
      {!selectedDate ? (
        <View style={styles.emptyState}>
          <Ionicons name="calendar-outline" size={64} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Select a date to view your ride history
          </Text>
        </View>
      ) : loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading rides...
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {/* Date Header */}
          <Text style={[styles.selectedDateTitle, { color: colors.text }]}>
            {formatFullDate(selectedDate)}
          </Text>

          {/* Daily Summary Card */}
          {dailySummary && dailySummary.completed_rides > 0 && (
            <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
              <View style={styles.summaryHeader}>
                <Ionicons name="cash-outline" size={24} color={colors.success} />
                <Text style={[styles.summaryTitle, { color: colors.text }]}>
                  Daily Earnings
                </Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                  Total Fares
                </Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  ${dailySummary.total_earnings.toFixed(2)}
                </Text>
              </View>

              {dailySummary.total_tolls > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                    Tolls
                  </Text>
                  <Text style={[styles.summaryValue, { color: colors.error }]}>
                    -${dailySummary.total_tolls.toFixed(2)}
                  </Text>
                </View>
              )}

              <View style={[styles.summaryRow, styles.summaryTotal, { borderTopColor: colors.border }]}>
                <Text style={[styles.summaryLabel, styles.summaryTotalText, { color: colors.text }]}>
                  Net Earnings
                </Text>
                <Text style={[styles.summaryValue, styles.summaryTotalValue, { color: colors.success }]}>
                  ${dailySummary.net_earnings.toFixed(2)}
                </Text>
              </View>

              <View style={styles.summaryStats}>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {dailySummary.completed_rides}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                    Completed
                  </Text>
                </View>
                {dailySummary.cancelled_rides > 0 && (
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: colors.error }]}>
                      {dailySummary.cancelled_rides}
                    </Text>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                      Cancelled
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Rides List */}
          {rides.length === 0 ? (
            <View style={styles.emptyRides}>
              <Ionicons name="car-outline" size={48} color={colors.textSecondary} />
              <Text style={[styles.emptyRidesText, { color: colors.textSecondary }]}>
                No rides on this date
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.ridesHeader, { color: colors.textSecondary }]}>
                All Rides ({rides.length})
              </Text>
              {rides.map((ride) => (
                <View key={ride.id} style={[styles.rideCard, { backgroundColor: colors.surface }]}>
                  {/* Ride Header */}
                  <View style={styles.rideHeader}>
                    <View style={styles.rideStatus}>
                      <Ionicons
                        name={getStatusIcon(ride.status)}
                        size={20}
                        color={getStatusColor(ride.status)}
                      />
                      <Text style={[styles.rideStatusText, { color: getStatusColor(ride.status) }]}>
                        {ride.status.replace('_', ' ').toUpperCase()}
                      </Text>
                    </View>
                    {ride.completed_at && (
                      <Text style={[styles.rideTime, { color: colors.textSecondary }]}>
                        {formatTime(ride.completed_at)}
                      </Text>
                    )}
                  </View>

                  {/* Locations */}
                  <View style={styles.rideLocations}>
                    <View style={styles.locationRow}>
                      <Ionicons name="radio-button-on" size={16} color={colors.success} />
                      <Text style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
                        {ride.pickup_address}
                      </Text>
                    </View>
                    <View style={styles.locationDivider}>
                      <View style={[styles.locationLine, { backgroundColor: colors.border }]} />
                    </View>
                    <View style={styles.locationRow}>
                      <Ionicons name="location" size={16} color={colors.error} />
                      <Text style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
                        {ride.dropoff_address}
                      </Text>
                    </View>
                  </View>

                  {/* Ride Details */}
                  <View style={styles.rideDetails}>
                    <View style={styles.rideDetailRow}>
                      <Ionicons name="person" size={16} color={colors.textSecondary} />
                      <Text style={[styles.rideDetailText, { color: colors.textSecondary }]}>
                        {ride.rider_name} • {ride.num_passengers} passenger{ride.num_passengers > 1 ? 's' : ''}
                      </Text>
                    </View>
                    <View style={styles.rideDetailRow}>
                      <Ionicons name="car" size={16} color={colors.textSecondary} />
                      <Text style={[styles.rideDetailText, { color: colors.textSecondary }]}>
                        {ride.vehicle_class}
                      </Text>
                    </View>
                    {ride.payment_method && (
                      <View style={styles.rideDetailRow}>
                        <Ionicons name="card" size={16} color={colors.textSecondary} />
                        <Text style={[styles.rideDetailText, { color: colors.textSecondary }]}>
                          {ride.payment_method === 'cash' ? 'Cash' : 'Prepaid'}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Fare */}
                  {ride.status === 'completed' && ride.final_fare && (
                    <View style={[styles.fareSection, { borderTopColor: colors.border }]}>
                      <View style={styles.fareRow}>
                        <Text style={[styles.fareLabel, { color: colors.textSecondary }]}>
                          Fare
                        </Text>
                        <Text style={[styles.fareValue, { color: colors.text }]}>
                          ${ride.final_fare.toFixed(2)}
                        </Text>
                      </View>
                      {ride.tolls && ride.tolls > 0 && (
                        <View style={styles.fareRow}>
                          <Text style={[styles.fareLabel, { color: colors.textSecondary }]}>
                            Tolls
                          </Text>
                          <Text style={[styles.fareValue, { color: colors.textSecondary }]}>
                            ${ride.tolls.toFixed(2)}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Cancellation Reason */}
                  {ride.cancellation_reason && (
                    <View style={[styles.cancellationBox, { backgroundColor: theme === 'dark' ? '#3E2723' : '#ffebee' }]}>
                      <Ionicons name="information-circle" size={16} color={colors.error} />
                      <Text style={[styles.cancellationText, { color: colors.error }]}>
                        {ride.cancellation_reason}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </>
          )}
        </ScrollView>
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
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  dateSelectorContainer: {
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateScroller: {
    paddingBottom: 4,
  },
  dateCard: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginRight: 12,
    borderWidth: 1,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  content: {
    padding: 16,
  },
  selectedDateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  summaryCard: {
    padding: 20,
    borderRadius: 12,
    marginBottom: 24,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 15,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  summaryTotal: {
    marginTop: 12,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  summaryTotalText: {
    fontSize: 17,
    fontWeight: 'bold',
  },
  summaryTotalValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
    paddingTop: 16,
    gap: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
  },
  emptyRides: {
    padding: 48,
    alignItems: 'center',
  },
  emptyRidesText: {
    fontSize: 16,
    marginTop: 12,
  },
  ridesHeader: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  rideCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  rideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  rideStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rideStatusText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
    letterSpacing: 0.5,
  },
  rideTime: {
    fontSize: 13,
  },
  rideLocations: {
    marginBottom: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    flex: 1,
    fontSize: 15,
    marginLeft: 12,
  },
  locationDivider: {
    marginLeft: 8,
    marginVertical: 4,
  },
  locationLine: {
    width: 2,
    height: 20,
  },
  rideDetails: {
    marginBottom: 12,
  },
  rideDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  rideDetailText: {
    fontSize: 14,
    marginLeft: 8,
  },
  fareSection: {
    paddingTop: 12,
    borderTopWidth: 1,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fareLabel: {
    fontSize: 14,
  },
  fareValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  cancellationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
  },
  cancellationText: {
    fontSize: 13,
    marginLeft: 8,
    flex: 1,
  },
});

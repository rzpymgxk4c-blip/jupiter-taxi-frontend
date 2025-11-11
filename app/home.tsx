import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Switch,
  Modal,
  Linking,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, getThemeColors } from '../store/themeStore';
import { initSocket, getSocket } from '../services/socket';
import api from '../services/api';
import {
  startLocationTracking,
  stopLocationTracking,
  getCurrentLocation,
} from '../services/locationService';
import {
  registerForPushNotificationsAsync,
  addNotificationReceivedListener,
  addNotificationResponseListener,
} from '../services/notificationService';

const DISPATCH_PHONE = '718-499-2222';

// Helper function to mask phone number (show only last 4 digits)
const maskPhoneNumber = (phone: string): string => {
  if (!phone) return 'N/A';
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '***-****';
  // Show only last 4 digits
  const lastFour = digits.slice(-4);
  return `(***) ***-${lastFour}`;
};

interface AvailableJob {
  id: string;
  pickup_address: string;
  dropoff_borough: string;
  eta_minutes: number;
  estimated_fare: number;
  num_passengers: number;
  num_car_seats: number;
  forward_facing_seats: number;
  rear_facing_seats: number;
  booster_seats: number;
  luggage_count: number;
  pet_transport: boolean;
  notes: string;
  scheduled_time: string | null;
  payment_method: string;
  rider_name: string;
  rider_phone: string;
  pickup_location: { latitude: number; longitude: number; address: string };
  dropoff_location: { latitude: number; longitude: number; address: string };
  bid_status: string | null;
  bidding_drivers: number;
}

interface ActiveRide {
  id: string;
  pickup_address: string;
  dropoff_address: string;
  rider_name: string;
  rider_phone: string;
  estimated_fare: number;
  num_passengers: number;
  num_car_seats: number;
  forward_facing_seats: number;
  rear_facing_seats: number;
  booster_seats: number;
  payment_method: string;
  notes: string;
  status: string;
  pickup_location: { latitude: number; longitude: number };
  dropoff_location: { latitude: number; longitude: number };
}

export default function DriverHome() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme, loadTheme } = useThemeStore();
  const colors = getThemeColors(theme);
  
  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [availableJobs, setAvailableJobs] = useState<AvailableJob[]>([]);
  const [activeRide, setActiveRide] = useState<ActiveRide | null>(null);
  const [selectedJob, setSelectedJob] = useState<AvailableJob | null>(null);
  const [bidding, setBidding] = useState(false);
  const [noShowTimer, setNoShowTimer] = useState(300); // 5 minutes in seconds
  const [noShowTimerActive, setNoShowTimerActive] = useState(false);
  const noShowIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [showJobDetails, setShowJobDetails] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  
  const pollInterval = useRef<NodeJS.Timeout | null>(null);
  const countdownInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadTheme(); // Load saved theme preference
    if (user) {
      // Check document status first
      checkDocumentStatus();
    }
  }, [user]);

  const checkDocumentStatus = async () => {
    try {
      const response = await api.get(`/drivers/${user!.id}/document-status`);
      
      if (!response.data.can_work) {
        // Documents expired - redirect to warning screen
        router.replace('/document-warning');
        return;
      }
      
      // Documents valid - proceed with normal initialization
      initSocket(user!.id, 'driver');
      loadActiveRide();
      setupSocketListeners();
      setLoading(false);
      
      // Register for push notifications
      registerForPushNotificationsAsync(user!.id).then(token => {
        if (token) {
          console.log('✅ Push notification token registered:', token);
        }
      });

      // Listen for notifications while app is open
      const notificationListener = addNotificationReceivedListener(notification => {
        console.log('🔔 Notification received:', notification);
      });

      // Listen for notification taps
      const responseListener = addNotificationResponseListener(response => {
        console.log('👆 Notification tapped:', response);
        // You can navigate to specific screens based on notification data
        const data = response.notification.request.content.data;
        if (data?.ride_id) {
          loadActiveRide(); // Refresh active ride
        }
      });

      return () => {
        notificationListener.remove();
        responseListener.remove();
      };
    } catch (error) {
      console.error('Error checking document status:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOnline && !activeRide) {
      loadAvailableJobs();
      // Poll every 5 seconds for new jobs
      pollInterval.current = setInterval(() => {
        loadAvailableJobs();
      }, 5000);
    } else {
      if (pollInterval.current) {
        clearInterval(pollInterval.current);
        pollInterval.current = null;
      }
    }

    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
  }, [isOnline, activeRide]);

  // NO SHOW Timer Management
  useEffect(() => {
    // Start timer when driver arrives at pickup location
    if (activeRide?.status === 'driver_arriving') {
      setNoShowTimerActive(true);
      setNoShowTimer(300); // Reset to 5 minutes
      
      noShowIntervalRef.current = setInterval(() => {
        setNoShowTimer((prev) => {
          if (prev <= 1) {
            if (noShowIntervalRef.current) clearInterval(noShowIntervalRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      // Stop timer when status changes
      setNoShowTimerActive(false);
      if (noShowIntervalRef.current) {
        clearInterval(noShowIntervalRef.current);
        noShowIntervalRef.current = null;
      }
    }

    return () => {
      if (noShowIntervalRef.current) clearInterval(noShowIntervalRef.current);
    };
  }, [activeRide?.status]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleNoShow = () => {
    Alert.alert(
      '⚠️ Mark as No Show',
      'Are you sure the customer did not show up? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Confirm No Show',
          style: 'destructive',
          onPress: async () => {
            if (!activeRide || !user) return;
            
            try {
              await api.put(`/rides/${activeRide.id}/status`, null, {
                params: { status: 'no-show', driver_id: user.id }
              });
              Alert.alert('✅ No Show Recorded', 'The ride has been marked as no-show.');
              setShowJobDetails(false);
              setActiveRide(null);
            } catch (error) {
              console.error('Error marking no show:', error);
              Alert.alert('Error', 'Failed to mark ride as no-show');
            }
          }
        }
      ]
    );
  };


  const setupSocketListeners = () => {
    const socket = getSocket();
    if (!socket) return;

    // Listen for bid win
    socket.on(`bid_won_${user?.id}`, (data: any) => {
      console.log('🎉 BID WON:', data);
      if (data.winner) {
        setBidding(false);
        if (countdownInterval.current) clearInterval(countdownInterval.current);
        Alert.alert('🎉 Job Assigned!', 'You won the bid! Loading job details...');
        loadActiveRide();
      }
    });

    // Listen for ride assignments
    socket.on('ride_assigned', (data: any) => {
      console.log('Ride assigned:', data);
      if (data.driver_id === user?.id) {
        loadActiveRide();
      }
    });
  };

  const loadAvailableJobs = async () => {
    if (!user) return;
    
    try {
      const response = await api.get(`/rides/available-with-eta`, {
        params: { driver_id: user.id }
      });
      setAvailableJobs(response.data || []);
    } catch (error) {
      console.error('Error loading available jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadActiveRide = async () => {
    if (!user) return;
    
    try {
      const response = await api.get(`/rides/driver/${user.id}/active`);
      if (response.data) {
        const ride = response.data;
        setActiveRide({
          id: ride.id,
          pickup_address: ride.pickup_location?.address || '',
          dropoff_address: ride.dropoff_location?.address || '',
          rider_name: ride.rider_name || '',
          rider_phone: ride.rider_phone || '',
          estimated_fare: ride.estimated_fare || 0,
          num_passengers: ride.num_passengers || 1,
          num_car_seats: ride.num_car_seats || 0,
          forward_facing_seats: ride.forward_facing_seats || 0,
          rear_facing_seats: ride.rear_facing_seats || 0,
          booster_seats: ride.booster_seats || 0,
          payment_method: ride.payment_method || '',
          notes: ride.notes || '',
          status: ride.status,
          pickup_location: ride.pickup_location,
          dropoff_location: ride.dropoff_location,
        });
      } else {
        setActiveRide(null);
      }
    } catch (error: any) {
      // 404 is normal - driver has no active ride
      if (error.response?.status === 404) {
        setActiveRide(null);
      } else {
        console.error('Error loading active ride:', error);
      }
      setActiveRide(null);
    }
  };

  const toggleOnlineStatus = async (value: boolean) => {
    try {
      if (value) {
        // Going online - start location tracking (may not work in Expo Go)
        const locationStarted = await startLocationTracking(user!.id);
        if (!locationStarted) {
          console.log('ℹ️ Location tracking limited in Expo Go. Full functionality available in production build.');
        }
        
        await api.put(`/users/${user!.id}/status`, { is_online: true });
        setIsOnline(true);
        Alert.alert('You are now online', 'You will start receiving job requests');
      } else {
        // Going offline
        await stopLocationTracking();
        await api.put(`/users/${user!.id}/status`, { is_online: false });
        setIsOnline(false);
        setAvailableJobs([]);
        Alert.alert('You are now offline', 'You will not receive job requests');
      }
    } catch (error: any) {
      // Don't show error for Expo Go limitations
      if (error.message?.includes('NSLocation') || error.message?.includes('Info.plist')) {
        console.log('ℹ️ Location tracking not available in Expo Go. Status updated without location tracking.');
        // Still update the online status
        try {
          await api.put(`/users/${user!.id}/status`, { is_online: value });
          setIsOnline(value);
          if (value) {
            Alert.alert('You are now online', 'Note: Location tracking limited in preview mode');
          }
        } catch (apiError) {
          console.error('Error updating status:', apiError);
          Alert.alert('Error', 'Failed to update status');
        }
      } else {
        console.error('Error toggling status:', error);
        Alert.alert('Error', 'Failed to update status');
      }
    }
  };

  const handleBid = async (job: AvailableJob) => {
    if (!user) return;
    
    setBidding(true);
    setSelectedJob(job);
    
    try {
      const response = await api.post(`/rides/${job.id}/bid`, null, {
        params: { driver_id: user.id }
      });

      if (response.data.assigned) {
        // Instant assignment
        setBidding(false);
        Alert.alert('✅ Job Assigned!', 'You got the job!');
        loadActiveRide();
      } else if (response.data.bidding) {
        // Bidding window active
        const remaining = Math.ceil(response.data.remaining_time);
        setCountdown(remaining);
        
        // Start countdown
        countdownInterval.current = setInterval(() => {
          setCountdown(prev => {
            if (prev <= 1) {
              if (countdownInterval.current) clearInterval(countdownInterval.current);
              setBidding(false);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      }
    } catch (error: any) {
      setBidding(false);
      Alert.alert('Bid Failed', error.response?.data?.detail || 'Could not place bid');
    }
  };

  const openNavigation = (latitude: number, longitude: number, label: string) => {
    const scheme = Platform.select({
      ios: 'maps:0,0?q=',
      android: 'geo:0,0?q='
    });
    const latLng = `${latitude},${longitude}`;
    const url = Platform.select({
      ios: `${scheme}${label}@${latLng}`,
      android: `${scheme}${latLng}(${label})`
    });

    Linking.openURL(url!);
  };

  const callDispatch = () => {
    Alert.alert(
      '📞 Call Dispatch',
      DISPATCH_PHONE,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Call',
          onPress: () => Linking.openURL(`tel:${DISPATCH_PHONE}`)
        }
      ]
    );
  };

  const callCustomer = () => {
    if (!activeRide?.rider_phone) return;
    
    Alert.alert(
      '📞 Call Customer',
      `Call ${activeRide.rider_name} at ${activeRide.rider_phone}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Call',
          onPress: () => Linking.openURL(`tel:${activeRide.rider_phone}`)
        }
      ]
    );
  };

  const handleNavigate = () => {
    if (!activeRide) return;
    
    if (activeRide.status === 'accepted' || activeRide.status === 'driver_arriving') {
      Alert.alert(
        '🧭 Navigate to Pickup',
        'Open navigation to pickup location?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Navigate',
            onPress: () => openNavigation(
              activeRide.pickup_location.latitude,
              activeRide.pickup_location.longitude,
              'Pickup Location'
            )
          }
        ]
      );
    } else if (activeRide.status === 'in_progress') {
      Alert.alert(
        '🧭 Navigate to Destination',
        'Open navigation to dropoff location?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Navigate',
            onPress: () => openNavigation(
              activeRide.dropoff_location.latitude,
              activeRide.dropoff_location.longitude,
              'Dropoff Location'
            )
          }
        ]
      );
    }
  };

  const updateRideStatus = async (newStatus: string) => {
    if (!activeRide || !user) return;
    
    try {
      await api.put(`/rides/${activeRide.id}/status`, null, {
        params: { status: newStatus, driver_id: user.id }
      });
      loadActiveRide();
    } catch (error) {
      console.error('Error updating ride status:', error);
      Alert.alert('Error', 'Failed to update ride status');
    }
  };

  const renderJobItem = (job: AvailableJob) => {
    const hasSpecialRequirements = job.num_car_seats > 0 || job.luggage_count > 0 || job.pet_transport;
    
    return (
      <TouchableOpacity
        key={job.id}
        style={[styles.jobCard, { backgroundColor: colors.surface, borderLeftColor: colors.cardBorder }]}
        onPress={() => handleBid(job)}
        disabled={bidding}
      >
        <View style={styles.jobHeader}>
          <Text style={[styles.etaBadge, { backgroundColor: colors.badge.blue }]}>{job.eta_minutes.toFixed(1)} min</Text>
          <Text style={[styles.fareBadge, { backgroundColor: colors.badge.green }]}>${job.estimated_fare?.toFixed(2) || '0.00'}</Text>
        </View>
        
        <View style={styles.jobDetails}>
          <View style={styles.locationRow}>
            <Ionicons name="location" size={16} color={colors.primary} />
            <Text style={[styles.pickupText, { color: colors.text }]} numberOfLines={1}>{job.pickup_address}</Text>
          </View>
          <View style={styles.locationRow}>
            <Ionicons name="flag" size={16} color={colors.error} />
            <Text style={[styles.dropoffText, { color: colors.textSecondary }]}>{job.dropoff_borough}</Text>
          </View>
        </View>

        {hasSpecialRequirements && (
          <View style={styles.requirementsRow}>
            {job.num_car_seats > 0 && (
              <View style={[styles.reqBadge, { backgroundColor: theme === 'dark' ? '#2A2A2A' : '#f0f0f0' }]}>
                <Ionicons name="person" size={12} color={colors.textSecondary} />
                <Text style={[styles.reqText, { color: colors.textSecondary }]}>{job.num_car_seats} seat(s)</Text>
              </View>
            )}
            {job.luggage_count > 0 && (
              <View style={[styles.reqBadge, { backgroundColor: theme === 'dark' ? '#2A2A2A' : '#f0f0f0' }]}>
                <Ionicons name="briefcase" size={12} color={colors.textSecondary} />
                <Text style={[styles.reqText, { color: colors.textSecondary }]}>{job.luggage_count} bag(s)</Text>
              </View>
            )}
            {job.pet_transport && (
              <View style={[styles.reqBadge, { backgroundColor: theme === 'dark' ? '#2A2A2A' : '#f0f0f0' }]}>
                <Ionicons name="paw" size={12} color={colors.textSecondary} />
                <Text style={[styles.reqText, { color: colors.textSecondary }]}>Pet</Text>
              </View>
            )}
          </View>
        )}

        <TouchableOpacity
          style={[styles.bidButton, { backgroundColor: colors.warning }]}
          onPress={() => handleBid(job)}
          disabled={bidding}
        >
          <Text style={styles.bidButtonText}>
            {bidding && selectedJob?.id === job.id ? `Bidding... ${countdown}s` : 'BID'}
          </Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderActiveRideBar = () => {
    if (!activeRide) return null;

    return (
      <TouchableOpacity
        style={[styles.activeRideBar, { backgroundColor: colors.primary }]}
        onPress={() => setShowJobDetails(true)}
      >
        <View style={styles.activeRideContent}>
          <View style={styles.activeRideLeft}>
            <Text style={styles.activeRideTitle}>Active Ride</Text>
            <Text style={styles.activeRidePickup} numberOfLines={1}>
              📍 {activeRide.pickup_address}
            </Text>
            <Text style={styles.activeRideDropoff} numberOfLines={1}>
              🏁 {activeRide.dropoff_address}
            </Text>
          </View>
          <View style={styles.activeRideButtons}>
            <TouchableOpacity
              style={[styles.callCustomerButton, { backgroundColor: colors.success }]}
              onPress={callCustomer}
            >
              <Ionicons name="call" size={20} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.navigateButton, { backgroundColor: colors.warning }]}
              onPress={handleNavigate}
            >
              <Ionicons name="navigate" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderJobDetailsModal = () => (
    <Modal
      visible={showJobDetails}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowJobDetails(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Job Details</Text>
            <TouchableOpacity onPress={() => setShowJobDetails(false)}>
              <Ionicons name="close" size={28} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            {activeRide && (
              <>
                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Customer</Text>
                  <View style={styles.customerInfo}>
                    <View style={styles.customerDetails}>
                      <Text style={[styles.detailValue, { color: colors.text }]}>{activeRide.rider_name}</Text>
                      <Text style={[styles.detailValue, { color: colors.text }]}>{maskPhoneNumber(activeRide.rider_phone)}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.callCustomerButtonModal, { backgroundColor: colors.success }]}
                      onPress={callCustomer}
                    >
                      <Ionicons name="call" size={20} color="#fff" />
                      <Text style={styles.callButtonText}>Call</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Pickup Location</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>{activeRide.pickup_address}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Dropoff Location</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>{activeRide.dropoff_address}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Fare</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>${activeRide.estimated_fare.toFixed(2)}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Payment Method</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>
                    {activeRide.payment_method === 'prepaid' ? 'PREPAID' : 'CASH'}
                  </Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Passengers</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>{activeRide.num_passengers}</Text>
                </View>

                {activeRide.num_car_seats > 0 && (
                  <View style={styles.detailSection}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Car Seats Required</Text>
                    {activeRide.forward_facing_seats > 0 && (
                      <Text style={[styles.detailValue, { color: colors.text }]}>• {activeRide.forward_facing_seats} forward-facing seat(s)</Text>
                    )}
                    {activeRide.rear_facing_seats > 0 && (
                      <Text style={[styles.detailValue, { color: colors.text }]}>• {activeRide.rear_facing_seats} rear-facing seat(s)</Text>
                    )}
                    {activeRide.booster_seats > 0 && (
                      <Text style={[styles.detailValue, { color: colors.text }]}>• {activeRide.booster_seats} booster seat(s)</Text>
                    )}
                  </View>
                )}

                {activeRide.notes && (
                  <View style={styles.detailSection}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Special Instructions</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{activeRide.notes}</Text>
                  </View>
                )}

                <View style={styles.statusActions}>
                  {/* Main Progress Button - Changes based on status */}
                  {activeRide.status === 'accepted' && (
                    <TouchableOpacity
                      style={[styles.statusButton, { backgroundColor: '#FFB300' }]}
                      onPress={() => updateRideStatus('driver_arriving')}
                    >
                      <Ionicons name="location" size={20} color="#fff" style={{ marginRight: 8 }} />
                      <Text style={styles.statusButtonText}>ARRIVED</Text>
                    </TouchableOpacity>
                  )}
                  {activeRide.status === 'driver_arriving' && (
                    <TouchableOpacity
                      style={[styles.statusButton, { backgroundColor: '#2196F3' }]}
                      onPress={() => updateRideStatus('in_progress')}
                    >
                      <Ionicons name="person" size={20} color="#fff" style={{ marginRight: 8 }} />
                      <Text style={styles.statusButtonText}>PICKED UP</Text>
                    </TouchableOpacity>
                  )}
                  {activeRide.status === 'in_progress' && (
                    <TouchableOpacity
                      style={[styles.statusButton, { backgroundColor: colors.success }]}
                      onPress={() => updateRideStatus('completed')}
                    >
                      <Ionicons name="checkmark-circle" size={20} color="#fff" style={{ marginRight: 8 }} />
                      <Text style={styles.statusButtonText}>DROPPED OFF</Text>
                    </TouchableOpacity>
                  )}

                  {/* NO SHOW Button - Shows timer, then becomes clickable */}
                  {activeRide.status === 'driver_arriving' && (
                    <TouchableOpacity
                      style={[
                        styles.statusButton, 
                        { 
                          backgroundColor: noShowTimer === 0 ? '#dc3545' : '#666',
                          marginTop: 12,
                          opacity: noShowTimer === 0 ? 1 : 0.6
                        }
                      ]}
                      onPress={noShowTimer === 0 ? handleNoShow : undefined}
                      disabled={noShowTimer > 0}
                    >
                      <Ionicons 
                        name={noShowTimer === 0 ? "close-circle" : "time"} 
                        size={20} 
                        color="#fff" 
                        style={{ marginRight: 8 }} 
                      />
                      <Text style={styles.statusButtonText}>
                        {noShowTimer === 0 ? 'NO SHOW' : formatTime(noShowTimer)}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Active Ride Bar (20% height) */}
      {activeRide && renderActiveRideBar()}

      {/* Main Content (80% or 100% if no active ride) */}
      <View style={activeRide ? styles.mainContentSplit : styles.mainContentFull}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <View>
            <Text style={[styles.greeting, { color: colors.text }]}>
              Welcome, {user?.name?.split(' ')[0] || 'Driver'}
            </Text>
            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>Status:</Text>
              <Switch
                value={isOnline}
                onValueChange={toggleOnlineStatus}
                trackColor={{ false: colors.inactive, true: colors.primary }}
                thumbColor={isOnline ? '#fff' : '#f4f3f4'}
              />
              <Text style={[styles.statusText, isOnline && styles.statusOnline, { color: isOnline ? colors.primary : colors.textTertiary }]}>
                {isOnline ? 'ONLINE' : 'OFFLINE'}
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity 
              onPress={callDispatch}
              style={[styles.iconButton, styles.callButton]}
            >
              <Ionicons name="call" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => setShowMenu(true)}
              style={styles.iconButton}
            >
              <Ionicons name="menu" size={28} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {isOnline && !activeRide ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Available Jobs ({availableJobs.length})</Text>
            <ScrollView style={styles.jobsList}>
              {availableJobs.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="car-outline" size={64} color={colors.inactive} />
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No available jobs at the moment</Text>
                  <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>We'll notify you when new jobs arrive</Text>
                </View>
              ) : (
                availableJobs.map(job => renderJobItem(job))
              )}
            </ScrollView>
          </>
        ) : !isOnline ? (
          <View style={styles.emptyState}>
            <Ionicons name="moon-outline" size={64} color={colors.inactive} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>You are offline</Text>
            <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>Toggle online to start receiving jobs</Text>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle" size={64} color={colors.primary} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Active ride in progress</Text>
            <Text style={[styles.emptySubtext, { color: colors.textTertiary }]}>Tap the top bar for details</Text>
          </View>
        )}
      </View>

      {renderJobDetailsModal()}
      
      {/* Menu Modal */}
      <Modal
        visible={showMenu}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity 
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View style={[styles.menuContainer, { backgroundColor: colors.surface }]}>
            <View style={styles.menuHeader}>
              <Text style={[styles.menuTitle, { color: colors.text }]}>Menu</Text>
              <TouchableOpacity onPress={() => setShowMenu(false)}>
                <Ionicons name="close" size={28} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity 
              style={[styles.menuItem, { borderBottomColor: colors.border }]}
              onPress={() => { setShowMenu(false); router.push('/future-rides'); }}
            >
              <Ionicons name="calendar-outline" size={24} color={colors.text} />
              <Text style={[styles.menuItemText, { color: colors.text }]}>Future Rides</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.menuItem, { borderBottomColor: colors.border }]}
              onPress={() => { setShowMenu(false); router.push('/history'); }}
            >
              <Ionicons name="time-outline" size={24} color={colors.text} />
              <Text style={[styles.menuItemText, { color: colors.text }]}>Ride History</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.menuItem, { borderBottomColor: colors.border }]}
              onPress={() => { setShowMenu(false); toggleTheme(); }}
            >
              <Ionicons 
                name={theme === 'dark' ? 'sunny' : 'moon'} 
                size={24} 
                color={theme === 'dark' ? '#FFA726' : '#5E35B1'} 
              />
              <Text style={[styles.menuItemText, { color: colors.text }]}>
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.menuItem, { borderBottomColor: colors.border }]}
              onPress={() => { setShowMenu(false); router.push('/profile'); }}
            >
              <Ionicons name="person-circle-outline" size={24} color={colors.text} />
              <Text style={[styles.menuItemText, { color: colors.text }]}>Profile</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.menuItem, { borderBottomWidth: 0 }]}
              onPress={async () => { 
                setShowMenu(false); 
                await logout();
                router.replace('/login');
              }}
            >
              <Ionicons name="log-out-outline" size={24} color={colors.error} />
              <Text style={[styles.menuItemText, { color: colors.error }]}>Logout</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  activeRideBar: {
    height: '20%',
    padding: 16,
    borderBottomWidth: 3,
    borderBottomColor: '#388E3C',
  },
  activeRideContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeRideLeft: {
    flex: 1,
  },
  activeRideTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  activeRidePickup: {
    color: '#fff',
    fontSize: 14,
    marginBottom: 4,
  },
  activeRideDropoff: {
    color: '#fff',
    fontSize: 14,
  },
  navigateButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  activeRideButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  callCustomerButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  mainContentSplit: {
    flex: 1,
    height: '80%',
  },
  mainContentFull: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    padding: 4,
  },
  callButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 20,
    padding: 8,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusLabel: {
    fontSize: 14,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  statusOnline: {
    // color applied dynamically
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    padding: 16,
    paddingBottom: 8,
  },
  jobsList: {
    flex: 1,
    padding: 16,
    paddingTop: 8,
  },
  jobCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
    borderLeftWidth: 4,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  etaBadge: {
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    fontSize: 14,
    fontWeight: '700',
  },
  fareBadge: {
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    fontSize: 14,
    fontWeight: '700',
  },
  jobDetails: {
    gap: 8,
    marginBottom: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickupText: {
    flex: 1,
    fontSize: 14,
  },
  dropoffText: {
    fontSize: 14,
    fontWeight: '600',
  },
  requirementsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  reqBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  reqText: {
    fontSize: 12,
  },
  bidButton: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  bidButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  modalBody: {
    padding: 20,
  },
  detailSection: {
    marginBottom: 20,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 16,
    marginBottom: 4,
  },
  statusActions: {
    marginTop: 20,
  },
  statusButton: {
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  statusButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  customerInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  customerDetails: {
    flex: 1,
  },
  callCustomerButtonModal: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  callButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  menuContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
  },
  menuHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  menuTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    gap: 16,
  },
  menuItemText: {
    fontSize: 16,
    fontWeight: '500',
  },
});

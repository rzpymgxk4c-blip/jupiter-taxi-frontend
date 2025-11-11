import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, getThemeColors } from '../store/themeStore';
import api from '../services/api';

export default function DriverProfile() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const { theme, loadTheme } = useThemeStore();
  const colors = getThemeColors(theme);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [vehicles, setVehicles] = useState([]);

  useEffect(() => {
    loadTheme();
    if (user && token) {
      loadDriverProfile();
    } else {
      Alert.alert('Error', 'Not logged in');
      router.replace('/login');
    }
  }, []);

  const loadDriverProfile = async () => {
    try {
      setLoading(true);
      
      if (!token || !user?.id) {
        Alert.alert('Error', 'Not logged in');
        router.replace('/login');
        return;
      }

      // Get driver profile
      const profileResponse = await api.get(`/admin/driver-profiles?user_id=${user.id}`);
      
      if (profileResponse.data && profileResponse.data.length > 0) {
        const driverProfile = profileResponse.data[0];
        setProfile(driverProfile);
        
        // Get vehicles for this driver
        if (driverProfile.id) {
          const vehiclesResponse = await api.get(`/admin/vehicles?driver_id=${driverProfile.id}`);
            
          const vehiclesData = vehiclesResponse.data;
          setVehicles(vehiclesData);
        }
      }
    } catch (error) {
      console.error('Error loading driver profile:', error);
      Alert.alert('Error', 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const getExpirationStatus = (date) => {
    if (!date) return 'unknown';
    const expDate = new Date(date);
    const now = new Date();
    const daysUntil = Math.floor((expDate - now) / (1000 * 60 * 60 * 24));
    
    if (daysUntil < 0) return 'expired';
    if (daysUntil <= 30) return 'expiring';
    return 'valid';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'expired': return '#f44336';
      case 'expiring': return '#ff9800';
      case 'valid': return '#4CAF50';
      default: return '#999';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'expired': return '🔴 EXPIRED';
      case 'expiring': return '🟡 EXPIRING SOON';
      case 'valid': return '🟢 VALID';
      default: return 'N/A';
    }
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading Profile...</Text>
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Text style={styles.emptyIcon}>👤</Text>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>No Profile Found</Text>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
          Your driver profile hasn't been created yet.
          Please contact admin to set up your profile.
        </Text>
        <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.primary }]} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>← Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.contentContainer}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={[styles.backLink, { color: colors.primary }]}>← Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>My Profile</Text>
      </View>

      {/* Driver Status */}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Driver Status</Text>
        <View style={[styles.statusBadge, { backgroundColor: profile.status === 'active' ? (theme === 'dark' ? '#1B5E20' : '#e8f5e9') : (theme === 'dark' ? '#B71C1C' : '#ffebee') }]}>
          <Text style={[styles.statusText, { color: profile.status === 'active' ? (theme === 'dark' ? '#81C784' : '#2e7d32') : (theme === 'dark' ? '#EF5350' : '#c62828') }]}>
            {profile.status?.toUpperCase()}
          </Text>
        </View>
      </View>

      {/* License Information */}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>🪪 License Information</Text>
        
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>DMV License #:</Text>
          <Text style={[styles.value, { color: colors.text }]}>{profile.dmv_license_number || 'N/A'}</Text>
        </View>
        
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>DMV Expiration:</Text>
          <View style={styles.expirationRow}>
            <Text style={[styles.value, { color: colors.text }]}>{formatDate(profile.dmv_license_expiration)}</Text>
            <Text style={[styles.statusIndicator, { color: getStatusColor(getExpirationStatus(profile.dmv_license_expiration)) }]}>
              {getStatusText(getExpirationStatus(profile.dmv_license_expiration))}
            </Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>TLC License #:</Text>
          <Text style={[styles.value, { color: colors.text }]}>{profile.tlc_license_number || 'N/A'}</Text>
        </View>
        
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>TLC Expiration:</Text>
          <View style={styles.expirationRow}>
            <Text style={[styles.value, { color: colors.text }]}>{formatDate(profile.tlc_license_expiration)}</Text>
            <Text style={[styles.statusIndicator, { color: getStatusColor(getExpirationStatus(profile.tlc_license_expiration)) }]}>
              {getStatusText(getExpirationStatus(profile.tlc_license_expiration))}
            </Text>
          </View>
        </View>
      </View>

      {/* Contact Information */}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>📞 Contact Information</Text>
        
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Cell Phone:</Text>
          <Text style={[styles.value, { color: colors.text }]}>{profile.cell_phone || 'N/A'}</Text>
        </View>
        
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Email:</Text>
          <Text style={[styles.value, { color: colors.text }]}>{profile.email || 'N/A'}</Text>
        </View>
        
        <View style={styles.infoRow}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Home Address:</Text>
          <Text style={[styles.value, { color: colors.text }]}>{profile.home_address || 'N/A'}</Text>
        </View>
      </View>

      {/* Features */}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>⚙️ Features</Text>
        <View style={styles.featureRow}>
          <Text style={[styles.featureLabel, { color: colors.textSecondary }]}>Car Seats Available:</Text>
          <Text style={[styles.featureValue, { color: colors.text }]}>{profile.has_car_seats ? '✅ Yes' : '❌ No'}</Text>
        </View>
      </View>

      {/* Vehicles */}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>🚗 My Vehicles ({vehicles.length})</Text>
        
        {vehicles.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No vehicles registered</Text>
        ) : (
          vehicles.map((vehicle) => (
            <View key={vehicle.id} style={[styles.vehicleCard, { backgroundColor: theme === 'dark' ? '#1A2E1A' : '#f8fffe', borderColor: theme === 'dark' ? '#2E4A2E' : '#e8f5e9' }]}>
              <Text style={[styles.vehicleName, { color: colors.text }]}>
                {vehicle.year} {vehicle.make} {vehicle.model}
              </Text>
              <Text style={[styles.vehicleDetail, { color: colors.textSecondary }]}>VIN: {vehicle.vin || 'N/A'}</Text>
              <Text style={[styles.vehicleDetail, { color: colors.textSecondary }]}>Color: {vehicle.color || 'N/A'}</Text>
              <Text style={[styles.vehicleDetail, { color: colors.textSecondary }]}>Class: {vehicle.vehicle_class?.toUpperCase()}</Text>
              
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              
              <View style={styles.infoRow}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Registration Exp:</Text>
                <View style={styles.expirationRow}>
                  <Text style={[styles.value, { color: colors.text }]}>{formatDate(vehicle.registration_expiration)}</Text>
                  <Text style={[styles.statusIndicator, { color: getStatusColor(getExpirationStatus(vehicle.registration_expiration)) }]}>
                    {getStatusText(getExpirationStatus(vehicle.registration_expiration))}
                  </Text>
                </View>
              </View>
              
              <View style={styles.infoRow}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Inspection Date:</Text>
                <View style={styles.expirationRow}>
                  <Text style={[styles.value, { color: colors.text }]}>{formatDate(vehicle.next_inspection_date)}</Text>
                  <Text style={[styles.statusIndicator, { color: getStatusColor(getExpirationStatus(vehicle.next_inspection_date)) }]}>
                    {getStatusText(getExpirationStatus(vehicle.next_inspection_date))}
                  </Text>
                </View>
              </View>
              
              <View style={styles.infoRow}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>TLC Diamond Exp:</Text>
                <View style={styles.expirationRow}>
                  <Text style={[styles.value, { color: colors.text }]}>{formatDate(vehicle.nyc_tlc_diamond_expiration)}</Text>
                  <Text style={[styles.statusIndicator, { color: getStatusColor(getExpirationStatus(vehicle.nyc_tlc_diamond_expiration)) }]}>
                    {getStatusText(getExpirationStatus(vehicle.nyc_tlc_diamond_expiration))}
                  </Text>
                </View>
              </View>
              
              {vehicle.insurance && (
                <>
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <Text style={[styles.insuranceTitle, { color: colors.secondary }]}>🛡️ Insurance</Text>
                  <Text style={[styles.vehicleDetail, { color: colors.textSecondary }]}>Company: {vehicle.insurance.insurance_company || 'N/A'}</Text>
                  <Text style={[styles.vehicleDetail, { color: colors.textSecondary }]}>Policy #: {vehicle.insurance.policy_number || 'N/A'}</Text>
                  <View style={styles.infoRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Policy Exp:</Text>
                    <View style={styles.expirationRow}>
                      <Text style={[styles.value, { color: colors.text }]}>{formatDate(vehicle.insurance.policy_expiration)}</Text>
                      <Text style={[styles.statusIndicator, { color: getStatusColor(getExpirationStatus(vehicle.insurance.policy_expiration)) }]}>
                        {getStatusText(getExpirationStatus(vehicle.insurance.policy_expiration))}
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          ))
        )}
      </View>

      {/* Contact Admin Note */}
      <View style={[styles.noteCard, { backgroundColor: theme === 'dark' ? '#3E2723' : '#fff3e0' }]}>
        <Text style={[styles.noteText, { color: theme === 'dark' ? '#FFAB91' : '#e65100' }]}>
          ℹ️ If you notice any incorrect information or expired documents, please contact your admin immediately.
        </Text>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
  },
  backButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    marginBottom: 24,
  },
  backLink: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  card: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  statusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  statusText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  infoRow: {
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    marginBottom: 4,
  },
  value: {
    fontSize: 16,
    fontWeight: '500',
  },
  expirationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusIndicator: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    marginVertical: 12,
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  featureLabel: {
    fontSize: 16,
  },
  featureValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  vehicleCard: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  vehicleName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  vehicleDetail: {
    fontSize: 14,
    marginBottom: 4,
  },
  insuranceTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  noteCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  noteText: {
    fontSize: 14,
    lineHeight: 20,
  },
});

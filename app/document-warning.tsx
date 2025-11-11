import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, getThemeColors } from '../store/themeStore';
import api from '../services/api';

const DISPATCH_PHONE = '718-499-2222';

export default function DocumentWarning() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { theme, loadTheme } = useThemeStore();
  const colors = getThemeColors(theme);
  
  const [loading, setLoading] = useState(true);
  const [docStatus, setDocStatus] = useState<any>(null);

  useEffect(() => {
    loadTheme();
    loadDocumentStatus();
  }, []);

  const loadDocumentStatus = async () => {
    if (!user) {
      router.replace('/login');
      return;
    }

    try {
      const response = await api.get(`/drivers/${user.id}/document-status`);
      setDocStatus(response.data);
      
      // If documents are actually valid, redirect to home
      if (response.data.can_work && response.data.status === 'valid') {
        router.replace('/home');
      }
    } catch (error) {
      console.error('Error loading document status:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCallDispatch = () => {
    Linking.openURL(`tel:${DISPATCH_PHONE}`);
  };

  const handleViewProfile = () => {
    router.push('/profile');
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Checking documents...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!docStatus) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.text }]}>
            Unable to load document status
          </Text>
          <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={handleLogout}>
            <Text style={styles.buttonText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Ionicons name="alert-circle" size={64} color={colors.error} />
          <Text style={[styles.title, { color: colors.text }]}>Unable to Work</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {docStatus.message}
          </Text>
        </View>

        {/* Expired Documents */}
        {docStatus.expired_documents && docStatus.expired_documents.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.error }]}>
              🔴 EXPIRED DOCUMENTS
            </Text>
            {docStatus.expired_documents.map((doc: any, index: number) => (
              <View key={index} style={[styles.docCard, { backgroundColor: colors.surface, borderLeftColor: colors.error }]}>
                <Text style={[styles.docName, { color: colors.text }]}>{doc.name}</Text>
                <Text style={[styles.docDetail, { color: colors.textSecondary }]}>
                  Expired: {formatDate(doc.expiration_date)}
                </Text>
                <Text style={[styles.docDetail, { color: colors.error }]}>
                  {doc.days_ago} days ago
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Expiring Soon */}
        {docStatus.expiring_documents && docStatus.expiring_documents.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.warning }]}>
              ⚠️ EXPIRING SOON
            </Text>
            {docStatus.expiring_documents.map((doc: any, index: number) => (
              <View key={index} style={[styles.docCard, { backgroundColor: colors.surface, borderLeftColor: colors.warning }]}>
                <Text style={[styles.docName, { color: colors.text }]}>{doc.name}</Text>
                <Text style={[styles.docDetail, { color: colors.textSecondary }]}>
                  Expires: {formatDate(doc.expiration_date)}
                </Text>
                <Text style={[styles.docDetail, { color: colors.warning }]}>
                  {doc.days_remaining} days remaining
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Instructions */}
        <View style={[styles.instructionBox, { backgroundColor: theme === 'dark' ? '#3E2723' : '#fff3e0' }]}>
          <Ionicons name="information-circle" size={24} color={theme === 'dark' ? '#FFAB91' : '#e65100'} />
          <Text style={[styles.instructionText, { color: theme === 'dark' ? '#FFAB91' : '#e65100' }]}>
            Please contact your dispatcher to update your paperwork. You will not be able to access jobs until all documents are current.
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton, { backgroundColor: colors.success }]}
            onPress={handleCallDispatch}
          >
            <Ionicons name="call" size={20} color="#fff" />
            <Text style={styles.buttonText}>Call Dispatch</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.secondaryButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={handleViewProfile}
          >
            <Ionicons name="person-circle-outline" size={20} color={colors.text} />
            <Text style={[styles.buttonText, { color: colors.text }]}>View Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.secondaryButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
            <Text style={[styles.buttonText, { color: colors.error }]}>Logout</Text>
          </TouchableOpacity>
        </View>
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
    marginTop: 16,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 18,
    marginTop: 16,
    marginBottom: 24,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  docCard: {
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  docName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  docDetail: {
    fontSize: 14,
    marginBottom: 2,
  },
  instructionBox: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
    gap: 12,
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    gap: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    gap: 8,
  },
  primaryButton: {
    // backgroundColor set dynamically
  },
  secondaryButton: {
    borderWidth: 1,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

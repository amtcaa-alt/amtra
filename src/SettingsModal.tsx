import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Platform,
  Alert,
  ScrollView,
} from 'react-native';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

// ⚠️ IMPORTANT: Replace with your own Google OAuth credentials
// Steps to get your credentials:
// 1. Go to https://console.cloud.google.com
// 2. Create a new project
// 3. Enable Google Sheets API and Google Drive API
// 4. Create OAuth 2.0 credentials (Web application)
// 5. Add authorized redirect URIs: exp://localhost:19000/--/expo-auth-session
// 6. Copy your Client ID below
const GOOGLE_CLIENT_ID_WEB = 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';

const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  connected: boolean;
  onConnect: (token: string) => void;
  onDisconnect: () => void;
}

export default function SettingsModal({
  visible,
  onClose,
  connected,
  onConnect,
  onDisconnect,
}: SettingsModalProps) {
  const [isLoading, setIsLoading] = useState(false);

  const redirectUri = AuthSession.makeRedirectUri({
    scheme: 'transaction-recorder',
  });

  const handleGoogleSignIn = async () => {
    try {
      // Check if Google Client ID is configured
      if (GOOGLE_CLIENT_ID_WEB.includes('YOUR_GOOGLE_CLIENT_ID')) {
        Alert.alert(
          'Configuration Required',
          'Please configure your Google OAuth credentials in the app settings. See the setup instructions in SettingsModal.tsx.',
          [{ text: 'OK' }]
        );
        return;
      }

      setIsLoading(true);

      const authRequest = new AuthSession.AuthRequest({
        clientId: GOOGLE_CLIENT_ID_WEB,
        redirectUri,
        scopes: [
          'https://www.googleapis.com/auth/drive.file',
          'https://www.googleapis.com/auth/spreadsheets',
        ],
        responseType: AuthSession.ResponseType.Token,
        usePKCE: false,
      });

      const result = await authRequest.promptAsync(discovery);

      if (result.type === 'success' && result.authentication) {
        onConnect(result.authentication.accessToken);
        Alert.alert('Success', 'Google Drive connected successfully!', [
          {
            text: 'OK',
            onPress: onClose,
          },
        ]);
      } else if (result.type === 'dismiss') {
        // User cancelled the login
        setIsLoading(false);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      Alert.alert(
        'Connection Failed',
        `Failed to connect Google Drive: ${errorMessage}`,
        [{ text: 'OK' }]
      );
      setIsLoading(false);
    }
  };

  const handleDisconnect = () => {
    Alert.alert('Disconnect Google Drive', 'Are you sure you want to disconnect?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect',
        style: 'destructive',
        onPress: () => {
          onDisconnect();
          Alert.alert('Disconnected', 'Google Drive has been disconnected.', [
            {
              text: 'OK',
              onPress: onClose,
            },
          ]);
        },
      },
    ]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>Google Drive Integration</Text>
          <Text style={styles.description}>
            Connect your Google Drive account to export transaction data to Google Sheets.
          </Text>

          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: connected ? '#4CAF50' : '#BDBDBD' },
              ]}
            />
            <Text style={styles.statusText}>
              {connected ? 'Connected' : 'Not connected'}
            </Text>
          </View>

          {connected ? (
            <TouchableOpacity
              style={styles.disconnectButton}
              onPress={handleDisconnect}
              disabled={isLoading}
            >
              <Text style={styles.disconnectText}>Disconnect Google Drive</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.connectButton, isLoading && styles.buttonDisabled]}
              onPress={handleGoogleSignIn}
              disabled={isLoading}
            >
              <Text style={styles.connectText}>
                {isLoading ? 'Connecting...' : 'Connect Google Drive'}
              </Text>
            </TouchableOpacity>
          )}

          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Setup Instructions</Text>
            <Text style={styles.infoText}>
              To use Google Drive export, you need to configure OAuth credentials:
            </Text>
            <Text style={styles.infoStep}>1. Go to Google Cloud Console</Text>
            <Text style={styles.infoStep}>2. Create a new project</Text>
            <Text style={styles.infoStep}>3. Enable Google Sheets and Drive APIs</Text>
            <Text style={styles.infoStep}>4. Create OAuth 2.0 Web credentials</Text>
            <Text style={styles.infoStep}>5. Add redirect URI: exp://localhost:19000/--/expo-auth-session</Text>
            <Text style={styles.infoStep}>6. Copy your Client ID to SettingsModal.tsx</Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F8FA',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EBEBEF',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A2E',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F0F0F4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 16,
    color: '#6B6B80',
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A2E',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#6B6B80',
    lineHeight: 20,
    marginBottom: 20,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    color: '#6B6B80',
  },
  connectButton: {
    backgroundColor: '#1A1A2E',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 20,
  },
  connectText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  disconnectButton: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E8',
    marginBottom: 20,
  },
  disconnectText: {
    color: '#E53935',
    fontSize: 15,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  infoBox: {
    backgroundColor: '#E3F2FD',
    borderRadius: 10,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#1976D2',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1565C0',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 13,
    color: '#1565C0',
    lineHeight: 18,
    marginBottom: 8,
  },
  infoStep: {
    fontSize: 12,
    color: '#1565C0',
    lineHeight: 18,
    marginLeft: 8,
    marginBottom: 4,
  },
});

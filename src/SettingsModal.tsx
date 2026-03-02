import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Platform,
} from 'react-native';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID_WEB =
  'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';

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
  const redirectUri = AuthSession.makeRedirectUri({
    scheme: 'transaction-recorder',
  });

  const handleGoogleSignIn = async () => {
    try {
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
        onClose();
      }
    } catch {
      // Silent - no notifications
    }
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

        <View style={styles.content}>
          <Text style={styles.sectionTitle}>Google Drive</Text>
          <Text style={styles.description}>
            Tautkan akun Google Drive Anda untuk mengekspor data transaksi ke
            spreadsheet.
          </Text>

          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: connected ? '#4CAF50' : '#BDBDBD' },
              ]}
            />
            <Text style={styles.statusText}>
              {connected ? 'Terhubung' : 'Belum terhubung'}
            </Text>
          </View>

          {connected ? (
            <TouchableOpacity
              style={styles.disconnectButton}
              onPress={() => {
                onDisconnect();
              }}
            >
              <Text style={styles.disconnectText}>Putuskan Koneksi</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.connectButton}
              onPress={handleGoogleSignIn}
            >
              <Text style={styles.connectText}>Hubungkan Google Drive</Text>
            </TouchableOpacity>
          )}
        </View>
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
  },
  disconnectText: {
    color: '#E53935',
    fontSize: 15,
    fontWeight: '600',
  },
});

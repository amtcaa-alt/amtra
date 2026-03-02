import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Transaction, GoogleDriveConfig } from '@/src/types';
import { createSpreadsheetInDrive } from '@/src/googleDrive';
import SettingsModal from '@/src/SettingsModal';

const STORAGE_KEY = 'amtra_transactions';
const GOOGLE_DRIVE_KEY = 'amtra_google_drive';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

function formatDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}`;
}

function formatCurrency(amount: number): string {
  return amount.toLocaleString('id-ID');
}

export default function HomeScreen() {
  // State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [tanggal, setTanggal] = useState<Date | null>(null);
  const [tanggalText, setTanggalText] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [pemasukan, setPemasukan] = useState('');
  const [pengeluaran, setPengeluaran] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [googleDrive, setGoogleDrive] = useState<GoogleDriveConfig>({
    accessToken: null,
    connected: false,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load data from AsyncStorage on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [transactionsData, googleDriveData] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(GOOGLE_DRIVE_KEY),
      ]);

      if (transactionsData) {
        setTransactions(JSON.parse(transactionsData));
      }

      if (googleDriveData) {
        setGoogleDrive(JSON.parse(googleDriveData));
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Save transactions to AsyncStorage
  const saveTransactions = useCallback(async (newTransactions: Transaction[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newTransactions));
      setTransactions(newTransactions);
    } catch (error) {
      console.error('Failed to save transactions:', error);
      Alert.alert('Error', 'Failed to save transaction');
    }
  }, []);

  // Save Google Drive config to AsyncStorage
  const saveGoogleDriveConfig = useCallback(async (config: GoogleDriveConfig) => {
    try {
      await AsyncStorage.setItem(GOOGLE_DRIVE_KEY, JSON.stringify(config));
      setGoogleDrive(config);
    } catch (error) {
      console.error('Failed to save Google Drive config:', error);
    }
  }, []);

  // Computed running balance
  const saldo = useMemo(() => {
    let balance = 0;
    for (const t of transactions) {
      balance = balance + t.pemasukan - t.pengeluaran;
    }
    return balance;
  }, [transactions]);

  // Date picker handler
  const onDateChange = useCallback(
    (_event: DateTimePickerEvent, selectedDate?: Date) => {
      setShowDatePicker(Platform.OS === 'ios');
      if (selectedDate) {
        setTanggal(selectedDate);
        setTanggalText(formatDate(selectedDate));
      }
    },
    []
  );

  // Add transaction
  const handleAdd = useCallback(() => {
    if (!tanggal) {
      Alert.alert('Error', 'Please select a date');
      return;
    }

    const pemasukanNum = parseFloat(pemasukan) || 0;
    const pengeluaranNum = parseFloat(pengeluaran) || 0;

    if (pemasukanNum === 0 && pengeluaranNum === 0 && keterangan.trim() === '') {
      Alert.alert('Error', 'Please enter at least one value');
      return;
    }

    const newTransaction: Transaction = {
      id: generateId(),
      tanggal: formatDate(tanggal),
      keterangan: keterangan.trim(),
      pemasukan: pemasukanNum,
      pengeluaran: pengeluaranNum,
    };

    const updatedTransactions = [...transactions, newTransaction];
    saveTransactions(updatedTransactions);

    // Clear form
    setTanggal(null);
    setTanggalText('');
    setKeterangan('');
    setPemasukan('');
    setPengeluaran('');

    Alert.alert('Success', 'Transaction added successfully');
  }, [tanggal, keterangan, pemasukan, pengeluaran, transactions, saveTransactions]);

  // Reset all data
  const handleReset = useCallback(() => {
    Alert.alert('Reset All Data', 'Are you sure you want to delete all transactions?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await saveTransactions([]);
          setTanggal(null);
          setTanggalText('');
          setKeterangan('');
          setPemasukan('');
          setPengeluaran('');
          Alert.alert('Success', 'All data has been deleted');
        },
      },
    ]);
  }, [saveTransactions]);

  // Export to Google Drive
  const handleExport = useCallback(async () => {
    if (!googleDrive.accessToken) {
      Alert.alert('Error', 'Please connect Google Drive first');
      return;
    }

    if (transactions.length === 0) {
      Alert.alert('Error', 'No transactions to export');
      return;
    }

    setIsExporting(true);
    try {
      const result = await createSpreadsheetInDrive(googleDrive.accessToken, transactions);

      if (result.success) {
        Alert.alert('Success', 'Data exported to Google Drive successfully!');
      } else {
        Alert.alert('Export Failed', result.error?.message || 'Failed to export data');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      Alert.alert('Export Error', `Failed to export: ${errorMessage}`);
    } finally {
      setIsExporting(false);
    }
  }, [googleDrive.accessToken, transactions]);

  // Google Drive connection
  const handleGoogleConnect = useCallback(
    (token: string) => {
      const newConfig: GoogleDriveConfig = { accessToken: token, connected: true };
      saveGoogleDriveConfig(newConfig);
    },
    [saveGoogleDriveConfig]
  );

  const handleGoogleDisconnect = useCallback(() => {
    const newConfig: GoogleDriveConfig = { accessToken: null, connected: false };
    saveGoogleDriveConfig(newConfig);
  }, [saveGoogleDriveConfig]);

  // Numeric input filter
  const handleNumericInput = (
    text: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    setter(cleaned);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color="#1A1A2E" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F8FA" />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Catatan Transaksi</Text>
          <TouchableOpacity
            onPress={() => setSettingsVisible(true)}
            style={styles.settingsButton}
          >
            <Text style={styles.settingsIcon}>⚙</Text>
          </TouchableOpacity>
        </View>

        {/* Saldo Card */}
        <View style={styles.saldoCard}>
          <Text style={styles.saldoLabel}>Saldo Terupdate</Text>
          <Text
            style={[
              styles.saldoAmount,
              { color: saldo >= 0 ? '#2E7D5B' : '#C62828' },
            ]}
          >
            Rp {formatCurrency(saldo)}
          </Text>
        </View>

        {/* Input Form */}
        <View style={styles.formCard}>
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colTanggal]}>
              Tanggal
            </Text>
            <Text style={[styles.tableHeaderText, styles.colKeterangan]}>
              Keterangan
            </Text>
            <Text style={[styles.tableHeaderText, styles.colAngka]}>
              Pemasukan
            </Text>
            <Text style={[styles.tableHeaderText, styles.colAngka]}>
              Pengeluaran
            </Text>
          </View>

          {/* Input Row */}
          <View style={styles.inputRow}>
            <TouchableOpacity
              style={[styles.dateInput, styles.colTanggal]}
              onPress={() => setShowDatePicker(true)}
            >
              <Text
                style={[
                  styles.dateInputText,
                  !tanggalText && styles.placeholder,
                ]}
              >
                {tanggalText || 'Pilih'}
              </Text>
            </TouchableOpacity>

            <TextInput
              style={[styles.textInput, styles.colKeterangan]}
              value={keterangan}
              onChangeText={setKeterangan}
              placeholder="Isi..."
              placeholderTextColor="#B0B0C0"
            />

            <TextInput
              style={[styles.textInput, styles.colAngka]}
              value={pemasukan}
              onChangeText={(t) => handleNumericInput(t, setPemasukan)}
              placeholder="0"
              placeholderTextColor="#B0B0C0"
              keyboardType="numeric"
            />

            <TextInput
              style={[styles.textInput, styles.colAngka]}
              value={pengeluaran}
              onChangeText={(t) => handleNumericInput(t, setPengeluaran)}
              placeholder="0"
              placeholderTextColor="#B0B0C0"
              keyboardType="numeric"
            />
          </View>

          {/* Add Button */}
          <TouchableOpacity
            style={[styles.addButton, !tanggal && styles.addButtonDisabled]}
            onPress={handleAdd}
            disabled={!tanggal}
          >
            <Text style={styles.addButtonText}>+ Tambah</Text>
          </TouchableOpacity>
        </View>

        {/* Transaction List */}
        <ScrollView style={styles.listContainer} showsVerticalScrollIndicator={false}>
          {transactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Belum ada transaksi</Text>
            </View>
          ) : (
            <>
              {/* List Header */}
              <View style={styles.listHeader}>
                <Text style={[styles.listHeaderText, styles.colTanggal]}>
                  Tanggal
                </Text>
                <Text style={[styles.listHeaderText, styles.colKeterangan]}>
                  Keterangan
                </Text>
                <Text style={[styles.listHeaderText, styles.colAngka]}>
                  Pemasukan
                </Text>
                <Text style={[styles.listHeaderText, styles.colAngka]}>
                  Pengeluaran
                </Text>
              </View>

              {transactions.map((item) => (
                <View key={item.id} style={styles.transactionRow}>
                  <Text style={[styles.cellText, styles.colTanggal]}>
                    {item.tanggal}
                  </Text>
                  <Text
                    style={[styles.cellText, styles.colKeterangan]}
                    numberOfLines={1}
                  >
                    {item.keterangan}
                  </Text>
                  <Text style={[styles.cellTextNumber, styles.colAngka, styles.pemasukanText]}>
                    {item.pemasukan > 0 ? formatCurrency(item.pemasukan) : '-'}
                  </Text>
                  <Text style={[styles.cellTextNumber, styles.colAngka, styles.pengeluaranText]}>
                    {item.pengeluaran > 0
                      ? formatCurrency(item.pengeluaran)
                      : '-'}
                  </Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>

        {/* Bottom Action Buttons */}
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
            <Text style={styles.resetButtonText}>Reset</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.exportButton,
              (!googleDrive.connected || transactions.length === 0 || isExporting) &&
                styles.exportButtonDisabled,
            ]}
            onPress={handleExport}
            disabled={!googleDrive.connected || transactions.length === 0 || isExporting}
          >
            {isExporting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.exportButtonText}>Export</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Date Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={tanggal || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onDateChange}
        />
      )}

      {/* Settings Modal */}
      <SettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        connected={googleDrive.connected}
        onConnect={handleGoogleConnect}
        onDisconnect={handleGoogleDisconnect}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8F8FA',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8F8FA',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EBEBEF',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A2E',
    letterSpacing: -0.3,
  },
  settingsButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0F0F4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsIcon: {
    fontSize: 18,
    color: '#6B6B80',
  },
  // Saldo Card
  saldoCard: {
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#EBEBEF',
  },
  saldoLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8E8EA0',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  saldoAmount: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  // Form Card
  formCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EBEBEF',
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F4',
    marginBottom: 10,
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8EA0',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  // Column widths
  colTanggal: {
    width: '22%',
  },
  colKeterangan: {
    flex: 1,
    marginHorizontal: 6,
  },
  colAngka: {
    width: '20%',
  },
  // Input Row
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateInput: {
    backgroundColor: '#F5F5F9',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  dateInputText: {
    fontSize: 13,
    color: '#1A1A2E',
  },
  placeholder: {
    color: '#B0B0C0',
  },
  textInput: {
    backgroundColor: '#F5F5F9',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 13,
    color: '#1A1A2E',
  },
  addButton: {
    backgroundColor: '#1A1A2E',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addButtonDisabled: {
    backgroundColor: '#C8C8D4',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  // Transaction List
  listContainer: {
    flex: 1,
    marginHorizontal: 16,
  },
  emptyState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#B0B0C0',
  },
  listHeader: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F0F0F4',
    borderRadius: 10,
    marginBottom: 4,
  },
  listHeaderText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8E8EA0',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  transactionRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F9',
    alignItems: 'center',
  },
  cellText: {
    fontSize: 13,
    color: '#1A1A2E',
  },
  cellTextNumber: {
    fontSize: 13,
    textAlign: 'right',
  },
  pemasukanText: {
    color: '#2E7D5B',
  },
  pengeluaranText: {
    color: '#C62828',
  },
  // Bottom Bar
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EBEBEF',
    gap: 12,
  },
  resetButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E8',
  },
  resetButtonText: {
    color: '#6B6B80',
    fontSize: 15,
    fontWeight: '600',
  },
  exportButton: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  exportButtonDisabled: {
    backgroundColor: '#C8C8D4',
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});

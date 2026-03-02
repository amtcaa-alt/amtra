export interface Transaction {
  id: string;
  tanggal: string;
  keterangan: string;
  pemasukan: number;
  pengeluaran: number;
}

export interface GoogleDriveConfig {
  accessToken: string | null;
  connected: boolean;
}

export interface GoogleDriveError {
  message: string;
  code?: string;
}

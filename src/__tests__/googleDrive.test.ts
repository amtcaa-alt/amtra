import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createSpreadsheetInDrive } from '../googleDrive';
import { Transaction } from '../types';

// Mock fetch
global.fetch = vi.fn();

describe('Google Drive Export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return error when access token is missing', async () => {
    const result = await createSpreadsheetInDrive('', []);
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_TOKEN');
  });

  it('should return error when no transactions provided', async () => {
    const result = await createSpreadsheetInDrive('valid_token', []);
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('NO_DATA');
  });

  it('should handle API errors gracefully', async () => {
    const mockFetch = fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          message: 'Invalid token',
          code: 'INVALID_GRANT',
        },
      }),
    });

    const transactions: Transaction[] = [
      {
        id: '1',
        tanggal: '01/03/2026',
        keterangan: 'Test',
        pemasukan: 100000,
        pengeluaran: 0,
      },
    ];

    const result = await createSpreadsheetInDrive('invalid_token', transactions);
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_GRANT');
  });

  it('should handle invalid response from API', async () => {
    const mockFetch = fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}), // Missing spreadsheetId
    });

    const transactions: Transaction[] = [
      {
        id: '1',
        tanggal: '01/03/2026',
        keterangan: 'Test',
        pemasukan: 100000,
        pengeluaran: 0,
      },
    ];

    const result = await createSpreadsheetInDrive('valid_token', transactions);
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_RESPONSE');
  });

  it('should successfully create spreadsheet with valid data', async () => {
    const mockFetch = fetch as any;
    
    // Mock first call (create spreadsheet)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ spreadsheetId: 'sheet123' }),
    });

    // Mock second call (write data)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const transactions: Transaction[] = [
      {
        id: '1',
        tanggal: '01/03/2026',
        keterangan: 'Gaji',
        pemasukan: 5000000,
        pengeluaran: 0,
      },
      {
        id: '2',
        tanggal: '02/03/2026',
        keterangan: 'Makan',
        pemasukan: 0,
        pengeluaran: 50000,
      },
    ];

    const result = await createSpreadsheetInDrive('valid_token', transactions);
    expect(result.success).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it('should handle network errors', async () => {
    const mockFetch = fetch as any;
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const transactions: Transaction[] = [
      {
        id: '1',
        tanggal: '01/03/2026',
        keterangan: 'Test',
        pemasukan: 100000,
        pengeluaran: 0,
      },
    ];

    const result = await createSpreadsheetInDrive('valid_token', transactions);
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('EXPORT_ERROR');
    expect(result.error?.message).toContain('Network error');
  });

  it('should format transaction data correctly', async () => {
    const mockFetch = fetch as any;
    
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ spreadsheetId: 'sheet123' }),
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const transactions: Transaction[] = [
      {
        id: '1',
        tanggal: '01/03/2026',
        keterangan: 'Gaji Bulanan',
        pemasukan: 5000000,
        pengeluaran: 0,
      },
    ];

    await createSpreadsheetInDrive('valid_token', transactions);

    // Check that fetch was called with correct data
    expect(mockFetch).toHaveBeenCalledTimes(2);
    
    // Verify the second call (data write) contains correct payload
    const secondCallArgs = mockFetch.mock.calls[1];
    const bodyStr = secondCallArgs[1].body;
    const body = JSON.parse(bodyStr);
    
    expect(body.values).toEqual([
      ['Tanggal', 'Keterangan', 'Pemasukan', 'Pengeluaran'],
      ['01/03/2026', 'Gaji Bulanan', 5000000, ''],
    ]);
  });
});

import { Transaction, GoogleDriveError } from './types';

const GOOGLE_SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

interface GoogleSheetsResponse {
  spreadsheetId?: string;
  error?: {
    message: string;
    code: string;
  };
}

export async function createSpreadsheetInDrive(
  accessToken: string,
  transactions: Transaction[]
): Promise<{ success: boolean; error?: GoogleDriveError }> {
  try {
    if (!accessToken || accessToken.trim() === '') {
      return {
        success: false,
        error: {
          message: 'Access token is missing. Please reconnect Google Drive.',
          code: 'INVALID_TOKEN',
        },
      };
    }

    if (transactions.length === 0) {
      return {
        success: false,
        error: {
          message: 'No transactions to export.',
          code: 'NO_DATA',
        },
      };
    }

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const title = `LIST PENGELUARAN - ${dateStr}`;

    // Create spreadsheet
    const createResponse = await fetch(GOOGLE_SHEETS_API, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title,
        },
        sheets: [
          {
            properties: {
              title: 'Sheet1',
            },
          },
        ],
      }),
    });

    if (!createResponse.ok) {
      const errorData = await createResponse.json();
      return {
        success: false,
        error: {
          message: errorData?.error?.message || 'Failed to create spreadsheet',
          code: errorData?.error?.code || 'CREATION_FAILED',
        },
      };
    }

    const spreadsheet: GoogleSheetsResponse = await createResponse.json();

    if (!spreadsheet.spreadsheetId) {
      return {
        success: false,
        error: {
          message: 'Invalid response from Google Sheets API',
          code: 'INVALID_RESPONSE',
        },
      };
    }

    const spreadsheetId = spreadsheet.spreadsheetId;

    // Prepare data rows
    const headers = ['Tanggal', 'Keterangan', 'Pemasukan', 'Pengeluaran'];
    const rows = transactions.map((t) => [
      t.tanggal,
      t.keterangan,
      t.pemasukan || '',
      t.pengeluaran || '',
    ]);
    const values = [headers, ...rows];

    // Write data to spreadsheet
    const writeResponse = await fetch(
      `${GOOGLE_SHEETS_API}/${spreadsheetId}/values/Sheet1!A1:D${values.length}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range: `Sheet1!A1:D${values.length}`,
          majorDimension: 'ROWS',
          values,
        }),
      }
    );

    if (!writeResponse.ok) {
      const errorData = await writeResponse.json();
      return {
        success: false,
        error: {
          message: errorData?.error?.message || 'Failed to write data to spreadsheet',
          code: errorData?.error?.code || 'WRITE_FAILED',
        },
      };
    }

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return {
      success: false,
      error: {
        message: `Export failed: ${errorMessage}`,
        code: 'EXPORT_ERROR',
      },
    };
  }
}

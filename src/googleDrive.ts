import { Transaction } from './types';

const GOOGLE_SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const GOOGLE_DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

export async function createSpreadsheetInDrive(
  accessToken: string,
  transactions: Transaction[]
): Promise<void> {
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

  const spreadsheet = await createResponse.json();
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
  await fetch(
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
}

import type { SheetData } from '@/types';
import { colIndexToLetter } from '@/lib/formula/engine';

const MAX_ROWS = 50;
const MAX_COLS = 26;

function buildMatrix(cells: SheetData): string[][] {
  const matrix: string[][] = Array.from({ length: MAX_ROWS }, () =>
    Array.from({ length: MAX_COLS }, () => '')
  );

  for (const [addr, cell] of Object.entries(cells)) {
    const match = addr.match(/^([A-Z]+)(\d+)$/);
    if (!match) continue;
    const col = match[1]!.charCodeAt(0) - 65; // single-letter only
    const row = parseInt(match[2]!, 10) - 1;
    if (row < MAX_ROWS && col < MAX_COLS) {
      const display = cell.value.startsWith('=') ? (cell.computed ?? cell.value) : cell.value;
      matrix[row]![col] = display;
    }
  }

  // Trim trailing empty rows
  while (matrix.length > 0 && matrix[matrix.length - 1]!.every((c) => c === '')) {
    matrix.pop();
  }

  return matrix;
}

export function exportAsCSV(cells: SheetData, filename = 'spreadsheet'): void {
  const matrix = buildMatrix(cells);
  const csv = matrix
    .map((row) =>
      row.map((cell) => (cell.includes(',') || cell.includes('"') ? `"${cell.replace(/"/g, '""')}"` : cell)).join(',')
    )
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${filename}.csv`);
}

export async function exportAsXLSX(cells: SheetData, filename = 'spreadsheet'): Promise<void> {
  const { utils, write } = await import('xlsx');
  const matrix = buildMatrix(cells);

  // Build headers
  const headers = Array.from({ length: MAX_COLS }, (_, i) => colIndexToLetter(i));

  const ws = utils.aoa_to_sheet([headers, ...matrix]);
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, 'Sheet1');

  const buf = write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  downloadBlob(blob, `${filename}.xlsx`);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

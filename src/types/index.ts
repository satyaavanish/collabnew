// ─── Cell & Grid Types ────────────────────────────────────────────────────────

export interface CellFormat {
  bold?: boolean;
  italic?: boolean;
  color?: string;
  backgroundColor?: string;
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
}

export interface CellData {
  value: string;           // raw input (formula or literal)
  computed?: string;       // evaluated result
  format?: CellFormat;
  lastUpdatedBy?: string;  // userId
  updatedAt?: number;      // epoch ms
}

export type CellAddress = string; // e.g. "A1", "B3"

export type SheetData = Record<CellAddress, CellData>;

export interface ColumnMeta {
  width: number; // px
}

export interface RowMeta {
  height: number; // px
}

// ─── Document Types ───────────────────────────────────────────────────────────

export interface SpreadsheetDocument {
  id: string;
  title: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
  cells: SheetData;
  columnMeta: Record<number, ColumnMeta>;  // col index → meta
  rowMeta: Record<number, RowMeta>;         // row index → meta
  columnOrder: number[];                    // allows reordering
}

export interface DocumentSummary {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  updatedAt: number;
}

// ─── User / Presence Types ────────────────────────────────────────────────────

export interface UserProfile {
  uid: string;
  displayName: string;
  color: string;  // hex, assigned deterministically or randomly
  email?: string;
  photoURL?: string;
}

export interface PresenceRecord {
  uid: string;
  displayName: string;
  color: string;
  activeCell: CellAddress | null;
  lastSeen: number; // epoch ms
}

// ─── Sync / Write-State Types ─────────────────────────────────────────────────

export type SyncState = 'idle' | 'saving' | 'saved' | 'error';

export interface CellUpdate {
  address: CellAddress;
  data: CellData;
}

// ─── Formula Types ────────────────────────────────────────────────────────────

export type FormulaResult = number | string | boolean;

export interface FormulaError {
  type: '#REF!' | '#VALUE!' | '#DIV/0!' | '#NAME?' | '#CIRCULAR!';
  message: string;
}

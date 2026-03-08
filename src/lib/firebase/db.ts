import {
  ref,
  set,
  get,
  push,
  update,
  remove,
  onValue,
  onDisconnect,
  serverTimestamp,
  query,
  orderByChild,
  type DatabaseReference,
  type DataSnapshot,
} from 'firebase/database';
import { db } from './config';
import type {
  SpreadsheetDocument,
  DocumentSummary,
  CellData,
  CellAddress,
  PresenceRecord,
  ColumnMeta,
  RowMeta,
} from '@/types';

// ─── Document CRUD ────────────────────────────────────────────────────────────

export async function createDocument(
  ownerId: string,
  ownerName: string,
  title = 'Untitled Spreadsheet'
): Promise<string> {
  const docsRef = ref(db, 'documents');
  const newDocRef = push(docsRef);
  const id = newDocRef.key!;

  const now = Date.now();
  const doc: SpreadsheetDocument = {
    id,
    title,
    ownerId,
    createdAt: now,
    updatedAt: now,
    cells: {},
    columnMeta: {},
    rowMeta: {},
    columnOrder: Array.from({ length: 26 }, (_, i) => i),
  };

  await set(newDocRef, doc);

  // Write summary for dashboard listing
  await set(ref(db, `document_summaries/${id}`), {
    id,
    title,
    ownerId,
    ownerName,
    updatedAt: now,
  } satisfies DocumentSummary);

  return id;
}

export async function getDocumentSummaries(): Promise<DocumentSummary[]> {
  const snap = await get(ref(db, 'document_summaries'));
  if (!snap.exists()) return [];
  const data = snap.val() as Record<string, DocumentSummary>;
  return Object.values(data).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDocument(docId: string): Promise<SpreadsheetDocument | null> {
  const snap = await get(ref(db, `documents/${docId}`));
  if (!snap.exists()) return null;
  return snap.val() as SpreadsheetDocument;
}

export function subscribeToDocument(
  docId: string,
  callback: (doc: SpreadsheetDocument | null) => void
): () => void {
  const docRef = ref(db, `documents/${docId}`);
  const unsubscribe = onValue(docRef, (snap: DataSnapshot) => {
    if (!snap.exists()) {
      callback(null);
      return;
    }
    callback(snap.val() as SpreadsheetDocument);
  });
  return unsubscribe;
}

export async function updateDocumentTitle(docId: string, title: string): Promise<void> {
  const now = Date.now();
  await update(ref(db, `documents/${docId}`), { title, updatedAt: now });
  await update(ref(db, `document_summaries/${docId}`), { title, updatedAt: now });
}

export async function deleteDocument(docId: string): Promise<void> {
  await remove(ref(db, `documents/${docId}`));
  await remove(ref(db, `document_summaries/${docId}`));
  await remove(ref(db, `presence/${docId}`));
}

// ─── Cell Updates ─────────────────────────────────────────────────────────────

export async function updateCell(
  docId: string,
  address: CellAddress,
  data: CellData
): Promise<void> {
  const now = Date.now();
  await update(ref(db, `documents/${docId}`), {
    [`cells/${address}`]: data,
    updatedAt: now,
  });
  await update(ref(db, `document_summaries/${docId}`), { updatedAt: now });
}

export async function clearCell(docId: string, address: CellAddress): Promise<void> {
  const now = Date.now();
  await update(ref(db, `documents/${docId}`), {
    [`cells/${address}`]: null,
    updatedAt: now,
  });
}

// ─── Column / Row Meta ────────────────────────────────────────────────────────

export async function updateColumnMeta(
  docId: string,
  colIndex: number,
  meta: ColumnMeta
): Promise<void> {
  await update(ref(db, `documents/${docId}/columnMeta`), { [colIndex]: meta });
}

export async function updateRowMeta(
  docId: string,
  rowIndex: number,
  meta: RowMeta
): Promise<void> {
  await update(ref(db, `documents/${docId}/rowMeta`), { [rowIndex]: meta });
}

export async function updateColumnOrder(docId: string, order: number[]): Promise<void> {
  await update(ref(db, `documents/${docId}`), { columnOrder: order });
}

// ─── Presence ─────────────────────────────────────────────────────────────────

export function joinPresence(
  docId: string,
  uid: string,
  displayName: string,
  color: string
): () => void {
  const presRef = ref(db, `presence/${docId}/${uid}`);
  const record: PresenceRecord = {
    uid,
    displayName,
    color,
    activeCell: null,
    lastSeen: Date.now(),
  };

  set(presRef, record);

  // Auto-remove on disconnect
  onDisconnect(presRef).remove();

  return () => remove(presRef);
}

export async function updatePresenceCell(
  docId: string,
  uid: string,
  activeCell: CellAddress | null
): Promise<void> {
  await update(ref(db, `presence/${docId}/${uid}`), {
    activeCell,
    lastSeen: Date.now(),
  });
}

export function subscribeToPresence(
  docId: string,
  callback: (presence: PresenceRecord[]) => void
): () => void {
  const presRef = ref(db, `presence/${docId}`);
  const unsubscribe = onValue(presRef, (snap: DataSnapshot) => {
    if (!snap.exists()) {
      callback([]);
      return;
    }
    const data = snap.val() as Record<string, PresenceRecord>;
    // Filter stale entries (>30s)
    const active = Object.values(data).filter(
      (p) => Date.now() - p.lastSeen < 30_000
    );
    callback(active);
  });
  return unsubscribe;
}

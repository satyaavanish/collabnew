'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { subscribeToDocument, updateCell, clearCell, updateDocumentTitle } from '@/lib/firebase/db';
import { recomputeAll } from '@/lib/formula/engine';
import type { SpreadsheetDocument, CellData, CellAddress, SyncState } from '@/types';

export function useDocument(docId: string) {
  const [doc, setDoc] = useState<SpreadsheetDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsub = subscribeToDocument(docId, (incoming) => {
      if (!incoming) {
        setLoading(false);
        return;
      }
      // Recompute formulas on every incoming snapshot
      const recomputed: SpreadsheetDocument = {
        ...incoming,
        cells: recomputeAll(incoming.cells ?? {}),
      };
      setDoc(recomputed);
      setLoading(false);
    });
    return unsub;
  }, [docId]);

  const writeCell = useCallback(
    async (address: CellAddress, data: CellData) => {
      setSyncState('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      try {
        await updateCell(docId, address, data);
        setSyncState('saved');
      } catch {
        setSyncState('error');
      }
      saveTimerRef.current = setTimeout(() => setSyncState('idle'), 2000);
    },
    [docId]
  );

  const eraseCell = useCallback(
    async (address: CellAddress) => {
      setSyncState('saving');
      try {
        await clearCell(docId, address);
        setSyncState('saved');
      } catch {
        setSyncState('error');
      }
      setTimeout(() => setSyncState('idle'), 2000);
    },
    [docId]
  );

  const renameDocument = useCallback(
    async (title: string) => {
      await updateDocumentTitle(docId, title);
    },
    [docId]
  );

  return { doc, loading, syncState, writeCell, eraseCell, renameDocument };
}

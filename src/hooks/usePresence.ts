'use client';

import { useEffect, useCallback } from 'react';
import { joinPresence, updatePresenceCell, subscribeToPresence } from '@/lib/firebase/db';
import type { PresenceRecord, CellAddress } from '@/types';

export function usePresence(
  docId: string,
  uid: string,
  displayName: string,
  color: string,
  onUpdate: (records: PresenceRecord[]) => void
) {
  useEffect(() => {
    const leave = joinPresence(docId, uid, displayName, color);
    const unsub = subscribeToPresence(docId, onUpdate);

    return () => {
      leave();
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, uid]);

  const setActiveCell = useCallback(
    (cell: CellAddress | null) => {
      updatePresenceCell(docId, uid, cell);
    },
    [docId, uid]
  );

  return { setActiveCell };
}

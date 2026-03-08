'use client';

import { Cloud, CloudOff, Loader2, Check } from 'lucide-react';
import type { SyncState } from '@/types';
import { clsx } from 'clsx';

interface SyncIndicatorProps {
  state: SyncState;
}

export function SyncIndicator({ state }: SyncIndicatorProps) {
  return (
    <div
      className={clsx(
        'flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full transition-all duration-200',
        {
          'bg-slate-100 text-slate-500': state === 'idle',
          'bg-amber-50 text-amber-600': state === 'saving',
          'bg-green-50 text-green-600': state === 'saved',
          'bg-red-50 text-red-600': state === 'error',
        }
      )}
    >
      {state === 'idle' && <Cloud className="w-3.5 h-3.5" />}
      {state === 'saving' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {state === 'saved' && <Check className="w-3.5 h-3.5" />}
      {state === 'error' && <CloudOff className="w-3.5 h-3.5" />}
      <span className="font-medium">
        {state === 'idle' && 'All changes saved'}
        {state === 'saving' && 'Saving…'}
        {state === 'saved' && 'Saved'}
        {state === 'error' && 'Save failed'}
      </span>
    </div>
  );
}

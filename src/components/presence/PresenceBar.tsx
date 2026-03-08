'use client';

import type { PresenceRecord } from '@/types';

interface PresenceBarProps {
  records: PresenceRecord[];
  currentUid: string;
}

export function PresenceBar({ records, currentUid }: PresenceBarProps) {
  const others = records.filter((r) => r.uid !== currentUid);
  const self = records.find((r) => r.uid === currentUid);
  const all = self ? [self, ...others] : others;

  if (all.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5" title="Active collaborators">
      {all.slice(0, 6).map((p) => (
        <div
          key={p.uid}
          className="relative group"
        >
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold border-2 border-white shadow-sm cursor-default"
            style={{ backgroundColor: p.color }}
          >
            {p.displayName.charAt(0).toUpperCase()}
          </div>
          {/* Tooltip */}
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block z-50 pointer-events-none">
            <div className="bg-slate-800 text-white text-xs px-2 py-1 rounded-md whitespace-nowrap shadow-lg">
              {p.displayName}
              {p.uid === currentUid && ' (you)'}
              {p.activeCell && (
                <span className="text-slate-300 ml-1">· {p.activeCell}</span>
              )}
            </div>
          </div>
        </div>
      ))}
      {all.length > 6 && (
        <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 text-xs font-medium border-2 border-white shadow-sm">
          +{all.length - 6}
        </div>
      )}
    </div>
  );
}

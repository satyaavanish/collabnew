'use client';

interface FormulaBarProps {
  cellAddress: string;
  value: string;
  onChange: (v: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}

export function FormulaBar({ cellAddress, value, onChange, onCommit, onCancel }: FormulaBarProps) {
  return (
    <div className="flex items-center gap-2 px-2 py-1.5 bg-white border-b border-slate-200">
      {/* Cell address */}
      <div className="min-w-[60px] text-center bg-slate-50 border border-slate-200 rounded-md px-2 py-0.5 text-xs font-mono font-medium text-slate-600 select-none">
        {cellAddress || '—'}
      </div>

      <span className="text-slate-300 text-sm">fx</span>

      {/* Formula / value input */}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onCommit();
          if (e.key === 'Escape') onCancel();
        }}
        placeholder="Enter value or formula (e.g. =SUM(A1:A5))"
        className="flex-1 formula-bar-input bg-transparent outline-none text-slate-900 text-sm placeholder-slate-300"
        spellCheck={false}
      />
    </div>
  );
}

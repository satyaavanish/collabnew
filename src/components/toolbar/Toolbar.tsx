'use client';

import {
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Palette,
  Download,
} from 'lucide-react';
import type { CellFormat } from '@/types';
import { clsx } from 'clsx';

interface ToolbarProps {
  format: CellFormat;
  onFormatChange: (patch: Partial<CellFormat>) => void;
  onExportCSV: () => void;
  onExportXLSX: () => void;
  disabled: boolean;
}

const TEXT_COLORS = [
  '#000000', '#ef4444', '#f97316', '#eab308',
  '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899',
];

const BG_COLORS = [
  'transparent', '#fef9c3', '#dcfce7', '#dbeafe',
  '#fce7f3', '#fee2e2', '#e0e7ff', '#f0fdf4',
];

export function Toolbar({ format, onFormatChange, onExportCSV, onExportXLSX, disabled }: ToolbarProps) {
  const btn = (active: boolean) =>
    clsx(
      'p-1.5 rounded-md transition-colors',
      active
        ? 'bg-blue-100 text-blue-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800',
      disabled && 'opacity-40 pointer-events-none'
    );

  return (
    <div className="flex items-center gap-1 px-2 py-1.5 bg-white border-b border-slate-200 flex-wrap">
      {/* Text formatting */}
      <div className="flex items-center gap-0.5 border-r border-slate-200 pr-2 mr-1">
        <button
          className={btn(!!format.bold)}
          onClick={() => onFormatChange({ bold: !format.bold })}
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          className={btn(!!format.italic)}
          onClick={() => onFormatChange({ italic: !format.italic })}
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-4 h-4" />
        </button>
      </div>

      {/* Alignment */}
      <div className="flex items-center gap-0.5 border-r border-slate-200 pr-2 mr-1">
        <button
          className={btn(format.align === 'left' || !format.align)}
          onClick={() => onFormatChange({ align: 'left' })}
          title="Align left"
        >
          <AlignLeft className="w-4 h-4" />
        </button>
        <button
          className={btn(format.align === 'center')}
          onClick={() => onFormatChange({ align: 'center' })}
          title="Align center"
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          className={btn(format.align === 'right')}
          onClick={() => onFormatChange({ align: 'right' })}
          title="Align right"
        >
          <AlignRight className="w-4 h-4" />
        </button>
      </div>

      {/* Text Color */}
      <div className="flex items-center gap-0.5 border-r border-slate-200 pr-2 mr-1">
        <div className="relative group">
          <button
            className={clsx('p-1.5 rounded-md transition-colors flex items-center gap-1 text-slate-600 hover:bg-slate-100', disabled && 'opacity-40 pointer-events-none')}
            title="Text color"
          >
            <Palette className="w-4 h-4" />
            <div className="w-3 h-1.5 rounded-sm" style={{ background: format.color ?? '#000000' }} />
          </button>
          <div className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-xl border border-slate-200 p-2 z-50 hidden group-hover:grid grid-cols-4 gap-1 min-w-max">
            <span className="col-span-4 text-xs text-slate-500 font-medium mb-1">Text color</span>
            {TEXT_COLORS.map((c) => (
              <button
                key={c}
                className="w-5 h-5 rounded-sm border border-slate-200 hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
                onClick={() => onFormatChange({ color: c })}
                title={c}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Background Color */}
      <div className="flex items-center gap-0.5 border-r border-slate-200 pr-2 mr-1">
        <div className="relative group">
          <button
            className={clsx('p-1.5 rounded-md transition-colors flex items-center gap-1 text-slate-600 hover:bg-slate-100', disabled && 'opacity-40 pointer-events-none')}
            title="Background color"
          >
            <span className="text-xs font-bold">A</span>
            <div
              className="w-3 h-1.5 rounded-sm border border-slate-200"
              style={{ background: format.backgroundColor ?? 'transparent' }}
            />
          </button>
          <div className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-xl border border-slate-200 p-2 z-50 hidden group-hover:grid grid-cols-4 gap-1 min-w-max">
            <span className="col-span-4 text-xs text-slate-500 font-medium mb-1">Background</span>
            {BG_COLORS.map((c) => (
              <button
                key={c}
                className="w-5 h-5 rounded-sm border border-slate-200 hover:scale-110 transition-transform"
                style={{ backgroundColor: c === 'transparent' ? 'white' : c }}
                onClick={() => onFormatChange({ backgroundColor: c === 'transparent' ? undefined : c })}
                title={c}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Export */}
      <div className="flex items-center gap-0.5 ml-auto">
        <div className="relative group">
          <button
            className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 px-2.5 py-1.5 rounded-md transition-colors"
            title="Export"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <div className="absolute top-full right-0 mt-1 bg-white rounded-lg shadow-xl border border-slate-200 z-50 hidden group-hover:block min-w-max overflow-hidden">
            <button
              onClick={onExportCSV}
              className="block w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Download as CSV
            </button>
            <button
              onClick={onExportXLSX}
              className="block w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Download as XLSX
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

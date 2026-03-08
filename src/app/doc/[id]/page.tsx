'use client';

import { use, useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/firebase/AuthContext';
import { useDocument } from '@/hooks/useDocument';
import { usePresence } from '@/hooks/usePresence';
import { Grid } from '@/components/grid/Grid';
import { Toolbar } from '@/components/toolbar/Toolbar';
import { FormulaBar } from '@/components/toolbar/FormulaBar';
import { PresenceBar } from '@/components/presence/PresenceBar';
import { SyncIndicator } from '@/components/ui/SyncIndicator';
import { updateColumnMeta, updateRowMeta, updateColumnOrder } from '@/lib/firebase/db';
import { exportAsCSV, exportAsXLSX } from '@/lib/export';
import type {
  CellAddress,
  CellData,
  CellFormat,
  PresenceRecord,
} from '@/types';
import { FileSpreadsheet, ArrowLeft, Loader2, Check, Pencil } from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function DocPage({ params }: PageProps) {
  const { id: docId } = use(params);
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();

  const { doc, loading, syncState, writeCell, eraseCell, renameDocument } = useDocument(docId);
  const [presence, setPresence] = useState<PresenceRecord[]>([]);

  const [selectedAddr, setSelectedAddr] = useState<CellAddress>('A1');
  const [formulaValue, setFormulaValue] = useState('');
  const [selectedFormat, setSelectedFormat] = useState<CellFormat>({});

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) router.replace('/auth');
  }, [user, authLoading, router]);

  const { setActiveCell } = usePresence(
    docId,
    profile?.uid ?? '',
    profile?.displayName ?? 'Anonymous',
    profile?.color ?? '#64748b',
    setPresence
  );

  const handleSelectionChange = useCallback(
    (addr: CellAddress, value: string, format: CellFormat) => {
      setSelectedAddr(addr);
      setFormulaValue(value);
      setSelectedFormat(format);
      setActiveCell(addr);
    },
    [setActiveCell]
  );

  const handleCellChange = useCallback(
    async (addr: CellAddress, data: CellData) => {
      await writeCell(addr, data);
    },
    [writeCell]
  );

  const handleFormulaChange = useCallback((v: string) => {
    setFormulaValue(v);
  }, []);

  const handleFormulaCommit = useCallback(async () => {
    if (!doc) return;
    const existing = doc.cells[selectedAddr];
    const data: CellData = {
      ...(existing ?? {}),
      value: formulaValue,
      updatedAt: Date.now(),
      lastUpdatedBy: profile?.uid,
    };
    await writeCell(selectedAddr, data);
  }, [doc, selectedAddr, formulaValue, writeCell, profile]);

  const handleFormatChange = useCallback(
    async (patch: Partial<CellFormat>) => {
      if (!doc) return;
      const existing = doc.cells[selectedAddr];
      const newFmt = { ...(existing?.format ?? {}), ...patch };
      const data: CellData = {
        ...(existing ?? { value: '' }),
        format: newFmt,
        updatedAt: Date.now(),
        lastUpdatedBy: profile?.uid,
      };
      await writeCell(selectedAddr, data);
      setSelectedFormat(newFmt);
    },
    [doc, selectedAddr, writeCell, profile]
  );

  const handleColumnResize = useCallback(
    async (colIndex: number, width: number) => {
      await updateColumnMeta(docId, colIndex, { width });
    },
    [docId]
  );

  const handleRowResize = useCallback(
    async (rowIndex: number, height: number) => {
      await updateRowMeta(docId, rowIndex, { height });
    },
    [docId]
  );

  const handleColumnReorder = useCallback(
    async (newOrder: number[]) => {
      await updateColumnOrder(docId, newOrder);
    },
    [docId]
  );

  const handleExportCSV = useCallback(() => {
    if (!doc) return;
    exportAsCSV(doc.cells, doc.title);
  }, [doc]);

  const handleExportXLSX = useCallback(async () => {
    if (!doc) return;
    await exportAsXLSX(doc.cells, doc.title);
  }, [doc]);

  const startTitleEdit = () => {
    setTitleDraft(doc?.title ?? 'Untitled Spreadsheet');
    setEditingTitle(true);
  };

  const commitTitleEdit = async () => {
    if (titleDraft.trim()) await renameDocument(titleDraft.trim());
    setEditingTitle(false);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-6 h-6 animate-spin text-green-600" />
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <p className="text-slate-500 mb-4">Document not found.</p>
          <button onClick={() => router.replace('/dashboard')} className="text-green-600 hover:underline text-sm">
            ← Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white">
      {/* ── App header ── */}
      <header className="flex items-center gap-3 px-3 py-1.5 bg-white border-b border-slate-200 z-30 flex-shrink-0">
        <button
          onClick={() => router.push('/dashboard')}
          className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
          title="Back to dashboard"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="w-7 h-7 bg-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <FileSpreadsheet className="w-4 h-4 text-white" />
        </div>

        {/* Document title */}
        {editingTitle ? (
          <input
            autoFocus
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitleEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitleEdit();
              if (e.key === 'Escape') setEditingTitle(false);
            }}
            className="border-b-2 border-green-500 outline-none text-sm font-medium text-slate-900 bg-transparent px-1 min-w-[120px] max-w-[280px]"
          />
        ) : (
          <button
            className="flex items-center gap-1.5 group"
            onClick={startTitleEdit}
            title="Rename document"
          >
            <span className="text-sm font-medium text-slate-900">{doc.title}</span>
            <Pencil className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        )}

        <div className="ml-auto flex items-center gap-3">
          <SyncIndicator state={syncState} />
          <PresenceBar records={presence} currentUid={profile?.uid ?? ''} />
          {profile && (
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
              style={{ backgroundColor: profile.color }}
              title={profile.displayName}
            >
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </header>

      {/* ── Toolbar ── */}
      <Toolbar
        format={selectedFormat}
        onFormatChange={handleFormatChange}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        disabled={!doc}
      />

      {/* ── Formula bar ── */}
      <FormulaBar
        cellAddress={selectedAddr}
        value={formulaValue}
        onChange={handleFormulaChange}
        onCommit={handleFormulaCommit}
        onCancel={() => setFormulaValue(doc?.cells[selectedAddr]?.value ?? '')}
      />

      {/* ── Grid ── */}
      <Grid
        cells={doc.cells ?? {}}
        columnMeta={doc.columnMeta ?? {}}
        rowMeta={doc.rowMeta ?? {}}
        columnOrder={doc.columnOrder ?? Array.from({ length: 26 }, (_, i) => i)}
        presence={presence}
        currentUid={profile?.uid ?? ''}
        onCellChange={handleCellChange}
        onColumnResize={handleColumnResize}
        onRowResize={handleRowResize}
        onColumnReorder={handleColumnReorder}
        onSelectionChange={handleSelectionChange}
      />
    </div>
  );
}

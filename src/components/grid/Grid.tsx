'use client';

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  KeyboardEvent,
  MouseEvent,
  useMemo,
} from 'react';
import { clsx } from 'clsx';
import { colIndexToLetter, computeCell } from '@/lib/formula/engine';
import type {
  SheetData,
  CellData,
  CellAddress,
  PresenceRecord,
  ColumnMeta,
  RowMeta,
  CellFormat,
} from '@/types';

const DEFAULT_ROW_COUNT = 50;
const DEFAULT_COL_COUNT = 26;
const DEFAULT_COL_WIDTH = 120;
const DEFAULT_ROW_HEIGHT = 24;
const ROW_HEADER_WIDTH = 48;

interface GridProps {
  cells: SheetData;
  columnMeta: Record<number, ColumnMeta>;
  rowMeta: Record<number, RowMeta>;
  columnOrder: number[];
  presence: PresenceRecord[];
  currentUid: string;
  onCellChange: (addr: CellAddress, data: CellData) => void;
  onColumnResize: (colIndex: number, width: number) => void;
  onRowResize: (rowIndex: number, height: number) => void;
  onColumnReorder: (newOrder: number[]) => void;
  onSelectionChange: (addr: CellAddress, value: string, format: CellFormat) => void;
}

export function Grid({
  cells,
  columnMeta,
  rowMeta,
  columnOrder,
  presence,
  currentUid,
  onCellChange,
  onColumnResize,
  onRowResize,
  onColumnReorder,
  onSelectionChange,
}: GridProps) {
  const [selected, setSelected] = useState<{ col: number; row: number }>({ col: 0, row: 0 });
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [dragResizeCol, setDragResizeCol] = useState<{ index: number; startX: number; startW: number } | null>(null);
  const [dragResizeRow, setDragResizeRow] = useState<{ index: number; startY: number; startH: number } | null>(null);
  const [draggingCol, setDraggingCol] = useState<number | null>(null);
  const [dropTargetCol, setDropTargetCol] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const colCount = Math.max(DEFAULT_COL_COUNT, columnOrder.length);
  const rowCount = DEFAULT_ROW_COUNT;

  // ── Derived helpers ──────────────────────────────────────────────────────────

  const getColWidth = useCallback(
    (visIdx: number): number => {
      const actualCol = columnOrder[visIdx] ?? visIdx;
      return columnMeta[actualCol]?.width ?? DEFAULT_COL_WIDTH;
    },
    [columnMeta, columnOrder]
  );

  const getRowHeight = useCallback(
    (rowIdx: number): number => rowMeta[rowIdx]?.height ?? DEFAULT_ROW_HEIGHT,
    [rowMeta]
  );

  const cellAddr = useCallback(
    (visColIdx: number, rowIdx: number): CellAddress => {
      const actualCol = columnOrder[visColIdx] ?? visColIdx;
      return `${colIndexToLetter(actualCol)}${rowIdx + 1}`;
    },
    [columnOrder]
  );

  const selectedAddr = useMemo(
    () => cellAddr(selected.col, selected.row),
    [cellAddr, selected]
  );

  const getCellData = useCallback(
    (visColIdx: number, rowIdx: number): CellData | undefined =>
      cells[cellAddr(visColIdx, rowIdx)],
    [cells, cellAddr]
  );

  // ── Selection ────────────────────────────────────────────────────────────────

  const selectCell = useCallback(
    (col: number, row: number, startEdit = false) => {
      const clamped = {
        col: Math.max(0, Math.min(col, colCount - 1)),
        row: Math.max(0, Math.min(row, rowCount - 1)),
      };
      setSelected(clamped);
      setEditing(startEdit);

      const data = getCellData(clamped.col, clamped.row);
      const val = data?.value ?? '';
      setEditValue(val);
      onSelectionChange(cellAddr(clamped.col, clamped.row), val, data?.format ?? {});
    },
    [colCount, rowCount, getCellData, cellAddr, onSelectionChange]
  );

  // ── Commit / cancel edit ─────────────────────────────────────────────────────

  const commitEdit = useCallback(
    (col = selected.col, row = selected.row) => {
      const addr = cellAddr(col, row);
      const existing = cells[addr];
      const computed = editValue.startsWith('=')
        ? computeCell(editValue, cells)
        : undefined;
      onCellChange(addr, {
        ...(existing ?? {}),
        value: editValue,
        computed,
        updatedAt: Date.now(),
        lastUpdatedBy: currentUid,
      });
      setEditing(false);
    },
    [cellAddr, cells, currentUid, editValue, onCellChange, selected]
  );

  const cancelEdit = useCallback(() => {
    setEditing(false);
    const data = getCellData(selected.col, selected.row);
    setEditValue(data?.value ?? '');
  }, [getCellData, selected]);

  // ── Keyboard navigation ──────────────────────────────────────────────────────

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (editing) return; // let the input handle keys

      const { col, row } = selected;

      const move = (dc: number, dr: number) => {
        e.preventDefault();
        selectCell(col + dc, row + dr);
      };

      switch (e.key) {
        case 'ArrowLeft': move(-1, 0); break;
        case 'ArrowRight': move(1, 0); break;
        case 'ArrowUp': move(0, -1); break;
        case 'ArrowDown': move(0, 1); break;
        case 'Tab':
          e.preventDefault();
          selectCell(col + (e.shiftKey ? -1 : 1), row);
          break;
        case 'Enter':
          e.preventDefault();
          if (e.shiftKey) move(0, -1);
          else setEditing(true);
          break;
        case 'Backspace':
        case 'Delete': {
          e.preventDefault();
          const addr = cellAddr(col, row);
          onCellChange(addr, { value: '', updatedAt: Date.now(), lastUpdatedBy: currentUid });
          setEditValue('');
          break;
        }
        default:
          // Start editing on printable key
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
            setEditValue(e.key);
            setEditing(true);
          }
      }
    },
    [editing, selected, selectCell, cellAddr, onCellChange, currentUid]
  );

  // ── Inline input key handling ────────────────────────────────────────────────

  const handleInputKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        commitEdit();
        selectCell(selected.col, selected.row + 1);
        e.preventDefault();
      } else if (e.key === 'Escape') {
        cancelEdit();
      } else if (e.key === 'Tab') {
        commitEdit();
        selectCell(selected.col + (e.shiftKey ? -1 : 1), selected.row);
        e.preventDefault();
      } else if (e.key === 'ArrowUp' && !editValue.startsWith('=')) {
        commitEdit();
        selectCell(selected.col, selected.row - 1);
        e.preventDefault();
      } else if (e.key === 'ArrowDown' && !editValue.startsWith('=')) {
        commitEdit();
        selectCell(selected.col, selected.row + 1);
        e.preventDefault();
      }
    },
    [commitEdit, selectCell, selected, cancelEdit, editValue]
  );

  useEffect(() => {
    if (editing && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editing]);

  // ── Column resize ────────────────────────────────────────────────────────────

  const startColResize = useCallback(
    (e: MouseEvent, visIdx: number) => {
      e.preventDefault();
      e.stopPropagation();
      setDragResizeCol({
        index: visIdx,
        startX: e.clientX,
        startW: getColWidth(visIdx),
      });
    },
    [getColWidth]
  );

  useEffect(() => {
    if (!dragResizeCol) return;
    const onMove = (e: globalThis.MouseEvent) => {
      const delta = e.clientX - dragResizeCol.startX;
      const newW = Math.max(40, dragResizeCol.startW + delta);
      const actualCol = columnOrder[dragResizeCol.index] ?? dragResizeCol.index;
      onColumnResize(actualCol, newW);
    };
    const onUp = () => setDragResizeCol(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [dragResizeCol, columnOrder, onColumnResize]);

  // ── Row resize ───────────────────────────────────────────────────────────────

  const startRowResize = useCallback(
    (e: MouseEvent, rowIdx: number) => {
      e.preventDefault();
      e.stopPropagation();
      setDragResizeRow({ index: rowIdx, startY: e.clientY, startH: getRowHeight(rowIdx) });
    },
    [getRowHeight]
  );

  useEffect(() => {
    if (!dragResizeRow) return;
    const onMove = (e: globalThis.MouseEvent) => {
      const delta = e.clientY - dragResizeRow.startY;
      const newH = Math.max(20, dragResizeRow.startH + delta);
      onRowResize(dragResizeRow.index, newH);
    };
    const onUp = () => setDragResizeRow(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [dragResizeRow, onRowResize]);

  // ── Column drag-to-reorder ───────────────────────────────────────────────────

  const handleColDragStart = (e: React.DragEvent, visIdx: number) => {
    setDraggingCol(visIdx);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleColDragOver = (e: React.DragEvent, visIdx: number) => {
    e.preventDefault();
    setDropTargetCol(visIdx);
  };

  const handleColDrop = (e: React.DragEvent, targetVisIdx: number) => {
    e.preventDefault();
    if (draggingCol === null || draggingCol === targetVisIdx) {
      setDraggingCol(null);
      setDropTargetCol(null);
      return;
    }
    const newOrder = [...columnOrder];
    const [moved] = newOrder.splice(draggingCol, 1);
    if (moved !== undefined) newOrder.splice(targetVisIdx, 0, moved);
    onColumnReorder(newOrder);
    setDraggingCol(null);
    setDropTargetCol(null);
  };

  // ── Presence overlay ─────────────────────────────────────────────────────────

  const presenceByCellMap = useMemo(() => {
    const map: Record<string, PresenceRecord[]> = {};
    for (const p of presence) {
      if (!p.activeCell || p.uid === currentUid) continue;
      if (!map[p.activeCell]) map[p.activeCell] = [];
      map[p.activeCell]!.push(p);
    }
    return map;
  }, [presence, currentUid]);

  // ── Cumulative column offsets for scroll-to-selected ─────────────────────────

  useEffect(() => {
    // Scroll selected cell into view
    const container = containerRef.current;
    if (!container) return;

    let xOffset = ROW_HEADER_WIDTH;
    for (let c = 0; c < selected.col; c++) xOffset += getColWidth(c);

    let yOffset = DEFAULT_ROW_HEIGHT; // header row
    for (let r = 0; r < selected.row; r++) yOffset += getRowHeight(r);

    const cellW = getColWidth(selected.col);
    const cellH = getRowHeight(selected.row);

    const { scrollLeft, scrollTop, clientWidth, clientHeight } = container;
    if (xOffset < scrollLeft) container.scrollLeft = xOffset - ROW_HEADER_WIDTH;
    if (xOffset + cellW > scrollLeft + clientWidth) container.scrollLeft = xOffset + cellW - clientWidth;
    if (yOffset < scrollTop) container.scrollTop = yOffset - DEFAULT_ROW_HEIGHT;
    if (yOffset + cellH > scrollTop + clientHeight) container.scrollTop = yOffset + cellH - clientHeight;
  }, [selected, getColWidth, getRowHeight]);

  // ── Render ───────────────────────────────────────────────────────────────────

  const totalWidth =
    ROW_HEADER_WIDTH + columnOrder.reduce((s, _, i) => s + getColWidth(i), 0);

  return (
    <div
      ref={containerRef}
      className="grid-container flex-1 overflow-auto outline-none select-none bg-white"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      style={{ cursor: dragResizeCol || dragResizeRow ? 'col-resize' : undefined }}
    >
      <div style={{ width: totalWidth, position: 'relative' }}>
        {/* ── Column headers ── */}
        <div className="flex sticky top-0 z-20 bg-sheet-header border-b border-sheet-border">
          {/* Corner */}
          <div
            className="flex-shrink-0 bg-slate-100 border-r border-b border-slate-200"
            style={{ width: ROW_HEADER_WIDTH, height: DEFAULT_ROW_HEIGHT }}
          />
          {columnOrder.map((actualCol, visIdx) => (
            <div
              key={actualCol}
              className={clsx(
                'relative flex-shrink-0 flex items-center justify-center text-xs font-semibold text-slate-500 bg-slate-50 border-r border-b border-slate-200 hover:bg-slate-100 transition-colors cursor-grab',
                dropTargetCol === visIdx && 'col-drag-over'
              )}
              style={{ width: getColWidth(visIdx), height: DEFAULT_ROW_HEIGHT }}
              draggable
              onDragStart={(e) => handleColDragStart(e, visIdx)}
              onDragOver={(e) => handleColDragOver(e, visIdx)}
              onDrop={(e) => handleColDrop(e, visIdx)}
              onDragEnd={() => { setDraggingCol(null); setDropTargetCol(null); }}
            >
              {colIndexToLetter(actualCol)}
              {/* Resize handle */}
              <div
                className="resize-handle"
                onMouseDown={(e) => startColResize(e, visIdx)}
              />
            </div>
          ))}
        </div>

        {/* ── Rows ── */}
        {Array.from({ length: rowCount }, (_, rowIdx) => {
          const rowH = getRowHeight(rowIdx);
          return (
            <div key={rowIdx} className="flex" style={{ height: rowH }}>
              {/* Row header */}
              <div
                className="relative flex-shrink-0 flex items-center justify-center text-xs font-semibold text-slate-400 bg-slate-50 border-r border-b border-slate-200 sticky left-0 z-10"
                style={{ width: ROW_HEADER_WIDTH }}
              >
                {rowIdx + 1}
                {/* Row resize handle */}
                <div
                  className="absolute bottom-0 left-0 w-full h-1 cursor-row-resize hover:bg-blue-400"
                  onMouseDown={(e) => startRowResize(e, rowIdx)}
                />
              </div>

              {/* Cells */}
              {columnOrder.map((actualCol, visIdx) => {
                const addr = `${colIndexToLetter(actualCol)}${rowIdx + 1}` as CellAddress;
                const cellData = cells[addr];
                const isSelected = selected.col === visIdx && selected.row === rowIdx;
                const isEditing = isSelected && editing;
                const displayValue = cellData
                  ? (cellData.value.startsWith('=') ? (cellData.computed ?? cellData.value) : cellData.value)
                  : '';
                const fmt = cellData?.format ?? {};
                const presenceHere = presenceByCellMap[addr] ?? [];

                return (
                  <div
                    key={actualCol}
                    className={clsx(
                      'relative flex-shrink-0 border-r border-b border-slate-200 overflow-hidden',
                      isSelected && !isEditing && 'cell-selected bg-blue-50',
                      !isSelected && 'hover:bg-slate-50'
                    )}
                    style={{
                      width: getColWidth(visIdx),
                      height: rowH,
                      backgroundColor: fmt.backgroundColor ?? undefined,
                    }}
                    onClick={() => selectCell(visIdx, rowIdx)}
                    onDoubleClick={() => {
                      selectCell(visIdx, rowIdx, true);
                      setEditValue(cellData?.value ?? '');
                    }}
                  >
                    {isEditing ? (
                      <input
                        ref={editInputRef}
                        type="text"
                        className="cell-input"
                        value={editValue}
                        onChange={(e) => {
                          setEditValue(e.target.value);
                          onSelectionChange(addr, e.target.value, fmt);
                        }}
                        onKeyDown={handleInputKeyDown}
                        onBlur={() => commitEdit()}
                        style={{
                          fontWeight: fmt.bold ? 'bold' : 'normal',
                          fontStyle: fmt.italic ? 'italic' : 'normal',
                          color: fmt.color ?? '#0f172a',
                          textAlign: fmt.align ?? 'left',
                          fontSize: fmt.fontSize ?? 13,
                        }}
                        spellCheck={false}
                      />
                    ) : (
                      <div
                        className="px-1 h-full flex items-center overflow-hidden text-ellipsis whitespace-nowrap text-[13px]"
                        style={{
                          fontWeight: fmt.bold ? 'bold' : 'normal',
                          fontStyle: fmt.italic ? 'italic' : 'normal',
                          color: fmt.color ?? '#0f172a',
                          justifyContent:
                            fmt.align === 'center' ? 'center' : fmt.align === 'right' ? 'flex-end' : 'flex-start',
                          fontSize: fmt.fontSize ?? 13,
                        }}
                      >
                        {displayValue}
                      </div>
                    )}

                    {/* Presence indicators */}
                    {presenceHere.map((p) => (
                      <div
                        key={p.uid}
                        className="presence-cursor"
                        style={{ backgroundColor: p.color, color: 'white' }}
                        title={p.displayName}
                      >
                        {p.displayName.split(' ')[0]}
                      </div>
                    ))}

                    {/* Presence border */}
                    {presenceHere.length > 0 && (
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{ outline: `2px solid ${presenceHere[0]!.color}`, outlineOffset: '-2px' }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/firebase/AuthContext';
import {
  getDocumentSummaries,
  createDocument,
  deleteDocument,
} from '@/lib/firebase/db';
import type { DocumentSummary } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import {
  FileSpreadsheet,
  Plus,
  Trash2,
  LogOut,
  Clock,
  User,
  Loader2,
} from 'lucide-react';

export default function DashboardPage() {
  const { user, profile, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [creating, setCreating] = useState(false);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/auth');
    }
  }, [user, authLoading, router]);

  const loadDocs = useCallback(async () => {
    try {
      const summaries = await getDocumentSummaries();
      setDocs(summaries);
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadDocs();
  }, [user, loadDocs]);

  const handleCreate = async () => {
    if (!user || !profile) return;
    setCreating(true);
    try {
      const id = await createDocument(user.uid, profile.displayName);
      router.push(`/doc/${id}`);
    } catch {
      setCreating(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, docId: string) => {
    e.stopPropagation();
    if (!confirm('Delete this document? This cannot be undone.')) return;
    await deleteDocument(docId);
    setDocs((prev) => prev.filter((d) => d.id !== docId));
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-green-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-green-600 rounded-lg flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold text-slate-900">CollabSheets</span>
          </div>
          <div className="flex items-center gap-3">
            {profile && (
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: profile.color }}
                >
                  {profile.displayName.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm text-slate-600 hidden sm:block">{profile.displayName}</span>
              </div>
            )}
            <button
              onClick={logout}
              className="flex items-center gap-1.5 text-slate-500 hover:text-slate-700 text-sm py-1.5 px-2 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:block">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900">Your spreadsheets</h2>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-medium px-4 py-2 rounded-xl transition-colors disabled:opacity-60"
          >
            {creating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            New spreadsheet
          </button>
        </div>

        {loadingDocs ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
          </div>
        ) : docs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-16 text-center">
            <FileSpreadsheet className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500 text-sm mb-4">No spreadsheets yet</p>
            <button
              onClick={handleCreate}
              className="text-green-600 hover:text-green-700 text-sm font-medium"
            >
              Create your first one →
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {docs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => router.push(`/doc/${doc.id}`)}
                className="bg-white rounded-xl border border-slate-200 hover:border-green-400 hover:shadow-md transition-all duration-150 cursor-pointer group overflow-hidden"
              >
                {/* Preview area */}
                <div className="h-28 bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center border-b border-slate-100">
                  <FileSpreadsheet className="w-10 h-10 text-green-400" />
                </div>
                {/* Info */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-medium text-slate-900 text-sm truncate">{doc.title}</h3>
                      <div className="flex items-center gap-1 mt-1 text-xs text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>
                          {formatDistanceToNow(doc.updatedAt, { addSuffix: true })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 mt-0.5 text-xs text-slate-400">
                        <User className="w-3 h-3" />
                        <span className="truncate">{doc.ownerName}</span>
                      </div>
                    </div>
                    <button
                      onClick={(e) => handleDelete(e, doc.id)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

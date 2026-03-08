'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/firebase/AuthContext';
import { FileSpreadsheet } from 'lucide-react';

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (user) {
        router.replace('/dashboard');
      } else {
        router.replace('/auth');
      }
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-4 text-slate-400">
        <div className="w-12 h-12 bg-green-600 rounded-2xl flex items-center justify-center animate-pulse">
          <FileSpreadsheet className="w-6 h-6 text-white" />
        </div>
        <p className="text-sm">Loading…</p>
      </div>
    </div>
  );
}

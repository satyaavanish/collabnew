'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/firebase/AuthContext';
import { FileSpreadsheet, Chrome, User } from 'lucide-react';

export default function AuthPage() {
  const { signInGoogle, signInAnon } = useAuth();
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'choose' | 'anon'>('choose');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setLoading(true);
    try {
      await signInGoogle();
    } catch {
      setError('Google sign-in failed. Please try again.');
      setLoading(false);
    }
  };

  const handleAnon = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await signInAnon(name.trim());
    } catch {
      setError('Sign in failed. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-md p-8">
        {/* Logo */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-green-600 rounded-xl flex items-center justify-center">
            <FileSpreadsheet className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">CollabSheets</h1>
            <p className="text-xs text-slate-500">Real-time collaborative spreadsheets</p>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-slate-900 mb-2">Get started</h2>
        <p className="text-slate-500 text-sm mb-8">
          Sign in to create and collaborate on spreadsheets.
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {mode === 'choose' && (
          <div className="space-y-3">
            <button
              onClick={handleGoogle}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-slate-700 font-medium py-3 px-4 rounded-xl transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Chrome className="w-5 h-5" />
              Continue with Google
            </button>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-2 bg-white text-slate-500">or</span>
              </div>
            </div>

            <button
              onClick={() => setMode('anon')}
              className="w-full flex items-center justify-center gap-3 bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-xl transition-all duration-150"
            >
              <User className="w-5 h-5" />
              Continue with a display name
            </button>
          </div>
        )}

        {mode === 'anon' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Your display name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAnon()}
                placeholder="e.g. Alex Johnson"
                maxLength={30}
                autoFocus
                className="w-full border-2 border-slate-200 focus:border-green-500 rounded-xl px-4 py-3 text-slate-900 placeholder-slate-400 outline-none transition-colors"
              />
            </div>
            <button
              onClick={handleAnon}
              disabled={loading || !name.trim()}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-slate-300 text-white font-medium py-3 rounded-xl transition-all duration-150"
            >
              {loading ? 'Signing in…' : 'Enter CollabSheets'}
            </button>
            <button
              onClick={() => setMode('choose')}
              className="w-full text-slate-500 hover:text-slate-700 text-sm py-2"
            >
              ← Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

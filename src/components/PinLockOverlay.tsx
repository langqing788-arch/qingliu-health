import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { hashPin } from '../db/storage';

interface PinLockOverlayProps {
  expectedHash: string;
  onUnlock: () => void;
}

export const PinLockOverlay: React.FC<PinLockOverlayProps> = ({ expectedHash, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digest = await hashPin(pin);
    if (digest === expectedHash) {
      setError('');
      onUnlock();
    } else {
      setError('PIN 码不正确，请重试');
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6 text-slate-100">
      <div className="w-full max-w-sm rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-900/60 text-teal-300">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-center text-lg font-semibold">本地隐私锁已启用</h1>
        <p className="mt-1 text-center text-xs text-slate-400">
          请输入 4–8 位本地 PIN 码以查看您的健康记录
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="输入 PIN 码"
            aria-label="输入本地隐私 PIN 码"
            className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-center text-lg tracking-widest text-white"
          />
          {error && (
            <p role="alert" className="text-center text-xs text-rose-400">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 py-3 text-sm font-semibold text-white hover:bg-teal-500"
          >
            <ShieldCheck className="h-4 w-4" />
            解锁进入
          </button>
        </form>
      </div>
    </div>
  );
};

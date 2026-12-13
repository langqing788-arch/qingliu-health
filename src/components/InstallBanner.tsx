import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'qingliu-install-banner-dismissed';

export const InstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const standalone =
      Capacitor.isNativePlatform() ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) && !('MSStream' in window);
    const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    setIsIosSafari(ios && safari);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsStandalone(true);
    }
  };

  return (
    <div className="glass-card mb-4 flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs text-teal-950 dark:text-teal-100">
      <div className="flex items-center gap-2.5">
        {deferredPrompt ? (
          <Download className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" />
        ) : (
          <Share className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" />
        )}
        <div>
          <p className="font-semibold">添加到手机主屏，像原生 App 一样离线秒开</p>
          {isIosSafari && !deferredPrompt && (
            <p className="mt-0.5 text-[11px] opacity-85">
              点击 Safari 底部「分享」图标 → 选择「添加到主屏幕」
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600"
          >
            安装
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="关闭安装提示"
          className="rounded-lg p-1 text-teal-700/70 hover:bg-teal-100 dark:text-teal-300/70 dark:hover:bg-teal-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

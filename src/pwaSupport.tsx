import React, { useEffect, useState, useCallback } from 'react';
import { MonitorDown, WifiOff, Share, PlusSquare, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const INITIAL_WINDOW_SIZED_KEY = 'solid-japan-garden-studio:pwa-initial-sized-v1';

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    nav.standalone === true
  );
}

function applyInitialStandaloneWindowSize(force = false): void {
  if (typeof window === 'undefined' || !checkIsStandalone()) return;

  const isFinePointer = window.matchMedia('(pointer: fine)').matches;
  const screenObj = window.screen as Screen & { availLeft?: number; availTop?: number };
  const availW = screenObj.availWidth || window.innerWidth;
  const availH = screenObj.availHeight || window.innerHeight;
  if (!isFinePointer || availW < 1024) return;

  if (!force) {
    try {
      if (window.localStorage.getItem(INITIAL_WINDOW_SIZED_KEY) === '1') return;
    } catch {
      // ignore
    }
  }

  const targetW = Math.min(availW, Math.min(1760, Math.max(1280, Math.round(availW * 0.92))));
  const targetH = Math.min(availH, Math.min(1000, Math.max(740, Math.round(availH * 0.92))));

  const availLeft = screenObj.availLeft ?? 0;
  const availTop = screenObj.availTop ?? 0;
  const left = Math.max(availLeft, Math.round(availLeft + (availW - targetW) / 2));
  const top = Math.max(availTop, Math.round(availTop + (availH - targetH) / 2));

  const performResize = () => {
    if (!checkIsStandalone()) return;
    // Preserve if user already maximized or made window larger than target
    if (!force && window.outerWidth >= targetW - 40 && window.outerHeight >= targetH - 40) return;
    try {
      window.moveTo(left, top);
      window.resizeTo(targetW, targetH);
      window.moveTo(left, top);
    } catch {
      // Ignore if blocked by browser policy
    }
  };

  // Run immediately and retry briefly to avoid Chromium cold-start/reparent bounds race
  performResize();
  window.setTimeout(performResize, 150);
  window.setTimeout(() => {
    performResize();
    try {
      window.localStorage.setItem(INITIAL_WINDOW_SIZED_KEY, '1');
    } catch {
      // ignore
    }
  }, 450);
}

function checkIsIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function usePwaStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isStandalone, setIsStandalone] = useState<boolean>(() => checkIsStandalone());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosGuideOpen, setIosGuideOpen] = useState<boolean>(false);
  const [isIos] = useState<boolean>(() => checkIsIosDevice());

  useEffect(() => {
    applyInitialStandaloneWindowSize();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setIosGuideOpen(false);
      try {
        window.localStorage.removeItem(INITIAL_WINDOW_SIZED_KEY);
      } catch {
        // ignore
      }
      // Force optimal initial dimensions on every fresh install event
      window.setTimeout(() => applyInitialStandaloneWindowSize(true), 120);
    };

    const standaloneMq = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      const standalone = checkIsStandalone();
      setIsStandalone(standalone);
      if (standalone) {
        window.setTimeout(() => applyInitialStandaloneWindowSize(true), 120);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    if (typeof standaloneMq.addEventListener === 'function') {
      standaloneMq.addEventListener('change', handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (typeof standaloneMq.removeEventListener === 'function') {
        standaloneMq.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, []);

  useEffect(() => {
    if (!iosGuideOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIosGuideOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [iosGuideOpen]);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'ios-guide' | 'unavailable'> => {
    if (isStandalone) return 'unavailable';
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return outcome;
    }
    if (isIos) {
      setIosGuideOpen(true);
      return 'ios-guide';
    }
    return 'unavailable';
  }, [deferredPrompt, isIos, isStandalone]);

  const canInstall = !isStandalone && (deferredPrompt !== null || isIos);

  return {
    isOnline,
    isStandalone,
    isIos,
    canInstall,
    hasNativePrompt: deferredPrompt !== null,
    iosGuideOpen,
    setIosGuideOpen,
    triggerInstall,
  };
}

export function PwaInstallButton({
  canInstall,
  onClick,
  className,
}: {
  canInstall: boolean;
  onClick: () => void;
  className: string;
}) {
  if (!canInstall) return null;
  return (
    <button
      onClick={onClick}
      className={className}
      title="この端末にPWAアプリとしてインストール"
    >
      <MonitorDown size={12} className="text-[#d97706]" /> インストール
    </button>
  );
}

export function PwaOfflineBadge({ isOnline }: { isOnline: boolean }) {
  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-3 z-40 pointer-events-none bg-[#131418]/95 border border-[#3a3f4a] rounded-[2px] px-2.5 py-1 shadow-xl flex items-center gap-2"
    >
      <WifiOff size={12} className="text-[#d97706] shrink-0" />
      <span className="text-[10px] font-mono font-medium tracking-[0.08em] text-[#cfd4dc] whitespace-nowrap">
        OFFLINE // ローカル稼働中
      </span>
    </div>
  );
}

export function PwaIosInstallModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-[400px] max-w-[94vw] bg-[#131418] border border-[#3a3f4a] rounded-[2px] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 h-10 bg-[#181a1f] border-b border-[#282b33] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.1em] text-[#e6e8ec]">
            <Smartphone size={14} className="text-[#d97706]" />
            <span>INSTALL // ホーム画面に追加</span>
          </div>
          <button
            onClick={onClose}
            className="text-[#8b929e] hover:text-[#e6e8ec] cursor-pointer"
            title="閉じる (Esc)"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-[12px] leading-relaxed text-[#cfd4dc]">
            iOS / iPadOS では Safari の共有メニューからホーム画面へ追加することで、オフライン対応の専用アプリとして起動できます。
          </p>

          <div className="space-y-2 bg-[#0e0f12] border border-[#242730] rounded-[2px] p-3 text-[11px] text-[#cfd4dc]">
            <div className="flex items-start gap-2.5">
              <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#1d2026] border border-[#353a44] text-[#d97706] rounded-[2px] shrink-0">
                01
              </span>
              <div className="flex items-center gap-1.5 leading-snug pt-0.5">
                <span>Safari のツールバーにある</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#1b1d22] border border-[#2e323b] rounded-[2px] text-[#e6e8ec]">
                  <Share size={11} className="text-[#d97706]" /> 共有
                </span>
                <span>をタップします。</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#1d2026] border border-[#353a44] text-[#d97706] rounded-[2px] shrink-0">
                02
              </span>
              <div className="flex items-center gap-1.5 leading-snug pt-0.5">
                <span>メニューから</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#1b1d22] border border-[#2e323b] rounded-[2px] text-[#e6e8ec]">
                  <PlusSquare size={11} className="text-[#d97706]" /> ホーム画面に追加
                </span>
                <span>を選択します。</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#1d2026] border border-[#353a44] text-[#d97706] rounded-[2px] shrink-0">
                03
              </span>
              <div className="leading-snug pt-0.5">
                <span>右上の「追加」をタップするとホーム画面から全画面で起動できます。</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 bg-[#101215] border-t border-[#20232a] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-3 h-7 text-[11px] font-semibold rounded-[2px] border border-[#7c4a12] bg-[#d97706] hover:bg-[#b45309] text-[#111215] cursor-pointer"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback } from 'react';

export type PWAPlatform = 'ios' | 'android' | 'desktop';
export type PWABrowser =
  | 'safari'
  | 'chrome'
  | 'edge'
  | 'samsung'
  | 'firefox'
  | 'in-app'
  | 'other';
export type PWAInstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

const INSTALL_BANNER_DISMISS_KEY = 'prumo_pwa_install_banner_dismissed_until';
const BANNER_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias

// Estado global de módulo para preservar `beforeinstallprompt` entre montagens de componentes
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let sharedIsInstalled = false;
let isWindowListenersBound = false;
const stateListeners = new Set<() => void>();

function notifyListeners(): void {
  stateListeners.forEach((listener) => listener());
}

function checkIsInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const isStandaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const nav = window.navigator as NavigatorWithStandalone;
  return isStandaloneMedia || Boolean(nav.standalone);
}

function ensureGlobalPWAListeners(): void {
  if (typeof window === 'undefined' || isWindowListenersBound) return;
  isWindowListenersBound = true;
  sharedIsInstalled = checkIsInstalled();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    sharedIsInstalled = true;
    sharedDeferredPrompt = null;
    notifyListeners();
  });
}

function detectEnvironment(): {
  platform: PWAPlatform;
  browser: PWABrowser;
  isInAppBrowser: boolean;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { platform: 'desktop', browser: 'other', isInAppBrowser: false };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();

  const isIOS =
    /iphone|ipad|ipod/.test(uaLower) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(uaLower);
  const platform: PWAPlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';

  // Detecta WebViews internos comuns em escolas (WhatsApp, Instagram, Facebook, Line, Android WebView)
  const isInAppBrowser =
    /whatsapp|instagram|fban|fbav|fb_iab|\bline\b|; wv\)/i.test(ua) ||
    (isIOS && !/safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua));

  if (isInAppBrowser) {
    return { platform, browser: 'in-app', isInAppBrowser: true };
  }

  let browser: PWABrowser = 'other';
  if (/samsungbrowser/i.test(ua)) {
    browser = 'samsung';
  } else if (/edg|edga|edgios/i.test(ua)) {
    browser = 'edge';
  } else if (/firefox|fxios/i.test(ua)) {
    browser = 'firefox';
  } else if (/crios|chrome/i.test(ua)) {
    browser = 'chrome';
  } else if (/safari/i.test(ua)) {
    browser = 'safari';
  }

  return { platform, browser, isInAppBrowser: false };
}

function readInstallBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(INSTALL_BANNER_DISMISS_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until) || Date.now() > until) {
      window.localStorage.removeItem(INSTALL_BANNER_DISMISS_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Hook customizado para detecção inteligente de ambiente (iOS, Android, Desktop, WebViews internos),
 * captura do evento `beforeinstallprompt` e controle de dispensa temporária (7 dias) do banner de instalação.
 */
export function usePWAInstall() {
  ensureGlobalPWAListeners();

  const [, setVersion] = useState(0);
  const [env] = useState(detectEnvironment);
  const [isInstallBannerDismissed, setIsInstallBannerDismissed] = useState<boolean>(
    readInstallBannerDismissed
  );

  useEffect(() => {
    const sync = () => {
      setIsInstallBannerDismissed(readInstallBannerDismissed());
      setVersion((v) => v + 1);
    };
    stateListeners.add(sync);
    return () => {
      stateListeners.delete(sync);
    };
  }, []);

  const installApp = useCallback(async (): Promise<PWAInstallOutcome> => {
    if (!sharedDeferredPrompt) {
      return 'unavailable';
    }

    const promptEvent = sharedDeferredPrompt;
    try {
      await promptEvent.prompt();
      const choiceResult = await promptEvent.userChoice;
      sharedDeferredPrompt = null;
      if (choiceResult.outcome === 'accepted') {
        sharedIsInstalled = true;
      }
      notifyListeners();
      return choiceResult.outcome;
    } catch {
      sharedDeferredPrompt = null;
      notifyListeners();
      return 'unavailable';
    }
  }, []);

  const dismissInstallBanner = useCallback(() => {
    try {
      window.localStorage.setItem(
        INSTALL_BANNER_DISMISS_KEY,
        String(Date.now() + BANNER_DISMISS_COOLDOWN_MS)
      );
    } catch {
      // Ignora falhas de localStorage
    }
    setIsInstallBannerDismissed(true);
    notifyListeners();
  }, []);

  const isInstalled = sharedIsInstalled || checkIsInstalled();
  const hasNativePrompt = Boolean(sharedDeferredPrompt);
  const isIOS = env.platform === 'ios';

  return {
    isInstalled,
    platform: env.platform,
    browser: env.browser,
    isInAppBrowser: env.isInAppBrowser,
    isIOS,
    hasNativePrompt,
    canInstall: !isInstalled,
    installApp,
    isInstallBannerDismissed,
    dismissInstallBanner,
  };
}

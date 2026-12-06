import React, { useState, useEffect, useCallback } from 'react';
import { translations } from './locales/translations';
import { OnboardingScreen } from './components/onboarding/OnboardingScreen';
import { UnlockScreen } from './components/unlock/UnlockScreen';
import { VaultDashboard } from './components/vault/VaultDashboard';

export default function App() {
  const [lang, setLang] = useState<'ar' | 'en'>(() => {
    const saved = localStorage.getItem('mysafe_lang');
    return saved === 'en' ? 'en' : 'ar';
  });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('mysafe_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [isInitialized, setIsInitialized] = useState<boolean | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [vaultData, setVaultData] = useState<any>(null);

  const t = translations[lang];

  // Update HTML dir and lang attributes on change
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('mysafe_lang', lang);
  }, [lang]);

  // Apply theme attribute cleanly on root
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('mysafe_theme', theme);
  }, [theme]);

  const applyVaultSettings = (data: any) => {
    if (data?.settings?.language) {
      setLang(data.settings.language);
    }
    if (data?.settings?.theme === 'light' || data?.settings?.theme === 'dark') {
      setTheme(data.settings.theme);
    }
  };

  // Initial status check
  const checkVaultStatus = useCallback(async () => {
    try {
      if (window.mySafe) {
        const status = await window.mySafe.checkStatus();
        setIsInitialized(status.initialized);
        setIsUnlocked(status.unlocked);

        if (status.unlocked) {
          const data = await window.mySafe.getData();
          setVaultData(data);
          applyVaultSettings(data);
        }
      } else {
        setIsInitialized(false);
      }
    } catch (err) {
      console.error('Failed to query vault status:', err);
      setIsInitialized(false);
    }
  }, []);

  const handleRefreshData = useCallback(async () => {
    if (window.mySafe) {
      try {
        const data = await window.mySafe.getData();
        setVaultData(data);
      } catch {}
    }
  }, []);

  useEffect(() => {
    checkVaultStatus();

    const cleanups: Array<() => void> = [];
    if (window.mySafe?.onAutoLocked) {
      cleanups.push(
        window.mySafe.onAutoLocked(() => {
          setIsUnlocked(false);
          setVaultData(null);
        })
      );
    }
    if (window.mySafe?.onDataUpdated) {
      cleanups.push(window.mySafe.onDataUpdated(handleRefreshData));
    }

    const onFocus = () => {
      checkVaultStatus();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cleanups.forEach((fn) => fn());
      window.removeEventListener('focus', onFocus);
    };
  }, [checkVaultStatus, handleRefreshData]);

  // In-app inactivity timer
  useEffect(() => {
    if (!isUnlocked) return;

    const autoLockMinutes = vaultData?.settings?.autoLockMinutes ?? 5;
    if (autoLockMinutes <= 0) return;

    const timeoutMs = autoLockMinutes * 60 * 1000;
    let timer: any = null;

    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(async () => {
        console.log(`[AutoLock] Locking vault after ${autoLockMinutes} minutes of inactivity.`);
        await handleLock();
      }, timeoutMs);
    };

    const handleUserActivity = () => {
      resetTimer();
      window.mySafe?.notifyActivity?.();
    };

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((ev) => window.addEventListener(ev, handleUserActivity, { passive: true }));
    resetTimer();

    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, handleUserActivity));
    };
  }, [isUnlocked, vaultData?.settings?.autoLockMinutes]);

  const handleToggleLang = async () => {
    const next = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    if (isUnlocked && window.mySafe && vaultData?.settings) {
      const updatedSettings = { ...vaultData.settings, language: next };
      await window.mySafe.saveSettings(updatedSettings);
      await handleRefreshData();
    }
  };

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (isUnlocked && window.mySafe && vaultData?.settings) {
      const updatedSettings = { ...vaultData.settings, theme: next };
      await window.mySafe.saveSettings(updatedSettings);
      await handleRefreshData();
    }
  };

  const handleLock = async () => {
    if (window.mySafe) {
      await window.mySafe.lock();
    }
    setIsUnlocked(false);
    setVaultData(null);
  };

  // Loading splash
  if (isInitialized === null) {
    return (
      <div className="h-screen w-screen bg-[#070A0F] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-emerald-500/30 border-t-emerald-400 rounded-full animate-spin" />
          <span className="text-xs text-gray-500 font-mono">Loading My Safe...</span>
        </div>
      </div>
    );
  }

  // Not initialized -> Onboarding
  if (!isInitialized) {
    return (
      <OnboardingScreen
        t={t}
        lang={lang}
        onVaultCreated={(data) => {
          setIsInitialized(true);
          setIsUnlocked(true);
          setVaultData(data);
          applyVaultSettings(data);
        }}
      />
    );
  }

  // Locked -> Unlock Screen
  if (!isUnlocked) {
    return (
      <UnlockScreen
        t={t}
        lang={lang}
        onUnlocked={(data) => {
          setIsUnlocked(true);
          setVaultData(data);
          applyVaultSettings(data);
        }}
      />
    );
  }

  // Unlocked -> Dashboard
  return (
    <VaultDashboard
      t={t}
      lang={lang}
      onToggleLang={handleToggleLang}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      vaultData={vaultData}
      onLock={handleLock}
      onRefreshData={handleRefreshData}
    />
  );
}

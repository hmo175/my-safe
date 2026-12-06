import React, { useState, useEffect } from 'react';
import {
  X,
  Fingerprint,
  FileSpreadsheet,
  Download,
  Upload,
  Shield,
  KeyRound,
  Languages,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  ExternalLink,
  Timer,
  Sun,
  Moon,
  Power,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { Translations } from '../../locales/translations';

interface SettingsModalProps {
  t: Translations;
  lang: 'ar' | 'en';
  onToggleLang: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  isOpen: boolean;
  onClose: () => void;
  onRefreshData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  t,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  isOpen,
  onClose,
  onRefreshData,
}) => {
  const isAr = lang === 'ar';

  const [helloAvailable, setHelloAvailable] = useState(false);
  const [helloEnabled, setHelloEnabled] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Backup Export / Restore state
  const [backupMode, setBackupMode] = useState<'none' | 'export' | 'restore'>('none');
  const [backupPassword, setBackupPassword] = useState('');
  const [includeFilesInBackup, setIncludeFilesInBackup] = useState(true);
  const [replaceOnRestore, setReplaceOnRestore] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);

  // Auto-Lock & Behavior state
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(5);
  const [lockOnCloseToTray, setLockOnCloseToTray] = useState<boolean>(true);
  const [lockOnMinimize, setLockOnMinimize] = useState<boolean>(true);
  const [confirmAutofill, setConfirmAutofill] = useState<boolean>(true);
  const [autoStart, setAutoStart] = useState<boolean>(false);

  // Change Password state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Update Checker state
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<{
    currentVersion: string;
    latestVersion?: string;
    hasUpdate: boolean;
    releaseUrl?: string;
    error?: string;
  } | null>(null);

  const showToast = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage(null), 4000);
  };

  useEffect(() => {
    if (isOpen && window.mySafe) {
      window.mySafe.isBiometricsAvailable().then(setHelloAvailable);
      window.mySafe.isBiometricsEnabled().then(setHelloEnabled);
      window.mySafe.getAutoStart?.().then(setAutoStart);
      window.mySafe.getData().then((data) => {
        if (data?.settings) {
          setAutoLockMinutes(data.settings.autoLockMinutes ?? 5);
          setLockOnCloseToTray(data.settings.lockOnCloseToTray ?? true);
          setLockOnMinimize(data.settings.lockOnMinimize ?? true);
          setConfirmAutofill(data.settings.confirmAutofillInDesktop ?? true);
        }
      });
    }
  }, [isOpen]);

  const saveSettingPatch = async (patch: Record<string, any>, toastMsg: string) => {
    if (!window.mySafe) return;
    const data = await window.mySafe.getData();
    const newSettings = { ...(data?.settings || {}), ...patch };
    await window.mySafe.saveSettings(newSettings);
    onRefreshData();
    showToast(toastMsg);
  };

  const handleUpdateAutoLockMinutes = async (mins: number) => {
    setAutoLockMinutes(mins);
    await saveSettingPatch(
      { autoLockMinutes: mins },
      isAr
        ? `تم حفظ القفل التلقائي بعد ${mins === 0 ? 'تعطيل القفل' : mins + ' دقيقة'}`
        : `Auto-lock set to ${mins === 0 ? 'Never' : mins + ' min'}`
    );
  };

  const handleToggleCloseToTray = async () => {
    const nextVal = !lockOnCloseToTray;
    setLockOnCloseToTray(nextVal);
    await saveSettingPatch(
      { lockOnCloseToTray: nextVal },
      isAr
        ? nextVal
          ? 'تم تفعيل القفل عند الإخفاء في الخلفية'
          : 'تم تعطيل القفل عند الإخفاء في الخلفية'
        : nextVal
          ? 'Lock when closed to tray enabled'
          : 'Lock when closed to tray disabled'
    );
  };

  const handleToggleMinimize = async () => {
    const nextVal = !lockOnMinimize;
    setLockOnMinimize(nextVal);
    await saveSettingPatch(
      { lockOnMinimize: nextVal },
      isAr
        ? nextVal
          ? 'تم تفعيل القفل عند تصغير النافذة'
          : 'تم تعطيل القفل عند تصغير النافذة'
        : nextVal
          ? 'Lock on minimize enabled'
          : 'Lock on minimize disabled'
    );
  };

  const handleToggleConfirmAutofill = async () => {
    const nextVal = !confirmAutofill;
    setConfirmAutofill(nextVal);
    await saveSettingPatch(
      { confirmAutofillInDesktop: nextVal },
      isAr
        ? nextVal
          ? 'تم تفعيل نافذة تأكيد التعبئة في التطبيق'
          : 'تم تفعيل التعبئة المباشرة بدون نافذة تأكيد متكررة'
        : nextVal
          ? 'Desktop confirmation prompt for autofill enabled'
          : 'Direct browser autofill enabled'
    );
  };

  const handleToggleAutoStart = async () => {
    if (!window.mySafe?.setAutoStart) return;
    const nextVal = !autoStart;
    const ok = await window.mySafe.setAutoStart(nextVal);
    if (ok) {
      setAutoStart(nextVal);
      showToast(
        isAr
          ? nextVal
            ? 'تم تفعيل التشغيل التلقائي بالخلفية مع بدء ويندوز'
            : 'تم تعطيل التشغيل التلقائي مع بدء ويندوز'
          : nextVal
            ? 'Start minimized with Windows enabled'
            : 'Start with Windows disabled'
      );
    }
  };

  const handleToggleHello = async () => {
    if (!window.mySafe) return;
    if (helloEnabled) {
      await window.mySafe.disableBiometrics();
      setHelloEnabled(false);
      showToast(isAr ? 'تم تعطيل البصمة السريعة.' : 'Biometric unlock disabled.');
    } else {
      const success = await window.mySafe.enableBiometrics();
      if (success) {
        setHelloEnabled(true);
        showToast(isAr ? 'تم تفعيل فتح القفل بالبصمة بنجاح!' : 'Biometric unlock enabled!');
      }
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError(t.passwordTooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t.passwordMismatch);
      return;
    }

    setPasswordLoading(true);
    try {
      if (window.mySafe) {
        const success = await window.mySafe.changeMasterPassword(oldPassword, newPassword);
        if (success) {
          showToast(isAr ? 'تم تغيير كلمة المرور الرئيسية بنجاح!' : 'Master password updated!');
          setIsChangingPassword(false);
          setOldPassword('');
          setNewPassword('');
          setConfirmPassword('');
        } else {
          setPasswordError(isAr ? 'كلمة المرور الحالية غير صحيحة.' : 'Current password is incorrect.');
        }
      }
    } catch (err: any) {
      setPasswordError(err?.message || (isAr ? 'فشل في تغيير كلمة المرور.' : 'Failed to change password.'));
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleImportCsv = async () => {
    setImportStatus(null);
    if (window.mySafe) {
      const res = await window.mySafe.importCsv();
      if (res && res.count > 0) {
        setImportStatus(
          isAr ? `تم استيراد ${res.count} حساب بنجاح إلى قسم "شخصي"!` : `Imported ${res.count} accounts successfully!`
        );
        onRefreshData();
      } else {
        setImportStatus(isAr ? 'لم يتم استيراد أي حسابات أو تم إلغاء العملية.' : 'No accounts imported or canceled.');
      }
      setTimeout(() => setImportStatus(null), 5000);
    }
  };

  const handleBackupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupPassword || backupPassword.length < 6) {
      alert(isAr ? 'يجب أن تتكون كلمة مرور النسخة من 6 أحرف على الأقل.' : 'Backup password must be at least 6 characters.');
      return;
    }
    if (!window.mySafe) return;

    setBackupLoading(true);
    try {
      if (backupMode === 'export') {
        const success = await window.mySafe.exportEncryptedBackup(backupPassword, includeFilesInBackup);
        if (success) {
          showToast(isAr ? 'تم حفظ النسخة الاحتياطية الآمنة بنجاح!' : 'Encrypted backup saved successfully!');
          setBackupMode('none');
          setBackupPassword('');
        }
      } else if (backupMode === 'restore') {
        const res = await window.mySafe.restoreEncryptedBackup(backupPassword, replaceOnRestore);
        if (res?.success) {
          onRefreshData();
          showToast(
            isAr
              ? `تمت الاستعادة: ${res.addedItems || 0} عنصر و ${res.restoredFiles || 0} ملف مرفق!`
              : `Restored ${res.addedItems || 0} items and ${res.restoredFiles || 0} files!`
          );
          setBackupMode('none');
          setBackupPassword('');
        } else if (!res?.canceled) {
          alert(res?.error || (isAr ? 'فشلت الاستعادة.' : 'Restore failed.'));
        }
      }
    } finally {
      setBackupLoading(false);
    }
  };

  const handleCheckUpdates = async () => {
    if (!window.mySafe?.checkForUpdates) return;
    setCheckingUpdate(true);
    try {
      const res = await window.mySafe.checkForUpdates();
      setUpdateInfo(res);
    } finally {
      setCheckingUpdate(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#111723] border border-gray-800 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-800 bg-[#0C101A]">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-white text-sm">{t.settings}</h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {message && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {/* 1. Language & Appearance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-[#090D14] border border-gray-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                  <Languages className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <h4 className="font-bold text-white text-xs truncate">{isAr ? 'اللغة' : 'Language'}</h4>
                  <p className="text-[10px] text-gray-400 truncate">{isAr ? 'العربية (RTL)' : 'English (LTR)'}</p>
                </div>
              </div>
              <button
                onClick={onToggleLang}
                className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-[11px] font-semibold border border-gray-700 transition-colors shrink-0"
              >
                {isAr ? 'English' : 'العربية'}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#090D14] border border-gray-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                  {theme === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </div>
                <div className="truncate">
                  <h4 className="font-bold text-white text-xs truncate">{isAr ? 'المظهر' : 'Appearance'}</h4>
                  <p className="text-[10px] text-gray-400 truncate">{theme === 'light' ? t.lightMode : t.darkMode}</p>
                </div>
              </div>
              <button
                onClick={onToggleTheme}
                className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-[11px] font-semibold border border-gray-700 transition-colors shrink-0"
              >
                {theme === 'light' ? t.darkMode : t.lightMode}
              </button>
            </div>
          </div>

          {/* 2. Windows Hello Biometrics */}
          <div className="p-4 rounded-xl bg-[#090D14] border border-gray-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-white text-xs">
                  {isAr ? 'فك القفل ببصمة الإصبع أو الوجه' : 'Fingerprint & Face Unlock'}
                </h4>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {helloAvailable
                    ? isAr
                      ? 'متاح ومفعل لفك القفل السريع'
                      : 'Available for instant unlock'
                    : isAr
                      ? 'غير متوفر في هذا الجهاز'
                      : 'Not available on this PC'}
                </p>
              </div>
            </div>

            <button
              onClick={handleToggleHello}
              disabled={!helloAvailable}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                helloEnabled
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-gray-800 text-gray-300 hover:text-white'
              }`}
            >
              {helloEnabled ? (isAr ? 'مفعّل ✓' : 'Enabled ✓') : isAr ? 'تفعيل' : 'Enable'}
            </button>
          </div>

          {/* 3. Auto-Lock, Startup & Browser Confirmation */}
          <div className="p-4 rounded-xl bg-[#090D14] border border-gray-800 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-white text-xs">
                  {isAr ? 'القفل التلقائي والتشغيل بالخلفية' : 'Auto-Lock, Startup & Browser Behavior'}
                </h4>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {isAr
                    ? 'التحكم بقفل الخزنة والتشغيل مع ويندوز وطلبات المتصفح'
                    : 'Manage vault auto-lock, Windows startup and autofill prompts'}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-gray-800/80">
              <label className="block text-[11px] font-medium text-gray-400 mb-2">
                {isAr ? 'مدة الخمول قبل القفل التلقائي:' : 'Inactivity timeout before lock:'}
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 5, 10, 15, 0].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleUpdateAutoLockMinutes(mins)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-all ${
                      autoLockMinutes === mins
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400 shadow-sm'
                        : 'bg-gray-800/60 hover:bg-gray-800 border-gray-700/60 text-gray-300 hover:text-white'
                    }`}
                  >
                    {mins === 0 ? (isAr ? 'أبداً' : 'Never') : isAr ? `${mins} د` : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-gray-800/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-gray-200 font-medium">
                    {isAr ? 'قفل الخزنة عند الإغلاق لشريط المهام (X)' : 'Lock when closed to system tray (X)'}
                  </span>
                  <p className="text-[10px] text-gray-400">
                    {isAr ? 'يطلب كلمة المرور أو البصمة عند فتحها مجدداً' : 'Require unlock when reopened'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleCloseToTray}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all ${
                    lockOnCloseToTray ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-400'
                  }`}
                >
                  {lockOnCloseToTray ? (isAr ? 'مفعّل ✓' : 'On ✓') : isAr ? 'معطل' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-gray-200 font-medium">
                    {isAr ? 'قفل الخزنة عند تصغير النافذة' : 'Lock when window is minimized'}
                  </span>
                  <p className="text-[10px] text-gray-400">
                    {isAr ? 'قفل فوري عند النزول لشريط المهام' : 'Immediate lock upon minimize'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleMinimize}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all ${
                    lockOnMinimize ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-400'
                  }`}
                >
                  {lockOnMinimize ? (isAr ? 'مفعّل ✓' : 'On ✓') : isAr ? 'معطل' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Power className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <div>
                    <span className="text-xs text-gray-200 font-medium">
                      {isAr ? 'التشغيل بالخلفية مع بدء ويندوز' : 'Start minimized with Windows'}
                    </span>
                    <p className="text-[10px] text-gray-400">
                      {isAr ? 'يبقى متاحاً للمتصفح تلقائياً دون فتح نافذة' : 'Keeps browser extension connected after boot'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleAutoStart}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all ${
                    autoStart ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-400'
                  }`}
                >
                  {autoStart ? (isAr ? 'مفعّل ✓' : 'On ✓') : isAr ? 'معطل' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <div>
                    <span className="text-xs text-gray-200 font-medium">
                      {isAr ? 'تأكيد التعبئة بنافذة من التطبيق' : 'Confirm autofill in desktop dialog'}
                    </span>
                    <p className="text-[10px] text-gray-400">
                      {isAr
                        ? 'عطّله لتعبئة المواقع مباشرة فور اختيار الحساب من الإضافة'
                        : 'Disable to autofill directly once vault is unlocked'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleConfirmAutofill}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all ${
                    confirmAutofill ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-400'
                  }`}
                >
                  {confirmAutofill ? (isAr ? 'مفعّل ✓' : 'On ✓') : isAr ? 'معطل' : 'Off'}
                </button>
              </div>
            </div>
          </div>

          {/* 4. Change Master Password */}
          <div className="p-4 rounded-xl bg-[#090D14] border border-gray-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-white text-xs">
                    {isAr ? 'تغيير كلمة المرور الرئيسية' : 'Change Master Password'}
                  </h4>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {isAr ? 'إعادة تأمين الخزنة بكلمة مرور جديدة' : 'Update and re-secure your vault password'}
                  </p>
                </div>
              </div>

              {!isChangingPassword && (
                <button
                  onClick={() => setIsChangingPassword(true)}
                  className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-xs font-semibold border border-gray-700 transition-colors"
                >
                  {isAr ? 'تغيير الرمز' : 'Change'}
                </button>
              )}
            </div>

            {isChangingPassword && (
              <form onSubmit={handleChangePassword} className="mt-4 pt-3 border-t border-gray-800 space-y-3">
                <div>
                  <label className="block text-[11px] text-gray-400 font-medium mb-1">
                    {isAr ? 'كلمة المرور الحالية' : 'Current Password'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      placeholder={isAr ? 'كلمة المرور الحالية...' : 'Current password...'}
                      className="w-full bg-[#111723] border border-gray-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(!showPasswords)}
                      className={`absolute top-1/2 -translate-y-1/2 text-gray-400 hover:text-white ${
                        isAr ? 'left-3' : 'right-3'
                      }`}
                    >
                      {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-gray-400 font-medium mb-1">
                      {isAr ? 'كلمة المرور الجديدة' : 'New Password'}
                    </label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={isAr ? '8 خانات على الأقل...' : 'At least 8 characters...'}
                      className="w-full bg-[#111723] border border-gray-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 font-medium mb-1">
                      {isAr ? 'تأكيد الكلمة الجديدة' : 'Confirm New Password'}
                    </label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={isAr ? 'أعد إدخال الكلمة...' : 'Re-enter password...'}
                      className="w-full bg-[#111723] border border-gray-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                </div>

                {passwordError && (
                  <div className="p-2 rounded-lg bg-rose-500/10 text-rose-400 text-xs flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsChangingPassword(false);
                      setPasswordError(null);
                    }}
                    className="px-3 py-1.5 text-xs text-gray-400 hover:text-white"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow"
                  >
                    {passwordLoading ? (isAr ? 'جاري التحديث...' : 'Updating...') : isAr ? 'تحديث وحفظ' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* 5. Import Browser Passwords (CSV) */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-sky-950/30 to-[#090D14] border border-sky-500/30">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-white text-xs">
                  {isAr ? 'نقل جميع كلمات المرور من المتصفح دفعة واحدة' : 'Import All Browser Passwords at Once'}
                </h4>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {isAr ? 'استيراد مباشر لجميع حساباتك المحفوظة في Chrome أو Edge' : 'Import saved accounts from Chrome, Edge, or Bitwarden'}
                </p>
              </div>
            </div>

            <div className="text-[11px] text-gray-300/90 leading-relaxed bg-[#0C101A] p-3 rounded-lg border border-gray-800 my-2 space-y-1">
              <div>
                {isAr ? '1. في كروم اذهب إلى:' : '1. In Chrome, open:'}{' '}
                <code className="text-sky-400">chrome://password-manager/settings</code>
              </div>
              <div>
                {isAr ? '2. اضغط زر "تصدير كلمات المرور" (Export passwords) واحفظ ملف CSV.' : '2. Click "Export passwords" and save the CSV file.'}
              </div>
              <div>{isAr ? '3. اضغط الزر بالأسفل واختر الملف لنقلها كلها فوراً!' : '3. Click below and pick that CSV file to import.'}</div>
            </div>

            <button
              onClick={handleImportCsv}
              className="w-full mt-1 py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isAr ? 'استيراد كلمات المرور من المتصفح (CSV)' : 'Import Passwords from Browser (CSV)'}</span>
            </button>

            {importStatus && (
              <div className="mt-2 p-2.5 rounded-lg bg-sky-500/20 border border-sky-500/30 text-sky-300 text-xs text-center font-medium">
                {importStatus}
              </div>
            )}
          </div>

          {/* 6. Encrypted Backup Export & Restore */}
          <div className="p-4 rounded-xl bg-[#090D14] border border-gray-800">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-white text-xs">
                    {isAr ? 'النسخ الاحتياطي والاستعادة المشفّرة (.mysafe)' : 'Encrypted Backup & Restore (.mysafe)'}
                  </h4>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {isAr
                      ? 'حفظ نسخة كاملة من بياناتك ومرفقاتك أو استعادتها بأمان'
                      : 'Save or restore your full vault data and encrypted files'}
                  </p>
                </div>
              </div>

              {backupMode === 'none' && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      setBackupPassword('');
                      setBackupMode('restore');
                    }}
                    className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-emerald-400 rounded-xl text-xs font-semibold border border-gray-700 flex items-center gap-1 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isAr ? 'استعادة' : 'Restore'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setBackupPassword('');
                      setBackupMode('export');
                    }}
                    className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-xs font-semibold border border-gray-700 flex items-center gap-1 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تصدير' : 'Export'}</span>
                  </button>
                </div>
              )}
            </div>

            {backupMode !== 'none' && (
              <form onSubmit={handleBackupSubmit} className="mt-3 pt-3 border-t border-gray-800/80 space-y-2.5">
                <label className="block text-[11px] text-gray-300 font-medium">
                  {backupMode === 'export'
                    ? isAr
                      ? 'عيّن كلمة مرور لحماية ملف النسخة الاحتياطية:'
                      : 'Set a password to protect this backup file:'
                    : isAr
                      ? 'أدخل كلمة مرور النسخة الاحتياطية ثم اختر ملف (.mysafe):'
                      : 'Enter backup password then choose your (.mysafe) file:'}
                </label>

                {backupMode === 'export' ? (
                  <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeFilesInBackup}
                      onChange={(e) => setIncludeFilesInBackup(e.target.checked)}
                      className="rounded accent-emerald-500"
                    />
                    <span>
                      {isAr
                        ? 'تضمين الملفات والمستندات المرفقة داخل النسخة (نسخة شاملة)'
                        : 'Include uploaded encrypted attachments (complete backup)'}
                    </span>
                  </label>
                ) : (
                  <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceOnRestore}
                      onChange={(e) => setReplaceOnRestore(e.target.checked)}
                      className="rounded accent-rose-500"
                    />
                    <span>
                      {isAr
                        ? 'استبدال البيانات الحالية بالكامل (عند التعطيل يتم الدمج بأمان)'
                        : 'Replace current vault completely (unchecked safely merges)'}
                    </span>
                  </label>
                )}

                <div className="flex gap-2">
                  <input
                    type="password"
                    value={backupPassword}
                    onChange={(e) => setBackupPassword(e.target.value)}
                    placeholder={isAr ? 'كلمة مرور النسخة الاحتياطية...' : 'Backup password...'}
                    className="flex-1 bg-[#111723] border border-gray-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                  <button
                    type="submit"
                    disabled={backupLoading}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow"
                  >
                    {backupMode === 'export'
                      ? isAr
                        ? 'حفظ الملف'
                        : 'Save File'
                      : isAr
                        ? 'اختيار واستعادة'
                        : 'Choose & Restore'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBackupMode('none')}
                    className="px-2 py-1.5 text-gray-400 hover:text-white text-xs"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* 7. Developer, Version & Update Check */}
          <div className="p-4 rounded-xl bg-gradient-to-tr from-[#0F1420] to-[#131B2A] border border-emerald-500/30 shadow-lg space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-emerald-400 p-0.5 shadow-md shadow-emerald-500/20">
                  <div className="w-full h-full bg-[#0B0F17] rounded-[10px] flex items-center justify-center font-bold text-emerald-400 text-[11px]">
                    hmo
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-white text-xs">hmo</h4>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-semibold">
                      {isAr ? 'المطور ومبتكر المشروع' : 'Creator & Developer'}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-0.5 font-mono">My Safe Digital Vault • v1.2.0</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCheckUpdates}
                  disabled={checkingUpdate}
                  className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-emerald-400 rounded-xl text-[11px] font-semibold flex items-center gap-1 border border-gray-700 transition-colors"
                >
                  <RefreshCw className={`w-3 h-3 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'التحديثات' : 'Updates'}</span>
                </button>
                <a
                  href="https://github.com/hmo175"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-[#1F2937] hover:bg-gray-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-gray-600/60 shadow transition-colors"
                >
                  <span>GitHub</span>
                  <ExternalLink className="w-3 h-3 text-gray-400" />
                </a>
              </div>
            </div>

            {updateInfo && (
              <div className="p-2.5 rounded-lg bg-[#0B0F17] border border-gray-800 text-[11px] flex items-center justify-between gap-2">
                {updateInfo.error ? (
                  <span className="text-gray-400">
                    {isAr ? 'تعذر التحقق من التحديثات حالياً.' : 'Unable to check for updates right now.'}
                  </span>
                ) : updateInfo.hasUpdate ? (
                  <>
                    <span className="text-amber-400 font-semibold">
                      {isAr
                        ? `يتوفر إصدار أحدث v${updateInfo.latestVersion}!`
                        : `New version v${updateInfo.latestVersion} available!`}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateInfo.releaseUrl && window.mySafe?.openExternal?.(updateInfo.releaseUrl)}
                      className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-semibold"
                    >
                      {isAr ? 'عرض التحديث' : 'Open Release'}
                    </button>
                  </>
                ) : (
                  <span className="text-emerald-400 font-medium">
                    {isAr
                      ? `أنت تستخدم أحدث إصدار (v${updateInfo.currentVersion}) ✓`
                      : `You are on the latest version (v${updateInfo.currentVersion}) ✓`}
                  </span>
                )}
              </div>
            )}

            <div className="pt-2.5 border-t border-gray-800/80 flex items-center justify-between text-[10px] text-gray-400">
              <span>{isAr ? 'جميع الحقوق محفوظة لـ hmo' : 'All rights reserved © hmo'}</span>
              <span className="font-mono">© 2026 hmo (@hmo175)</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-800 bg-[#0C101A] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-600/20 transition-all"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};

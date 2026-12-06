import { ipcMain, clipboard, BrowserWindow, dialog, app, shell } from 'electron';
import fs from 'fs';
import path from 'path';
import { VaultManager, VaultItem } from '../storage/vaultDb';
import { ExtensionBridgeServer } from '../nativeMessaging/bridgeServer';
import { WindowsHelloService } from '../biometrics/winHello';
import { BackupManager } from '../storage/backupManager';

let clipboardTimeout: NodeJS.Timeout | null = null;

function detectMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.txt': 'text/plain',
    '.json': 'text/plain',
    '.csv': 'text/plain',
  };
  return mimeMap[ext] || 'application/octet-stream';
}

function getNativeHwnd(win: BrowserWindow | null): string {
  if (!win || win.isDestroyed()) return '0';
  try {
    const buf = win.getNativeWindowHandle();
    if (buf.length >= 8) return buf.readBigUInt64LE(0).toString();
    if (buf.length >= 4) return buf.readUInt32LE(0).toString();
  } catch {}
  return '0';
}

function compareSemver(current: string, latest: string): boolean {
  const parse = (v: string) => v.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const a = parse(current);
  const b = parse(latest);
  for (let i = 0; i < 3; i++) {
    if ((b[i] || 0) > (a[i] || 0)) return true;
    if ((b[i] || 0) < (a[i] || 0)) return false;
  }
  return false;
}

export function registerIpcHandlers(
  vaultManager: VaultManager,
  mainWindow: BrowserWindow,
  bridgeServer?: ExtensionBridgeServer | null
) {
  const winHello = new WindowsHelloService(vaultManager.getBaseDir());
  // Vault status
  ipcMain.handle('vault:status', async () => {
    return {
      initialized: vaultManager.isVaultInitialized(),
      unlocked: vaultManager.isUnlocked(),
    };
  });

  // Initialize vault with master password
  ipcMain.handle('vault:initialize', async (_, password: string) => {
    const result = await vaultManager.initializeVault(password);
    try {
      if ((await winHello.isAvailable()) && !winHello.isEnabled()) {
        const key = vaultManager.getMasterKey();
        if (key) winHello.enableWindowsHello(key);
      }
    } catch (err) {
      console.warn('Failed to auto-enable biometrics on init:', err);
    }
    return result;
  });

  // Unlock with password
  ipcMain.handle('vault:unlock', async (_, password: string) => {
    const success = await vaultManager.unlockWithPassword(password);
    if (success) {
      try {
        if ((await winHello.isAvailable()) && !winHello.isEnabled()) {
          const key = vaultManager.getMasterKey();
          if (key) winHello.enableWindowsHello(key);
        }
      } catch (err) {
        console.warn('Failed to auto-enable biometrics on unlock:', err);
      }
    }
    return success;
  });

  // Unlock with recovery key
  ipcMain.handle('vault:unlockRecovery', async (_, recoveryKey: string) => {
    return vaultManager.unlockWithRecoveryKey(recoveryKey);
  });

  // Change master password
  ipcMain.handle('vault:changePassword', async (_, { oldPassword, newPassword }: { oldPassword: string; newPassword: string }) => {
    const success = await vaultManager.changeMasterPassword(oldPassword, newPassword);
    if (success) {
      const key = vaultManager.getMasterKey();
      if (key && winHello.isEnabled()) {
        winHello.enableWindowsHello(key);
      }
    }
    return success;
  });

  // Lock vault
  ipcMain.handle('vault:lock', async () => {
    vaultManager.lock();
    return true;
  });

  // Get all decrypted vault data
  ipcMain.handle('vault:getData', async () => {
    return vaultManager.getData();
  });

  // Add item
  ipcMain.handle('vault:addItem', async (_, item: VaultItem) => {
    vaultManager.addItem(item);
    return true;
  });

  // Update item
  ipcMain.handle('vault:updateItem', async (_, { id, updated }: { id: string; updated: Partial<VaultItem> }) => {
    vaultManager.updateItem(id, updated);
    return true;
  });

  // Delete item
  ipcMain.handle('vault:deleteItem', async (_, id: string) => {
    vaultManager.deleteItem(id);
    return true;
  });

  // Add custom folder
  ipcMain.handle('vault:addFolder', async (_, folderName: string) => {
    return vaultManager.addFolder(folderName);
  });

  // Rename custom folder
  ipcMain.handle('vault:renameFolder', async (_, { oldName, newName }: { oldName: string; newName: string }) => {
    return vaultManager.renameFolder(oldName, newName);
  });

  // Delete custom folder
  ipcMain.handle('vault:deleteFolder', async (_, folderName: string) => {
    return vaultManager.deleteFolder(folderName);
  });

  // Save settings
  ipcMain.handle('vault:saveSettings', async (_, settings) => {
    const data = vaultManager.getData();
    data.settings = settings;
    vaultManager.saveVaultData();
    return true;
  });

  // Secure clipboard write with auto-wipe
  ipcMain.handle('clipboard:copy', async (_, { text, clearSeconds = 30 }: { text: string; clearSeconds?: number }) => {
    clipboard.writeText(text);

    if (clipboardTimeout) {
      clearTimeout(clipboardTimeout);
    }

    if (clearSeconds > 0) {
      clipboardTimeout = setTimeout(() => {
        const current = clipboard.readText();
        if (typeof current === 'string' && current === text) {
          clipboard.clear();
        }
      }, clearSeconds * 1000);
    }

    return true;
  });

  // Windows Hello / Biometrics Integration
  ipcMain.handle('biometrics:isAvailable', async () => {
    return await winHello.isAvailable();
  });

  ipcMain.handle('biometrics:isEnabled', async () => {
    return winHello.isEnabled();
  });

  ipcMain.handle('biometrics:enable', async () => {
    const masterKey = vaultManager.getMasterKey();
    if (!masterKey) return false;
    winHello.enableWindowsHello(masterKey);
    return true;
  });

  ipcMain.handle('biometrics:disable', async () => {
    winHello.disableWindowsHello();
    return true;
  });

  ipcMain.handle('biometrics:unlock', async () => {
    if (!winHello.isEnabled()) {
      return { success: false, error: 'بصمة الاصبع غير مفعلة بعد. يرجى تسجيل الدخول أولاً بكلمة المرور الرئيسية لتفعيلها.' };
    }

    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setAlwaysOnTop(false);
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    } catch {}

    const hwnd = getNativeHwnd(mainWindow);
    const { success, status } = await winHello.requestVerification('My Safe - تأكيد الهوية', hwnd);
    if (!success) {
      if (status === 'Canceled') {
        return { success: false, error: 'تم إلغاء عملية المصادقة بالبصمة من قبل المستخدم.' };
      }
      return { success: false, error: `فشلت المصادقة بالبصمة (${status}). يرجى المحاولة مجدداً أو استخدام كلمة المرور الرئيسية.` };
    }

    const masterKey = winHello.getMasterKey();
    if (!masterKey) {
      return { success: false, error: 'تعذر استرجاع مفتاح الخزنة المحمي. يرجى تسجيل الدخول بكلمة المرور الرئيسية.' };
    }

    const unlocked = vaultManager.unlockWithKey(masterKey);
    return { success: unlocked };
  });

  // CSV Import (Chrome / Edge / Bitwarden)
  ipcMain.handle('vault:importCsv', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'اختر ملف CSV لاستيراد كلمات المرور منه (Chrome / Edge / Bitwarden)',
      properties: ['openFile'],
      filters: [{ name: 'ملفات CSV', extensions: ['csv'] }],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { count: 0 };
    }

    const content = fs.readFileSync(result.filePaths[0], 'utf-8');
    const items = BackupManager.parseCsv(content);
    for (const it of items) {
      vaultManager.addItem(it);
    }
    return { count: items.length };
  });

  // Encrypted Backup Export (.mysafe)
  ipcMain.handle(
    'vault:exportEncryptedBackup',
    async (_, payload: string | { backupPassword: string; includeFiles?: boolean }) => {
      const backupPassword = typeof payload === 'string' ? payload : payload?.backupPassword;
      const includeFiles = typeof payload === 'string' ? true : payload?.includeFiles !== false;
      if (!backupPassword) return false;

      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'حفظ وتصدير النسخة الاحتياطية المشفرة',
        defaultPath: `MySafe_Backup_${new Date().toISOString().slice(0, 10)}.mysafe`,
        filters: [{ name: 'My Safe Encrypted Backup', extensions: ['mysafe'] }],
      });

      if (result.canceled || !result.filePath) {
        return false;
      }

      const data = vaultManager.getData();
      const attachments = includeFiles ? vaultManager.exportAttachmentsMap() : undefined;
      const backupJson = BackupManager.createEncryptedBackup(data, backupPassword, attachments);
      fs.writeFileSync(result.filePath, backupJson, 'utf-8');
      return true;
    }
  );

  // Restore Encrypted Backup (.mysafe)
  ipcMain.handle(
    'vault:restoreEncryptedBackup',
    async (_, { backupPassword, replaceExisting = false }: { backupPassword: string; replaceExisting?: boolean }) => {
      try {
        const result = await dialog.showOpenDialog(mainWindow, {
          title: 'اختر ملف النسخة الاحتياطية (.mysafe) للاستعادة',
          properties: ['openFile'],
          filters: [{ name: 'My Safe Encrypted Backup', extensions: ['mysafe'] }],
        });

        if (result.canceled || result.filePaths.length === 0) {
          return { success: false, canceled: true };
        }

        const content = fs.readFileSync(result.filePaths[0], 'utf-8');
        const { vaultData, attachments } = BackupManager.restoreEncryptedBackup(content, backupPassword);
        const counts = vaultManager.restoreBackupData(vaultData, attachments, replaceExisting);
        return { success: true, ...counts };
      } catch (err: any) {
        console.error('[Backup] Restore failed:', err);
        return {
          success: false,
          error: 'فشل فتح النسخة الاحتياطية — تأكد من صحة كلمة مرور النسخة أو سلامة الملف.',
        };
      }
    }
  );

  const savePathsToVault = (filePaths: string[], folder: string = 'شخصي') => {
    const savedItems = [];
    for (const filePath of filePaths) {
      if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) continue;
      const fileName = path.basename(filePath);
      const fileBuffer = fs.readFileSync(filePath);
      const mimeType = detectMimeType(filePath);
      savedItems.push(vaultManager.saveEncryptedFile(fileBuffer, fileName, mimeType, folder));
    }
    return savedItems;
  };

  // Select and upload file(s) to secure encrypted vault
  ipcMain.handle('vault:selectAndUploadFiles', async (_, folder: string = 'شخصي') => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'اختر ملفاً أو عدة ملفات لتشفيرها وحفظها بأمان',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'جميع الملفات المدعومة', extensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt', 'docx', 'zip'] },
        { name: 'مستندات PDF', extensions: ['pdf'] },
        { name: 'صور', extensions: ['png', 'jpg', 'jpeg', 'webp'] },
        { name: 'جميع الملفات', extensions: ['*'] },
      ],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return [];
    }
    return savePathsToVault(result.filePaths, folder);
  });

  // Upload dropped files by OS paths or raw buffers
  ipcMain.handle(
    'vault:uploadDroppedFiles',
    async (
      _,
      {
        filePaths = [],
        buffers = [],
        folder = 'شخصي',
      }: {
        filePaths?: string[];
        buffers?: Array<{ name: string; data: Uint8Array }>;
        folder?: string;
      }
    ) => {
      const saved = savePathsToVault(filePaths, folder);
      for (const b of buffers) {
        if (!b?.name || !b?.data) continue;
        const safeName = path.basename(b.name);
        const buf = Buffer.from(b.data);
        saved.push(vaultManager.saveEncryptedFile(buf, safeName, detectMimeType(safeName), folder));
      }
      return saved;
    }
  );

  // Backward compatible single file selector
  ipcMain.handle('vault:selectAndUploadFile', async (_, folder: string = 'شخصي') => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'اختر ملفاً لتشفيره وحفظه بأمان',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'جميع الملفات المدعومة', extensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt', 'docx', 'zip'] },
        { name: 'مستندات PDF', extensions: ['pdf'] },
        { name: 'صور', extensions: ['png', 'jpg', 'jpeg', 'webp'] },
        { name: 'جميع الملفات', extensions: ['*'] },
      ],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const items = savePathsToVault([result.filePaths[0]], folder);
    return items[0] || null;
  });

  // Decrypt file into RAM and return as Base64 data URL for in-app secure preview
  ipcMain.handle('vault:getFilePreview', async (_, { storedFileName, mimeType }: { storedFileName: string; mimeType: string }) => {
    const decryptedBuffer = vaultManager.readDecryptedFile(storedFileName);
    const base64 = decryptedBuffer.toString('base64');
    return {
      dataUrl: `data:${mimeType};base64,${base64}`,
      mimeType,
      size: decryptedBuffer.length,
    };
  });

  // Securely export decrypted file to disk upon user confirmation
  ipcMain.handle('vault:exportFile', async (_, { storedFileName, defaultName }: { storedFileName: string; defaultName: string }) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'حفظ وتصدير الملف',
      defaultPath: defaultName,
    });

    if (result.canceled || !result.filePath) {
      return false;
    }

    const decryptedBuffer = vaultManager.readDecryptedFile(storedFileName);
    fs.writeFileSync(result.filePath, decryptedBuffer);
    return true;
  });

  // Pairing code management for Browser Extensions
  ipcMain.handle('bridge:getPairingCode', async () => {
    return bridgeServer?.getCurrentPairingCode() || '000000';
  });

  ipcMain.handle('bridge:generateNewCode', async () => {
    return bridgeServer?.generateNewPairingCode() || '000000';
  });

  ipcMain.handle('bridge:getExtensionPath', async (_, browserType: 'chromium' | 'firefox' = 'chromium') => {
    const folderName = browserType === 'firefox' ? 'extension-firefox' : 'extension';
    const packedPath = path.join(process.resourcesPath, folderName);
    const devPath = path.join(process.cwd(), folderName);
    return app.isPackaged && fs.existsSync(packedPath) ? packedPath : devPath;
  });

  ipcMain.handle('bridge:openExtensionFolder', async (_, browserType: 'chromium' | 'firefox' = 'chromium') => {
    const folderName = browserType === 'firefox' ? 'extension-firefox' : 'extension';
    const packedPath = path.join(process.resourcesPath, folderName);
    const devPath = path.join(process.cwd(), folderName);
    const targetPath = app.isPackaged && fs.existsSync(packedPath) ? packedPath : devPath;
    if (fs.existsSync(targetPath)) {
      await shell.openPath(targetPath);
      return targetPath;
    }
    return '';
  });

  // Start with Windows (Auto-start hidden in tray)
  ipcMain.handle('app:getAutoStart', async () => {
    if (!app.isPackaged) return false;
    return app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
  });

  ipcMain.handle('app:setAutoStart', async (_, enabled: boolean) => {
    try {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        args: ['--hidden'],
      });
      return true;
    } catch (err) {
      console.warn('[AutoStart] Failed to update login item settings:', err);
      return false;
    }
  });

  // Check for updates via GitHub Releases API
  ipcMain.handle('app:checkForUpdates', async () => {
    const currentVersion = app.getVersion();
    try {
      const res = await fetch('https://api.github.com/repos/hmo175/my-safe/releases/latest', {
        headers: { 'User-Agent': 'My-Safe-Desktop' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return { currentVersion, hasUpdate: false, error: `HTTP ${res.status}` };
      }
      const data: any = await res.json();
      const latestVersion = (data?.tag_name || '').replace(/^v/i, '');
      const hasUpdate = Boolean(latestVersion && compareSemver(currentVersion, latestVersion));
      return {
        currentVersion,
        latestVersion,
        hasUpdate,
        releaseUrl: data?.html_url || 'https://github.com/hmo175/my-safe/releases',
      };
    } catch (err: any) {
      return { currentVersion, hasUpdate: false, error: err?.message || 'Network error' };
    }
  });

  ipcMain.handle('app:openExternal', async (_, rawUrl: string) => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:') {
        await shell.openExternal(parsed.toString());
        return true;
      }
    } catch {}
    return false;
  });
}

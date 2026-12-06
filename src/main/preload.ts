import { contextBridge, ipcRenderer, webUtils } from 'electron';

export interface MySafeAPI {
  checkStatus: () => Promise<{ initialized: boolean; unlocked: boolean }>;
  initializeVault: (password: string) => Promise<{ recoveryKey: string }>;
  changeMasterPassword: (oldPassword: string, newPassword: string) => Promise<boolean>;
  unlock: (password: string) => Promise<boolean>;
  unlockRecovery: (recoveryKey: string) => Promise<boolean>;
  lock: () => Promise<boolean>;
  getData: () => Promise<any>;
  addItem: (item: any) => Promise<boolean>;
  updateItem: (id: string, updated: any) => Promise<boolean>;
  deleteItem: (id: string) => Promise<boolean>;
  addFolder: (folderName: string) => Promise<boolean>;
  renameFolder: (oldName: string, newName: string) => Promise<boolean>;
  deleteFolder: (folderName: string) => Promise<boolean>;
  saveSettings: (settings: any) => Promise<boolean>;
  copyToClipboard: (text: string, clearSeconds?: number) => Promise<boolean>;
  isBiometricsAvailable: () => Promise<boolean>;
  isBiometricsEnabled: () => Promise<boolean>;
  enableBiometrics: () => Promise<boolean>;
  disableBiometrics: () => Promise<boolean>;
  unlockBiometrics: () => Promise<{ success: boolean; error?: string }>;
  importCsv: () => Promise<{ count: number }>;
  exportEncryptedBackup: (backupPassword: string, includeFiles?: boolean) => Promise<boolean>;
  restoreEncryptedBackup: (
    backupPassword: string,
    replaceExisting?: boolean
  ) => Promise<{ success: boolean; canceled?: boolean; error?: string; addedItems?: number; restoredFiles?: number }>;
  selectAndUploadFile: (folder?: string) => Promise<any>;
  selectAndUploadFiles: (folder?: string) => Promise<any[]>;
  uploadDroppedFiles: (files: File[], folder?: string) => Promise<any[]>;
  getFilePreview: (storedFileName: string, mimeType: string) => Promise<{ dataUrl: string; mimeType: string; size: number }>;
  exportFile: (storedFileName: string, defaultName: string) => Promise<boolean>;
  getPairingCode: () => Promise<string>;
  generateNewPairingCode: () => Promise<string>;
  getExtensionPath: (browserType?: 'chromium' | 'firefox') => Promise<string>;
  openExtensionFolder: (browserType?: 'chromium' | 'firefox') => Promise<string>;
  getAutoStart: () => Promise<boolean>;
  setAutoStart: (enabled: boolean) => Promise<boolean>;
  checkForUpdates: () => Promise<{ currentVersion: string; latestVersion?: string; hasUpdate: boolean; releaseUrl?: string; error?: string }>;
  openExternal: (url: string) => Promise<boolean>;
  onAutoLocked: (callback: () => void) => () => void;
  onDataUpdated: (callback: () => void) => () => void;
  notifyActivity: () => void;
}

const api: MySafeAPI = {
  checkStatus: () => ipcRenderer.invoke('vault:status'),
  initializeVault: (password: string) => ipcRenderer.invoke('vault:initialize', password),
  changeMasterPassword: (oldPassword: string, newPassword: string) => ipcRenderer.invoke('vault:changePassword', { oldPassword, newPassword }),
  unlock: (password: string) => ipcRenderer.invoke('vault:unlock', password),
  unlockRecovery: (recoveryKey: string) => ipcRenderer.invoke('vault:unlockRecovery', recoveryKey),
  lock: () => ipcRenderer.invoke('vault:lock'),
  getData: () => ipcRenderer.invoke('vault:getData'),
  addItem: (item: any) => ipcRenderer.invoke('vault:addItem', item),
  updateItem: (id: string, updated: any) => ipcRenderer.invoke('vault:updateItem', { id, updated }),
  deleteItem: (id: string) => ipcRenderer.invoke('vault:deleteItem', id),
  addFolder: (folderName: string) => ipcRenderer.invoke('vault:addFolder', folderName),
  renameFolder: (oldName: string, newName: string) => ipcRenderer.invoke('vault:renameFolder', { oldName, newName }),
  deleteFolder: (folderName: string) => ipcRenderer.invoke('vault:deleteFolder', folderName),
  saveSettings: (settings: any) => ipcRenderer.invoke('vault:saveSettings', settings),
  copyToClipboard: (text: string, clearSeconds?: number) => ipcRenderer.invoke('clipboard:copy', { text, clearSeconds }),
  isBiometricsAvailable: () => ipcRenderer.invoke('biometrics:isAvailable'),
  isBiometricsEnabled: () => ipcRenderer.invoke('biometrics:isEnabled'),
  enableBiometrics: () => ipcRenderer.invoke('biometrics:enable'),
  disableBiometrics: () => ipcRenderer.invoke('biometrics:disable'),
  unlockBiometrics: () => ipcRenderer.invoke('biometrics:unlock'),
  importCsv: () => ipcRenderer.invoke('vault:importCsv'),
  exportEncryptedBackup: (backupPassword: string, includeFiles: boolean = true) =>
    ipcRenderer.invoke('vault:exportEncryptedBackup', { backupPassword, includeFiles }),
  restoreEncryptedBackup: (backupPassword: string, replaceExisting: boolean = false) =>
    ipcRenderer.invoke('vault:restoreEncryptedBackup', { backupPassword, replaceExisting }),
  selectAndUploadFile: (folder?: string) => ipcRenderer.invoke('vault:selectAndUploadFile', folder),
  selectAndUploadFiles: (folder?: string) => ipcRenderer.invoke('vault:selectAndUploadFiles', folder),
  uploadDroppedFiles: async (files: File[], folder?: string) => {
    const filePaths: string[] = [];
    const buffers: Array<{ name: string; data: Uint8Array }> = [];
    for (const f of files) {
      let osPath = '';
      try {
        osPath = webUtils.getPathForFile(f);
      } catch {}
      if (osPath) {
        filePaths.push(osPath);
      } else {
        const ab = await f.arrayBuffer();
        buffers.push({ name: f.name, data: new Uint8Array(ab) });
      }
    }
    return ipcRenderer.invoke('vault:uploadDroppedFiles', { filePaths, buffers, folder });
  },
  getFilePreview: (storedFileName: string, mimeType: string) => ipcRenderer.invoke('vault:getFilePreview', { storedFileName, mimeType }),
  exportFile: (storedFileName: string, defaultName: string) => ipcRenderer.invoke('vault:exportFile', { storedFileName, defaultName }),
  getPairingCode: () => ipcRenderer.invoke('bridge:getPairingCode'),
  generateNewPairingCode: () => ipcRenderer.invoke('bridge:generateNewCode'),
  getExtensionPath: (browserType?: 'chromium' | 'firefox') => ipcRenderer.invoke('bridge:getExtensionPath', browserType),
  openExtensionFolder: (browserType?: 'chromium' | 'firefox') => ipcRenderer.invoke('bridge:openExtensionFolder', browserType),
  getAutoStart: () => ipcRenderer.invoke('app:getAutoStart'),
  setAutoStart: (enabled: boolean) => ipcRenderer.invoke('app:setAutoStart', enabled),
  checkForUpdates: () => ipcRenderer.invoke('app:checkForUpdates'),
  openExternal: (url: string) => ipcRenderer.invoke('app:openExternal', url),
  onAutoLocked: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('vault:autoLocked', handler);
    return () => {
      ipcRenderer.removeListener('vault:autoLocked', handler);
    };
  },
  onDataUpdated: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('vault:dataUpdated', handler);
    return () => {
      ipcRenderer.removeListener('vault:dataUpdated', handler);
    };
  },
  notifyActivity: () => {
    ipcRenderer.send('user:activity');
  },
};

contextBridge.exposeInMainWorld('mySafe', api);

declare global {
  interface Window {
    mySafe: MySafeAPI;
  }
}

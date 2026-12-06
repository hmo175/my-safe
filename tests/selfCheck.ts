import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Module from 'module';

// Mock Electron runtime APIs for headless Node self-check
const origLoad = (Module as any)._load;
(Module as any)._load = function (request: string) {
  if (request === 'electron') {
    return {
      app: { getPath: () => os.tmpdir() },
      dialog: {},
      BrowserWindow: class {},
    };
  }
  return origLoad.apply(this, arguments);
};

import { VaultManager } from '../src/main/storage/vaultDb';
import { BackupManager } from '../src/main/storage/backupManager';
import { extractBaseDomain, extractHostname } from '../src/main/nativeMessaging/bridgeServer';
import { analyzeVaultPasswordHealth, isWeakPassword } from '../src/renderer/utils/passwordHealth';

async function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mysafe-check-'));
  try {
    // 1. Vault lifecycle, folder rename/delete, encrypted file backup v2 restore
    const v1Dir = path.join(tmpRoot, 'vault1');
    const vm1 = new VaultManager(v1Dir);
    await vm1.initializeVault('StrongMaster#2026');

    assert.deepStrictEqual(vm1.getData().folders, ['شخصي', 'العمل', 'مالي']);
    assert.strictEqual(vm1.addFolder('السفر'), true);
    assert.strictEqual(vm1.renameFolder('السفر', 'رحلات'), true);
    assert.ok(vm1.getData().folders.includes('رحلات'));

    const sampleBytes = Buffer.from('Secret Document PDF Content 123', 'utf-8');
    const savedFile = vm1.saveEncryptedFile(sampleBytes, 'passport.pdf', 'application/pdf', 'رحلات');
    assert.strictEqual(savedFile.folder, 'رحلات');

    const loginCsv = 'name,url,username,password,note\nBank,https://online.bank.com.sa/login,user1,Weak123,hi\n';
    const parsedCsv = BackupManager.parseCsv(loginCsv);
    assert.strictEqual(parsedCsv.length, 1);
    assert.strictEqual(parsedCsv[0].folder, 'شخصي');
    vm1.addItem(parsedCsv[0]);

    const attachments = vm1.exportAttachmentsMap();
    const backupJson = BackupManager.createEncryptedBackup(vm1.getData(), 'BackupPass#99', attachments);

    assert.throws(() => BackupManager.restoreEncryptedBackup(backupJson, 'WrongPass'));

    const v2Dir = path.join(tmpRoot, 'vault2');
    const vm2 = new VaultManager(v2Dir);
    await vm2.initializeVault('DifferentMaster#2026');

    const restored = BackupManager.restoreEncryptedBackup(backupJson, 'BackupPass#99');
    const counts = vm2.restoreBackupData(restored.vaultData, restored.attachments, false);
    assert.strictEqual(counts.addedItems, 2);
    assert.strictEqual(counts.restoredFiles, 1);

    const decryptedRestoredBytes = vm2.readDecryptedFile(savedFile.storedFileName);
    assert.deepStrictEqual(decryptedRestoredBytes, sampleBytes);

    // Path traversal guard check
    assert.throws(() => vm2.readDecryptedFile('../../etc/passwd'), /Invalid file reference/);

    assert.strictEqual(vm1.deleteFolder('رحلات'), true);
    const movedFile = vm1.getData().items.find((i) => i.id === savedFile.id);
    assert.strictEqual(movedFile?.folder, 'شخصي');

    // 2. Compound domain matching (.com.sa, .co.uk)
    assert.strictEqual(extractHostname('https://www.login.site.com.sa/auth'), 'login.site.com.sa');
    assert.strictEqual(extractBaseDomain('https://login.site.com.sa/auth'), 'site.com.sa');
    assert.strictEqual(extractBaseDomain('https://accounts.google.com'), 'google.com');
    assert.strictEqual(extractBaseDomain('mybank.co.uk'), 'mybank.co.uk');

    // 3. Password health analyzer
    assert.strictEqual(isWeakPassword('123456'), true);
    assert.strictEqual(isWeakPassword('abc12345'), true);
    assert.strictEqual(isWeakPassword('G7#kL9$mQ2!xP5@z'), false);

    const health = analyzeVaultPasswordHealth([
      { id: '1', type: 'login', password: 'StrongReused#123' },
      { id: '2', type: 'login', password: 'StrongReused#123' },
      { id: '3', type: 'login', password: '12345' },
      { id: '4', type: 'login', password: 'Unique&Strong#Password99' },
    ]);
    assert.strictEqual(health.weakIds.has('3'), true);
    assert.strictEqual(health.weakIds.has('1'), false);
    assert.strictEqual(health.affectedIds.has('1'), true);
    assert.strictEqual(health.affectedIds.has('2'), true);
    assert.strictEqual(health.affectedIds.has('3'), true);
    assert.strictEqual(health.affectedIds.has('4'), false);

    console.log('ALL_SELF_CHECKS_PASSED');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

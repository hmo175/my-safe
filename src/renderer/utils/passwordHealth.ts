const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'qwerty',
  'qwerty123',
  'admin',
  'admin123',
  'letmein',
  'welcome',
  'abc123',
  '000000',
  '111111',
]);

export function isWeakPassword(password: string): boolean {
  if (!password) return false;
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) return true;
  if (password.length < 10) return true;

  let categories = 0;
  if (/[a-z]/.test(password)) categories++;
  if (/[A-Z]/.test(password)) categories++;
  if (/[0-9]/.test(password)) categories++;
  if (/[^A-Za-z0-9]/.test(password)) categories++;

  return categories <= 2;
}

export interface PasswordHealthReport {
  weakIds: Set<string>;
  duplicateCounts: Map<string, number>;
  affectedIds: Set<string>;
}

export function analyzeVaultPasswordHealth(items: any[]): PasswordHealthReport {
  const weakIds = new Set<string>();
  const duplicateCounts = new Map<string, number>();
  const affectedIds = new Set<string>();

  const logins = (items || []).filter((it) => it?.type === 'login' && typeof it.password === 'string' && it.password.length > 0);

  for (const item of logins) {
    duplicateCounts.set(item.password, (duplicateCounts.get(item.password) || 0) + 1);
  }

  for (const item of logins) {
    const isWeak = isWeakPassword(item.password);
    const isDup = (duplicateCounts.get(item.password) || 0) > 1;
    if (isWeak) weakIds.add(item.id);
    if (isWeak || isDup) affectedIds.add(item.id);
  }

  return { weakIds, duplicateCounts, affectedIds };
}

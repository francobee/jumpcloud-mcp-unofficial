// Platform-native keychain read/write — no native module dependencies.
// macOS: security(1)  |  Windows: cmdkey + PowerShell  |  Linux: secret-tool
import { execFileSync, spawnSync } from 'node:child_process';
import { platform } from 'node:os';

const SERVICE = 'jumpcloud-mcp';
const ACCOUNT  = 'api-key';

export function getKeyFromKeychain(): string | null {
  try {
    const os = platform();
    if (os === 'darwin') {
      return execFileSync(
        'security',
        ['find-generic-password', '-a', ACCOUNT, '-s', SERVICE, '-w'],
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
      ).trim() || null;
    }
    if (os === 'win32') {
      const out = execFileSync(
        'powershell',
        ['-NoProfile', '-Command',
          `(Get-StoredCredential -Target '${SERVICE}').Password | ConvertFrom-SecureString -AsPlainText`],
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
      ).trim();
      return out || null;
    }
    // Linux — requires libsecret-tools
    return execFileSync(
      'secret-tool',
      ['lookup', 'service', SERVICE, 'account', ACCOUNT],
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
    ).trim() || null;
  } catch {
    return null;
  }
}

export function storeKeyInKeychain(key: string): void {
  const os = platform();
  if (os === 'darwin') {
    execFileSync('security', [
      'add-generic-password', '-U',
      '-a', ACCOUNT, '-s', SERVICE, '-w', key,
    ]);
    return;
  }
  if (os === 'win32') {
    execFileSync('cmdkey', [`/add:${SERVICE}`, `/user:${ACCOUNT}`, `/pass:${key}`]);
    return;
  }
  // Linux — pipe key via stdin so it never appears in argv
  const result = spawnSync(
    'secret-tool',
    ['store', '--label', 'JumpCloud MCP API Key', 'service', SERVICE, 'account', ACCOUNT],
    { input: key, encoding: 'utf8' }
  );
  if (result.status !== 0) throw new Error(result.stderr ?? 'secret-tool failed');
}

export function deleteKeyFromKeychain(): void {
  try {
    const os = platform();
    if (os === 'darwin') {
      execFileSync('security', ['delete-generic-password', '-a', ACCOUNT, '-s', SERVICE],
        { stdio: 'pipe' });
    } else if (os === 'win32') {
      execFileSync('cmdkey', [`/delete:${SERVICE}`]);
    } else {
      execFileSync('secret-tool', ['clear', 'service', SERVICE, 'account', ACCOUNT],
        { stdio: 'pipe' });
    }
  } catch { /* already gone */ }
}

// Platform-native credential storage — no npm dependencies.
// macOS  : Keychain via security(1)          — built-in
// Windows: DPAPI-encrypted file in AppData   — built-in, user-scoped
// Linux  : Secret Service via secret-tool    — requires libsecret-tools
import { execFileSync, spawnSync } from 'node:child_process';
import { platform, homedir } from 'node:os';
import { join } from 'node:path';
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';

const SERVICE = 'jumpcloud-mcp';
const ACCOUNT  = 'api-key';

// Windows: store encrypted key in %APPDATA%\jumpcloud-mcp\key.dat (DPAPI-encrypted)
function winKeyPath() {
  return join(homedir(), 'AppData', 'Roaming', 'jumpcloud-mcp', 'key.dat');
}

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
      const b64 = readFileSync(winKeyPath(), 'utf8').trim();
      return execFileSync('powershell', ['-NoProfile', '-Command',
        `[System.Text.Encoding]::UTF8.GetString(` +
        `[System.Security.Cryptography.ProtectedData]::Unprotect(` +
        `[System.Convert]::FromBase64String('${b64}'), $null,` +
        `[System.Security.Cryptography.DataProtectionScope]::CurrentUser))`
      ], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim() || null;
    }

    // Linux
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
    const dir = join(homedir(), 'AppData', 'Roaming', 'jumpcloud-mcp');
    mkdirSync(dir, { recursive: true });
    const b64 = execFileSync('powershell', ['-NoProfile', '-Command',
      `[System.Convert]::ToBase64String(` +
      `[System.Security.Cryptography.ProtectedData]::Protect(` +
      `[System.Text.Encoding]::UTF8.GetBytes('${key}'), $null,` +
      `[System.Security.Cryptography.DataProtectionScope]::CurrentUser))`
    ], { encoding: 'utf8' }).trim();
    writeFileSync(winKeyPath(), b64, { mode: 0o600 });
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
      rmSync(winKeyPath(), { force: true });
    } else {
      execFileSync('secret-tool', ['clear', 'service', SERVICE, 'account', ACCOUNT],
        { stdio: 'pipe' });
    }
  } catch { /* already gone */ }
}

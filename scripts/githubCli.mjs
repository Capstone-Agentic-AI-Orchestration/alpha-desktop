import fs from 'node:fs';
import path from 'node:path';

/** Use the checksum-pinned GitHub CLI for the host running a release script. */
export function githubCli(desktop, platform = process.platform, arch = process.arch) {
  const target = platform === 'win32'
    ? 'win32-x64'
    : platform === 'darwin' && ['arm64', 'x64'].includes(arch)
      ? `darwin-${arch}`
      : null;
  if (!target) return 'gh';

  const executable = path.join(
    desktop,
    'vendor',
    'gh',
    target,
    platform === 'win32' ? 'gh.exe' : 'gh'
  );
  return fs.existsSync(executable) ? executable : 'gh';
}

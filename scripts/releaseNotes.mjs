/**
 * The text on a release page, because the download ends in a security dialog.
 *
 * Alpha carries no code-signing signature, so the first thing anyone sees after
 * clicking Download is Windows announcing that it "protected your PC" -- beside
 * an empty release page, which reads as confirmation that something is wrong.
 * It is not: SmartScreen warns about every binary it has no publisher for. The
 * page people are already looking at is the cheapest place to say so, and a
 * certificate -- the only thing that removes the dialog -- is a yearly cost.
 *
 * The checksums are the part that is actually verifiable. Lacking a signature,
 * they are what lets someone confirm the installer they hold is the one this
 * build produced, byte for byte.
 *
 * Separate from release.mjs so it can be run against a release that already
 * exists, rather than only ever on the way out of a twenty-minute build.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { githubCli } from './githubCli.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const gh = githubCli(path.resolve(here, '..'));

const sha256 = async (file) => {
  const hash = createHash('sha256');
  // Streamed rather than read whole: these run to ~93MB each.
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest('hex');
};

/** The built installers for this version, newest build first is irrelevant -- name order is stable. */
export function artifactsFor(releaseDir, version) {
  return fs
    .readdirSync(releaseDir)
    .filter(name => /\.(?:exe|dmg)$/i.test(name) && name.includes(version))
    .sort();
}

export async function buildNotes(releaseDir, version) {
  const artifacts = artifactsFor(releaseDir, version);
  if (!artifacts.length) throw new Error(`no Windows installer or macOS disk image for ${version} in ${releaseDir}`);

  const sums = [];
  for (const name of artifacts) {
    sums.push('| `' + name + '` | `' + (await sha256(path.join(releaseDir, name))) + '` |');
  }

  const windowsInstaller = artifacts.find(name => /\.exe$/i.test(name) && /setup/i.test(name));
  const macDiskImage = artifacts.find(name => /\.dmg$/i.test(name));

  return [
    '## Install',
    '',
    ...(windowsInstaller ? [
      '### Windows',
      '',
      'For a first installation or recovery, download **' + windowsInstaller + '** below and run it.',
      '',
      'Windows may show **"Windows protected your PC"** because Alpha is not yet code signed. Click',
      '**More info**, then **Run anyway**.',
      ''
    ] : []),
    ...(macDiskImage ? [
      '### macOS',
      '',
      'Download **' + macDiskImage + '**, open the disk image, and drag Alpha into Applications.',
      'This Mac build is unsigned and is not notarized. After you first try to open Alpha, go to',
      '**System Settings → Privacy & Security**, scroll to Security, choose **Open Anyway**, then',
      'confirm **Open**. Only approve the app if you trust this release and have verified its checksum.',
      'To update, quit Alpha, download the latest DMG, and replace Alpha in Applications. Updates',
      'must be installed manually while this build is unsigned.',
      ''
    ] : []),
    '',
    '## Updates',
    '',
    'Windows installer copies check for updates before opening the workspace. An available update',
    'downloads and installs automatically, then Alpha relaunches. You do not need to download or run',
    'Setup to update an existing Windows installation.',
    '',
    'Unsigned macOS builds do not use automatic updates. Install a new Mac version from its DMG',
    'using the steps above.',
    '',
    'Alpha 2.2.0 and earlier Windows builds may show their existing Restart now/Later prompt',
    'once. The update then installs without the Setup wizard; later updates run',
    'automatically at launch.',
    '',
    'Portable copies do not update themselves; download a new portable build',
    'when you want to update.',
    '',
    '## Verify what you downloaded',
    '',
    'Use `Get-FileHash <file> -Algorithm SHA256` on Windows or `shasum -a 256 <file>` on macOS.',
    'The result should match the line for that file below.',
    '',
    '| File | SHA-256 |',
    '| :--- | :--- |',
    ...sums,
    ''
  ].join('\n');
}

/**
 * Put those notes on the release. Returns how many files were checksummed.
 *
 * `gh` rather than a fetch: it is already how this script authenticates, and a
 * release edit is not worth a second way of talking to GitHub.
 */
export async function publishReleaseNotes({ desktop, version, tag, repo, token }) {
  const releaseDir = path.join(desktop, 'release');
  const notes = await buildNotes(releaseDir, version);

  const notesFile = path.join(releaseDir, 'release-notes.md');
  fs.writeFileSync(notesFile, notes);
  execFileSync(gh, ['release', 'edit', tag, '--repo', repo, '--notes-file', notesFile], {
    windowsHide: true,
    env: { ...process.env, GH_TOKEN: token }
  });

  return artifactsFor(releaseDir, version).length;
}

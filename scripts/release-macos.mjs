/** Build and attach the macOS app to the Windows release for this version. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { githubCli } from './githubCli.mjs';
import { publishReleaseNotes } from './releaseNotes.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(desktop, 'package.json'), 'utf8'));
const publish = Array.isArray(pkg.build?.publish) ? pkg.build.publish[0] : pkg.build?.publish;
const gh = githubCli(desktop);

const die = message => {
  console.error(`\n${message}\n`);
  process.exit(1);
};
const run = (bin, args, env = process.env) => execFileSync(bin, args, {
  cwd: desktop,
  stdio: 'inherit',
  env
});

function findAppBundles(root) {
  const apps = [];
  const visit = directory => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const target = path.join(directory, entry.name);
      if (entry.name === 'Alpha.app') apps.push(target);
      else visit(target);
    }
  };
  visit(root);
  return apps;
}

function verifyMacApp(appPath) {
  run('codesign', ['--verify', '--deep', '--strict', '--verbose=2', appPath]);
  run('spctl', ['--assess', '--type', 'execute', '--verbose=4', appPath]);
  run('xcrun', ['stapler', 'validate', appPath]);
}

if (process.platform !== 'darwin') die('The macOS release must be built on a macOS host.');
if (!publish || publish.provider !== 'github' || !publish.owner || !publish.repo) {
  die('package.json must configure the GitHub release owner and repository.');
}
if (!process.env.CSC_LINK || !process.env.CSC_KEY_PASSWORD
  || !process.env.APPLE_API_KEY || !process.env.APPLE_API_KEY_ID || !process.env.APPLE_API_ISSUER) {
  die(
    'A public macOS release requires a Developer ID certificate and Apple notarization API key. ' +
    'Configure CSC_LINK, CSC_KEY_PASSWORD, APPLE_API_KEY, APPLE_API_KEY_ID, and APPLE_API_ISSUER.'
  );
}

const repo = `${publish.owner}/${publish.repo}`;
const version = pkg.version;
const tag = `v${version}`;
const token = process.env.GH_TOKEN?.trim() || (() => {
  try { return execFileSync(gh, ['auth', 'token'], { encoding: 'utf8' }).trim(); }
  catch { return ''; }
})();
if (!token) die('Not signed in to GitHub. Set GH_TOKEN or run `gh auth login`.');

let release;
try {
  release = JSON.parse(execFileSync(gh, [
    'release', 'view', tag, '--repo', repo, '--json', 'tagName,isDraft,assets'
  ], { encoding: 'utf8', env: { ...process.env, GH_TOKEN: token } }));
} catch (error) {
  die(`The Windows release ${tag} must exist before its macOS assets can be attached: ${error.message}`);
}
if (!release.isDraft) {
  die(`Refusing to replace macOS assets on the already-published ${tag}; prepare a new version first.`);
}
const requiredWindowsAssets = [
  `Alpha-Setup-${version}.exe`,
  `Alpha-Portable-${version}.exe`,
  'latest.yml'
];
const missingWindows = requiredWindowsAssets.filter(name =>
  !release.assets.some(asset => asset.name === name && asset.state === 'uploaded')
);
if (missingWindows.length) die(`${tag} is missing its Windows release assets: ${missingWindows.join(', ')}`);

console.log(`Building Alpha ${version} for universal macOS (Intel and Apple Silicon).`);
run('npm', ['run', 'prepare:build'], {
  ...process.env,
  GH_TOKEN: token,
  ALPHA_ORCHESTRATION_ENABLED: '1',
  ALPHA_REQUIRE_CLOUD_SIGN_IN: '1',
  ALPHA_REQUIRE_SUPABASE_VERIFY: '1'
});
run('npx', [
  'electron-builder', '--mac', '--universal', '--publish', 'always',
  '-c.mac.forceCodeSigning=true',
  '-c.mac.notarize=true'
], {
  ...process.env,
  GH_TOKEN: token,
  ALPHA_ORCHESTRATION_ENABLED: '1'
});

const releaseDir = path.join(desktop, 'release');
const appBundles = findAppBundles(releaseDir);
if (appBundles.length !== 1) {
  die(`Expected one packaged Alpha.app to verify, found ${appBundles.length}.`);
}
console.log('\nVerifying the signed and notarized macOS app before publishing.');
verifyMacApp(appBundles[0]);

fs.mkdirSync(releaseDir, { recursive: true });
run(gh, [
  'release', 'download', tag, '--repo', repo,
  '--pattern', '*.exe', '--clobber', '--dir', releaseDir
], { ...process.env, GH_TOKEN: token });

const expectedMacAssets = [
  `Alpha-${version}-universal.dmg`,
  `Alpha-${version}-universal.zip`,
  'latest-mac.yml'
];
const missingFiles = expectedMacAssets.filter(name => !fs.existsSync(path.join(releaseDir, name)));
if (missingFiles.length) die(`The macOS build did not produce these expected files: ${missingFiles.join(', ')}`);

const uploaded = JSON.parse(execFileSync(gh, [
  'release', 'view', tag, '--repo', repo, '--json', 'assets'
], { encoding: 'utf8', env: { ...process.env, GH_TOKEN: token } })).assets;
const missingUploads = expectedMacAssets.filter(name =>
  !uploaded.some(asset => asset.name === name && asset.state === 'uploaded')
);
if (missingUploads.length) die(`${tag} is missing uploaded macOS assets: ${missingUploads.join(', ')}`);

const macUpdateInfo = fs.readFileSync(path.join(releaseDir, 'latest-mac.yml'), 'utf8');
if (!macUpdateInfo.includes(`version: ${version}`)
  || !macUpdateInfo.includes(`Alpha-${version}-universal.zip`)) {
  die('latest-mac.yml does not describe this version and universal update archive.');
}

await publishReleaseNotes({ desktop, version, tag, repo, token });
if (release.isDraft) {
  run(gh, ['release', 'edit', tag, '--repo', repo, '--draft=false'], {
    ...process.env,
    GH_TOKEN: token
  });
  console.log(`\nAttached and verified Windows and macOS assets before publishing ${tag}.`);
} else {
  console.log(`\nAttached and verified the macOS DMG and updater archive on ${tag}.`);
}

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('release notes give accurate unsigned Mac install and update steps', async t => {
  const releaseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alpha-release-notes-'));
  t.after(() => fs.rmSync(releaseDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(releaseDir, 'Alpha-Setup-2.4.78.exe'), 'windows installer');
  fs.writeFileSync(path.join(releaseDir, 'Alpha-2.4.78-universal.dmg'), 'macOS installer');

  const { buildNotes } = await import('../scripts/releaseNotes.mjs');
  const notes = await buildNotes(releaseDir, '2.4.78');

  assert.match(notes, /This Mac build is unsigned and is not notarized/);
  assert.match(notes, /System Settings → Privacy & Security/);
  assert.match(notes, /Updates\s+must be installed manually while this build is unsigned/);
  assert.match(notes, /Windows installer copies check for updates before opening the workspace/);
  assert.doesNotMatch(notes, /This Mac build is signed and notarized/);
});

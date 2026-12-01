# macOS desktop builds

Alpha builds a universal Mac app for Intel and Apple Silicon. A release includes
a `.dmg` for installation, a `.zip` archive, and `latest-mac.yml`. While Mac
builds are unsigned, the ZIP and update metadata are retained as build outputs
but are not used for automatic installation.

## Build locally

On a Mac, install dependencies in `alpha-desktop`, `alpha-fe-main`, and
`alpha-be-main`, provide the same public build settings used by the Windows
release (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and the other desktop settings),
then run:

```sh
npm run dist:mac
```

The app and updater files are written to `alpha-desktop/release/`. The prepare
step downloads checksum-pinned GitHub CLI binaries for both Mac architectures.
When `ALPHA_CLOUD_API` is not set, the build uses the documented production
API (`https://alpha-fe-main.vercel.app/api`). A distributable Mac build stops
unless Supabase accepts the configured public database key and this API returns
the GitHub OAuth client id. This prevents a packaged app from opening in local
only mode without access to the shared team board.

## Automated releases

The Desktop Release workflow builds Windows on a Windows runner, then builds
the universal Mac app on a native macOS runner. The GitHub release stays in
draft until both platforms' installers and update metadata have been uploaded
and checked.

GitHub releases are currently unsigned and do not require Apple Developer
credentials. The app is checked as a universal bundle with the expected version,
bundle identifier, and icon before its DMG is published.

macOS may block the first launch because the app is not signed or notarized. If
you trust the downloaded release, first verify its SHA-256 checksum from the
release page. After trying to open Alpha, go to **System Settings → Privacy &
Security**, scroll to **Security**, click **Open Anyway**, and confirm **Open**.
Apple saves that choice as an exception for the app. A newly downloaded version
may need the same approval. See [Apple's instructions for safely opening apps](https://support.apple.com/en-us/102445).

Unsigned Mac builds do not install updates automatically. Quit Alpha, download
the latest DMG from the GitHub releases page, open it, and replace Alpha in
Applications. Windows installer copies continue to update automatically.

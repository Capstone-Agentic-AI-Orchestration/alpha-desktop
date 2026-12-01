# macOS desktop builds

Alpha builds a universal Mac app for Intel and Apple Silicon. A release includes
a `.dmg` for first installs, a `.zip` update payload, and `latest-mac.yml` for
the launch updater.

## Build locally

On a Mac, install dependencies in `alpha-desktop`, `alpha-fe-main`, and
`alpha-be-main`, provide the same public build settings used by the Windows
release, then run:

```sh
npm run dist:mac
```

The app and updater files are written to `alpha-desktop/release/`. The prepare
step downloads checksum-pinned GitHub CLI binaries for both Mac architectures.

## Automated releases

The Desktop Release workflow builds Windows on a Windows runner, then builds
the universal Mac app on a native macOS runner. The GitHub release stays in
draft until both platforms' installers and update metadata have been uploaded
and checked.

Mac signing is optional for internal builds. To sign and notarize distributed
releases, configure these repository secrets:

- `APPLE_DEVELOPER_ID_CERTIFICATE`: base64-encoded Developer ID Application
  `.p12` certificate.
- `APPLE_DEVELOPER_ID_PASSWORD`: password for the `.p12` certificate.
- `APPLE_API_KEY_BASE64`, `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`: App Store
  Connect API key credentials for notarization.
- `APPLE_TEAM_ID`: Apple Developer team ID, if required by the account setup.

Without signing credentials, the Mac app is built unsigned and macOS may ask
the user to approve the first launch in Privacy & Security. With both signing
and notarization credentials configured, electron-builder signs and notarizes
the app as part of the release.

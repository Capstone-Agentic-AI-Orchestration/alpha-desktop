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
When `ALPHA_CLOUD_API` is not set, the build uses the documented production
API (`https://alpha-fe-main.vercel.app/api`). Release builds also verify that
this API returns the GitHub OAuth client id before creating installers.

## Automated releases

The Desktop Release workflow builds Windows on a Windows runner, then builds
the universal Mac app on a native macOS runner. The GitHub release stays in
draft until both platforms' installers and update metadata have been uploaded
and checked.

Local internal builds may be unsigned. Every GitHub release must be signed and
notarized; the workflow stops before building installers if any credential is
missing, then verifies the app signature and Apple's stapled notarization
ticket before publishing.

Configure these repository secrets for releases:

- `APPLE_DEVELOPER_ID_CERTIFICATE`: base64-encoded Developer ID Application
  `.p12` certificate.
- `APPLE_DEVELOPER_ID_PASSWORD`: password for the `.p12` certificate.
- `APPLE_API_KEY_BASE64`, `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`: App Store
  Connect API key credentials for notarization.
- `APPLE_TEAM_ID` is not needed when the App Store Connect API key is used.

The `.p12` must contain a **Developer ID Application** certificate and be
base64-encoded for `APPLE_DEVELOPER_ID_CERTIFICATE`. `APPLE_API_KEY_BASE64` is
the one-line base64 encoding of the App Store Connect `.p8` key. Store all five
values as GitHub Actions repository secrets; never commit them to the repo.

The first signed release must be installed from its DMG because the previous
unsigned app cannot receive an in-place signed update. After that install, the
app checks for updates before opening the workspace and installs updates
automatically.

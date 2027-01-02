# GitHub quality gates and release automation

This repository uses GitHub Actions to make changes safer to review and to produce repeatable test builds.

## Pull request checks

- **Dungeon regression tests** run the Node syntax checks and complete Node test suite on Node 22 and 24.
- **Mobile browser smoke tests** exercise the iPhone-sized WebKit and Android-sized Chromium projects, including save-upgrade coverage.
- **Gameplay visual evidence** captures real game scenes in both browser engines when game code, styles, browser tests, or visual assets change. The evidence is uploaded as a workflow artifact for review; it is not a pixel-diff baseline and does not replace hands-on device testing.
- **CodeQL** performs scheduled and pull-request JavaScript/TypeScript security analysis with the extended query set.
- **Dependabot** checks npm and GitHub Actions dependencies weekly and groups routine updates.

## Tagged preview releases

Pushing a version tag beginning with `v` starts the release workflow. It runs `npm test`, packages the static game shell using the isolated preview packager, uploads a 90-day artifact, and attaches the package to a GitHub Release with generated notes.

The package is a **test preview**, not a production deployment. It intentionally excludes the hosted co-op relay. Host it on a separate HTTPS origin and use a fresh test campaign. Never clear production website data to test a preview.

## Review and device acceptance

A green workflow is necessary but not sufficient for release. Review the exact commit and artifacts, test save migration and co-op with at least two clients, and complete physical iPhone acceptance before distributing a build. No workflow auto-merges or deploys the game.

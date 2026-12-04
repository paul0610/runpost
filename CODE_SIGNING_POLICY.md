# Code signing policy

Free code signing on Windows provided by [SignPath.io](https://signpath.io), certificate by
[SignPath Foundation](https://signpath.org).

This document is the public code signing policy that SignPath Foundation requires from every
project it sponsors. It says what is signed, who may sign, how a release gets signed, and what the
software does with your data.

## What is signed

Only the Windows binaries, built by GitHub Actions from this public repository on GitHub-hosted
runners, from a `v*` tag on the `main` branch:

| File in the release | What it is |
|---|---|
| `RunPost_<version>_x64-setup.exe` | NSIS installer (installs for the current user, no admin) |
| `RunPost_<version>_x64-portable.exe` | The desktop app, `runpost_app.exe`, runnable without installing |
| `runpost_mcp_<version>_windows-x64.exe` | The CLI and MCP server, `runpost_mcp.exe` |

The installer also carries `runpost_mcp.exe` next to the app; that copy is the same signed binary.

macOS and Linux builds are not signed through SignPath (SignPath signs Windows Authenticode only).

## Who can sign

Signing requests are submitted automatically by the release workflow
([.github/workflows/release.yml](.github/workflows/release.yml)). No release is signed without a
manual approval by a project approver in SignPath. The team, as registered in SignPath:

| Role | Who | Responsibility |
|---|---|---|
| Author | [Paul Rojas](https://github.com/paul0610) | Writes and merges the code, tags releases |
| Reviewer | [Paul Rojas](https://github.com/paul0610) | Reviews pull requests before they reach `main` |
| Approver | [Paul Rojas](https://github.com/paul0610) | Approves each signing request after checking that it comes from the expected tag and build |

RunPost is maintained by one person today. When more maintainers join, they are added here and in
SignPath before they get any role. All accounts involved have multi-factor authentication enabled
on GitHub and SignPath.

## How a release gets signed

1. A tag `v<version>` is pushed; the version must match `apps/desktop/src-tauri/tauri.conf.json`.
2. GitHub Actions builds the UI, the CLI and the Tauri app on a GitHub-hosted Windows runner, from
   the tagged commit, with pinned actions and a pinned Rust toolchain. Nothing is built on private
   machines.
3. The workflow uploads the unsigned Windows files as a GitHub artifact and submits a signing
   request to SignPath with the official `signpath/github-action-submit-signing-request` action.
   SignPath verifies the artifact's origin (repository, commit, workflow) through GitHub, not through
   anything the build script says.
4. An approver reviews the request in SignPath (right repository, right tag, expected files) and
   approves or rejects it. Unapproved requests expire unsigned.
5. SignPath signs the files with the SignPath Foundation certificate and timestamps them. The
   workflow downloads the signed files and publishes them, with `SHA256SUMS.txt`, in the GitHub
   release.

The published binaries therefore show **SignPath Foundation** as the verified publisher. Unsigned
builds (for example from a pull request or a local `cargo build`) show no publisher.

## Privacy policy

RunPost does not collect, transmit or sell any user data. It has no telemetry, no analytics, no
crash reporting and no account. The only network traffic RunPost generates is the HTTP requests you
or your agent explicitly send to the APIs you choose, plus the OAuth flows you configure. The
application does not phone home to check for updates. Details on the local-only design are in
[SECURITY.md](SECURITY.md).

## Changes to this policy

Any change to the team, the signed files or the process is made in this file in a pull request to
`main`, dated in the history below, and mirrored in the SignPath project settings.

- 2026-12-04: first version, prepared for the SignPath Foundation application.

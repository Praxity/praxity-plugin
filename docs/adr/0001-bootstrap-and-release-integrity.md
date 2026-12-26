# 0001: Bootstrap and release integrity

## Status

Accepted. Records existing behaviour.

## Context

The bootstrap must select a trusted runtime before Node validation can run. Published packs must be independently verifiable and recover after interruption.

## Decision

- `install.sh` assigns the canonical home to `INSTALL_HOME` and calls `contained` from `scripts/install-paths.sh` to reject symlink descendants before writes. Its top-level platform-selection branch detects a translated Apple Silicon shell and selects native runtimes, because that shell reports x86_64. Its install plan still verifies the cached Node archive even after bootstrap verification; only duplicate logging is suppressed.

- `src/install.mjs` calls `inspectStage` at the start of its `command === 'finalize'` branch to check artifact ancestors before generated writes. That branch writes wrappers relative to the installed pack, because staging paths disappear after activation; the shared Node also runs Check's compiled entry.

- `src/manifest.mjs` `manifestBumpError` requires a version change whenever manifest content changes. An installed pack rejects different manifest bytes under an existing version, so unchanged versions cannot deliver changed pins.

- `src/cli.mjs` `runCli` rollback uses no installer timeout. A loaded Mac took 42 seconds in the original implementation record; killing installation midway requires recovery on the next run.

- `try.sh` `main` contains the piped script body in a function and gives children null stdin. A child reading stdin could otherwise consume script text before sh reads it. It allows a Studio trial after an installer doctor failure if the launcher exists, because optional components can fail independently. The session-bearing URL is opened directly and is not included in user-facing output.

Sources: [install.sh](https://github.com/Praxity/rubato/blob/d69cdbaf33839355ac1871377cdadaa05d5f2810/install.sh), [src/install.mjs](https://github.com/Praxity/rubato/blob/d69cdbaf33839355ac1871377cdadaa05d5f2810/src/install.mjs), [src/manifest.mjs](https://github.com/Praxity/rubato/blob/d69cdbaf33839355ac1871377cdadaa05d5f2810/src/manifest.mjs), [src/cli.mjs](https://github.com/Praxity/rubato/blob/d69cdbaf33839355ac1871377cdadaa05d5f2810/src/cli.mjs), [try.sh](https://github.com/Praxity/rubato/blob/d69cdbaf33839355ac1871377cdadaa05d5f2810/try.sh), [test/launcher.test.mjs](https://github.com/Praxity/rubato/blob/d69cdbaf33839355ac1871377cdadaa05d5f2810/test/launcher.test.mjs). These are the implementation and test records before comment removal.

## Publishing and update removed, 2026-12-25

`v0.1.1` is the last packaged release. The script that published packs, the CI job that staged its draft assets and `praxity update` are gone. The update command followed published releases only, and it now stops with "Invalid official stable release". A person updates by running `install.sh` from a newer checkout, which verifies every archive against `pack.json`. Installed packs carry their own code and keep working.

## Consequences

Changes to packaging must preserve containment, verification order and interrupted-install recovery. The bootstrap remains independent of development dependencies.

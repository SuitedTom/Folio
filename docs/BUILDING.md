# Building Folio.elf (PS5 14.42)

## Layout of the repository

```
theme/                 the Home script (theme.js) and the web editor (editor.html)
src/source/folio/      the Folio.elf payload (injector + watcher)
src/source/shellui/    the module injected into ShellUI
src/source/libonion_*, libNineS/   OnionHEN libraries Folio uses
scripts/build_folio.sh            builds the ELF
scripts/make_update_manifest.py   signs an update
```

## Requirements

Linux (or WSL2 on Windows), with:

- the **PS5 payload SDK** in `/opt/ps5-payload-sdk` (or set `PS5_PAYLOAD_SDK`), including its homebrew libraries (libcurl, OpenSSL, zlib — from `ps5-payload-dev/pacbrew-repo` `ps5-payload-dev.tar.gz`) **upgraded with `ps5-payload-dev/sdk` `main`** so the CRT includes PS5 **14.42** kernel offsets,
- **LLVM/clang 18** (`clang-18`, `lld-18`, `llvm-18`), **cmake**, **ninja**, **python3** (with `pyelftools`),
- **Node.js**, only for the tests.

## Build

```bash
./scripts/build_folio.sh          # -> release/Folio.elf
./scripts/build_folio.sh --diag   # -> release/Folio-diag.elf
```

The output is `release/Folio.elf` (or `release/Folio-diag.elf` with `--diag`). The first run configures the CMake tree and builds the `folio` target. The script also regenerates the three embedded files from `theme/`:

- `theme_default_js.hpp` (the stock theme),
- `theme_web_page.hpp` (the editor),
- `folio_particle_textures.hpp` (the particle style textures).

Run it again after every change to `theme/`.

## Tests (no PS5 needed)

```bash
cd theme
node --check theme.js
THEME_APP=home node theme_harness.js theme.js     # also: hub, settings, trophy
python3 editor_mock_server.py editor.html theme.js 4444   # then open http://localhost:4444
```

The harness prints what the theme applied and `"errors": 0` when nothing failed.

## Versions

The workflow sets them: version `0.1.<run number>`, build `452 + run number`. Local builds use the values in `src/source/shellui/include/folio_brand.hpp`.

## Release and signed update (Android, Termux)

1. GitHub > Actions > Build Folio > Run workflow, tick **Publish a GitHub release**. Note the version (`0.1.N`) under Releases.
2. In Termux (replace `0.1.N`):

```bash
pkg install python openssl-tool curl
curl -LO https://github.com/SuitedTom/Folio/releases/download/v0.1.N/Folio.elf
curl -LO https://raw.githubusercontent.com/SuitedTom/Folio/main/scripts/make_update_manifest.py
python make_update_manifest.py --elf Folio.elf --version 0.1.N --key ~/update_ed25519.pem --notes "What changed" --out latest.json
cat latest.json
```

3. Copy the printed text into `update/latest.json` on GitHub (first time: Add file > Create new file, name it `update/latest.json`; later: edit it). Commit.

Never upload the `.pem` file.

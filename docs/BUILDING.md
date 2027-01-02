# Building Folio.elf (PS5 14.42)

## Layout of the repository

```
theme/                 the Home script (theme.js), modular editor/ sources (css, js, and the fonts and pictures in assets/), build_editor.py, and generated editor.html
src/source/folio/      the Folio.elf payload (injector + watcher)
src/source/shellui/    the module injected into ShellUI
src/source/libonion_*, libNineS/   OnionHEN libraries Folio uses
scripts/build_folio.sh            builds the ELF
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

The output is `release/Folio.elf` (or `release/Folio-diag.elf` with `--diag`). The first run configures the CMake tree and builds the `folio` target. The script also runs `theme/build_editor.py` (assembling `theme/editor/` into `theme/editor.html`, one file with its fonts and pictures inside) and regenerates the three embedded files from `theme/`:

- `theme_default_js.hpp` (the stock theme),
- `theme_web_page.hpp` (the editor),
- `folio_particle_textures.hpp` (the particle style textures).

Run it again after every change to `theme/` (or edit inside `theme/editor/` and run `python3 theme/build_editor.py` before previewing with `editor_mock_server.py`).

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

## Release

1. GitHub > Actions > Build Folio > Run workflow. Every successful run publishes a pre-release; tick **Full release** to publish it as the latest release instead.
2. Users download `Folio.elf` from [Releases](https://github.com/SuitedTom/Folio/releases) and send it to port 9021. Rebooting first is safest. Folders stay, since they are saved in `/data/Folio/`.

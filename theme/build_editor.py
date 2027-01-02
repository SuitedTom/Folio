#!/usr/bin/env python3
"""Assemble theme/editor/* into the single self-contained theme/editor.html.

The PS5 serves one embedded HTML file (generated into theme_web_page.hpp by
gen_theme_header.py), so edit the modular files under theme/editor/ and run
this script to rebuild theme/editor.html.

{{data:assets/name.ext}} in the CSS, the JS or the shell becomes that file as
a data: address (the fonts and the pictures of the page).
"""
from base64 import b64encode
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
EDITOR = HERE / "editor"
SHELL = EDITOR / "shell.html"
CSS_DIR = EDITOR / "css"
JS_DIR = EDITOR / "js"
OUT = HERE / "editor.html"

CSS_MARK = "/*__FOLIO_EDITOR_CSS__*/\n"
JS_MARK = "/*__FOLIO_EDITOR_JS__*/\n"
ASSET = re.compile(r"\{\{data:([\w./-]+)\}\}")
TYPES = {".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"}


def read_parts(folder: Path, pattern: str) -> str:
    files = sorted(folder.glob(pattern))
    if not files:
        sys.exit(f"build_editor.py: no {pattern} files in {folder}")
    chunks = []
    for f in files:
        text = f.read_text(encoding="utf-8")
        if text and not text.endswith("\n"):
            text += "\n"
        chunks.append(text)
    return "".join(chunks)


def data_address(m: "re.Match[str]") -> str:
    f = EDITOR / m.group(1)
    if f.suffix not in TYPES or not f.is_file():
        sys.exit(f"build_editor.py: cannot use {m.group(1)} (missing, or not one of {' '.join(TYPES)})")
    return f"data:{TYPES[f.suffix]};base64,{b64encode(f.read_bytes()).decode('ascii')}"


def main() -> None:
    shell = SHELL.read_text(encoding="utf-8")
    if shell.count(CSS_MARK) != 1 or shell.count(JS_MARK) != 1:
        sys.exit("build_editor.py: shell.html must contain each placeholder exactly once")
    css = read_parts(CSS_DIR, "*.css")
    js = read_parts(JS_DIR, "*.js")
    out = shell.replace(CSS_MARK, css, 1).replace(JS_MARK, js, 1)
    out = ASSET.sub(data_address, out)
    OUT.write_text(out, encoding="utf-8", newline="\n")
    print(f"build_editor.py: wrote {OUT.name} ({len(out.encode('utf-8'))} bytes)")


if __name__ == "__main__":
    main()

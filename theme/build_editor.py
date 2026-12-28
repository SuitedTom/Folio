#!/usr/bin/env python3
"""Assemble theme/editor/* into the single self-contained theme/editor.html.

The PS5 serves one embedded HTML file (generated into theme_web_page.hpp by
gen_theme_header.py), so edit the modular files under theme/editor/ and run
this script to rebuild theme/editor.html.
"""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
EDITOR = HERE / "editor"
SHELL = EDITOR / "shell.html"
CSS_DIR = EDITOR / "css"
JS_DIR = EDITOR / "js"
OUT = HERE / "editor.html"

CSS_MARK = "/*__FOLIO_EDITOR_CSS__*/\n"
JS_MARK = "/*__FOLIO_EDITOR_JS__*/\n"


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


def main() -> None:
    shell = SHELL.read_text(encoding="utf-8")
    if shell.count(CSS_MARK) != 1 or shell.count(JS_MARK) != 1:
        sys.exit("build_editor.py: shell.html must contain each placeholder exactly once")
    css = read_parts(CSS_DIR, "*.css")
    js = read_parts(JS_DIR, "*.js")
    out = shell.replace(CSS_MARK, css, 1).replace(JS_MARK, js, 1)
    OUT.write_text(out, encoding="utf-8", newline="\n")
    print(f"build_editor.py: wrote {OUT.name} ({len(out.encode('utf-8'))} bytes)")


if __name__ == "__main__":
    main()

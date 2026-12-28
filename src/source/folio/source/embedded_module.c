/* ZhiThemes — PS5 Home theme engine.
   Copyright (C) 2026 Zhi (ZhiThemes author)

This program is free software; you can redistribute it and/or modify it
under the terms of the GNU General Public License as published by the
Free Software Foundation; either version 3, or (at your option) any
later version. See LICENSE and NOTICE.  */

/* Folio: the theme module injected into SceShellUI. */
#ifndef FOLIO_SHELLUI_ELF
#define FOLIO_SHELLUI_ELF "../bin/folio_shellui.elf"
#endif

__asm__(
    ".global folio_shellui_elf_start\n"
    ".type   folio_shellui_elf_start, @object\n"
    ".align  16\n"
    "folio_shellui_elf_start:\n"
    ".incbin \"" FOLIO_SHELLUI_ELF "\"\n"
    "folio_shellui_elf_end:\n"
    ".global folio_shellui_elf_size\n"
    ".type   folio_shellui_elf_size, @object\n"
    ".align  4\n"
    "folio_shellui_elf_size:\n"
    ".int    folio_shellui_elf_end - folio_shellui_elf_start\n");

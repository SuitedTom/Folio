/* ZhiThemes — PS5 Home theme engine.
   Copyright (C) 2026 Zhi (ZhiThemes author)

This program is free software; you can redistribute it and/or modify it
under the terms of the GNU General Public License as published by the
Free Software Foundation; either version 3, or (at your option) any
later version. See LICENSE and NOTICE.  */

/* Where the theme keeps its files: OnionHEN's folder, or Folio' own
   (/data/Folio) when built as the standalone Folio module. */
#pragma once

#if defined(FOLIO) && FOLIO
#define FOLIO_DIR "/user/data/Folio"
#else
#define FOLIO_DIR "/user/data/OnionHEN"
#endif

/* /data/Folio holds only these three folders and a few small
   files (active_theme.txt, steamgrid.key, watcher.pid, inject_delay,
   inject_count, debug.on, session.open):
     Assets/  the user's own files, shared by every theme (custom tiles,
              game backgrounds, folder icons, avatars, cache)
     Themes/  <Name>.ztheme + <Name>/ (wallpapers, icons, fonts of that theme)
     Logs/    the logs */
#define FOLIO_ASSETS FOLIO_DIR "/Assets"
#define FOLIO_THEMES FOLIO_DIR "/Themes"
#define FOLIO_LOGS FOLIO_DIR "/Logs"

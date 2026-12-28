/* ZhiThemes ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â PS5 Home theme engine.
   Copyright (C) 2026 Zhi (ZhiThemes author)

This program is free software; you can redistribute it and/or modify it
under the terms of the GNU General Public License as published by the
Free Software Foundation; either version 3, or (at your option) any
later version. See LICENSE and NOTICE (additional term under section 7(b):
keep the author attribution).  */

/* Name, author and version shown by the payload, the editor and the logs.
   One place to change them. */
#pragma once

#define FOLIO_NAME "Folio"
#define FOLIO_AUTHOR "SuitedTom (based on ZhiThemes by Zhi)"
/* the workflow writes these: build = 452 + run number */
#define FOLIO_VERSION "0.1.0"
#define FOLIO_BUILD 452
#define FOLIO_STR2(x) #x
#define FOLIO_STR(x) FOLIO_STR2(x)
#define FOLIO_BUILD_TEXT FOLIO_STR(FOLIO_BUILD)
/* the diagnostic build (Folio-diag.elf, CMake FOLIO_DIAG=ON), only for
   studying a new firmware: the normal build + debug mode always on (so the
   D lines also go to the log, not only to the flight recorder), the screen
   dump and the decrypted app bundles always (Dumps/<fw>/), fine start-up
   steps + heartbeat ([boot]), ShellUI thread states and the process list
   ([payload]), ShellUI's modules. All lines in the same folio.log. */
#ifndef FOLIO_DIAG
#define FOLIO_DIAG 0
#endif
#define FOLIO_EDITION (FOLIO_DIAG ? " diag" : "")
/* test builds of the updater only: the module takes ShellUI down 25 s
   after it starts (to test going back to the previous version). Always 0
   in a real build. */
#ifndef FOLIO_CRASH_TEST
#define FOLIO_CRASH_TEST 0
#endif
/* links shown in the editor's About tab; empty = "coming soon" */
#define FOLIO_HOME "https://github.com/SuitedTom/Folio"
#define FOLIO_UPSTREAM "https://github.com/itsRealZhi/ZhiThemes"

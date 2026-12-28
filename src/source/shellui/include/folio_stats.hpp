#pragma once

#include <string>

/* numbers for the debug panel (see folio_stats.cpp) */
void folio_stats_frame();
void folio_stats_set_memory_fns(void *flex_free, void *mono_heap, void *mono_used);
std::string folio_stats_memory_line();
std::string folio_stats_json();

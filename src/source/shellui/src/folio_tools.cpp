/* ZhiThemes — PS5 Home theme engine.
   Copyright (C) 2026 Zhi (ZhiThemes author)

This program is free software; you can redistribute it and/or modify it
under the terms of the GNU General Public License as published by the
Free Software Foundation; either version 3, or (at your option) any
later version. See LICENSE and NOTICE.  */

/* Options menu > Folio > Quick settings / Tools / About: the menu's
   extra data (address of the editor, version, cache size...), the on/off
   fields the menu may change, and the tools (backup and logs to a USB
   stick, screen dump, picture cache, reload). */
#include "folio_storage.hpp"
#include "folio_brand.hpp"
#include "folio_log.hpp"
#include "theme_web.hpp"
#include "folio_stats.hpp"
#include <onion/net.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>
#include <algorithm>
#include <atomic>
#include <mutex>
#include <string>
#include <vector>

namespace {

std::mutex g_tool_lock;
std::string g_tool_busy; /* the tool running now, "" = none */

/* the on/off fields the Quick settings may write (the rest is the editor's) */
const char *const kQuickFields[] = {"tabRecentOn", "tabFavOn", "tabNeverOn",
                                    "hideStore",   "hideAllApps", "hideGallery"};

bool is_dir(const std::string &p) {
  struct stat st = {};
  return stat(p.c_str(), &st) == 0 && S_ISDIR(st.st_mode);
}

/* the first USB stick ShellUI can write to (/usbN; /mnt/usbN is the
   payload's view), "" when none */
std::string usb_target() {
  for (int i = 0; i < 8; ++i) {
    const std::string root = "/usb" + std::to_string(i);
    if (!is_dir(root))
      continue;
    const std::string dir = root + "/Folio";
    if (mkdir(dir.c_str(), 0777) == 0 || errno == EEXIST)
      return root;
    folio_log("tools: %s not writable (errno %d)", root.c_str(), errno);
  }
  return "";
}

bool usb_present() {
  for (int i = 0; i < 8; ++i)
    if (is_dir("/usb" + std::to_string(i)))
      return true;
  return false;
}

std::string stamp() {
  const time_t now = time(nullptr);
  struct tm tm = {};
  gmtime_r(&now, &tm);
  char b[32];
  strftime(b, sizeof(b), "%Y-%m-%d_%H%M%S", &tm);
  return b;
}

bool copy_file(const std::string &from, const std::string &to, long long *bytes) {
  const int in = open(from.c_str(), O_RDONLY);
  if (in < 0)
    return false;
  const int out = open(to.c_str(), O_WRONLY | O_CREAT | O_TRUNC, 0666);
  if (out < 0) {
    close(in);
    return false;
  }
  std::vector<char> buf(1 << 16);
  bool ok = true;
  for (;;) {
    const ssize_t n = read(in, buf.data(), buf.size());
    if (n < 0)
      ok = false;
    if (n <= 0)
      break;
    if (write(out, buf.data(), (size_t)n) != n) {
      ok = false;
      break;
    }
    *bytes += n;
  }
  close(in);
  close(out);
  if (!ok)
    unlink(to.c_str());
  return ok;
}

struct Count {
  int files = 0, failed = 0;
  long long bytes = 0;
};

/* cp -r from to (to is made); .part / .tmp left out */
void copy_tree(const std::string &from, const std::string &to, Count &c, int depth = 0) {
  if (depth > 8)
    return;
  mkdir(to.c_str(), 0777);
  DIR *d = opendir(from.c_str());
  if (!d)
    return;
  std::vector<std::string> names;
  while (dirent *e = readdir(d))
    if (strcmp(e->d_name, ".") != 0 && strcmp(e->d_name, "..") != 0)
      names.push_back(e->d_name);
  closedir(d);
  for (const std::string &n : names) {
    const std::string a = from + "/" + n, b = to + "/" + n;
    struct stat st = {};
    if (stat(a.c_str(), &st) != 0)
      continue;
    if (S_ISDIR(st.st_mode)) {
      copy_tree(a, b, c, depth + 1);
    } else if (S_ISREG(st.st_mode)) {
      const size_t dot = n.rfind('.');
      const std::string ext = dot == std::string::npos ? "" : n.substr(dot);
      if (ext == ".part" || ext == ".tmp")
        continue;
      if (copy_file(a, b, &c.bytes))
        c.files++;
      else
        c.failed++;
    }
  }
}

/* size and number of the files under dir */
void walk(const std::string &dir, long long &bytes, int &files, int depth = 0) {
  if (depth > 8)
    return;
  DIR *d = opendir(dir.c_str());
  if (!d)
    return;
  while (dirent *e = readdir(d)) {
    if (strcmp(e->d_name, ".") == 0 || strcmp(e->d_name, "..") == 0)
      continue;
    const std::string p = dir + "/" + e->d_name;
    struct stat st = {};
    if (stat(p.c_str(), &st) != 0)
      continue;
    if (S_ISDIR(st.st_mode))
      walk(p, bytes, files, depth + 1);
    else if (S_ISREG(st.st_mode)) {
      bytes += st.st_size;
      files++;
    }
  }
  closedir(d);
}

/* deletes the files under dir (the folders stay) */
int clear_tree(const std::string &dir, int depth = 0) {
  if (depth > 8)
    return 0;
  int n = 0;
  DIR *d = opendir(dir.c_str());
  if (!d)
    return 0;
  std::vector<std::string> names;
  while (dirent *e = readdir(d))
    if (strcmp(e->d_name, ".") != 0 && strcmp(e->d_name, "..") != 0)
      names.push_back(e->d_name);
  closedir(d);
  for (const std::string &name : names) {
    const std::string p = dir + "/" + name;
    struct stat st = {};
    if (stat(p.c_str(), &st) != 0)
      continue;
    if (S_ISDIR(st.st_mode))
      n += clear_tree(p, depth + 1);
    else if (unlink(p.c_str()) == 0)
      n++;
  }
  return n;
}

std::string mb(long long bytes) {
  char b[32];
  snprintf(b, sizeof(b), bytes < (10LL << 20) ? "%.1f MB" : "%.0f MB", bytes / 1048576.0);
  return b;
}

std::string jstr(const std::string &s) {
  std::string out = "\"";
  for (unsigned char c : s) {
    if (c == '"' || c == 92) {
      out += (char)92;
      out += (char)c;
    } else if (c >= 0x20)
      out += (char)c;
  }
  return out + "\"";
}

struct Job {
  std::string tool;
  void (*reload)();
};

void finish() {
  std::lock_guard<std::mutex> lock(g_tool_lock);
  g_tool_busy.clear();
}

/* a copy to the stick: Count, or the error text */
std::string to_usb(const std::string &what, const std::vector<std::pair<std::string, std::string>> &items,
                   std::string *where, Count &c) {
  const std::string usb = usb_target();
  if (usb.empty())
    return usb_present() ? "cannot write to the USB stick" : "no USB stick found";
  const std::string base = usb + "/Folio/" + what;
  mkdir(base.c_str(), 0777);
  const std::string dir = base + "/" + stamp();
  if (mkdir(dir.c_str(), 0777) != 0 && errno != EEXIST)
    return "cannot make " + dir + " (errno " + std::to_string(errno) + ")";
  for (const auto &it : items) {
    struct stat st = {};
    if (stat(it.first.c_str(), &st) != 0)
      continue;
    const std::string to = dir + "/" + it.second;
    if (S_ISDIR(st.st_mode))
      copy_tree(it.first, to, c);
    else if (copy_file(it.first, to, &c.bytes))
      c.files++;
    else
      c.failed++;
  }
  *where = dir;
  if (!c.files && c.failed)
    return "nothing could be copied (USB stick full or read only?)";
  return "";
}

void *tool_thread(void *arg) {
  Job *job = (Job *)arg;
  const std::string tool = job->tool;
  void (*reload)() = job->reload;
  delete job;
  Count c;
  std::string where, err;
  const time_t t0 = time(nullptr);
  if (tool == "backup") {
    folio_menu_notify("backing up the themes to the USB stick...");
    err = to_usb("Backup", {{FOLIO_THEMES, "Themes"}, {FOLIO_FAVORITES_FILE, "favorites.txt"},
                            {FOLIO_DIR "/active_theme.txt", "active_theme.txt"}},
                 &where, c);
  } else if (tool == "logs") {
    err = to_usb("Logs", {{FOLIO_LOGS, "Logs"}}, &where, c);
  } else if (tool == "dump") {
    folio_menu_notify("copying the screen dump to the USB stick...");
    err = to_usb("Dumps", {{FOLIO_DIR "/Dumps", "Dumps"}}, &where, c);
    if (err.empty()) {
      /* done: the dump goes off again (it slows every app down) */
      theme_set_bool("screenDump", false);
    }
  } else if (tool == "report") {
    folio_menu_notify("making the problem report...");
    const std::string text = folio_report_text("", "PS5 menu");
    const std::string usb = usb_target();
    /* no stick: in Logs/ (the editor's Logs tab lists it), the 3 newest */
    const std::string dir = usb.empty() ? std::string(FOLIO_LOGS) : usb + "/Folio";
    const std::string file = dir + "/" + folio_report_name();
    const int fd = open(file.c_str(), O_WRONLY | O_CREAT | O_TRUNC, 0666);
    bool ok = fd >= 0;
    if (ok) {
      ok = write(fd, text.data(), text.size()) == (ssize_t)text.size();
      fsync(fd);
      close(fd);
    }
    if (!ok) {
      err = "cannot write " + file;
    } else {
      c.files = 1;
      c.bytes = (long long)text.size();
      where = file;
      if (usb.empty()) {
        std::vector<std::string> old;
        if (DIR *d = opendir(FOLIO_LOGS)) {
          while (dirent *e = readdir(d))
            if (strncmp(e->d_name, "Folio-report-", 17) == 0)
              old.push_back(e->d_name);
          closedir(d);
        }
        std::sort(old.begin(), old.end());
        for (size_t i = 0; i + 3 < old.size(); ++i)
          unlink((std::string(FOLIO_LOGS) + "/" + old[i]).c_str());
      }
    }
  }
  if (!err.empty()) {
    folio_log("tools: %s failed: %s", tool.c_str(), err.c_str());
    folio_menu_notify(tool + ": " + err);
  } else {
    folio_logl('A', "tools: %s -> %s: %d files, %lld bytes, %d failed, %ld s", tool.c_str(), where.c_str(), c.files,
            c.bytes, c.failed, (long)(time(nullptr) - t0));
    /* the stick as the user sees it: /usb1/x -> USB: Folio/... */
    const size_t z = where.find("/Folio/");
    const std::string shown = z == std::string::npos ? where : where.substr(z + 1);
    if (tool == "report")
      folio_menu_notify(where.rfind(FOLIO_LOGS, 0) == 0
                         ? "problem report saved on the PS5 (no USB stick): get it in the editor, Logs tab: " +
                               where.substr(where.rfind('/') + 1)
                         : "problem report saved to USB: " + shown + " (" + mb(c.bytes) + "). Send that file.");
    else
      folio_menu_notify((tool == "backup" ? "themes backed up" : tool == "logs" ? "logs copied" : "screen dump copied") +
                     std::string(" to USB: ") + shown + " (" + std::to_string(c.files) + " files, " + mb(c.bytes) +
                     (c.failed ? ", " + std::to_string(c.failed) + " failed" : "") + ")");
  }
  (void)reload;
  finish();
  return nullptr;
}

} // namespace

std::string folio_tools_json() {
  char ip[ONION_NET_IP_ADDRESS_SIZE] = {};
  const bool net = onion_net_get_ip_address(ip, sizeof(ip)) == ONION_NET_IP_OK;
  long long cache = 0, dumps = 0;
  int cacheFiles = 0, dumpFiles = 0;
  walk(FOLIO_CACHE, cache, cacheFiles);
  walk(FOLIO_DIR "/Dumps", dumps, dumpFiles);
  std::string busy;
  {
    std::lock_guard<std::mutex> lock(g_tool_lock);
    busy = g_tool_busy;
  }
  std::string out = "{\"ip\":" + jstr(net ? ip : "") + ",\"port\":4444";
  out += ",\"version\":" + jstr(FOLIO_VERSION) + ",\"fw\":" + jstr(folio_fw_text());
  out += ",\"usb\":";
  out += usb_present() ? "true" : "false";
  out += ",\"cache\":" + jstr(mb(cache)) + ",\"cacheFiles\":" + std::to_string(cacheFiles);
  out += ",\"dumpFiles\":" + std::to_string(dumpFiles);
  out += ",\"busy\":" + jstr(busy) + "}";
  return out;
}

std::string folio_quick_set(const std::string &key, bool on) {
  bool known = false;
  for (const char *k : kQuickFields)
    if (key == k)
      known = true;
  if (!known)
    return "not a quick setting: " + key;
  if (folio_stock_on())
    return "Folio is off";
  if (!theme_set_bool(key, on))
    return "cannot write the theme file";
  return "";
}

std::string folio_tool_run(const std::string &tool, void (*reload)()) {
  if (tool == "reload") {
    folio_menu_notify("reloading the theme...");
    reload();
    return "";
  }
  if (tool == "cache") {
    long long bytes = 0;
    int files = 0;
    walk(FOLIO_CACHE, bytes, files);
    const int n = clear_tree(FOLIO_CACHE);
    folio_log("tools: picture cache cleared: %d of %d files, %lld bytes", n, files, bytes);
    folio_menu_notify("picture cache cleared (" + std::to_string(n) + " files, " + mb(bytes) +
                   "). The Home makes what it needs again.");
    reload();
    return "";
  }
  /* the screen dump tools are the diagnostic build's (its menu has them) */
  if (!FOLIO_DIAG && (tool == "dump" || tool == "dumpon"))
    return "the screen dump is in Folio-diag.elf only";
  if (tool == "dumpon") {
    if (!theme_set_bool("screenDump", true))
      return "cannot write the theme file";
    folio_menu_notify("screen dump on. Open the screens you want, then Tools > Screen dump to USB again.");
    reload();
    return "";
  }
  if (tool != "backup" && tool != "logs" && tool != "dump" && tool != "report")
    return "unknown tool " + tool;
  {
    std::lock_guard<std::mutex> lock(g_tool_lock);
    if (!g_tool_busy.empty())
      return "wait, " + g_tool_busy + " is still running";
    g_tool_busy = tool;
  }
  pthread_t t;
  Job *job = new Job{tool, reload};
  if (pthread_create(&t, nullptr, tool_thread, job) != 0) {
    delete job;
    finish();
    return "cannot start " + tool;
  }
  pthread_detach(t);
  return "";
}

/* homeui_js_inject.cpp */
std::string folio_theme_values_text(const std::string &src);

std::string folio_report_name() { return "Folio-report-" + stamp() + ".txt"; }

std::string folio_report_text(const std::string &what, const char *from) {
  const std::string theme_text = folio_theme_read();
  const time_t now = time(nullptr);
  struct tm tm = {};
  gmtime_r(&now, &tm);
  char made[40];
  strftime(made, sizeof(made), "%Y-%m-%d %H:%M:%S UTC", &tm);
  timespec up = {};
  clock_gettime(CLOCK_MONOTONIC, &up);
  const long mins = (long)(up.tv_sec / 60);
  std::string r = "Folio problem report\n";
  r += std::string("Made: ") + made + " (" + from + ")\n";
  r += std::string("Folio ") + FOLIO_VERSION + " (build " + std::to_string(FOLIO_BUILD) + ") | PS5 firmware " +
       (folio_fw_text().empty() ? "unknown" : folio_fw_text()) + " | PS5 on for " + std::to_string(mins / 60) + " h " +
       std::to_string(mins % 60) + " min\n";
  r += "Theme in use: " + (folio_stock_on() ? std::string("none (PS5 default)") : folio_theme_name()) + "\n";
  r += "What happened: " + (what.empty() ? std::string("(not written: made from the PS5 menu)") : what) + "\n\n";
  r += "== System ==\n" + folio_sysinfo_json() + "\n" + folio_stats_json() + "\n";
  r += "themes: " + folio_themes_json() + "\n\n";
  r += "== Values of the theme in use (" + folio_theme_name() + ") ==\n" + folio_theme_values_text(theme_text) + "\n";
  r += folio_log_report(3, 4u << 20);
  /* what only the flight recorder has (debug mode off): the keys and the
     newly seen testIDs (focused items) of this session, newest 300 KB */
  const std::string rec = folio_log_recorder_tail(300u << 10);
  r += "\n== Flight recorder of this session: keys and focus (newest at the end) ==\n" +
       (rec.empty() ? std::string("(empty)\n") : rec);
  folio_logl('A', "report: made (%s, %zu bytes)", from, r.size());
  return r;
}

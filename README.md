# Folio

Game folders and full Home screen theming for jailbroken PS5 (**14.42**).

Folio combines native-style game folders with the full [ZhiThemes](https://github.com/itsRealZhi/ZhiThemes) theming engine and a built-in browser editor served right from your console.

## What Folio Does

### Game Folders
- Create, rename, sort, reorder, and delete folders directly from the PS5 Home screen
- Multi-select several games and add them to a folder at once (**Options → Select for folder**)
- Back up and restore folders locally (`/data/Folio/folders-backup.txt`) or to USB (`Folio/folders-backup.txt`)

### Home & System Theming
- Install, switch, export, and back up `.folio` (and legacy `.ztheme`) theme packs (via the web editor or USB)
- Customize **Backgrounds** (images, MP4 videos, dimming, and particle effects)
- Customize the **Games row** (tile sizes, focus frame, names, logos, and hidden tiles)
- Customize the **Top bar** (tabs, icons, clock, profile, avatar maker, and bars) and add extra tabs (*Recently played*, *Never played*, *Favourites*)
- Customize **Game pages**, fonts, Options menu, footer, animations, shadows, and **System UI** (Settings, Trophies, and native panels)
- Replace game covers, backgrounds, and logos manually or via **SteamGridDB** (using your own API key)

### Built-in Web Editor
Open `http://<PS5-IP>:4444` from any browser on your local network while the Folio payload is running, on a PC or a phone:
- **Studio**: your Home on a TV, with your own games, folders and pictures. Pick any part on its screen to change it, drag it into place, or start from one of five looks. **Live** sends every change to the PS5 by itself
- **Artwork**: every game on one wall. Pick, upload or find (SteamGridDB) its covers, background and logo
- **Folders**: pick games, or drag them, into folders, and set the name, order, icon, colour and place of each folder
- **System** (with **All options** on): Settings and Trophies screens, fonts, Options menu, footer and animations
- **Tools**: the live log, debug mode and problem reports
- Search for any setting (**Ctrl+K**), undo (**Ctrl+Z**), and a list of your themes to switch, copy, rename, **Install**, **Download** (`.folio`, and legacy `.ztheme`) or reset

### On-Console Menu & Safe Mode
- Manage folders, switch themes, toggle Quick Settings, reload the theme, clear the picture cache, and copy logs to USB from the Home **Options** menu
- Disable theming anytime with **PS5 default** or by plugging in a USB drive containing an empty `Folio/no_theme` file

## Setup & Usage

1. Jailbreak your PS5, then load `kstuff` and `ShadowMountPlus`.
2. Send `Folio.elf` to the ELF loader (port `9021`).
   - Use `Folio.elf` for normal use. `Folio-diag.elf` is a diagnostic build with extra logging and dumps.
3. Press **Options** on a game to manage folders/themes, or open `http://<PS5-IP>:4444` in a browser to use the Theme Editor.

All Folio data, themes, folders, and logs live in `/data/Folio/`.

## Updates

Download the latest `Folio.elf` from [Releases](https://github.com/SuitedTom/Folio/releases/latest) and send it to the ELF loader (port `9021`). Rebooting first is safest. Your folders, themes, and settings are kept in `/data/Folio/`.

## Building

See [docs/BUILDING.md](docs/BUILDING.md), or run the **Build Folio (PS5 14.42)** GitHub Actions workflow.

## License & Attribution

GPL-3.0. Folio is a **modified version** based on [ZhiThemes by Zhi](https://github.com/itsRealZhi/ZhiThemes), with 14.xx work from [KacperFR/ZhiThemes-14xx](https://github.com/KacperFR/ZhiThemes-14xx). See [NOTICE](NOTICE) and [CREDITS.md](CREDITS.md).

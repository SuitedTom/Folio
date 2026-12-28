# Folio

Home screen game folders for jailbroken PS5.

- Create, rename, sort, reorder and delete folders
- Select several games and add them at once (Options > Select for folder)
- Back up and restore folders (console and USB)

**Firmware:** 14.42

## Use

1. Jailbreak, then load kstuff and ShadowMountPlus.
2. Send `Folio.elf` to the ELF loader (port 9021).
3. Press Options on a game.

Data lives in `/data/Folio/`. If Home crashes, plug in a USB drive with an empty file `Folio/no_theme`.

Build: see [docs/BUILDING.md](docs/BUILDING.md), or run the GitHub Actions workflow.

## Updates

Download the latest `Folio.elf` from [Releases](https://github.com/SuitedTom/Folio/releases) and send it to the ELF loader (port 9021). Rebooting first is safest. Your folders and settings stay because they are saved in `/data/Folio/`.

## License

GPL-3.0. Folio is a modified version based on [ZhiThemes by Zhi](https://github.com/itsRealZhi/ZhiThemes), with 14.xx work from [KacperFR/ZhiThemes-14xx](https://github.com/KacperFR/ZhiThemes-14xx). See NOTICE and CREDITS.md.

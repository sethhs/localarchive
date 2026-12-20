<p align="center">
  <img src="docs/banner.png" alt="LocalArchive" width="100%">
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/download-latest-ECECEC?style=for-the-badge&logo=windows&logoColor=black" alt="Download latest"></a>
  <img src="https://img.shields.io/badge/windows-10%20%7C%2011-1A1A1A?style=for-the-badge" alt="Windows 10 | 11">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1A1A1A?style=for-the-badge" alt="MIT license"></a>
</p>

<p align="center">
  <b>Local Music Player for Windows.</b><br>
  No accounts, no ads, no tracking. Your music stays where it is.
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="LocalArchive library" width="760">
</p>

## Features

- **Import songs or whole folders.** Titles, artists, albums, track numbers and covers are read from the files. Your files stay where they are.
- **Plays almost anything.** MP3, FLAC, M4A, AAC, ALAC, WAV, AIFF, CAF, OGG and Opus. ALAC, CAF and AIFF get converted to FLAC once, so they play.
- **Library, artists and albums.** Sort A–Z, by most songs or albums, or newest. Artist pages get a photo on their own.
- **Playlists, liked songs, history and charts** of what you play most.
- **Sounds right.** Gapless playback, crossfade, a 10-band EQ and volume levelling.
- **Full-screen player** with the cover blurred behind it, and a **mini player** that stays on top.
- **Glass.** Windows 11's own Mica and Acrylic window materials.
- **Backup and restore.** Your playlists, likes, play counts and settings in one file.
- **Updates itself.** New versions download in the background from GitHub.

## Download

Grab `localarchive-installer-vX.Y.Z-win-x64.exe` from the [latest release](../../releases/latest) and run it.

Updating? You don't have to do anything. LocalArchive checks for updates when it opens and every hour, downloads them in the background and shows **Restart to update**. If you just close it, the update installs on its own. Your library, playlists and settings are kept.

> [!NOTE]
> The installer isn't code-signed, so Windows may show **"Windows protected your PC"** the first time. Click **More info**, then **Run anyway**.

**Requirements:** Windows 10 or 11 (64-bit). Glass needs Windows 11 (22H2 or newer) with Transparency effects turned on.

## How to use

1. Open LocalArchive and click **Import** in the sidebar.
2. Pick some songs or a whole folder. Everything shows up in **Library**, **Artists** and **Search**.
3. Play a song, or hit **Play all** or **Shuffle** on any album, artist or playlist.
4. Click the cover or title at the bottom left to open the full-screen player.
5. Press **Ctrl + K** to search from anywhere.

## Where things go

| What | Where |
| --- | --- |
| The app | `%LOCALAPPDATA%\Programs\LocalArchive` |
| Your library, playlists, likes and settings | `%APPDATA%\LocalArchive` |
| Converted ALAC, CAF and AIFF files | `%APPDATA%\LocalArchive\converted` |
| Cached covers and artist photos | `%APPDATA%\LocalArchive\covers` |
| Backups you export | Your Desktop |

Your music files are never moved, renamed or changed.

## Privacy

> [!NOTE]
> Nothing about you is collected. The app only connects to **Deezer**, to find artist photos (only the artist's name is sent), and **GitHub**, to check for updates.

## FAQ

<details>
<summary><b>Does it copy my music?</b></summary>
<br>
No. It remembers where your files are and plays them from there. Only ALAC, CAF and AIFF files get a FLAC copy, so they can play.
</details>

<details>
<summary><b>Why is an artist photo wrong or missing?</b></summary>
<br>
Photos come from Deezer and are matched by the artist's name. Artists Deezer doesn't know, or that share a name with someone else, can come up empty or wrong.
</details>

<details>
<summary><b>How do I move my stuff to another PC?</b></summary>
<br>
<b>Settings → Export everything</b> saves one file to your Desktop. Import it on the other PC with <b>Settings → Import</b>, then import your music there too.
</details>

<details>
<summary><b>How do I uninstall it?</b></summary>
<br>
Windows Settings → Apps → LocalArchive. Running the installer again also lets you uninstall. Your library and settings in <code>%APPDATA%\LocalArchive</code> are kept, so delete that folder too for a clean removal.
</details>

## Build from source

Needs [Node.js](https://nodejs.org) 20 or newer.

```powershell
npm install
npm start          # run the app
npm run dist       # build the installer into dist\
```

`npm run release` builds and publishes a GitHub release in one go. It needs a `GH_TOKEN`.

<details>
<summary><b>What's in the repo</b></summary>
<br>

| File | What it holds |
| --- | --- |
| `src/main.js` | The window, file import, converting, covers, artist photos and updates |
| `src/index.html` | The whole player: library, artists, playlists, full-screen player and settings |
| `src/mini.html` | The mini player |
| `src/preload.js` | What the player is allowed to ask the app for |
| `src/preload-mini.js` | The same for the mini player |
| `build/installer.nsh` | The installer's repair, uninstall and update pages |
| `build/` | The app icon and installer pictures |
| `docs/` | The banner and screenshot in this README |

</details>

## License

[MIT](LICENSE)

<sub>LocalArchive isn't affiliated with or endorsed by Deezer or GitHub. Only play music you have the right to.</sub>

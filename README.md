# JEE Command Hub

5 offline-first, interactive JEE studios unified under one local launch hub (**`5,590` verified questions**).

## Quick Start
Double-click `start_cbt.bat` (or run `node server.js`), then open **`http://127.0.0.1:8765/`**.

## Studios & Identity
| Key | Studio | Path | Bank | Aesthetic |
| :---: | :--- | :--- | :--- | :--- |
| `0` | **JEE COMMAND HUB** | `/index.html` | Live overview | True Black Bento |
| `1` | **MATHS TOP PYQ** | `/maths.html` | 643 PYQs + 638 video sols | Obsidian Violet |
| `2` | **HIGH WEIGHTAGE NON-PYQs** | `/hwt/index.html` | 20 Tests · 500 Qs | CAD Paper · Vermilion |
| `3` | **CHEMGRAM** | `/chem/index.html` | 1,732 Qs · FSRS engine | True Black · Coral |
| `4` | **QRP STUDIO** | `/qrp/index.html` | 36 Sets · 2,340 Qs (PCM) | Midnight Cyan · Indigo |
| `5` | **ADVANCED STUDIO** | `/adv/index.html` | 6 Papers · 375 Qs (223 doable) | Obsidian · Molten Gold |

## Switching Between Studios
- Press **`Alt+S`** (or **`` ` ``**) inside **any** studio to open the universal Studio Switcher overlay, then press **`0`–`5`**.
- Click the sleek **`Studios`** pill in the bottom-left corner of any studio.
- On the Hub, press **`1`–`5`** directly to launch.

## Storage & Backups
Every studio uses its own isolated `localStorage` key on `http://127.0.0.1:8765`, so switching or resetting one studio never touches another.

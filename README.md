# AI Hunter · Blacksite 07

![The Hunter in the Blacksite laboratory](assets/hunter.png)

A single-player, first-person 3D stealth game built with JavaScript and Three.js. Search an underground facility for five security cards, restore power, and reach the emergency exit before a patrol robot catches you.

## Play on desktop

Open **index.html** in Chrome or Edge with WebGL 2 enabled. The file includes the renderer, fonts, audio and artwork. It works offline without a server. Node.js is only needed for rebuilding or running tests.

Choose **Story** in Settings for a slower opponent and a 20-second head start. Normal gives you 10 seconds and Hard gives you four. The first card is just ahead when you spawn. Move toward the gold light until you see the interaction prompt.

| Action | Control |
| --- | --- |
| Move | W A S D |
| Look | Mouse, drag, or arrow keys |
| Collect, switch power, hide, leave a locker, open exit | E |
| Sprint | Hold left Shift |
| Crouch | Hold C |
| Jump | Space |
| Toggle flashlight | F |
| Expand or collapse live map | M |
| Pause | Esc or P |

Gold diamonds mark cards. Cyan squares mark lockers. The orange P is the power switch, and the green E is the exit. A red dot indicates a nearby Hunter with a clear line of sight. The map stays live while expanded. Use P if you need to stop.

## How the Hunter works

- **Patrol** samples a destination using the weight `1 + 2.5 × visits`. Each tile stores at most 12 visits. A* finds a path through open tiles using Manhattan distance.
- **Investigate** reacts to noise. Sprinting carries farther than normal footsteps, and crouching silences them. Noise passes through walls within a limited radius.
- **Chase** starts when you enter its field of view with a clear path between you. Carrying a lit flashlight increases detection range. Break sight around a corner before trying to hide.
- **Search** follows the last reported position for a few seconds before returning to patrol.
- **Locker memory** adds three visits each time you hide. At a count of six or more, the Hunter can catch you by passing close to that locker.

The adaptation uses game rules and a visit-count map. No trained model, remote service or API key is involved. Settings, best times per difficulty and optional route history use browser-local storage. Use **Settings → Clear Hunter memory** for a fresh start. Local file storage behaviour can vary by browser.

## Publish on GitHub Pages

1. Create an empty public repository named `ai-hunter` on [GitHub](https://github.com/new).
2. Extract the ZIP. Open the directory containing `index.html` and `README.md`. Upload the contents to the repository root. Keep the source and asset folders intact. Commit to `main`.
3. Open **Settings → Pages**. Select **Deploy from a branch**, choose **main** and **/(root)**, then **Save**.
4. After deployment, open the URL shown in Pages. For a standard project repository it will look like `https://YOUR-USERNAME.github.io/ai-hunter/`.

For a Git Bash upload, open Git Bash in the extracted directory. Replace YOUR-USERNAME with your account name and use an empty remote.

```bash
git init -b main
git add .
git commit -m "Build AI Hunter first-person stealth game"
git remote add origin https://github.com/YOUR-USERNAME/ai-hunter.git
git push -u origin main
```

[GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Develop

Install Node.js 22 or later and run the following commands in the project directory.

```bash
npm ci
npm test
npm run build
```

Edit source files and rebuild before committing the resulting `index.html`. The build inlines dependencies with esbuild and leaves the runtime independent of the network.

| File | Responsibility |
| --- | --- |
| `src/simulation.js` | Map, collision checks, A*, player movement, adaptive patrol and objectives |
| `src/world.js` | Geometry, procedurally painted surfaces, lighting, robot and animation |
| `src/main.js` | Controls, HUD, local storage, sounds, menu and game loop |
| `src/template.html`, `src/style.css` | Interface and typography |
| `tests/game.test.js` | Node tests including 16 repeatable patrol simulations |
| `build.mjs` | Offline single-file build |

## Scope and credits

One handcrafted level for desktop keyboard and mouse. Touch controls and online multiplayer are outside this release. On a browser that blocks pointer lock, hold the left mouse button to drag or use the arrow keys.

The title art was generated for this game with OpenAI image generation. The in-game 3D models are constructed in code. The ambient loop, access beep and robot footstep were generated with OpenAI Sound. Three.js and the Anton, Rajdhani and IBM Plex Mono typefaces are distributed with their notices in `licenses/` and in the standalone build.


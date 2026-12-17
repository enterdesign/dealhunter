# Koziny the Game

A single-player, first-person zombie survival game for modern desktop Chrome and Firefox. Survive the evening, break through buildings, and earn points for kills and destruction. The game uses TypeScript, Vite, Three.js, Rapier WebAssembly, and Web Audio. Assets load locally, with no account, game server, or music.

## Run and build

Use Node.js 22.12+ or 24 and npm. Run these commands in the repository root.

```sh
npm ci
npm run dev
```

Open the URL Vite prints in a WebGL 2 browser. Select weather and graphics with the arrows and choose **Start game**. Allow mouse capture. In an embedded preview that restricts capture, drag with the right mouse button to look, or open the game in a standalone browser tab.

```sh
npm run build
npm run preview
```

The build checks TypeScript and creates the static site in `dist/`. Serve it over HTTP at the site root. The game bundle includes the physics runtime and can take a moment to initialize.

## Controls

| Input | Action |
| --- | --- |
| W A S D / mouse | Move / look |
| Shift / Space | Sprint / jump |
| Left mouse | Fire or strike, hold to repeat |
| R | Reload the equipped weapon |
| 1–6 / wheel | Select a weapon / cycle |
| Esc or P | Pause |
| P or Resume | Continue |
| F3 | Toggle measured frames per second |
| Restart on game over | Reset the map, health, ammo, points and waves |

| Key | Weapon | Role | Magazine + reserve | Reload |
| --- | --- | --- | --- | --- |
| 1 | Hatchet | Close combat and demolition | Unlimited | — |
| 2 | Viper | Accurate pistol, double head damage | 12 + 120 | 1.26 s |
| 3 | Bison | Ten-pellet shotgun | 6 + 54 | 2.1 s |
| 4 | Lance | Fast, straight rocket with a 5 m blast | 3 + 21 | 2.1 s |
| 5 | Arc | Gravity-driven mortar with a 6.7 m blast | 4 + 24 | 2.65 s |
| 6 | Goliath | Slow projectile with a 10.5 m blast | 1 + 10 | 3.3 s |

Launchers damage the player at close range. Two zombies start on the street. Every 12 seconds of active play the next group grows by one, up to 80 simultaneous enemies. Kills earn 100 points, props 35, building sections 15, and full collapses an extra 500. Losing half the sections or all ground-floor supports triggers a collapse. Destruction, blast radii and structural behavior are fictional gameplay rules.

## Map and data

**Approximate layout.** The setting is centered on Wapienna 16 in Koziny, Łódź, Poland. The playable area extends about 100 metres in each direction. The intended geographic source was [OpenStreetMap](https://www.openstreetmap.org/search?query=Wapienna%2016%2C%20%C5%81%C3%B3d%C5%BA%2C%20Poland). Nominatim and Overpass requests were blocked during development. The street grid, entrances, courtyards, trees and props are original approximations. No OSM geometry was imported or verified. The game displays the requested credit to [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).

## Graphics, sound and asset credits

- Clear evening, rain and storm share the same playable area. Lightning precedes thunder. Low, Medium and High change resolution, shadows, streetlight reflections, rain density and the active debris cap (24, 52 or 88). The simulation uses a fixed 60 Hz timestep.
- The title illustration was generated for this project with OpenAI image generation. The game uses original procedural façades and pavement, foliage cutouts, props, character and weapon meshes, animation and particles. These in-game models and materials are placeholders for photorealistic art. Wet reflections are simulated highlights.
- The original synthesized Web Audio effects are placeholders for field recordings. Local events use spatial panning and attenuation, with a continuous ambient rain layer.
- Anton and Barlow Condensed via Fontsource (SIL OFL 1.1), Lucide icons (ISC and MIT), Three.js (MIT), and Rapier (Apache 2.0). See [third-party notices](public/THIRD-PARTY-NOTICES.txt).

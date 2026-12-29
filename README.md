# HIGHWAY RACING

A mobile-first, single-player 3D highway driving game built for the web and installable as a Progressive Web App (PWA).

## Run locally
Serve this folder with any static web server. Opening `index.html` directly may prevent ES modules and service workers from working.

## Current milestone
**Phase 3 — Distinct map environments and map selection**
- Three.js-powered 3D menu scene
- Landscape-first responsive interface
- Loading screen and main menu
- PWA manifest and service worker
- Initial offline app-shell caching

## Controls and performance
The first milestone is a menu/scene foundation, not the complete driving game. The current build includes a playable driving prototype, traffic AI, vehicle physics, and selectable Modern City and Open Highway environments. A premium 3D garage showroom is now included, with ten selectable vehicle silhouettes, paint colors, purchases, saved ownership and selected-car styling. The showroom uses original procedural 3D models rather than third-party branded vehicle meshes. Three.js is loaded from jsDelivr and cached by the service worker on the first online visit.

## Credits
Made by ASHFAQ Khan.


## Development batch: 3D world, weather and cockpit

The current implementation adds:
- A third selectable Mountain Pass map with procedural alpine ridges, pine trees, rocks and roadside barriers.
- Daylight, night, rain, thunderstorm and rainy-night lighting/precipitation presets.
- Wet-road material response, lightning flashes and synthesized thunder ambience.
- A visible cockpit with dashboard, seats, steering wheel, roof pillars, mirrors, grille details, exhausts and wheel hardware.
- Cockpit camera, headlight toggle and a hold-to-sound horn.
- Mobile rendering capped to a lower device-pixel ratio on narrow screens.
- Automated Playwright coverage for the garage, car purchase, mountain/rain drive, lights, horn, steering, braking, pause/resume and night-city thunderstorm.
- GitHub Pages deployment is gated behind the browser smoke test and source/physics checks.

### Asset licensing and model status

The current vehicle meshes and map scenery are procedural original game geometry; they are not yet imported manufacturer-accurate BMW, Porsche or Lamborghini meshes. A suitable free source has been identified for future asset integration: [Mint's CC0 realistic sports-car collection](https://mint.gg/free-3d-models/collection/sports-cars/realistic). Its published Red Sports Car asset is CC0 1.0, includes PBR textures and is approximately 19,408 triangles / 1.9 MB. The asset has been reviewed as a candidate, but the binary GLB has not yet been added to this repository. Brand names in the garage currently identify vehicle classes/inspiration, not licensed manufacturer models.

Mountain/nature asset candidate: [Kenney Nature Kit (CC0)](https://kenney.nl/assets/nature-kit). Any imported asset must be checked for license, file size, texture budget, mobile draw-call cost and correct scale before it is included in a release.


## Mobile menu and city metro update

- The New Game map picker now scrolls vertically on compact screens and supports reliable touch selection for map cards, time and weather.
- Mobile regression automation checks city/mountain selection, night mode, thunderstorm and actual scroll movement.
- Modern City includes an elevated three-car metro: a lightweight built-in fallback is shown immediately, then replaced with a detailed CC0 1.0 metro GLB (LOD2, 5,420 triangles, 239 KB) when the asset host is reachable. Source: https://tevy.dev/models/metro-train-car (CC0 1.0).
- The existing premium glass-pavilion garage remains in place, with the 10-car showroom and cabin details.

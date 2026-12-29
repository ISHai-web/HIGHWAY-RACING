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

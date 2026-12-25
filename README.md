# NEON VANGUARD — Mobile Cyberpunk Space Shooter (PWA)

A neon cyberpunk arcade space shooter built as a zero-dependency **Progressive Web App (PWA)** that plays smoothly in any mobile browser and installs directly to your phone's Home Screen with full offline support.

## Features
- **One-Thumb Mobile Controls**: Smooth 1:1 drag-to-move anywhere on screen with automatic firing (plus mouse/keyboard support on desktop).
- **Enemy Waves & Boss Fights**: Scouts, Strikers, Interceptors, Heavy Cruisers, and multi-pattern Overlord Bosses every 5 waves.
- **Power-Ups & EMP Nova**: Upgradeable 4-tier weapons, Energy Shields, Overdrive rapid-fire, Hull Repair, magnetic Data Shards, and a screen-clearing EMP Nova special.
- **Neon Audio & Haptics**: Offline synthesized Web Audio API sound effects + mobile vibration feedback (both toggleable).
- **Ship Chassis Skins & Save Data**: Choose between Striker, Viper, and Phantom chassis; high scores and best wave persist automatically.
- **Installable & Offline-Ready**: Full `manifest.json`, PNG Home Screen icons, and Service Worker (`sw.js`) offline caching.

## How to Install on Your Phone

Because PWAs require HTTPS (or `localhost`) to install on a mobile device, host the folder on any free static host:

1. **Netlify Drop (fastest — 30 seconds)**: Drag and drop this folder onto [app.netlify.com/drop](https://app.netlify.com/drop) to get an instant `https://...` link.
2. **GitHub Pages / Vercel / Cloudflare Pages**: Push this folder to a repo and enable static hosting.

Then open the `https://` URL on your phone:
- **Android (Chrome / Edge)**: Tap the **Install on Phone** button on the title screen, or tap `⋮` → **Install app** / **Add to Home screen**.
- **iPhone / iPad (Safari)**: Tap the **Share** button (`↑`) → **Add to Home Screen**.

## Run Locally on Windows (No Node/Python Required)

Run the included PowerShell server script:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Then open `http://localhost:8080` in your browser.

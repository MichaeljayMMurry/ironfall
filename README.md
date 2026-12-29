# IRONFALL // Protocol (Build 0.9)

Industrial 3D mech combat game built with Three.js (`r128`), featuring compact layered-armor chassis silhouettes, five destructible battle maps, custom 1–10 vs 1–10 tactical AI skirmishes, automatic allied pilot transfer on death, and WebSocket-ready 1v1 online multiplayer.

## Structure
- `index.html` — Main entry point & 6-zone tactical UI screens.
- `css/hud.css` — Dark industrial HUD styling.
- `js/textures.js` — Procedural PBR surface textures.
- `js/catalog.js` — Chassis, 8 primary weapons, 6 shoulder pods, 5 cores, 15 modules, paints, optics.
- `js/audio.js` — Procedural Web Audio industrial SFX.
- `js/mechs.js` — Beveled/rounded layered-armor 3D mech builders (`KR-01`, `MF-09`, `DRG-11`, `GRF-19`).
- `js/world.js` — 5 unique destructible maps (`industrial`, `desert`, `snow`, `village`, `coastal`).
- `js/engine.js` — Rendering, physics, destruction, pooled particles, full-arsenal AI, automatic pilot transfer.
- `js/main.js` — Menu, Hangar, Battle Configuration, Settings, HUD, and Multiplayer client UI.
- `server/multiplayer_server.js` — Real deployable Node.js WebSocket signaling & 1v1 relay server.

## Five Destructible Maps
1. **Industrial Frontier** — Factories, warehouses, silos, radar tower, reservoir.
2. **Desert Outpost** — Arid terrain, watchtowers, fuel silos, warm daylight.
3. **Snowbound Facility** — Arctic terrain, hangars, radar towers, cold lighting.
4. **Mountain Village** — Highland hills, pitched-roof buildings, bridge, dense trees.
5. **Coastal Military Base** — Bay water, concrete bunkers, hangars, radar towers.

## Running the Online Multiplayer Server
Because static HTML previews cannot host a persistent internet matchmaking backend, real-time online 1v1 matches require running the included Node.js relay server:

```bash
cd server
npm install
npm start
```

The server listens on `ws://localhost:8080` (configurable via `PORT`). Deploy it to any Node.js host (Render, Railway, Fly.io, or a VPS with `wss://`) and paste the URL into **MULTIPLAYER** in the game menu to host rooms, browse public matches, share room codes, and ready up with another pilot.

# Sports Evolution 3D — Project Context

Cross-platform 3D hypercasual runner/shooter for iOS + Android (Capacitor) and mobile web (GitHub Pages).
The player drags left/right on a forward-scrolling stadium track; their athlete auto-fires sports projectiles,
passes through math/evolution gates, and evolves BOTH equipment (launcher) and projectiles through 5 tiers per sport.
11 sports, all data-driven. Football is the flagship world.

**Read the Current Phase Checklist at the bottom first.** Update it (and commit) after every milestone.

## Tech stack
TypeScript (strict) · Three.js · Vite · Vitest · Capacitor 8 (`core`, `ios`, `android`, `haptics`).
No physics engine, no external 3D assets: every model is built procedurally from config primitives.

## Commands
| Command | What it does |
|---|---|
| `npm install` | Install deps |
| `npm run dev` | Dev server (`--host`, so you can open it from a phone on the same Wi-Fi) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (`tests/**/*.test.ts`) |
| `npm run build` | Typecheck + production web build to `dist/` (base `/sports-evolution-3d/` for Pages) |
| `npm run preview` | Serve `dist/` at `http://localhost:4173/sports-evolution-3d/` |
| `npm run build:native` | Build with relative base (`--mode native`) and `cap sync` into ios/android |

Debug handle: `window.__game` in the browser console (e.g. `__game.setTier(4)` to preview Tier 5).

## Deploy / playtest
`.github/workflows/deploy-preview.yml` runs tests, builds, and deploys to GitHub Pages on every push to `main`
(also runnable manually via *workflow_dispatch*). URL: https://silayo10.github.io/sports-evolution-3d/
One-time repo setting: Settings → Pages → Build and deployment → Source = **GitHub Actions**.

## Native (Capacitor)
`capacitor.config.ts` exists; the `ios/` and `android/` projects are **not** generated yet (needs a Mac with Xcode
for iOS, Android Studio for Android). On such a machine: `npm run build:native`, then `npx cap add ios`,
`npx cap add android`, commit the generated folders, and `npx cap open ios|android`.

## Folder structure
```
src/
  main.ts            boot: creates Game for the default sport, exposes window.__game
  style.css          9:16 frame, HUD styling
  core/              Game.ts (scene owner + state machine), Loop.ts (fixed 60 Hz step), Time.ts (time scale + hit-stop)
  render/            Renderer.ts (9:16 letterbox, DPR ≤ 2), ToonMaterials.ts, Outline.ts, ModelBuilder.ts, CameraRig.ts (follow + shake)
  input/             DragInput.ts (pointer events → lateral target; pure dragToLateral())
  world/             Track.ts (recycled stadium chunks), Arena.ts (sky, fog, lights)
  entities/          Player.ts (athlete rig + launcher mount + muzzle), Projectile.ts (Projectile + ProjectilePool)
  systems/           FireSystem.ts (auto-fire at tier fire rate)
  config/            types.ts (schema), sportsConfig.ts (registry), validate.ts, sports/<id>.ts (one file per sport)
  ui/                Hud.ts (DOM overlay)
tests/               Vitest: config schema for every sport, input mapping, viewport fit
```
Planned later: `entities/{Gate,Obstacle,Boss,BonusRamp}.ts`, `systems/{Gate,Evolution,Collision,Economy}System.ts`,
`fx/{Particles,Trails,PopupText,Squash}.ts`, `meta/{SaveData,Upgrades}.ts`,
`services/{AudioService,HapticsService,AdService}.ts`, `ui/{SportSelector,ResultsScreen,UpgradeShop}.ts`.

## Architecture rules
- **World axes:** player runs toward **-Z**; +X is right; Y is up. Models face -Z. Track half-width = `TRACK_HALF_WIDTH` (4).
- **Loop:** `Loop` calls `Game.update(dt)` at a fixed 1/60 s, then renders once per frame. Gameplay dt goes through
  `Time.step()` so hit-stop/slow-mo affect gameplay but NOT the camera (camera uses real dt, so shake keeps playing).
- **Entities** are plain classes owning a `THREE.Object3D`; **systems** operate on them each step. No ECS framework.
- **No allocations in the hot path:** pool anything spawned repeatedly (`ProjectilePool`). Reuse temp vectors.
- **Data-driven:** gameplay code must never mention a sport by name. All per-sport content (colors, tiers, models,
  stats, obstacles, boss) comes from `SportConfig`. If a system needs a new knob, add it to `config/types.ts`,
  then to `validate.ts`, then to every sport file.
- HUD is DOM (crisp text at any DPR), placed inside `#frame` so it stays within the 9:16 area.

## Cel-shading rules (visual style)
- Materials: **always** `ToonMaterials.get(color, emissive?)` — shared 3-band gradient map (NearestFilter), cached per color.
  Never use `MeshStandardMaterial`/PBR.
- Outlines: every visible gameplay mesh gets `addOutline(mesh, thickness)` (inverted hull, black, `BackSide`).
  Smooth shapes extrude along normals; boxes scale up. Skip outlines (`noOutline: true`) on tiny decals (laces, stripes)
  and on instanced crowd meshes.
- `buildModel(spec)` already applies both — prefer defining models as `ModelSpec` data over hand-building meshes.
- Palette: saturated, high-contrast. Glowing parts (`emissive: true`) only for energy/fire/plasma tiers.
- Lighting: one `HemisphereLight` + one `DirectionalLight` that follows the player; fog matches sky color. No shadows
  (blob shadow circle under characters instead) — keeps mobile GPUs happy.

## How to add a new sport
1. Create `src/config/sports/<id>.ts` exporting a `SportConfig` (copy `football.ts` as a template).
2. Fill `arena` colors, **exactly 5 tiers** (each: `equipmentName`, `projectileName`, `equipment` + `projectile`
   `ModelSpec`, `fireRate`, `damage`, `projectileSpeed`, `trail`, optional `trailColor`/`aoeRadius`),
   at least one obstacle, and a boss. Damage and fire rate must not drop between tiers.
3. Append it to `SPORTS` in `src/config/sportsConfig.ts`.
4. `npm test` — the schema test validates every registered sport automatically.
5. Preview: temporarily change `DEFAULT_SPORT_ID`, or use the Sport Selector once Phase 4 lands.

ModelSpec size meanings: sphere `[r]` · capsule `[r, len]` · cone `[r, h]` · box `[w, h, d]` ·
cylinder `[rTop, rBottom, h]` · torus `[r, tube]`. Cones/cylinders are Y-up by default: rotate `[±PI/2,0,0]` to point along Z.

## Workflow
- Develop on the session's assigned `claude/...` branch; Pages only deploys from `main`.
- Before committing: `npm run typecheck && npm test && npm run build`.
- Visual check: `npm run preview` + headless Playwright at 390×844 (Chromium is preinstalled in cloud sessions).
- One commit per phase milestone; update the checklist below in the same commit.

## Current Phase Checklist
### Phase 1 — Lean Core Loop ✅
- [x] Vite + TS + Three.js + Capacitor config scaffold
- [x] CLAUDE.md
- [x] GitHub Pages deploy workflow
- [x] 9:16 letterboxed renderer, DPR cap
- [x] Toon materials + inverted-hull outlines + ModelSpec builder
- [x] Recycled stadium track (stripes, yard lines, walls, stands, instanced crowd)
- [x] Athlete rig with run cycle, lean, launcher recoil/squash
- [x] Drag controls (touch + mouse), clamped to track
- [x] Auto-fire with pooled projectiles + per-tier spin
- [x] Football: all 5 tiers' equipment + projectile models and stats, 3 obstacles, boss defined in config
- [x] Unit tests (schema, drag mapping, viewport fit)

### Phase 2 — Gates & Dual Evolution
- [ ] Math gates (+, x, −, ÷) for squad/launcher count and fire rate
- [ ] Projectiles passing multiplier gates split mid-air
- [ ] Evolution gates (+Tech / +XP) → Evolution Gauge HUD
- [ ] Mid-run tier transformation (equipment + projectile swap with flash/pop animation)
- [ ] CollisionSystem (projectile vs gate/obstacle, player vs gate)
- [ ] FX: particle bursts, trails per `trail` style, popup numbers, hit-stop, camera shake hooks
- [ ] Level layout data (finite track length) for Football

### Phase 3 — Obstacles, Bosses & Meta
- [ ] HP barriers with counters + squash on hit
- [ ] Finish line + bonus ramp (x2 → x3 → x5 → x10)
- [ ] Football boss fight (5-Man Defensive Line Wall)
- [ ] Coins + results screen
- [ ] localStorage upgrades: Starting Tier, Fire Rate/Count, Income Multiplier

### Phase 4 — All 11 Sports & Unlockables
- [ ] Config for Baseball, Basketball, Golf, Soccer, Tennis, Ice Hockey, Lacrosse, Rugby, Field Hockey, Volleyball
- [ ] Sport Selector UI
- [ ] Unlockable ball skins / trails
- [ ] Daily Challenge tracker

### Phase 5 — Mobile Polish & Monetization Hooks
- [ ] Web Audio synthesized SFX
- [ ] HapticsService (@capacitor/haptics, web no-op)
- [ ] AdService interface + mock (2x coins, free mid-run tier upgrade)

**Next up:** Phase 2 — start with `CollisionSystem` + math gates, then the evolution gauge and tier-swap animation.

### Known notes
- `npm audit` flags `tar` via `@capacitor/cli` (dev-only tooling, not shipped in the game bundle).
- Bundle is ~560 KB (140 KB gzip), mostly Three.js; fine for now, code-split later if needed.

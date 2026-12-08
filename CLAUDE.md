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

Debug handle: `window.__game` in the browser console, e.g. `__game.setTier(4, true)` (animated Tier 5),
`__game.addXp(50)`, `__game.run.count = 20; __game.syncSquad()`, `__game.player.position.z = -425` (jump to finish).
Reset progress: `localStorage.removeItem('sports-evolution-3d:save')`. Test a level with a given save by writing that key
before load (see `SaveState` in `src/meta/SaveData.ts`).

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
  main.ts            boot: creates Game with all SPORTS (selected sport comes from the save), exposes window.__game
  style.css          9:16 frame, HUD, popups, overlays
  core/              Game.ts (scene owner, state machine menu→run→boss→results, gate/obstacle/boss reactions, juice),
                     Loop.ts (fixed 60 Hz step), Time.ts (time scale + hit-stop)
  render/            Renderer.ts (9:16 letterbox, DPR ≤ 2), ToonMaterials.ts, Outline.ts, ModelBuilder.ts (single models),
                     CanvasLabel.ts (outlined text on a plane: HP counters, ramp labels),
                     InstancedModel.ts (many copies of a ModelSpec, 2 draw calls/part), CameraRig.ts (follow, zoom, shake)
  input/             DragInput.ts (pointer events → lateral target; pure dragToLateral())
  world/             Track.ts (recycled stadium chunks), Arena.ts (sky, fog, lights), FinishLine.ts,
                     BonusRamp.ts (inclined ×2/×3/×5/×10 bands + boss platform)
  entities/          Player.ts (leader rig, launcher swap animation, squash), Squad.ts (instanced followers),
                     athlete.ts (shared body spec + MOUNT), Projectile.ts (instanced pool + trail history), Gate.ts,
                     Obstacle.ts (HP barrier + label), Boss.ts (giant boss, hit wobble, exploding death)
  systems/           FireSystem.ts (volleys from leader + squad), GateSystem.ts (gate rows, runner + projectile crossings),
                     ObstacleSystem.ts (projectile hits + AoE splash, runner collisions),
                     gateMath.ts (pure gate rules), evolution.ts (pure XP → tier), economy.ts (pure coin rules),
                     ramp.ts (pure ramp geometry + multipliers)
  meta/              Upgrades.ts (pure costs/effects), SaveData.ts (v2 save: per-sport levels, cosmetics, stats, daily;
                     migrates v1), cosmetics.ts (unlock/buy/equip, applySkin), daily.ts (seeded daily challenge)
  services/          AudioService.ts (Web Audio synth SFX + engine/crowd loops), HapticsService.ts (@capacitor/haptics
                     behind an injectable backend), AdService.ts (rewarded-ad interface, MockAdService + DOM UI,
                     createAdService() = the one swap point for AdMob/AppLovin), throttle.ts
  fx/                Particles.ts (one instanced burst mesh), Trails.ts (additive ribbon streaks), PopupText.ts (DOM floating text)
  config/            types.ts (schema), sportsConfig.ts (registry of 11), validate.ts, sports/<id>.ts (one per sport),
                     sports/parts.ts (model builders + makeTiers stat curve), cosmetics.ts (ball skins + trail data),
                     levels.ts (LEVEL_1 hand-made + levelFor(n) seeded generator)
  ui/                Hud.ts (coins, level, gauge, tier card, squad badge, boss bar, multiplier, banner, flash,
                     tabbed menu: Upgrades / Sports / Skins + daily card, results breakdown), format.ts
tests/               Vitest: config schema (all sports), DPS balance, gate math, evolution, levels, economy, ramp,
                     upgrades, save v1→v2 migration, cosmetics, daily challenge, services (audio no-op, haptics
                     throttle/toggle, mock ads, settings), input, viewport
```

## Architecture rules
- **World axes:** player runs toward **-Z**; +X is right; Y is up. Models face -Z. Track half-width = `TRACK_HALF_WIDTH` (4).
- **Loop:** `Loop` calls `Game.update(dt)` at a fixed 1/60 s, then renders once per frame. Gameplay dt goes through
  `Time.step()` so hit-stop/slow-mo affect gameplay but NOT the camera (camera uses real dt, so shake keeps playing).
- **Entities** are plain classes owning a `THREE.Object3D`; **systems** operate on them each step. No ECS framework.
- **No allocations in the hot path:** pool anything spawned repeatedly (`ProjectilePool`, `Particles`). Reuse temp vectors.
- **Instancing for crowds:** anything that can appear many times (projectiles, squad, particles) uses `InstancedModel`
  or an `InstancedMesh`, never one mesh per copy. Write matrices in `Game.render()` via `sync()`/`commit()`.
- **Pure rules live in `systems/*Math.ts` / `evolution.ts`** with no Three.js imports, so they are unit-testable.
  Visual classes (Gate, Squad) hold state; Game applies the rules and triggers FX.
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

## Gameplay rules (Phase 2)
- **Squad count** starts at 1 (the leader). Up to 24 followers are drawn; any extra count folds into per-projectile damage.
  Each volley fires from up to 6 squad members (`MAX_VOLLEY`), damage = tier damage × count ÷ shots in volley.
- **Gates** (`systems/gateMath.ts` has the authoritative table): `add` (signed), `mul`, `div`, `rate` (signed fire-rate),
  `xp`, `tech`. Runner passes the gate under them; the other gate in the row fades. Shooting `add`/`xp`/`rate` gates grows
  them (capped by `GROWTH_CAP`), so red gates can be flipped blue. `mul` gates let projectiles through and split them.
  `tech` gates have HP: shoot them down to trigger +1 tier remotely, or run through them.
- **Evolution:** cumulative XP thresholds `TIER_XP = [0, 20, 50, 95, 155]`. Tier up swaps leader launcher (animated),
  squad equipment, projectile model, and trail style.
- **Juice budget:** hit sparks capped at 10 bursts per step; crit popups throttled to one per 0.3 s.
- Levels are sport-agnostic layouts in `config/levels.ts` (distances in metres, world z = −distance).

## Gameplay rules (Phase 3)
- **Obstacles:** level rows reference `kind` = index into the sport's `obstacles` (wraps), so layouts work for every sport.
  Kinds by convention: 0 light, 1 small, 2 heavy/wide. Obstacle rows sit ~20–25 m after a gate row (gates absorb shots,
  so that is the clear firing window); tests enforce ≥ 8 m from any gate row.
  Projectiles deal `p.damage`; Tier `aoeRadius` splashes 50% to neighbours. Shot-down obstacles pay `obstacleCoins(hp)`.
  Running into a live one costs `runnerCollisionLoss()` (≤ 35% of squad + 1, never below 1) and a 0.5 s stumble.
- **Boss fight:** after the finish line the runner climbs 4 bands of 12 m at 6 m/s. Shots arc to `boss.aimPoint`
  (`FireSystem.aim`). Damage × band multiplier. Knockout pays `bossCoins × band`; reaching the top fires 2 more seconds
  (`LAST_STAND`), then a failed fight pays half the damage share. Knockout advances `save.level`.
- **Coins:** results total = (obstacle coins + boss coins) × Income multiplier, banked to the save.
- **Upgrades** (`meta/Upgrades.ts`): Starting Tier (0–4), Fire Rate (+0.5/s per level), Starting Squad (+1), Income (+0.25×).
  Applied in `Game.applyUpgradesToRun()`. Global for now (not per sport).
- **Level scaling:** `levelFor(n)` reuses Level 1's rhythm with seeded gate side swaps / value nudges and HP × 1.4ⁿ.
- **Balance reference (bot that picks the best gate each row):** L1 fresh → knockout at ×10, ~480 coins.
  L2 with no upgrades → "SO CLOSE" ~15%. L2 after ~660 coins of upgrades → knockout at ×5. Keep that shape when tuning.

## Gameplay rules (Phase 4)
- **Sports:** all 11 are open from the start (world number = index in `SPORTS`). Switching sport in the menu calls
  `Game.selectSport()` → `loadSport()` rebuilds Arena, Track, Player and FireSystem, then `reset()` builds that sport's level.
- **Progress:** levels are per sport (`save.sports[id].level`), upgrades + coins + cosmetics are shared.
- **Balance across sports:** `makeTiers()` derives damage from `TIER_DPS = [3, 8, 20, 42, 96]` and each sport's fire rates,
  so every sport has the same DPS curve (a test enforces ±50%) and the shared level HP tuning holds. Sports differ in feel
  (fire rate, projectile speed, model), not power.
- **Cosmetics** (`config/cosmetics.ts`): ball skins recolor projectile **part 0** (body) and outline-less, non-glowing decals;
  trail skins replace the tier trail with their own color ramp. Unlock = free | coins | achievement (lifetime `save.stats`).
  Achievement items are never sold. The menu fires slow demo shots so equipped skins/trails are previewed.
- **Daily challenge** (`meta/daily.ts`): one challenge per local date, seeded from the date (same for everyone). Single-run
  kinds keep the best value; `knockouts` accumulates. Reward is claimed manually from the menu card.
- **Bosses face the runner:** boss specs are authored front = −Z like everything else; `Boss` rotates them 180°.

## Mobile polish & monetization (Phase 5)
- **Audio:** everything is synthesized (no files). `AudioService` is a silent no-op until `unlock()`, which `Game` calls
  from a capture-phase `pointerdown` on `#frame` (iOS only allows audio after a gesture). Each sport sets
  `sound: HitSound` (`thud` kick, `crack` bat, `bounce` ball, `pock` racket/club, `clack` stick); tiers ≥ 3 add a whoosh.
  Busy sounds are throttled (`Throttle`), volleys play at most ~11/s. Loops: crowd murmur (menu 0.4, run 1) and an
  engine hum for tiers 4–5. The context suspends when the tab is hidden.
- **Haptics:** `HapticsService` wraps `@capacitor/haptics` (native Taptic/vibrator; on the web the plugin uses
  `navigator.vibrate`, i.e. Android browsers buzz, iOS Safari is silent). Calls are throttled and can never throw.
  Event map: gate light/medium, tier-up heavy+success, obstacle smash light, runner hit heavy+error, knockout success.
- **Settings:** `save.settings.{sound,haptics}` with 🔊 / 📳 toggles top-right of the HUD (always visible).
- **Ads:** game code only uses `AdService` (`isRewardedReady`, `showRewardedVideo` → `{rewarded, reason}`).
  Placements: `double_coins` (results button; coins are banked first, the ad adds the same total again) and
  `free_tier_upgrade` (mid-run button between 30 m and 40 m before the finish, once per run *when rewarded*;
  skipping keeps the offer). `Game.paused` freezes gameplay while an ad is up. To go live, implement `AdService`
  for AdMob/AppLovin (contract in `services/AdService.ts`) and return it from `createAdService()`.
- **Touch rule:** UI inside the HUD that should not steer must `stopPropagation()` on `pointerdown`; hidden overlays
  get `pointer-events: none` via `.overlay:not(.visible) *` (a fading menu once swallowed steering drags).

## How to add a new sport
1. Create `src/config/sports/<id>.ts` exporting a `SportConfig` (copy one like `soccer.ts`; use `parts.ts` builders).
2. Fill `icon` (emoji), `sound` (hit sound family), `arena` colors, 5 tier drafts via `makeTiers(drafts, fireRates, speeds)`, **exactly 3 obstacles**
   (0 light, 1 small, 2 heavy/wide), and a boss (front = −Z; it gets scaled to ~9 wide / ≤ 4.6 tall).
   Projectile part 0 must be the ball body (skins recolor it). Tier 5 automatically gets AoE.
3. Append it to `SPORTS` in `src/config/sportsConfig.ts`.
4. `npm test` — schema + DPS balance tests cover every registered sport automatically.
5. Preview: pick it in the menu's SPORTS tab.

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

### Phase 2 — Gates & Dual Evolution ✅
- [x] Math gates (+, ×, −, ÷) for squad count and fire rate; shootable gates grow (red can flip blue)
- [x] Projectiles passing multiplier gates split mid-air
- [x] Evolution gates (+XP shootable, +1 Tech with HP) → Evolution Gauge HUD with tier pips
- [x] Mid-run tier transformation: leader launcher spin-out / elastic pop-in, squad + projectile + trail swap,
      gold ring burst, TIER UP! popup, name banner, screen flash, hit-stop, shake
- [x] Instanced squad followers (Mob Control-style), camera zooms out as squad grows
- [x] Instanced projectiles (InstancedModel) — handles 400 live projectiles
- [x] Collision: projectile vs gate plane, runner vs gate row (in GateSystem; obstacles reuse this in Phase 3)
- [x] FX: particle bursts, ribbon trails (wind/spark/fire/plasma), popup numbers, CRIT!, squash-and-stretch
- [x] Level 1 layout (430 m, 11 gate rows), finish arch, menu → run → results → restart loop

### Phase 3 — Obstacles, Bosses & Meta ✅
- [x] HP barriers (tackling dummy, cone, sled) with floating HP counters, squash on hit, shatter + coin burst
- [x] Tier 5 AoE splash damage with shockwave rings
- [x] Runner collisions cost squad members (red flash, stumble)
- [x] Bonus ramp ×2 → ×3 → ×5 → ×10 with incline, pillars, HUD multiplier badge
- [x] Football boss (5-Man Defensive Line Wall): HP bar, damage numbers, crits, low-HP shake, exploding knockout + slow-mo
- [x] Coins (HUD counter, flying coins), results breakdown (obstacles, boss × band, income)
- [x] localStorage save (sanitized) + upgrade shop: Starting Tier, Fire Rate, Starting Squad, Income
- [x] Level progression with seeded generated levels after Level 1

### Phase 4 — All 11 Sports & Unlockables ✅
- [x] Configs for Baseball, Basketball, Golf, Soccer, Tennis, Ice Hockey, Lacrosse, Rugby, Field Hockey, Volleyball:
      themed arenas, 5 tiers of equipment + projectiles each, 3 obstacles, sport boss
- [x] Sport Selector (SPORTS tab), per-sport levels, save v2 with v1 migration
- [x] 7 ball skins + 6 trails (coins or achievements), menu preview fire
- [x] Daily Challenge card (7 seeded challenge types, claimable reward), progress line + NEW! unlocks on results

### Phase 5 — Mobile Polish & Monetization Hooks ✅
- [x] Web Audio synthesized SFX: 5 per-sport hit families, whooshes, gate jingles, tier-up fanfare, shatter, coin,
      oof, referee whistle, crowd roar + murmur loop, band blips, knockout boom, jet/plasma engine hum, ka-ching
- [x] HapticsService (@capacitor/haptics; web vibrate where supported) wired to gameplay events
- [x] Sound / vibration toggles persisted in the save
- [x] AdService interface + MockAdService (fake countdown video, skip = no reward):
      2× end-of-run coins, free mid-run tier upgrade (gameplay pauses during the ad)
- [x] Fixed: hidden menu overlay swallowed steering drags in the lower screen (regression from Phase 4)

**Next up (post-roadmap):** enable GitHub Pages + merge to `main` for phone playtests; on a Mac run
`npm run build:native`, `npx cap add ios`, `npx cap add android`; real ad adapter (`@capacitor-community/admob` or
AppLovin MAX) behind `createAdService()`; tune audio levels and haptic intensity on real devices.

### Known notes
- `npm audit` flags `tar` via `@capacitor/cli` (dev-only tooling, not shipped in the game bundle).
- Bundle is ~670 KB (~174 KB gzip), mostly Three.js; fine for now, code-split later if needed.
- Phase 5 browser test instruments `AudioContext.prototype.createOscillator/createBufferSource` and
  `navigator.vibrate` to prove sounds/haptics fire (headless Chromium cannot be listened to). Pulsing buttons need
  Playwright `click({ force: true })`.
- Automated playtests: the start tap must land on open track (≈ y 390 of an 844-tall viewport), not the daily card or
  panel, which deliberately swallow presses.
- Tier-up disposes the old projectile pool, so in-flight shots vanish under the flash (intentional for now).
- Obstacles use per-instance meshes (≈ 31 per level, fine). If levels get much denser, instance them like projectiles.

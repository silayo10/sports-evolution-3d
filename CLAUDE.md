# Sports Evolution 3D — Project Context

Cross-platform 3D hypercasual runner/shooter for iOS + Android (Capacitor) and mobile web (GitHub Pages).
Each **world is a sport** (11, unlocked in order). A run: the hero jogs a runway auto-throwing balls, passing gates that
grow multishot / power / fire rate and evolve gear + balls through 5 tiers, then hits the **Smash Zone** — 30 rows of
lane-wide breakable sports gear the hero must shoot a path through (**balls are life: every hit knocks balls off,
losing the last one is a knockout**) — with the sport's **boss guarding the portal** to the next world.
Progression is deliberately slow (many retries + upgrades per world); rewarded ads speed it up. All data-driven.

**Read the Current Phase Checklist at the bottom first.** Update it (and commit) after every milestone.

## Tech stack
TypeScript (strict) · Three.js · Vite · Vitest · Capacitor 8 (`core`, `ios`, `android`, `haptics`).
No physics engine. Athletes are rigged CC0 characters (Quaternius, see `public/models/CREDITS.md`); everything else
(balls, launchers, gates, blocks, bosses, gear) is built procedurally from config primitives.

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
| `node scripts/build-characters.mjs …` | Rebuild `public/models/*.glb` from the CC0 packs (see `public/models/CREDITS.md`) |

Debug handles: `window.__game` and `window.__upgradeCost(id, level)`, e.g. `__game.setTier(4, true)` (animated Tier 5),
`__game.addXp(50)`, `__game.setBalls(30)`, `__game.time.scale = 2` (fast-forward), `__game.player.position.z = -175`
(jump to the zone), `__game.save.coins = 1e6`.
**Test mode:** open the game with `?test` (e.g. https://silayo10.github.io/sports-evolution-3d/?test); it is remembered on
that device until `?test=0`. Every world becomes selectable WITHOUT changing saved progress, and the menu shows a TEST bar:
+coins (scaled to the world), +500 gems, CLEAR WORLD (marks the current world cleared in the save), RESET (wipes the save).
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
  core/              Game.ts (scene owner, state machine menu→run→smash→portal→results, gates/blocks/boss reactions,
                     balls-as-life hits + knockout, boss march/slams/swat, ad offers, juice),
                     Loop.ts (fixed 60 Hz step), Time.ts (time scale + hit-stop)
  render/            Renderer.ts (9:16 letterbox, DPR ≤ 2), ToonMaterials.ts, Outline.ts, ModelBuilder.ts (single models),
                     CharacterAssets.ts (loads athlete GLBs + clips once, null → fallback), Uniform.ts (jersey/shorts/
                     socks/shoes generated from the body mesh + pattern shader + number decal),
                     CanvasLabel.ts (outlined text on a plane, auto-shrunk to fit: HP counters, zone + flag labels),
                     InstancedModel.ts (many copies of a ModelSpec, 2 draw calls/part), CameraRig.ts (follow, zoom, shake),
                     ArmIK.ts (two-bone arm IK on top of the mixer: jump shot, ball held up), Quality.ts (graphics levels,
                     auto step-down, shadow casters), Glow.ts (additive billboard halos: energy balls, portal)
  input/             DragInput.ts (pointer events → lateral target; pure dragToLateral())
  world/             Track.ts (recycled raised track strip, TRACK_RISE), Scenery.ts (per-sport sky dome, ground, water,
                     instanced edge segments + props, follows the player), Arena.ts (sky, fog, lights), FinishLine.ts (zone
                     line; its banner + title lift away once the hero crosses so the camera never flies through them),
                     Portal.ts (swirl-shader portal), BestFlag.ts (record marker)
  entities/          Player.ts (movement, launcher swap/recoil or hand-held ball, squash; body = AthleteVisual), AthleteVisual.ts
                     (RiggedVisual: toon CC0 athlete, hair rebind, uniform, gear on bones, AnimationMixer; ProceduralVisual
                     fallback), athlete.ts (MOUNT),
                     Projectile.ts (instanced pool + trail history), Gate.ts, Boss.ts (portal guardian, exploding death)
  systems/           FireSystem.ts (hero multishot fan), GateSystem.ts (gate rows, runner + projectile crossings),
                     BlockField.ts (instanced breakable blocks, HP label pool, gems, AoE, runner stop),
                     gateMath.ts (pure gate rules), volleyPattern.ts (pure multishot bunch offsets), evolution.ts (pure XP → tier), economy.ts (pure coin/gem rules +
                     calibrated WORLD_COIN_TABLE), smashZone.ts (pure board geometry, HP curve, speeds, arrival times,
                     boss approach)
  sim/               progression.ts (deterministic progression model + coin-table calibration; dev tool + tests)
  meta/              testMode.ts (`?test` playtest switch), Upgrades.ts (pure costs/effects), SaveData.ts (v4 save: worlds unlocked in order, per-world coins +
                     upgrades, shared gems, cosmetics, stats, daily; migrates v3 and v1/v2), cosmetics.ts (gems/achievements,
                     applySkin), daily.ts (seeded daily challenge, gem rewards)
  services/          AudioService.ts (Web Audio synth SFX + engine/crowd loops), HapticsService.ts (@capacitor/haptics
                     behind an injectable backend), AdService.ts (rewarded-ad interface, MockAdService + DOM UI,
                     createAdService() = the one swap point for AdMob/AppLovin), song.ts (pure seeded per-world
                     song: tempo/key/mode/progression/bass/lead/drums), throttle.ts
  fx/                Particles.ts (one instanced burst mesh), Trails.ts (additive ribbon streaks), PopupText.ts (DOM floating text)
  config/            types.ts (schema), sportsConfig.ts (registry of 11), validate.ts, sports/<id>.ts (one per sport),
                     sports/parts.ts (model builders + makeTiers stat curve), kits.ts (per-sport athlete: body, build,
                     hair, skin, uniform cut, gear, throw style), jerseys.ts (jersey catalog + resolveJersey),
                     cosmetics.ts (ball skins + trail data), scenery.ts (low-poly prop/edge library + SCENERY per sport),
                     worlds.ts (boardFor(world): seeded runway gates, warm-up blocks, 30 zone rows), random.ts
  ui/                Hud.ts (coins, gems, world, progress + best marker, gauge, tier card, balls badge, boss
                     bar, banner, flash, +3 balls ad buttons, tabbed menu: Upgrades / Worlds / Skins + daily card,
                     results with Retry / Upgrade / Next World + reveal sequence, world map, boss card, portal wipe),
                     icons.ts (inline SVG icon set), format.ts (12.3K … 4.5Qa)
public/models/        athlete_m/f.glb, hair_*.glb, anims_1/2.glb, skin_*_light.jpg (≈1.1 MB, generated), CREDITS.md
scripts/             build-characters.mjs (glTF-Transform + meshopt + sharp asset pipeline)
tests/               Vitest: config schema + DPS balance (all sports), gate math, evolution, boards, economy, upgrades,
                     save v3 + migration, world locks, cosmetics, daily, services, input, viewport, and
                     progression.test.ts (locks the "slow" pacing for all 11 worlds)
```

## Architecture rules
- **World axes:** player runs toward **-Z**; +X is right; Y is up. Models face -Z. Track half-width = `TRACK_HALF_WIDTH` (4).
- **Loop:** `Loop` calls `Game.update(dt)` at a fixed 1/60 s, then renders once per frame. Gameplay dt goes through
  `Time.step()` so hit-stop/slow-mo affect gameplay but NOT the camera (camera uses real dt, so shake keeps playing).
- **Entities** are plain classes owning a `THREE.Object3D`; **systems** operate on them each step. No ECS framework.
- **No allocations in the hot path:** pool anything spawned repeatedly (`ProjectilePool`, `Particles`). Reuse temp vectors.
- **Instancing for crowds:** anything that can appear many times (projectiles, blocks, gems, particles) uses `InstancedModel`
  or an `InstancedMesh`, never one mesh per copy. Write matrices in `Game.render()` via `sync()`/`commit()`.
- **Pure rules live in `systems/*Math.ts` / `evolution.ts`** with no Three.js imports, so they are unit-testable.
  Visual classes (Gate, BlockField, Boss) hold state; Game applies the rules and triggers FX.
- **Data-driven:** gameplay code must never mention a sport by name. All per-sport content (colors, tiers, models,
  stats, obstacles, boss) comes from `SportConfig`. If a system needs a new knob, add it to `config/types.ts`,
  then to `validate.ts`, then to every sport file.
- **Scenery** (`SportConfig.scenery`): ground/patch/sky/bed colors, an edge segment (authored lengthwise along Z,
  outward = +X, mirrored for the left side), ≥ 3 prop kinds placed by seed every `every` m between `xMin`–`xMax`
  (props face the track unless `yaw`), optional water. All instanced; scenery specs use `lowPoly: true` (fewer
  segments, faceted). Budget: ≤ ~160k triangles / ~400 draw calls per world.
- HUD is DOM (crisp text at any DPR), placed inside `#frame` so it stays within the 9:16 area.

## Cel-shading rules (visual style)
- Materials: **always** `ToonMaterials.get(color, emissive?)` — shared 3-band gradient map (NearestFilter), cached per color.
  Never use `MeshStandardMaterial`/PBR.
- Outlines: every visible gameplay mesh gets `addOutline(mesh, thickness)` (inverted hull, black, `BackSide`).
  Smooth shapes extrude along normals; boxes scale up. Skip outlines (`noOutline: true`) on tiny decals (laces, stripes)
  and on instanced crowd meshes.
- `buildModel(spec)` already applies both — prefer defining models as `ModelSpec` data over hand-building meshes.
- Palette: saturated, high-contrast. Glowing parts (`emissive: true`) only for energy/fire/plasma tiers.
- Lighting: one `HemisphereLight` + one `DirectionalLight` that follows the player; fog matches sky color.
- **Graphics levels** (`render/Quality.ts`, `Game.setGfx`, saved in `save.settings.gfx`): 2 = a 1024 shadow map that
  follows the hero (hero, boss, blocks cast via `castShadows` / `InstancedModel.setShadow`; track + ground receive) +
  cel rim light (`toonRim`, shared uniform injected by `withRim` into every toon material) + glows; 1 = no shadows
  (blob under the hero); 0 = also no rim/glows, pixel ratio 1. While running below `MIN_FPS` (45) over 3 s windows the
  game steps down one level and remembers it. Budget at level 2: ≤ ~190k triangles / ~400 draw calls per world.
- **Glow** instead of bloom: `GlowSprites` (instanced additive billboards, one draw call) on tier 4–5 balls in their
  trail color + a pulsing halo behind the portal. Full-screen bloom would light up every white line and jersey.
- **Fonts:** Lilita One (display, one weight — `font-synthesis: none`, never fake-bold) + Nunito 800/900 for small print,
  self-hosted via `@fontsource` (OFL, bundled ~44 KB). `main.ts` waits for them (max 3 s) so canvas HP labels use them.

## Gameplay rules
- **Worlds:** one per sport, in `SPORTS` order. World i unlocks when world i−1's boss is knocked out
  (`isWorldUnlocked`). **Every world is a fresh climb:** each has its own wallet and upgrade levels
  (`save.worlds[id] = { bestDepth, cleared, runs, coins, upgrades }`, `Game.wallet`); going back to a world finds them as
  left. Gems, cosmetics, stats and settings are shared. To keep a fresh hero viable, throw damage scales with the world
  (`worldDamageScale` = `WORLD_HP_SCALE`^w, `FireSystem.damageScale`), and upgrade prices + coin payouts scale the same
  way (`worldPriceScale`) — identical balance, bigger numbers each world.
- **Board** (`config/worlds.ts` + `systems/smashZone.ts`, distances in m, world z = −distance): runway 0–180 with 7 gate
  rows (25 m apart) and small warm-up blocks ~13 m after each (gates absorb shots, that's the firing window); the Smash
  Zone starts at 180: 30 rows × 4 lane-wide blocks (lanes x = −3/−1/1/3), row HP × `ROW_GROWTH` (1.12), one weak lane per
  row, occasional gap, gems from 40% depth; boss at `BOSS_AT`, portal at `PORTAL_AT`. Boards are seeded per world.
- **Hero:** single athlete. Speeds: runway 7, zone 6, portal 10 m/s. The hero never stops for blocks and can never slide
  sideways into a block that is already beside them. No timer anywhere.
- **Balls are life** (`ballsAfterHit` in `smashZone.ts`): running into a live block smashes through it (no coins) and
  knocks off `HIT_LOSS` (half) of the stack, at least one, with `HIT_GRACE` 0.4 s before the next hit counts (straddling
  two lanes = one hit). On the runway a hit can't take the last ball; in the zone and at the boss, losing the last ball is
  a **knockout** → results ("KNOCKED OUT!"). Fewer balls also means less damage, so hits snowball.
- **Throwing:** `FireSystem` throws `balls` per volley as a loose, organic **bunch** of up to `MAX_FAN` (7)
  (`volleyPattern.ts`): a sunflower spiral in an upright oval (|x| ≤ `CLUSTER_X` 0.45, taller with more balls), spun
  randomly every throw, jittered and staggered front-to-back, overlapping a little — never rows/columns, never a sideways
  fan — so a volley stays in the hero's lane; extra balls fold into damage. `mul` gate splits stack copies upward with
  random jitter (`SPLIT_STACK`).
  Damage per ball = tier damage × power. Crits 10% (×2). Tier 5 has AoE splash (50%).
- **Gates** (`gateMath.ts`): `add`/`mul`/`div` change **balls**, `power` ±%, `rate` ±shots/s, `xp`, `tech`. Shooting
  growable gates grows them up to `GROWTH_CAP` (red can flip blue); `mul` splits projectiles. The player normally arrives
  with their chosen gate at its cap — the simulator assumes this (measured in the browser).
- **Boss intro:** reaching `PLANT_AT` plays `INTRO_TIME` (1.8 s, real time, gameplay holds, shots in flight cleared):
  `CameraRig.setFocus` swings to the boss, `Hud.showBossCard` slams in "WORLD N BOSS", sting + roar, the boss rears and
  slams; then `beginBossMarch` hands the camera back and starts the march.
- **Boss:** after the last row the hero runs `PLANT_GAP` (3 m) into a clear stretch and plants at `PLANT_AT`; the boss
  starts `BOSS_GAP` (19 m) past the zone end, so the fight opens with ~14 m of open field. It marches in (reaches the hero
  after `BOSS_APPROACH` 10 s), rearing back (0.45 s telegraph) and slamming every `BOSS_SLAM_EVERY` 2.5 s for `SLAM_LOSS` (25%) of the balls;
  on contact it swats (`HIT_LOSS`) and staggers back `BOSS_PUSHBACK` (40%) of its march. Knock it out → hero runs into
  the portal → world cleared.
- **Rewards:** blocks pay `blockCoins(world, row)` (per-world table, NOT tied to HP — see below); gem blocks pay gems;
  knockout adds `bossCoins` + `bossGems`. Income upgrade multiplies coins. Gems buy cosmetics; daily rewards are gems.
- **Upgrades** (the current world's coins, per-world levels): Power ×1.10/level for ×1.15 cost (uncapped long-game
  stat), Fire Rate, Multishot, Income (capped early boosts), Starting Tier. `upgradeCost(id, level, world)`.
- **Save v4** (`meta/SaveData.ts`): v3's shared coins + upgrades (+ the retired Shot Clock refund) migrate into the
  world that was selected; v1/v2 refunds go to World 1.
- **Hit sweeps:** projectile hits test the segment prevZ → pos.z. A new ball's sweep starts at the hero (not its spawn
  point, which can be ahead of the hand), so a hero pressed against a runway block always hits it (this once softlocked).

## Progression tuning (read before changing any balance number)
- Difficulty: `BASE_ROW_HP` (opening difficulty of every world: a fresh hero opens each world at ~23–29%) and
  `WORLD_HP_SCALE` (×8 per world; cancelled by `worldDamageScale`, so it only sets how big the numbers get).
- `BASE_ROW_HP` is 1200 since balls became life (hits no longer end the run); the sim's `laneFocus` is a flat 0.92
  centring factor. The sim models hits (unbreakable row → smash through, lose balls, no coins) and the boss fight
  (stepped: slams, swats, stagger).
- Zone model (sim + game): every row in the hero's path must be broken before they reach it. Damage starts when the last
  runway gate stops absorbing shots; `arrivalTime(from, d)` is the time budget to reach `rowContact(row)`.
- Pacing: `WORLD_COIN_TABLE` in `systems/economy.ts`, **calibrated** by `calibrateCoinTable()` in `sim/progression.ts`
  to `TARGET_RUNS(world) = 12 + 2·world` runs for a no-ads, cheapest-upgrade-first player starting the world fresh
  (0 upgrades, 0 coins). Rewards are decoupled from HP
  on purpose: coins ∝ HP created a feedback loop that either ran away or stalled.
- After changing upgrades, boards, speeds, gates or the boss approach: run the calibration (e.g. a throwaway vitest that
  prints `JSON.stringify(calibrateCoinTable(11))`), paste the table, then `npm test` — `tests/progression.test.ts`
  checks every world's runs (±2/+3), opening depth (15–60%), a fresh player's first run (20–45%), and that always
  watching 2× coin ads cuts total runs to 40–70%.
- Reference (sim, no ads): W1 ≈ 12 runs (depth 26 → 32 → 42 → 51 → 64 → 70 → 83 → 92 → boss attempts), W2 ≈ 15 …
  W11 ≈ 33; every world opens at 26–29%; with 2× ads about half.
- Cosmetics: ball skins recolor projectile **part 0** (body) + outline-less, non-glowing decals; trails replace the tier
  trail. Unlock = free | gems | achievement (lifetime `save.stats`); achievement items are never sold.
- Daily challenge: one per local date, seeded (same for everyone); single-run kinds keep the best, `runs`/`gems` add up.
- Bosses face the runner: boss specs are authored front = −Z; `Boss` rotates them 180°.

## Mobile polish & monetization (Phase 5)
- **Audio:** everything is synthesized (no files). `AudioService` is a silent no-op until `unlock()`, which `Game` calls
  from a capture-phase `pointerdown` on `#frame` (iOS only allows audio after a gesture). Each sport sets
  `sound: HitSound` (`thud` kick, `crack` bat, `bounce` ball, `pock` racket/club, `clack` stick); tiers ≥ 3 add a whoosh.
  Busy sounds are throttled (`Throttle`), volleys play at most ~11/s. Loops: crowd murmur (menu 0.4, run 1) and an
  engine hum for tiers 4–5. The context suspends when the tab is hidden.
- **Haptics:** `HapticsService` wraps `@capacitor/haptics` (native Taptic/vibrator; on the web the plugin uses
  `navigator.vibrate`, i.e. Android browsers buzz, iOS Safari is silent). Calls are throttled and can never throw.
  Event map: gate light/medium, tier-up heavy+success, obstacle smash light, runner hit heavy+error, knockout success.
- **Music:** `services/song.ts` generates one seeded song per world; `AudioService.setMusic(world, layer)` runs a 16th-note
  lookahead sequencer (25 ms timer, 120 ms ahead): `menu` = bass + chord stabs, `run` = + drums + lead, `boss` = 8%
  faster, four-on-the-floor, lead an octave up. Music goes through the master gain, so the sound toggle mutes it.
- **Juice:** block breaks throw chunky debris + a dust ring; the last block of a zone row freezes 50 ms + ROW CLEAR!;
  crits pop "CRIT! <damage>"; at ≤ 2 balls in the zone a pulsing red vignette + red ball counter (`Hud.setDanger`).
- **Results reveal** (`Hud.reveal`): title stamps in (thud + roar on a win/new best), depth counts up with ticks while the
  bar fills, rows slide in, coins count up and fly into the wallet pill; buttons arrive last (no stray-tap skips).
- **Portal transition:** at `PORTAL_AT − 4` the camera pushes into the portal and `Hud.portalWipe` spins a world-colored
  swirl to white, then results; NEXT WORLD `fadeFromWhite`s into the new world.
- **Settings:** `save.settings.{sound,haptics}` with sound / vibration icon toggles top-right of the HUD (always visible).
- **Ads:** game code only uses `AdService` (`isRewardedReady`, `showRewardedVideo` → `{rewarded, reason}`).
  Placements: `double_coins` (results button; coins are banked first, the ad adds the same total again),
  `free_tier_upgrade` (runway button from 30 m to 20 m before the zone, once per run *when rewarded*; skipping keeps the
  offer) and `bonus_balls` (+`AD_BONUS_BALLS` 3 balls for the next run: menu button, or "+3 BALLS & RETRY" on the
  results screen). The old `revive` continue was removed (playtest: it felt bad). `Game.paused` freezes gameplay while an ad is up. To go live, implement `AdService`
  for AdMob/AppLovin (contract in `services/AdService.ts`) and return it from `createAdService()`.
- **Touch rule:** UI inside the HUD that should not steer must `stopPropagation()` on `pointerdown`; hidden overlays
  get `pointer-events: none` via `.overlay:not(.visible) *` (a fading menu once swallowed steering drags).

## Characters & jerseys (Phase 7)
- **One base, sport-specific athletes:** two CC0 bodies (m/f) on a 65-bone UE-style skeleton; the Universal Animation
  Library clips share that skeleton (no retargeting). Each sport's `kit` (`config/kits.ts`) sets body, build scale,
  hair + tint, skin (light/dark texture), shorts cut, socks/shoes, **gear on bones** and the **throw style**.
- **Gear offsets** are from the bone's rest position in athlete space (Y up, front −Z, metres); the rest pose is a T-pose.
  `RiggedVisual.attachToBone` converts through the bind matrices.
- **Throw styles → clips:** overhand `OverhandThrow`, swing `Sword_Regular_A` (bats/rackets), swingLow `Sword_Regular_B`
  (hockey sweeps), overhead `Sword_Regular_C` (golf drive), push `Spell_Simple_Shoot` (unused: it barely moves), jab
  `Punch_Cross`; `kick` is procedural (thigh local −X); `shot` is a procedural basketball jump shot (ArmIK: set point →
  load → release up and out at `SHOT_RELEASE` 0.45, left guide hand). Throws play on the upper body only (filtered clip, weight 3) at
  most once per `THROW_TIME`, so legs keep running and balls still fire at the real rate. New clips: add the name to
  `CLIPS` in `scripts/build-characters.mjs`, rebuild, then map it in `THROW_CLIP`.
- **Uniform** (`render/Uniform.ts`): garments are the body's own triangles picked by dominant bone + bind-pose height,
  pushed out along normals and bound to the same skeleton. The pattern shader draws from bind-pose position (no UVs) and
  trims open edges (`aEdge`). Patterns: solid, hoops, stripes, pinstripes, sash, yoke, halves, gradient.
- **Jerseys** (`config/jerseys.ts`): data only — colors (or team colors), pattern (or the sport default), number, unlock
  (free | gems | achievement). `resolveJersey(def, sport)` gives concrete colors. Save: `save.jerseys {owned, equipped}`.
  STORE tab = Jerseys / Ball Skins / Trails; tapping a jersey card tries it on (camera swings to a front showcase, the
  launcher hides); runs always wear the equipped jersey. Real-money packs later: add an Unlock kind + PurchaseService.
- **Hand throwers** (`kit.hold: 'ball'`, e.g. the quarterback): no launcher — the current ball (skinned) sits in
  `hand_r` at `HELD_SCALE`, hides at release and returns at the next wind-up. `FireSystem.onWindup` fires
  `min(0.16, 0.5/rate)` s before each volley; `RiggedVisual.windup` starts the throw so the clip's release frame
  (`RELEASE_FRAC`, measured: OverhandThrow 0.25) lands on the volley, alternating two copies of the clip with a short
  cross-fade. Launch height is capped at 1.7 m. The tier's `equipment` model isn't drawn; `equipmentName` still names it.
  Hand throwers: football (overhand), basketball (`shot` + `arc: 1.3`), volleyball (`holdHand: 'left'`: ArmIK keeps the
  ball raised in the left hand, the right arm's OverhandThrow strikes it; the ball leaves from the left hand).
- **Lobs** (`kit.arc`): `FireSystem.aimAt` finds the next live block in the lane (or the boss) and each ball flies a
  parabola from the hand to that block's face (apex `arc` × clamp(dist/14, 0.5, 1.4)); collision stays z/x only.
- **Fallback:** if `loadCharacterAssets()` fails or times out (20 s) the game runs with `ProceduralVisual`.

## How to add a new sport
1. Create `src/config/sports/<id>.ts` exporting a `SportConfig` (copy one like `soccer.ts`; use `parts.ts` builders).
2. Add a `kit` in `config/kits.ts` and reference it. Fill `icon` (emoji), `sound` (hit sound family), `arena` colors, 5 tier drafts via `makeTiers(drafts, fireRates, speeds)`, **exactly 3 obstacles**
   (0 light, 1 small, 2 heavy/wide), and a boss (front = −Z; it gets scaled to ~9 wide / ≤ 4.6 tall).
   Projectile part 0 must be the ball body (skins recolor it). Tier 5 automatically gets AoE.
3. Append it to `SPORTS` in `src/config/sportsConfig.ts`.
4. `npm test` — schema + DPS balance tests cover every registered sport automatically.
5. Preview: set `__game.save.worlds` to clear the previous world (or play there), then pick it in the WORLDS tab.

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

### Phase 6 — Worlds, Smash Zone & slow progression ✅
- [x] Single hero with multishot fan (squad + ramp removed); gates drive balls / power / fire rate / evolution
- [x] Smash Zone: 30 rows of instanced lane-wide blocks with HP labels, gems, hero stops at live blocks
- [x] Shot clock with tick/buzzer, boss overtime, `extra_time` rewarded continue offer
- [x] Boss guards a swirl portal; knockout → portal run → world cleared → next world unlocked
- [x] Worlds unlock in order (Worlds tab shows locks/best/cleared), best-run flag on the field
- [x] New upgrades (Power, Fire Rate, Multishot, Shot Clock, Income, Starting Tier), coins + gems, save v3 + migration
- [x] Progression simulator + calibrated coin table + pacing regression test; browser bot cleared World 1 in 10 runs

### Phase 7 — Sport athletes & jersey store ✅
- [x] CC0 Quaternius Universal Base Characters + Universal Animation Library 1 & 2 (licenses verified in the zips)
- [x] Asset pipeline → 1.1 MB of meshopt GLBs (bodies, 5 hairstyles, 14 clips, light-skin textures), CREDITS
- [x] RiggedVisual: toon + outlines, generated uniform (jersey/shorts/socks/shoes), back + chest numbers, gear on bones,
      idle/run/sprint, upper-body throws per sport, procedural soccer kick, celebrate on wins; procedural fallback
- [x] 11 sport kits (body, build, hair, skin, cut, gear, throw style) — not reskins
- [x] Jersey store: 12 jerseys (team home/away, gem buys, achievement unlocks), try-on showcase camera, loading screen

### Phase 8 — Themed world scenery ✅
- [x] `SportConfig.scenery` (validated) + `world/Scenery.ts`: gradient sky dome, ground + patches, water (beach)
- [x] Raised track strip with themed edges (rails, warning track, chain-link, fringe, ad boards, hedges, snowbanks…)
- [x] 27 instanced low-poly props, seeded per world (goalposts, floodlights, city blocks, pines, palms, umbrellas…)
- [x] Cube crowd/stands removed; `lowPoly` ModelSpec flag cut scenery triangles 2–4× (all worlds ≤ ~155k tris)

### Phase 9 — Premium polish ✅ (except the real-phone perf pass)
- [x] Boss intro cinematic (camera focus, name card, sting, roar + slam)
- [x] Results reveal (stamp, count-up tickers, coin fly, staged buttons)
- [x] Shadows + cel rim light + glow halos with 3 graphics levels and FPS auto step-down (saved)
- [x] Self-hosted Lilita One + Nunito, SVG icons, world map
- [x] Portal transition (camera push, swirl wipe to white, fade into the next world)
- [x] Juice: chunk debris, row-clear freeze, crit damage numbers, low-balls danger warning
- [x] Per-world synthesized music (menu / run / boss layers)
- [ ] Perf pass on a real phone (needs a playtest on device); first-run tutorial (deliberately skipped for now)

### Playtest fixes (after Phase 8)
- [x] Smash Zone: no shot clock — running into a block (or being reached by the boss) is a crash; `revive` ad replaces
      `extra_time`; Shot Clock upgrade retired with a refund; zone speed 6, `WORLD_HP_SCALE` 8, coin table recalibrated
- [x] Football quarterback throws the ball by hand (`kit.hold: 'ball'`) synced to the release frame; tiers renamed
- [x] Basketball jump shot with an arc onto the target block; volleyball holds the ball up left-handed and strikes right
- [x] Multishot flies as a lane-tight vertical pile (no sideways fan), splits stack upward; `BASE_ROW_HP` 750, recalibrated
- [x] Pile loosened into an organic, randomly spun bunch (no rigid rows/columns, slight overlap)
- [x] `?test` playtest mode: all worlds selectable, TEST bar (+coins, +gems, clear world, reset)
- [x] SMASH ZONE arch: title no longer clipped (labels auto-fit), arch top lifts away as the hero passes
- [x] Every world is a fresh climb: per-world coins + upgrades (save v4), world-scaled damage/prices/payouts, recalibrated
- [x] Fixed runway softlock: staggered balls spawned past a block's face when the hero was pressed against it
- [x] Boss fight opens with ~14 m of open field (hero plants 3 m past the zone, boss starts 19 m past it)
- [x] Balls are life: hits smash through and knock balls off (KO at 0 in the zone), boss slams + swats; `revive` ad
      replaced by `bonus_balls` (+3 balls: menu + "& RETRY"); `BASE_ROW_HP` 1200, sim models hits, recalibrated

**Next up:** real-phone perf check of Phase 9; first-run tutorial when wanted. Also still open: real ad adapter behind `createAdService()`; native projects on a Mac.

### Known notes
- `npm audit` flags `tar` via `@capacitor/cli` (dev-only tooling, not shipped in the game bundle).
- Bundle is ~810 KB (~213 KB gzip) + ~1.1 MB of character GLBs loaded at start; code-split later if needed.
- Free-pack limits: only the "Superhero" body pair (Regular/Teen are in the paid Source edition); hair textures are
  grayscale (tinted per kit); no kick clip (procedural). A paid Source edition or Mixamo clips could replace these.
- Phase 5 browser test instruments `AudioContext.prototype.createOscillator/createBufferSource` and
  `navigator.vibrate` to prove sounds/haptics fire (headless Chromium cannot be listened to). Pulsing buttons need
  Playwright `click({ force: true })`.
- Automated playtests: the start tap must land on open track (≈ y 390 of an 844-tall viewport), not the daily card or
  panel, which deliberately swallow presses.
- Tier-up disposes the old projectile pool, so in-flight shots vanish under the flash (intentional for now).
- The smash zone is busy at close range (big lane blocks near the camera); Phase 8/9 should revisit block scale + camera.

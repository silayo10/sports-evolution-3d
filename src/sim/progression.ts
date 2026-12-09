/**
 * Deterministic progression model used to tune how slowly worlds are cleared.
 * It approximates a run with the same pure rules the game uses (boards, gates, upgrades, economy),
 * so changing a constant there shows up here. It does NOT render or simulate physics:
 * lane focus and gate choices are modelled, not played. Calibrate against bot playthroughs.
 */
import { boardFor, type BoardDef } from '../config/worlds';
import { TIER_DPS } from '../config/sports/parts';
import { MAX_TIER, TIER_XP, tierForXp, xpToNextTier } from '../systems/evolution';
import { applyCount, effectiveFireRate, hitsPerStep, maxGateValue, type GateDef } from '../systems/gateMath';
import {
  BOSS_APPROACH, BOSS_PUSHBACK, BOSS_SLAM_EVERY, HIT_LOSS, LANES, SLAM_LOSS, ZONE_END, arrivalTime, ballsAfterHit,
  depthFraction, rowContact, worldDamageScale,
} from '../systems/smashZone';
import { blockCoins, blockGems, bossCoins, totalCoins, worldCoinScale } from '../systems/economy';
import {
  UPGRADES, fireRateBonus, incomeMultiplier, powerMultiplier, startingBalls, upgradeCost,
  type UpgradeId,
} from '../meta/Upgrades';

/** Reference fire rates per tier (football); DPS per ball is the same for every sport by design. */
const REF_RATES = [3, 4, 5, 6, 8];
/** Projectiles actually drawn per throw (extra balls fold into damage). Must match FireSystem.MAX_FAN. */
export const SIM_FAN = 7;
/**
 * Share of a throw that hits the blocking lane block. Volleys fly as a tight pile inside one lane
 * (volleyPattern.ts), so this is about the player keeping centred in the lane, not the ball count.
 */
export function laneFocus(_fan: number): number {
  return LANE_CENTERING;
}
const LANE_CENTERING = 0.92;
/** A real player rarely picks the weakest lane perfectly. */
const LANE_HP_FACTOR = 0.8;

export type Levels = Record<UpgradeId, number>;

export interface RunOutcome {
  depth: number;
  cleared: boolean;
  coins: number;
  gems: number;
  dpsAtZone: number;
}

interface Hero {
  balls: number;
  xp: number;
  rateBonus: number;
  power: number;
}

function heroDps(h: Hero): number {
  const t = tierForXp(h.xp);
  const perBall = (TIER_DPS[t] / REF_RATES[t]) * effectiveFireRate(REF_RATES[t], h.rateBonus);
  return perBall * h.balls * h.power;
}

/**
 * The gate a player runs through has been in their line of fire the whole approach, so growable gates
 * (balls / power / rate / xp) arrive grown to their cap. Measured in the browser: a fresh run's chosen
 * gates all hit their caps. Weaker players grow them less and progress slower than this model.
 */
function grown(g: GateDef): GateDef {
  return hitsPerStep(g.op) > 0 ? { ...g, value: maxGateValue(g.op, g.value) } : g;
}

function applyGate(h: Hero, gate: GateDef): Hero {
  const g = grown(gate);
  const n = { ...h };
  if (g.op === 'add' || g.op === 'mul' || g.op === 'div') n.balls = applyCount(h.balls, g.op, g.value);
  else if (g.op === 'rate') n.rateBonus += g.value;
  else if (g.op === 'power') n.power *= 1 + g.value / 100;
  else if (g.op === 'xp') n.xp += g.value;
  else if (g.op === 'tech') n.xp += Math.max(xpToNextTier(h.xp), 0);
  return n;
}

/** One modelled run on a board with the given upgrade levels. */
export function simulateRun(board: BoardDef, lv: Levels, coinScale = worldCoinScale(board.world)): RunOutcome {
  let h: Hero = {
    balls: startingBalls(lv.multishot),
    xp: TIER_XP[Math.min(MAX_TIER, lv.startTier)],
    rateBonus: fireRateBonus(lv.fireRate),
    power: powerMultiplier(lv.power),
  };
  let coins = 0;
  let gems = 0;
  for (const row of board.gateRows) {
    // pick the gate that leaves the hero strongest (what a decent player learns to do)
    h = row.gates.map((g) => applyGate(h, g)).reduce((a, b) => (heroDps(b) > heroDps(a) ? b : a));
  }
  for (const r of board.blockRows) if (r.row < 0) for (const _b of r.blocks) coins += blockCoins(board.world, -1, coinScale);

  // Balls are life: DPS scales with the stack, and every hit knocks balls off.
  const dpsFor = (balls: number) => heroDps({ ...h, balls }) * worldDamageScale(board.world);
  let balls = h.balls;
  const dps = dpsFor(balls);
  // The hero never stops: a row in their path must be broken before they reach it, with damage starting once the
  // last gate stops absorbing shots. A row they can't break in time is smashed through at the cost of balls (no
  // coins); losing the last ball is a knockout.
  const from = board.gateRows[board.gateRows.length - 1].at;
  let spent = 0; // seconds of lane damage used so far
  let koAt: number | null = null;
  const zone = board.blockRows.filter((r) => r.row >= 0);
  for (const r of zone) {
    const hps = r.blocks.map((b) => b.hp).sort((a, b) => a - b);
    const gapLane = r.blocks.length < LANES.length; // a missing block = free lane
    const contact = rowContact(r.row);
    if (gapLane) continue;
    const need = hps[0] / LANE_HP_FACTOR / (dpsFor(balls) * laneFocus(balls));
    const arrive = arrivalTime(from, contact);
    if (spent + need > arrive) {
      balls = ballsAfterHit(balls, HIT_LOSS, true);
      if (balls === 0) {
        koAt = contact;
        break;
      }
      spent = arrive;
      continue;
    }
    spent += need;
    coins += blockCoins(board.world, r.row, coinScale);
    if (r.blocks.some((b) => b.gem)) gems += blockGems(board.world) * 0.5;
  }
  let cleared = false;
  if (koAt === null) {
    // Spare zone time goes into the boss; then it marches, slamming every BOSS_SLAM_EVERY s, swatting on contact
    // and staggering back. The whole stack hits the wide boss.
    let hp = board.bossHp - dpsFor(balls) * Math.max(0, arrivalTime(from, ZONE_END) - spent);
    const dt = 0.05;
    let t = 0;
    let march = 0;
    let nextSlam = BOSS_SLAM_EVERY;
    while (hp > 0 && balls > 0 && t < 120) {
      hp -= dpsFor(balls) * dt;
      t += dt;
      march += dt;
      if (t >= nextSlam) {
        balls = ballsAfterHit(balls, SLAM_LOSS, true);
        nextSlam += BOSS_SLAM_EVERY;
      }
      if (march >= BOSS_APPROACH && balls > 0) {
        balls = ballsAfterHit(balls, HIT_LOSS, true);
        march *= 1 - BOSS_PUSHBACK;
      }
    }
    cleared = hp <= 0;
    if (cleared) coins += bossCoins(board.world, coinScale);
  }
  const depth = koAt === null ? 1 : depthFraction(koAt);
  return { depth, cleared, coins, gems: Math.floor(gems), dpsAtZone: dps };
}

const BUY_ORDER: UpgradeId[] = ['power', 'fireRate', 'multishot', 'income', 'startTier'];

/** Casual buyer: after each run keep buying the cheapest affordable upgrade. */
export function spendCoins(lv: Levels, coins: number, world = 0): { lv: Levels; coins: number } {
  const next = { ...lv };
  for (;;) {
    let best: UpgradeId | null = null;
    let bestCost = Infinity;
    for (const id of BUY_ORDER) {
      const c = upgradeCost(id, next[id], world);
      if (c !== null && c <= coins && c < bestCost) { best = id; bestCost = c; }
    }
    if (!best) return { lv: next, coins };
    coins -= bestCost;
    next[best]++;
  }
}

export interface WorldSim {
  world: number;
  runs: number;
  depths: number[];
  levels: Levels;
  coinsLeft: number;
}

export const freshLevels = (): Levels =>
  Object.fromEntries(UPGRADES.map((u) => [u.id, 0])) as Levels;

/** Plays one world until cleared (or maxRuns), mutating nothing. */
export function playWorld(
  board: BoardDef, lv: Levels, coins: number, coinBoost = 1, maxRuns = 200, coinScale = worldCoinScale(board.world),
): WorldSim {
  const depths: number[] = [];
  let runs = 0;
  while (runs < maxRuns) {
    runs++;
    const r = simulateRun(board, lv, coinScale);
    depths.push(Math.round(r.depth * 100));
    coins += totalCoins(r.coins, incomeMultiplier(lv.income)) * coinBoost;
    ({ lv, coins } = spendCoins(lv, coins, board.world));
    if (r.cleared) break;
  }
  return { world: board.world, runs, depths, levels: { ...lv }, coinsLeft: coins };
}

/**
 * Plays worlds in order. Each world is a fresh climb: upgrades and coins start at 0 (per-world wallets).
 * `coinBoost` models watching 2× ads.
 */
export function simulateCampaign(worlds: number, coinBoost = 1, maxRuns = 200): WorldSim[] {
  const out: WorldSim[] = [];
  for (let w = 0; w < worlds; w++) out.push(playWorld(boardFor(w), freshLevels(), 0, coinBoost, maxRuns));
  return out;
}

/** Target runs-to-clear for a no-ads player. */
export const TARGET_RUNS = (world: number): number => 12 + world * 2;

/**
 * Finds each world's coin multiplier so a no-ads player starting the world fresh (0 upgrades, 0 coins) needs
 * TARGET_RUNS(world) runs. More coins → fewer runs (monotonic, no feedback), so bisection is stable.
 * Prints a table for economy.WORLD_COIN_TABLE. Dev tool, not used at runtime.
 */
export function calibrateCoinTable(worlds: number): number[] {
  const table: number[] = [];
  const lv = freshLevels();
  const coins = 0;
  for (let w = 0; w < worlds; w++) {
    const board = boardFor(w);
    const target = TARGET_RUNS(w);
    let lo = 1e-3;
    let hi = 1e30;
    for (let i = 0; i < 120; i++) {
      const mid = Math.sqrt(lo * hi);
      const runs = playWorld(board, lv, coins, 1, 200, mid).runs;
      if (runs > target) lo = mid; // too slow → pay more
      else hi = mid;
    }
    const scale = Number(hi.toPrecision(4));
    table.push(scale);
  }
  return table;
}

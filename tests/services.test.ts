import { afterEach, describe, expect, it, vi } from 'vitest';
import { Throttle } from '../src/services/throttle';
import { AudioService } from '../src/services/AudioService';
import { HapticsService, type HapticsBackend } from '../src/services/HapticsService';
import { MockAdService, type MockAdUi } from '../src/services/AdService';
import { freshSave, loadSave, SAVE_KEY } from '../src/meta/SaveData';
import { SPORTS } from '../src/config/sportsConfig';
import { HIT_SOUNDS } from '../src/config/types';

describe('throttle', () => {
  it('enforces a per-key gap', () => {
    const t = new Throttle();
    expect(t.allow('a', 0, 10)).toBe(true);
    expect(t.allow('a', 5, 10)).toBe(false);
    expect(t.allow('b', 5, 10)).toBe(true);
    expect(t.allow('a', 10, 10)).toBe(true);
  });
});

describe('audio', () => {
  it('is a silent no-op without Web Audio (and before unlock)', () => {
    const a = new AudioService();
    expect(() => {
      a.unlock();
      a.shoot('crack', 4); a.gate(true); a.gate(false); a.tierUp(); a.tick(); a.crit(); a.shatter();
      a.setMusic(3, 'boss'); a.coin(); a.oof(); a.whistle(); a.roar(); a.bossHit(); a.buzzer(); a.portal(); a.knockout(); a.buy(); a.click();
      a.setEngine(1); a.setCrowd(1); a.setEnabled(false);
    }).not.toThrow();
    expect(a.unlocked).toBe(false);
  });
  it('every sport has a known sound family', () => {
    for (const s of SPORTS) expect(HIT_SOUNDS).toContain(s.sound);
  });
});

describe('haptics', () => {
  const fake = () => {
    const calls: string[] = [];
    const backend: HapticsBackend = {
      impact: async (k) => void calls.push(`impact:${k}`),
      notify: async (k) => void calls.push(`notify:${k}`),
      selection: async () => void calls.push('selection'),
    };
    return { calls, backend };
  };
  it('throttles rapid light impacts and respects the toggle', () => {
    let now = 0;
    const { calls, backend } = fake();
    const h = new HapticsService(backend, () => now);
    h.impact('light'); now = 20; h.impact('light'); now = 100; h.impact('light');
    expect(calls).toEqual(['impact:light', 'impact:light']);
    h.enabled = false;
    now = 1000; h.impact('heavy'); h.notify('success');
    expect(calls.length).toBe(2);
  });
  it('never throws when the platform has no haptics', () => {
    const h = new HapticsService({
      impact: () => Promise.reject(new Error('unavailable')),
      notify: () => { throw new Error('sync boom'); },
      selection: () => Promise.reject(new Error('x')),
    });
    expect(() => { h.impact('heavy'); h.notify('error'); h.selection(); }).not.toThrow();
  });
});

describe('mock ads', () => {
  afterEach(() => vi.useRealTimers());
  const ui = () => {
    const log: string[] = [];
    let skip = () => {};
    const u: MockAdUi = {
      open: (p, onSkip) => { log.push(`open:${p}`); skip = onSkip; return { progress: () => {}, close: () => void log.push('close') }; },
    };
    return { u, log, skip: () => skip() };
  };
  it('rewards a completed video and blocks overlapping requests', async () => {
    vi.useFakeTimers();
    const { u, log } = ui();
    const ads = new MockAdService(u, { durationMs: 1000 });
    const p = ads.showRewardedVideo('double_coins');
    expect(ads.isRewardedReady('double_coins')).toBe(false);
    expect(await ads.showRewardedVideo('free_tier_upgrade')).toEqual({ rewarded: false, reason: 'unavailable' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await p).toEqual({ rewarded: true, reason: 'completed' });
    expect(log).toEqual(['open:double_coins', 'close']);
    expect(ads.isRewardedReady('double_coins')).toBe(true);
  });
  it('skipping gives no reward', async () => {
    vi.useFakeTimers();
    const h = ui();
    const ads = new MockAdService(h.u, { durationMs: 1000 });
    const p = ads.showRewardedVideo('free_tier_upgrade');
    await vi.advanceTimersByTimeAsync(300);
    h.skip();
    expect(await p).toEqual({ rewarded: false, reason: 'skipped' });
  });
  it('no fill = unavailable', async () => {
    const ads = new MockAdService(ui().u, { fill: 0 });
    expect(ads.isRewardedReady('double_coins')).toBe(false);
    expect((await ads.showRewardedVideo('double_coins')).reason).toBe('unavailable');
  });
});

describe('settings in save', () => {
  it('default on, persist off, sanitize junk', () => {
    expect(freshSave().settings).toEqual({ sound: true, haptics: true, gfx: 2 });
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    st.setItem(SAVE_KEY, JSON.stringify({ ...freshSave(), settings: { sound: false, haptics: 'yes', gfx: 9 } }));
    expect(loadSave(st).settings).toEqual({ sound: false, haptics: true, gfx: 2 });
    st.setItem(SAVE_KEY, JSON.stringify({ ...freshSave(), settings: { sound: true, haptics: true, gfx: 1 } }));
    expect(loadSave(st).settings.gfx).toBe(1);
  });
});

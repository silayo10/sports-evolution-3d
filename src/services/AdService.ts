/**
 * Rewarded-ad abstraction. Game code only talks to `AdService`; swap the implementation for a real
 * network (AdMob, AppLovin MAX) in `createAdService()` without touching gameplay.
 *
 * Contract for real adapters:
 *  - `showRewardedVideo` resolves only after the ad is dismissed, never rejects, and reports
 *    `rewarded: true` only when the network confirms the reward (e.g. AdMob `onUserEarnedReward`).
 *  - Pause audio/gameplay while it runs (the game does this around the call).
 *  - `isRewardedReady` must be cheap; the HUD polls it to decide whether to show offers.
 */
export type RewardedPlacement = 'double_coins' | 'free_tier_upgrade' | 'extra_time';

export interface AdResult {
  rewarded: boolean;
  reason: 'completed' | 'skipped' | 'unavailable' | 'error';
}

export interface AdService {
  isRewardedReady(placement: RewardedPlacement): boolean;
  showRewardedVideo(placement: RewardedPlacement): Promise<AdResult>;
}

/** Presentation layer for the mock ad (DOM in the game, fake in tests). */
export interface MockAdUi {
  open(placement: RewardedPlacement, onSkip: () => void): { progress(frac: number): void; close(): void };
}

export interface MockAdOptions {
  /** Fake video length. */
  durationMs?: number;
  /** 0..1 chance an ad is available ("fill rate"). */
  fill?: number;
  tickMs?: number;
}

/** Stand-in network: shows a fake countdown "video". Rewarded unless the player skips. */
export class MockAdService implements AdService {
  private busy = false;
  private readonly durationMs: number;
  private readonly fill: number;
  private readonly tickMs: number;

  constructor(private readonly ui: MockAdUi, opts: MockAdOptions = {}, private readonly rnd: () => number = Math.random) {
    this.durationMs = opts.durationMs ?? 3000;
    this.fill = opts.fill ?? 1;
    this.tickMs = opts.tickMs ?? 50;
  }

  isRewardedReady(_placement?: RewardedPlacement): boolean {
    return !this.busy && this.fill > 0;
  }

  showRewardedVideo(placement: RewardedPlacement): Promise<AdResult> {
    if (this.busy || this.rnd() >= this.fill) return Promise.resolve({ rewarded: false, reason: 'unavailable' });
    this.busy = true;
    return new Promise((resolve) => {
      let elapsed = 0;
      let done = false;
      const finish = (r: AdResult) => {
        if (done) return;
        done = true;
        clearInterval(timer);
        view.close();
        this.busy = false;
        resolve(r);
      };
      const view = this.ui.open(placement, () => finish({ rewarded: false, reason: 'skipped' }));
      const timer = setInterval(() => {
        elapsed += this.tickMs;
        view.progress(Math.min(1, elapsed / this.durationMs));
        if (elapsed >= this.durationMs) finish({ rewarded: true, reason: 'completed' });
      }, this.tickMs);
    });
  }
}

const PLACEMENT_COPY: Record<RewardedPlacement, string> = {
  double_coins: 'Watch to DOUBLE your coins',
  free_tier_upgrade: 'Watch for a FREE TIER UPGRADE',
  extra_time: 'Watch for +6 SECONDS on the Shot Clock',
};

/** DOM overlay for the mock ad, drawn inside the 9:16 frame. */
export function domMockAdUi(host: HTMLElement): MockAdUi {
  return {
    open(placement, onSkip) {
      const el = document.createElement('div');
      el.className = 'mock-ad';
      el.innerHTML = `
        <div class="mock-ad-card">
          <div class="mock-ad-tag">AD · MOCK</div>
          <div class="mock-ad-title">${PLACEMENT_COPY[placement]}</div>
          <div class="mock-ad-video">▶</div>
          <div class="mock-ad-bar"><div></div></div>
          <button class="mock-ad-skip">SKIP (no reward)</button>
        </div>`;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.querySelector('.mock-ad-skip')!.addEventListener('click', onSkip);
      host.appendChild(el);
      const bar = el.querySelector<HTMLElement>('.mock-ad-bar > div')!;
      return {
        progress: (f) => { bar.style.width = `${f * 100}%`; },
        close: () => el.remove(),
      };
    },
  };
}

/** The one place to plug in a real ad network. */
export function createAdService(host: HTMLElement): AdService {
  return new MockAdService(domMockAdUi(host));
}

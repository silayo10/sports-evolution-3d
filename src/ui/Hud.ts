import type { TierConfig } from '../config/types';

/** DOM overlay for run stats. Kept DOM-based so text stays crisp at any DPR. */
export class Hud {
  private readonly distance: HTMLElement;
  private readonly tier: HTMLElement;
  private readonly hint: HTMLElement;

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="hud-top">
        <div class="hud-pill" id="hud-distance">0 m</div>
      </div>
      <div class="hud-tier" id="hud-tier"></div>
      <div class="hud-hint" id="hud-hint">DRAG TO MOVE</div>`;
    this.distance = root.querySelector('#hud-distance')!;
    this.tier = root.querySelector('#hud-tier')!;
    this.hint = root.querySelector('#hud-hint')!;
  }

  setDistance(m: number): void {
    this.distance.textContent = `${Math.floor(m)} m`;
  }

  setTier(index: number, t: TierConfig): void {
    this.tier.innerHTML = `<b>TIER ${index + 1}</b><span>${t.equipmentName}</span><span>${t.projectileName}</span>`;
  }

  hideHint(): void {
    this.hint.classList.add('hidden');
  }
}

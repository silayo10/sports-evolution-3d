import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Throttle } from './throttle';

export type ImpactKind = 'light' | 'medium' | 'heavy';
export type NotifyKind = 'success' | 'warning' | 'error';

/** The bits of a haptics engine we use; injectable for tests. */
export interface HapticsBackend {
  impact(kind: ImpactKind): Promise<void>;
  notify(kind: NotifyKind): Promise<void>;
  selection(): Promise<void>;
}

/**
 * @capacitor/haptics: Taptic Engine / Android vibrator in native builds. On the web the plugin uses
 * navigator.vibrate (Android browsers) and rejects where unsupported (iOS Safari) — we swallow that.
 */
export const capacitorHaptics: HapticsBackend = {
  impact: (k) => Haptics.impact({ style: k === 'light' ? ImpactStyle.Light : k === 'medium' ? ImpactStyle.Medium : ImpactStyle.Heavy }),
  notify: (k) => Haptics.notification({
    type: k === 'success' ? NotificationType.Success : k === 'warning' ? NotificationType.Warning : NotificationType.Error,
  }),
  selection: async () => {
    await Haptics.selectionStart();
    await Haptics.selectionChanged();
    await Haptics.selectionEnd();
  },
};

const GAP: Record<ImpactKind, number> = { light: 80, medium: 120, heavy: 200 };

export class HapticsService {
  enabled = true;
  private readonly throttle = new Throttle();

  constructor(
    private readonly backend: HapticsBackend = capacitorHaptics,
    private readonly now: () => number = () => performance.now(),
  ) {}

  impact(kind: ImpactKind): void {
    if (this.enabled && this.throttle.allow(`i-${kind}`, this.now(), GAP[kind])) this.run(() => this.backend.impact(kind));
  }

  notify(kind: NotifyKind): void {
    if (this.enabled && this.throttle.allow(`n-${kind}`, this.now(), 300)) this.run(() => this.backend.notify(kind));
  }

  selection(): void {
    if (this.enabled && this.throttle.allow('sel', this.now(), 50)) this.run(() => this.backend.selection());
  }

  /** Haptics must never break the game: swallow sync throws and async rejections. */
  private run(fn: () => Promise<void>): void {
    try {
      void fn().catch(() => {});
    } catch {
      /* unavailable */
    }
  }
}

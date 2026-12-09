import type { HitSound } from '../config/types';
import { Throttle } from './throttle';
import { midiHz, songFor, triad, type Song } from './song';

/** Music layers: menu = bass + chord stabs; run = + drums + lead; boss = everything, driving + lead an octave up. */
export type MusicLayer = 'off' | 'menu' | 'run' | 'boss';
const MUSIC_VOL = 0.2;
const LOOKAHEAD = 0.12;

type Ctx = AudioContext;

interface ToneOpts {
  type?: OscillatorType;
  /** Glide to this frequency by the end. */
  to?: number;
  vol?: number;
  delay?: number;
  attack?: number;
}

interface NoiseOpts {
  filter?: BiquadFilterType;
  freq?: number;
  to?: number;
  q?: number;
  vol?: number;
  delay?: number;
  attack?: number;
}

interface Loop {
  gain: GainNode;
  stop(): void;
}

/**
 * Every sound is synthesized with Web Audio (no asset files).
 * All methods are safe no-ops until `unlock()` runs inside a user gesture, when muted,
 * or where Web Audio does not exist (tests, very old browsers).
 */
export class AudioService {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private enabled = true;
  private readonly throttle = new Throttle();
  private engine: (Loop & { filter: BiquadFilterNode }) | null = null;
  private crowd: Loop | null = null;
  private musicOut: GainNode | null = null;
  private song: Song | null = null;
  private songWorld = -1;
  private layer: MusicLayer = 'off';
  private step = 0;
  private nextStep = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  /** Create/resume the AudioContext. Must be called from a user gesture (iOS requirement). */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.7 : 0;
      const comp = this.ctx.createDynamicsCompressor(); // keep busy volleys from clipping
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void this.ctx?.suspend();
        else void this.ctx?.resume();
      });
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.applyMusic();
  }

  // ── music ─────────────────────────────────────────────────

  /** Choose the world's song and how much of it plays (applied once audio is unlocked). */
  setMusic(world: number, layer: MusicLayer): void {
    if (world !== this.songWorld) {
      this.songWorld = world;
      this.song = songFor(world);
      this.step = 0;
    }
    this.layer = layer;
    this.applyMusic();
  }

  private applyMusic(): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    if (!this.musicOut) {
      this.musicOut = c.createGain();
      this.musicOut.gain.value = 0;
      this.musicOut.connect(this.master);
    }
    const vol = this.layer === 'off' ? 0 : this.layer === 'menu' ? MUSIC_VOL * 0.7 : MUSIC_VOL;
    this.musicOut.gain.setTargetAtTime(vol, c.currentTime, 0.4);
    if (this.layer !== 'off' && !this.timer) {
      this.nextStep = c.currentTime + 0.05;
      this.timer = setInterval(() => this.schedule(), 25);
    }
  }

  /** Lookahead sequencer: schedule every 16th note that starts in the next LOOKAHEAD seconds. */
  private schedule(): void {
    const c = this.ctx;
    const song = this.song;
    if (!c || !song || !this.musicOut) return;
    if (c.state !== 'running') {
      this.nextStep = c.currentTime + 0.05;
      return;
    }
    const boss = this.layer === 'boss';
    const sixteenth = 60 / (song.bpm * (boss ? 1.08 : 1)) / 4;
    while (this.nextStep < c.currentTime + LOOKAHEAD) {
      if (this.layer !== 'off') this.playStep(song, this.step, this.nextStep, boss);
      this.nextStep += sixteenth;
      this.step++;
    }
  }

  private playStep(song: Song, step: number, t: number, boss: boolean): void {
    const c = this.ctx!;
    const out = this.musicOut!;
    const s = step % 16;
    const bar = Math.floor(step / 16) % song.chords.length;
    const deg = song.chords[bar];
    const chordRoot = song.root + song.scale[deg % song.scale.length] + 12 * Math.floor(deg / song.scale.length);
    const full = this.layer !== 'menu';
    // bass: plucky filtered saw
    const b = song.bass[s];
    if (b) this.note(c, out, midiHz(chordRoot + (b === 2 ? 12 : 0)), t, 0.18, 'sawtooth', 0.32, 900);
    // chord stabs on the off-beats
    if (s % 4 === 2) for (const m of triad(song, deg)) this.note(c, out, midiHz(m), t, 0.14, 'triangle', 0.09, 2600);
    if (!full) return;
    // drums
    if (song.kick[s] || (boss && s % 4 === 0)) this.kick(c, out, t);
    if (song.snare[s]) this.hit(c, out, t, 'bandpass', 1800, 0.12, 0.28);
    if (song.hat[s] || boss) this.hit(c, out, t, 'highpass', 7000, 0.035, 0.09);
    // lead melody (2-bar phrase), an octave up in the boss fight
    const l = song.lead[step % 32];
    if (l !== null) this.note(c, out, midiHz(chordRoot + 24 + l + (boss ? 12 : 0)), t, 0.16, 'square', 0.07, 3200);
  }

  private note(c: Ctx, out: AudioNode, f: number, t: number, dur: number, type: OscillatorType, vol: number, cutoff: number): void {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(lp).connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private kick(c: Ctx, out: AudioNode, t: number): void {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = c.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.22);
  }

  private hit(c: Ctx, out: AudioNode, t: number, type: BiquadFilterType, freq: number, dur: number, vol: number): void {
    if (!this.noise) return;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  get unlocked(): boolean {
    return this.ctx !== null;
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.02);
  }

  // ── primitives ────────────────────────────────────────────

  private ready(key?: string, gap = 0): Ctx | null {
    const c = this.ctx;
    if (!c || !this.master || !this.enabled || c.state !== 'running') return null;
    if (key && !this.throttle.allow(key, c.currentTime, gap)) return null;
    return c;
  }

  private env(c: Ctx, vol: number, t0: number, dur: number, attack = 0.005): GainNode {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g.connect(this.master!);
    return g;
  }

  private tone(c: Ctx, freq: number, dur: number, o: ToneOpts = {}): void {
    const t0 = c.currentTime + (o.delay ?? 0);
    const osc = c.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    osc.connect(this.env(c, o.vol ?? 0.3, t0, dur, o.attack));
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private burst(c: Ctx, dur: number, o: NoiseOpts = {}): void {
    const t0 = c.currentTime + (o.delay ?? 0);
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.filter ?? 'bandpass';
    f.frequency.setValueAtTime(o.freq ?? 1000, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    f.Q.value = o.q ?? 1;
    src.connect(f).connect(this.env(c, o.vol ?? 0.3, t0, dur, o.attack));
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  private loopNoise(c: Ctx, filterType: BiquadFilterType, freq: number, q: number): Loop & { filter: BiquadFilterNode } {
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.master!);
    src.start();
    return { gain, filter, stop: () => src.stop() };
  }

  // ── game sounds ───────────────────────────────────────────

  /** One volley leaving the launcher. Throttled: big squads fire far faster than ears can follow. */
  shoot(sound: HitSound, tier: number): void {
    const c = this.ready('shoot', 0.09);
    if (!c) return;
    const v = 0.22;
    switch (sound) {
      case 'crack': // bat on ball
        this.burst(c, 0.05, { filter: 'highpass', freq: 2500, vol: v * 1.4 });
        this.tone(c, 900, 0.06, { type: 'square', to: 300, vol: v * 0.5 });
        break;
      case 'thud': // kick / punt
        this.tone(c, 140, 0.13, { to: 55, vol: v * 1.6 });
        this.burst(c, 0.05, { freq: 900, q: 1.5, vol: v * 0.6 });
        break;
      case 'bounce': // rubber ball off the floor
        this.tone(c, 190, 0.16, { to: 95, vol: v * 1.4 });
        this.tone(c, 380, 0.05, { type: 'triangle', vol: v * 0.3 });
        break;
      case 'pock': // racket / club face
        this.tone(c, 1250, 0.06, { to: 650, vol: v * 0.9 });
        this.burst(c, 0.03, { freq: 3200, q: 2, vol: v * 0.6 });
        break;
      case 'clack': // stick slap
        this.burst(c, 0.05, { freq: 1500, q: 8, vol: v * 1.3 });
        this.tone(c, 420, 0.035, { type: 'square', vol: v * 0.35 });
        break;
    }
    if (tier >= 2) this.burst(c, 0.18 + tier * 0.03, { freq: 500, to: 2400, q: 0.8, vol: 0.05 + tier * 0.02 }); // whoosh
  }

  gate(good: boolean): void {
    const c = this.ready();
    if (!c) return;
    this.burst(c, 0.3, { freq: 300, to: 3000, q: 0.7, vol: 0.18 }); // pass-through whoosh
    if (good) {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(c, f, 0.14, { type: 'triangle', vol: 0.18, delay: i * 0.05 }));
    } else {
      this.tone(c, 320, 0.32, { type: 'sawtooth', to: 110, vol: 0.16 });
      this.tone(c, 300, 0.32, { type: 'sawtooth', to: 100, vol: 0.12, delay: 0.02 });
    }
  }

  tierUp(): void {
    const c = this.ready();
    if (!c) return;
    this.burst(c, 0.5, { freq: 200, to: 6000, q: 0.6, vol: 0.2 }); // riser
    [523, 659, 784].forEach((f) => this.tone(c, f, 0.55, { type: 'triangle', vol: 0.16, delay: 0.25, attack: 0.02 }));
    this.tone(c, 1047, 0.7, { type: 'square', vol: 0.08, delay: 0.25, attack: 0.02 });
    this.tone(c, 65, 0.5, { to: 40, vol: 0.4, delay: 0.25 });
  }

  /** Small tick when a gate / obstacle is shot. */
  tick(): void {
    const c = this.ready('tick', 0.035);
    if (c) this.tone(c, 700 + Math.random() * 200, 0.03, { type: 'triangle', vol: 0.06 });
  }

  crit(): void {
    const c = this.ready('crit', 0.12);
    if (c) this.tone(c, 1800, 0.06, { type: 'square', to: 2400, vol: 0.08 });
  }

  shatter(): void {
    const c = this.ready('shatter', 0.05);
    if (!c) return;
    this.burst(c, 0.28, { filter: 'lowpass', freq: 2500, to: 300, vol: 0.32 });
    this.tone(c, 95, 0.22, { to: 40, vol: 0.35 });
  }

  coin(): void {
    const c = this.ready('coin', 0.06);
    if (!c) return;
    this.tone(c, 1320, 0.06, { type: 'square', vol: 0.07 });
    this.tone(c, 1760, 0.12, { type: 'square', vol: 0.07, delay: 0.06 });
  }

  /** Runner smashed into a live obstacle. */
  oof(): void {
    const c = this.ready();
    if (!c) return;
    this.tone(c, 170, 0.32, { to: 45, vol: 0.45 });
    this.burst(c, 0.2, { filter: 'lowpass', freq: 900, vol: 0.3 });
  }

  /** Referee whistle: two blasts with a pea-rattle vibrato. */
  whistle(): void {
    const c = this.ready();
    if (!c) return;
    [0, 0.32].forEach((delay, i) => {
      const t0 = c.currentTime + delay;
      const dur = i ? 0.5 : 0.22;
      const osc = c.createOscillator();
      osc.frequency.value = 2900;
      const lfo = c.createOscillator();
      lfo.frequency.value = 42;
      const depth = c.createGain();
      depth.gain.value = 140;
      lfo.connect(depth).connect(osc.frequency);
      osc.connect(this.env(c, 0.13, t0, dur, 0.01));
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + dur + 0.02);
      lfo.stop(t0 + dur + 0.02);
    });
  }

  /** Crowd roar swell (finish line, knockout). */
  roar(intensity = 1): void {
    const c = this.ready('roar', 0.5);
    if (!c) return;
    this.burst(c, 2.2, { freq: 700, q: 0.6, vol: 0.28 * intensity, attack: 0.35 });
    this.burst(c, 1.6, { filter: 'highpass', freq: 2500, vol: 0.1 * intensity, attack: 0.3, delay: 0.1 });
  }

  /** Boss intro sting: a low brass-like stab chord and a falling boom. */
  bossSting(): void {
    const c = this.ready();
    if (!c) return;
    [98, 147, 196, 233].forEach((f) => this.tone(c, f, 1.1, { type: 'sawtooth', vol: 0.07, attack: 0.01, to: f * 0.97 }));
    this.tone(c, 70, 1.2, { to: 32, vol: 0.5 });
    this.burst(c, 0.6, { filter: 'lowpass', freq: 1800, to: 150, vol: 0.35 });
    this.roar(1.2);
  }

  /** Boss ground slam: a heavy thud with gravel. */
  slam(): void {
    const c = this.ready('slam', 0.3);
    if (!c) return;
    this.tone(c, 75, 0.5, { to: 30, vol: 0.55 });
    this.burst(c, 0.45, { filter: 'lowpass', freq: 1200, to: 120, vol: 0.35 });
  }

  bossHit(): void {
    const c = this.ready('bossHit', 0.08);
    if (c) this.tone(c, 120, 0.1, { to: 60, vol: 0.25 });
  }

  knockout(): void {
    const c = this.ready();
    if (!c) return;
    this.tone(c, 90, 0.9, { to: 28, vol: 0.6 });
    this.burst(c, 0.9, { filter: 'lowpass', freq: 3000, to: 200, vol: 0.45 });
    this.roar(1.4);
  }

  /** "Ka-ching" for purchases / claims. */
  buy(): void {
    const c = this.ready();
    if (!c) return;
    this.burst(c, 0.05, { filter: 'highpass', freq: 4000, vol: 0.15 });
    this.tone(c, 1568, 0.08, { type: 'square', vol: 0.08, delay: 0.04 });
    this.tone(c, 2093, 0.25, { type: 'square', vol: 0.08, delay: 0.1 });
  }

  click(): void {
    const c = this.ready('click', 0.03);
    if (c) this.tone(c, 900, 0.03, { type: 'triangle', vol: 0.08 });
  }

  /** Arena buzzer: the run is over (crash). */
  buzzer(): void {
    const c = this.ready();
    if (!c) return;
    this.tone(c, 220, 0.8, { type: 'sawtooth', vol: 0.2, attack: 0.01 });
    this.tone(c, 233, 0.8, { type: 'square', vol: 0.12, attack: 0.01 });
  }

  /** Swooping riser into the portal. */
  portal(): void {
    const c = this.ready();
    if (!c) return;
    this.burst(c, 1.2, { freq: 200, to: 5000, q: 2, vol: 0.25, attack: 0.3 });
    this.tone(c, 200, 1.2, { to: 1600, type: 'triangle', vol: 0.15, attack: 0.3 });
  }

  // ── loops ─────────────────────────────────────────────────

  /** Jet/plasma engine hum for high tiers. 0 = off, 1 = full. */
  setEngine(level: number): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    if (!this.engine && level > 0) this.engine = this.loopNoise(c, 'lowpass', 300, 4);
    if (!this.engine) return;
    this.engine.gain.gain.setTargetAtTime(this.enabled ? level * 0.09 : 0, c.currentTime, 0.25);
    this.engine.filter.frequency.setTargetAtTime(250 + level * 650, c.currentTime, 0.25);
  }

  /** Background stadium murmur. */
  setCrowd(level: number): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    if (!this.crowd && level > 0) this.crowd = this.loopNoise(c, 'bandpass', 550, 0.5);
    this.crowd?.gain.gain.setTargetAtTime(this.enabled ? level * 0.05 : 0, c.currentTime, 0.6);
  }
}

// === 内蔵 和楽器BGMシンセサイザー（お箏・尺八 / Web Audio API） ===

// D 都節音階・平調子系（春の海風の穏やかな和風音階）
const KOTO_NOTES: Record<string, number> = {
  D3: 146.83,
  Eb3: 155.56,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  D4: 293.66,
  Eb4: 311.13,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  D5: 587.33,
  Eb5: 622.25,
  G5: 783.99,
  A5: 880.0,
};

interface KotoStep {
  note: keyof typeof KOTO_NOTES;
  vel: number;
  dur: number;
}

interface ShakuhachiPhrase {
  step: number;
  freq: number;
  dur: number;
  vel: number;
  scoopCents?: number;
}

// 64ステップ（1ステップ = 0.44秒 ≒ 28.16秒ループ）のお箏パターン
const KOTO_PATTERN: (KotoStep[] | null)[] = [
  [{ note: 'D3', vel: 0.45, dur: 2.4 }, { note: 'A3', vel: 0.32, dur: 1.9 }],
  [{ note: 'D4', vel: 0.36, dur: 1.8 }],
  [{ note: 'Eb4', vel: 0.42, dur: 2.0 }],
  null,
  [{ note: 'G4', vel: 0.48, dur: 2.2 }],
  [{ note: 'A4', vel: 0.38, dur: 1.8 }],
  [{ note: 'G4', vel: 0.34, dur: 1.9 }],
  [{ note: 'Eb4', vel: 0.32, dur: 1.8 }],

  [{ note: 'D4', vel: 0.46, dur: 2.4 }, { note: 'D3', vel: 0.38, dur: 2.4 }],
  null,
  [{ note: 'A3', vel: 0.35, dur: 1.9 }],
  [{ note: 'Bb3', vel: 0.38, dur: 2.0 }],
  [{ note: 'D4', vel: 0.44, dur: 2.1 }],
  [{ note: 'G4', vel: 0.42, dur: 2.0 }],
  [{ note: 'A4', vel: 0.46, dur: 2.3 }],
  null,

  [{ note: 'Bb4', vel: 0.48, dur: 2.4 }, { note: 'G3', vel: 0.36, dur: 2.4 }],
  [{ note: 'A4', vel: 0.36, dur: 1.9 }],
  [{ note: 'G4', vel: 0.34, dur: 1.8 }],
  [{ note: 'Eb4', vel: 0.38, dur: 2.0 }],
  [{ note: 'D4', vel: 0.44, dur: 2.2 }],
  null,
  [{ note: 'Eb4', vel: 0.32, dur: 1.7 }],
  [{ note: 'D4', vel: 0.35, dur: 1.9 }],

  [{ note: 'A3', vel: 0.42, dur: 2.3 }, { note: 'D3', vel: 0.4, dur: 2.6 }],
  [{ note: 'D4', vel: 0.34, dur: 1.8 }],
  [{ note: 'G4', vel: 0.38, dur: 2.0 }],
  [{ note: 'A4', vel: 0.42, dur: 2.2 }],
  [{ note: 'D5', vel: 0.45, dur: 2.6 }],
  null,
  [{ note: 'A4', vel: 0.32, dur: 1.9 }],
  null,

  [{ note: 'G3', vel: 0.44, dur: 2.4 }, { note: 'D4', vel: 0.35, dur: 2.0 }],
  [{ note: 'G4', vel: 0.38, dur: 1.9 }],
  [{ note: 'Bb4', vel: 0.45, dur: 2.2 }],
  [{ note: 'A4', vel: 0.38, dur: 1.9 }],
  [{ note: 'G4', vel: 0.4, dur: 2.0 }],
  null,
  [{ note: 'Eb4', vel: 0.36, dur: 1.9 }],
  [{ note: 'D4', vel: 0.38, dur: 2.0 }],

  [{ note: 'Eb3', vel: 0.42, dur: 2.4 }, { note: 'Bb3', vel: 0.34, dur: 2.0 }],
  [{ note: 'Eb4', vel: 0.38, dur: 1.9 }],
  [{ note: 'G4', vel: 0.42, dur: 2.1 }],
  [{ note: 'Bb4', vel: 0.4, dur: 2.0 }],
  [{ note: 'Eb5', vel: 0.46, dur: 2.4 }],
  [{ note: 'D5', vel: 0.4, dur: 2.2 }],
  [{ note: 'Bb4', vel: 0.35, dur: 2.0 }],
  null,

  [{ note: 'A4', vel: 0.46, dur: 2.4 }, { note: 'A3', vel: 0.36, dur: 2.4 }],
  [{ note: 'G4', vel: 0.36, dur: 1.9 }],
  [{ note: 'Eb4', vel: 0.38, dur: 2.0 }],
  [{ note: 'D4', vel: 0.4, dur: 2.0 }],
  [{ note: 'G4', vel: 0.42, dur: 2.2 }],
  [{ note: 'Eb4', vel: 0.34, dur: 1.8 }],
  [{ note: 'D4', vel: 0.36, dur: 2.0 }],
  [{ note: 'Bb3', vel: 0.32, dur: 1.9 }],

  [{ note: 'D3', vel: 0.48, dur: 3.0 }, { note: 'A3', vel: 0.34, dur: 2.6 }, { note: 'D4', vel: 0.4, dur: 2.8 }],
  null,
  [{ note: 'A4', vel: 0.32, dur: 2.0 }],
  null,
  [{ note: 'G4', vel: 0.34, dur: 2.0 }],
  [{ note: 'Eb4', vel: 0.3, dur: 1.9 }],
  [{ note: 'D4', vel: 0.36, dur: 2.4 }],
  null,
];

// 尺八の悠々とした旋律フレーズ
const SHAKUHACHI_PHRASES: ShakuhachiPhrase[] = [
  { step: 2, freq: KOTO_NOTES.D4, dur: 2.3, vel: 0.55, scoopCents: -45 },
  { step: 8, freq: KOTO_NOTES.Eb4, dur: 1.5, vel: 0.48, scoopCents: -30 },
  { step: 12, freq: KOTO_NOTES.G4, dur: 2.6, vel: 0.62, scoopCents: -50 },
  { step: 20, freq: KOTO_NOTES.A4, dur: 3.0, vel: 0.65, scoopCents: -40 },
  { step: 28, freq: KOTO_NOTES.D5, dur: 2.4, vel: 0.6, scoopCents: -55 },
  { step: 34, freq: KOTO_NOTES.Bb4, dur: 1.8, vel: 0.55, scoopCents: -25 },
  { step: 38, freq: KOTO_NOTES.A4, dur: 2.2, vel: 0.56, scoopCents: -35 },
  { step: 44, freq: KOTO_NOTES.G4, dur: 2.4, vel: 0.58, scoopCents: -40 },
  { step: 50, freq: KOTO_NOTES.Eb4, dur: 1.9, vel: 0.52, scoopCents: -30 },
  { step: 56, freq: KOTO_NOTES.D4, dur: 3.2, vel: 0.58, scoopCents: -50 },
];

const STEP_DURATION = 0.44;
const TOTAL_STEPS = 64;
const LOOP_DURATION = STEP_DURATION * TOTAL_STEPS;

export class JapaneseGardenBgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private playbackOffsetSec = 0;
  private playbackStartCtxTime = 0;
  private running = false;
  private volume = 0.55;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      this.masterGain = master;

      const dry = ctx.createGain();
      dry.gain.value = 0.74;
      dry.connect(master);
      this.dryBus = dry;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createHallImpulse(ctx, 2.3, 2.6);

      const wet = ctx.createGain();
      wet.gain.value = 0.34;
      convolver.connect(wet);
      wet.connect(master);

      this.wetBus = ctx.createGain();
      this.wetBus.gain.value = 1.0;
      this.wetBus.connect(convolver);

      this.noiseBuffer = this.createNoiseBuffer(ctx, 2.0);
    }
    return this.ctx;
  }

  private createHallImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        // 柔らかい木造建築の残響を模したローパス減衰
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env;
      }
    }
    return impulse;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private triggerKoto(time: number, freq: number, vel: number, dur: number) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.wetBus || !this.noiseBuffer) return;

    // 1. 絹糸の基音＋倍音オシレータ
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.18, time);
    osc2Gain.gain.exponentialRampToValueAtTime(0.02, time + 0.55);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.8, time);
    filter.frequency.setValueAtTime(Math.min(6200, freq * 6.2), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.45), time + 0.42);

    const amp = ctx.createGain();
    const peak = 0.22 * vel;
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(peak, time + 0.008);
    amp.gain.exponentialRampToValueAtTime(peak * 0.36, time + 0.32);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(amp);

    amp.connect(this.dryBus);
    amp.connect(this.wetBus);

    // 2. 琴爪（つめ）の撥弦アタックノイズ（極短時間）
    const pluckSrc = ctx.createBufferSource();
    pluckSrc.buffer = this.noiseBuffer;
    const pluckFilter = ctx.createBiquadFilter();
    pluckFilter.type = 'bandpass';
    pluckFilter.frequency.setValueAtTime(Math.min(4000, freq * 3.2), time);
    pluckFilter.Q.setValueAtTime(2.0, time);
    const pluckGain = ctx.createGain();
    pluckGain.gain.setValueAtTime(0.055 * vel, time);
    pluckGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.028);

    pluckSrc.connect(pluckFilter);
    pluckFilter.connect(pluckGain);
    pluckGain.connect(this.dryBus);

    osc1.start(time);
    osc2.start(time);
    pluckSrc.start(time);

    const stopAt = time + dur + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    pluckSrc.stop(time + 0.04);
  }

  private triggerShakuhachi(time: number, freq: number, vel: number, dur: number, scoopCents = -40) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.wetBus || !this.noiseBuffer) return;

    // 1. 尺八本体トーン（柔らかな倍音構成）
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const startFreq = freq * Math.pow(2, scoopCents / 1200);
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.24);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(startFreq * 2, time);
    overtone.frequency.exponentialRampToValueAtTime(freq * 2, time + 0.24);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.09, time);

    // 2. 揺り（ビブラート LFO）
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(4.6, time);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0, time);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0085, time + 0.65);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfoGain.connect(overtone.frequency);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(1450, time);

    const toneAmp = ctx.createGain();
    const peak = 0.14 * vel;
    toneAmp.gain.setValueAtTime(0.0001, time);
    toneAmp.gain.linearRampToValueAtTime(peak, time + 0.34);
    toneAmp.gain.setValueAtTime(peak * 0.88, Math.max(time + 0.38, time + dur - 0.55));
    toneAmp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(toneFilter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(toneFilter);
    toneFilter.connect(toneAmp);

    toneAmp.connect(this.dryBus);
    toneAmp.connect(this.wetBus);

    // 3. 竹管を吹く息の音（エアノイズ）
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = this.noiseBuffer;
    breathSrc.loop = true;

    const breathFilter = ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.setValueAtTime(Math.max(700, Math.min(1800, freq * 2.1)), time);
    breathFilter.Q.setValueAtTime(1.6, time);

    const breathAmp = ctx.createGain();
    breathAmp.gain.setValueAtTime(0.0001, time);
    breathAmp.gain.linearRampToValueAtTime(0.032 * vel, time + 0.16);
    breathAmp.gain.exponentialRampToValueAtTime(0.013 * vel, time + 0.55);
    breathAmp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    breathSrc.connect(breathFilter);
    breathFilter.connect(breathAmp);
    breathAmp.connect(this.dryBus);
    breathAmp.connect(this.wetBus);

    osc.start(time);
    overtone.start(time);
    lfo.start(time);
    breathSrc.start(time);

    const stopAt = time + dur + 0.06;
    osc.stop(stopAt);
    overtone.stop(stopAt);
    lfo.stop(stopAt);
    breathSrc.stop(stopAt);
  }

  private scheduleStep(stepIndex: number, time: number) {
    const kotoHits = KOTO_PATTERN[stepIndex];
    if (kotoHits) {
      for (let i = 0; i < kotoHits.length; i++) {
        const hit = kotoHits[i];
        const freq = KOTO_NOTES[hit.note];
        const strumOffset = i * 0.028 + (Math.random() - 0.5) * 0.01;
        this.triggerKoto(time + Math.max(0, strumOffset), freq, hit.vel, hit.dur);
      }
    }

    for (const phrase of SHAKUHACHI_PHRASES) {
      if (phrase.step === stepIndex) {
        this.triggerShakuhachi(time, phrase.freq, phrase.vel, phrase.dur, phrase.scoopCents);
      }
    }
  }

  private schedulerTick = () => {
    if (!this.running || !this.ctx) return;
    const lookAhead = 0.35;
    while (this.nextStepTime < this.ctx.currentTime + lookAhead) {
      this.scheduleStep(this.currentStep, this.nextStepTime);
      this.nextStepTime += STEP_DURATION;
      this.currentStep = (this.currentStep + 1) % TOTAL_STEPS;
    }
  };

  public async start() {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume failure if blocked before user gesture
      }
    }
    if (this.running) return;
    this.running = true;

    const now = ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(this.volume, now + 0.45);
    }

    this.currentStep = Math.floor(this.playbackOffsetSec / STEP_DURATION) % TOTAL_STEPS;
    this.playbackStartCtxTime = now + 0.08;
    this.nextStepTime = now + 0.08;
    this.schedulerTick();
    this.timerId = window.setInterval(this.schedulerTick, 110);
  }

  public stop() {
    if (!this.running) return;
    this.playbackOffsetSec = this.getCurrentTime();
    this.running = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    }
  }

  public getDuration(): number {
    return LOOP_DURATION;
  }

  public getCurrentTime(): number {
    if (this.running && this.ctx) {
      const elapsed = Math.max(0, this.ctx.currentTime - this.playbackStartCtxTime);
      return (this.playbackOffsetSec + elapsed) % LOOP_DURATION;
    }
    return this.playbackOffsetSec;
  }

  public seekTo(seconds: number) {
    const safeSec = Number.isFinite(seconds) ? seconds : 0;
    const clamped = Math.max(0, Math.min(LOOP_DURATION - 0.01, safeSec));
    this.playbackOffsetSec = clamped;
    this.currentStep = Math.floor(clamped / STEP_DURATION) % TOTAL_STEPS;
    if (this.running && this.ctx) {
      const now = this.ctx.currentTime;
      this.playbackStartCtxTime = now + 0.04;
      this.nextStepTime = now + 0.04;
      this.schedulerTick();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain && this.running) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.06);
    }
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.dryBus = null;
      this.wetBus = null;
      this.noiseBuffer = null;
    }
  }
}

let bellAudioCtx: AudioContext | null = null;

export function playTempleBellChime(volume = 0.38): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!bellAudioCtx) {
      bellAudioCtx = new AudioCtx();
    }
    const ctx = bellAudioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    const vol = Math.max(0.05, Math.min(1, volume));
    master.gain.setValueAtTime(vol * 0.55, now);
    master.connect(ctx.destination);

    // 梵鐘の低音と独特のうなり（倍音構成）
    const partials: { freq: number; gain: number; decay: number; detune?: number }[] = [
      { freq: 116.5, gain: 0.55, decay: 4.8 },
      { freq: 117.8, gain: 0.38, decay: 4.6 },
      { freq: 233.5, gain: 0.24, decay: 3.6 },
      { freq: 349.0, gain: 0.14, decay: 2.4 },
      { freq: 582.0, gain: 0.07, decay: 1.5 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    }

    // 撞木が当たる瞬間の重厚な打音
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'triangle';
    thumpOsc.frequency.setValueAtTime(84, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    thumpGain.gain.setValueAtTime(0.32, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(master);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.18);
  } catch {
    // 音声コンテキスト初期化失敗時はサイレントに継続
  }
}


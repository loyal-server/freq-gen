// The sound. `buildRig` and `buildVoice` work in any audio context, also an offline one, so that
// what they make can be measured. The rest runs the one live context of the page.
import { envelope, pair, partials, type Settings } from "../../shared/settings.ts";

const RAMP = 0.04;

/** The waveform and its overtones, as the browser's own wavetable. */
function carrierWave(ctx: BaseAudioContext, s: Settings) {
  const imag = Float32Array.from(partials(s.waveform, s.harmonics));
  return ctx.createPeriodicWave(new Float32Array(imag.length), imag);
}

/**
 * One period of the envelope of pulse or AM, as its average and a wavetable of what moves around it.
 * An oscillator playing that table turns the carrier up and down at exactly the rate, without clicks.
 */
function modulator(ctx: BaseAudioContext, s: Settings) {
  const SAMPLES = 2048;
  const HARMONICS = 128;
  const points = Array.from({ length: SAMPLES }, (_, i) => envelope(s, i / SAMPLES));
  const mean = points.reduce((a, b) => a + b, 0) / SAMPLES;
  const real = new Float32Array(HARMONICS);
  const imag = new Float32Array(HARMONICS);
  for (let n = 1; n < HARMONICS; n++) {
    let a = 0;
    let b = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const angle = (2 * Math.PI * n * i) / SAMPLES;
      a += points[i]! * Math.cos(angle);
      b += points[i]! * Math.sin(angle);
    }
    real[n] = (2 * a) / SAMPLES;
    imag[n] = (2 * b) / SAMPLES;
  }
  return { mean, wave: ctx.createPeriodicWave(real, imag, { disableNormalization: true }) };
}

/** What has to be built again when it changes. The pitches can move while it sounds. */
const shape = (s: Settings) => [s.mode, s.waveform, s.harmonics, s.depth, s.duty, s.softness].join();

const pitches = (s: Settings): number[] => {
  if (s.mode === "tone") return [s.frequency];
  if (s.mode === "pulse" || s.mode === "am") return [s.carrier, s.frequency];
  return pair(s);
};

export function buildVoice(ctx: BaseAudioContext, s: Settings, out: AudioNode) {
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(1, now + RAMP);
  gain.connect(out);

  const wave = carrierWave(ctx, s);
  const oscillator = (frequency: number, table: PeriodicWave = wave) => {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(table);
    osc.frequency.value = frequency;
    return osc;
  };

  const oscillators = pitches(s).map((f) => oscillator(f));
  if (s.mode === "tone") {
    oscillators[0]!.connect(gain);
  } else if (s.mode === "pulse" || s.mode === "am") {
    const { mean, wave: table } = modulator(ctx, s);
    oscillators[1]!.setPeriodicWave(table);
    const level = ctx.createGain();
    level.gain.value = mean;
    oscillators[0]!.connect(level).connect(gain);
    oscillators[1]!.connect(level.gain);
  } else if (s.mode === "binaural") {
    const ears = ctx.createChannelMerger(2);
    oscillators[0]!.connect(ears, 0, 0);
    oscillators[1]!.connect(ears, 0, 1);
    ears.connect(gain);
  } else {
    const half = ctx.createGain();
    half.gain.value = 0.5;
    oscillators.forEach((osc) => osc.connect(half));
    half.connect(gain);
  }
  for (const osc of oscillators) osc.start(now);

  return {
    shape: shape(s),
    tune(next: Settings) {
      pitches(next).forEach((f, i) => oscillators[i]!.frequency.setTargetAtTime(f, ctx.currentTime, 0.015));
    },
    end() {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + RAMP);
      for (const osc of oscillators) osc.stop(t + RAMP);
      oscillators[0]!.onended = () => gain.disconnect();
    },
  };
}

/** Volume on a curve that feels even, with a ceiling below full scale. */
export const loudness = (volume: number) => volume * volume * 0.8;

/** Everything after the voice: balance, volume, the fades, a limiter and the meters. */
export function buildRig(ctx: BaseAudioContext) {
  // Always two channels, so that a mono voice reaches both ears.
  const input = new GainNode(ctx, { channelCount: 2, channelCountMode: "explicit" });
  const split = ctx.createChannelSplitter(2);
  const left = ctx.createGain();
  const right = ctx.createGain();
  const merge = ctx.createChannelMerger(2);
  input.connect(split);
  split.connect(left, 0).connect(merge, 0, 0);
  split.connect(right, 1).connect(merge, 0, 1);

  // Movement from side to side, for programs: a slow oscillator that turns one side down as the
  // other comes up. It runs on the audio clock, so a background tab does not make it stutter.
  const sides = ctx.createChannelSplitter(2);
  const swayLeft = ctx.createGain();
  const swayRight = ctx.createGain();
  const swayed = ctx.createChannelMerger(2);
  const sway = ctx.createOscillator();
  const toLeft = new GainNode(ctx, { gain: 0 });
  const toRight = new GainNode(ctx, { gain: 0 });
  sway.connect(toLeft).connect(swayLeft.gain);
  sway.connect(toRight).connect(swayRight.gain);
  sway.start();
  merge.connect(sides);
  sides.connect(swayLeft, 0).connect(swayed, 0, 0);
  sides.connect(swayRight, 1).connect(swayed, 0, 1);

  /** A program's share of the volume: never more than all of it. */
  const strength = ctx.createGain();

  const volume = ctx.createGain();
  const fader = ctx.createGain();
  const timer = ctx.createGain();
  fader.gain.value = 0;
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.003, release: 0.25 });
  swayed.connect(strength).connect(volume).connect(fader).connect(timer).connect(limiter).connect(ctx.destination);

  const spectrum = new AnalyserNode(ctx, { fftSize: 16384, smoothingTimeConstant: 0.7 });
  const ears = ctx.createChannelSplitter(2);
  const meters = [new AnalyserNode(ctx, { fftSize: 1024 }), new AnalyserNode(ctx, { fftSize: 1024 })] as const;
  limiter.connect(spectrum);
  limiter.connect(ears);
  ears.connect(meters[0], 0);
  ears.connect(meters[1], 1);

  /** Set a program's strength, and the seconds of one round from side to side (0: still). */
  function body(share: number, period: number, smoothing = 0.3) {
    const t = ctx.currentTime;
    const move = (param: AudioParam, to: number) => (smoothing ? param.setTargetAtTime(to, t, smoothing) : param.setValueAtTime(to, t));
    const depth = period > 0 ? 1 : 0;
    move(strength.gain, Math.min(1, Math.max(0, share)));
    move(swayLeft.gain, 1 - depth / 2);
    move(swayRight.gain, 1 - depth / 2);
    move(toLeft.gain, -depth / 2);
    move(toRight.gain, depth / 2);
    if (period > 0) move(sway.frequency, 1 / period);
  }

  return { input, left, right, volume, fader, timer, spectrum, meters, body };
}

/** Move a gain from where it is now to a value, over some seconds. */
function ramp(ctx: BaseAudioContext, param: AudioParam, to: number, seconds: number) {
  const t = ctx.currentTime;
  const from = param.value;
  param.cancelScheduledValues(t);
  param.setValueAtTime(from, t);
  param.linearRampToValueAtTime(to, t + Math.max(RAMP, seconds));
}

export type Power = "off" | "on" | "stopping";

/** A program's session: how long it lasts, and how it begins. */
export type Session = { seconds: number; strength: number; sway: number };

export function createEngine(onPower: (power: Power) => void) {
  let ctx: AudioContext | undefined;
  let rig: ReturnType<typeof buildRig> | undefined;
  let voice: ReturnType<typeof buildVoice> | undefined;
  let current: Settings;
  let level = 0.3;
  let power: Power = "off";
  let stopping: ReturnType<typeof setTimeout> | undefined;
  /** When the session timer ends, on the audio clock. */
  let endsAt: number | undefined;
  let timerMinutes = 0;
  /** Set while a program plays: it has its own length, and the session timer is left alone. */
  let session: { startedAt: number } | undefined;

  const set = (next: Power) => {
    power = next;
    onPower(next);
  };

  // The end of the session is scheduled on the audio clock, which a background tab does not slow.
  function schedule(s: Settings, seconds = s.timer * 60) {
    if (!ctx || !rig) return;
    const t = ctx.currentTime;
    const gain = rig.timer.gain;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(1, t);
    timerMinutes = s.timer;
    endsAt = seconds ? t + seconds : undefined;
    if (endsAt === undefined) return;
    gain.setValueAtTime(1, endsAt - Math.max(RAMP, s.fade));
    gain.linearRampToValueAtTime(0, endsAt);
  }

  function apply(s: Settings) {
    current = s;
    if (!ctx || !rig || !voice) return;
    rig.left.gain.setTargetAtTime(Math.min(1, 1 - s.balance), ctx.currentTime, 0.02);
    rig.right.gain.setTargetAtTime(Math.min(1, 1 + s.balance), ctx.currentTime, 0.02);
    if (voice.shape === shape(s)) voice.tune(s);
    else {
      voice.end();
      voice = buildVoice(ctx, s, rig.input);
    }
    if (!session && s.timer !== timerMinutes) schedule(s);
  }

  /** Must be called from a click or a key, or the browser keeps it silent. */
  async function start(s: Settings, program?: Session) {
    current = s;
    clearTimeout(stopping);
    if (!ctx) {
      ctx = new AudioContext();
      rig = buildRig(ctx);
      rig.volume.gain.value = loudness(level);
    }
    const resumed = ctx.resume();
    if (power === "off") {
      session = program && { startedAt: ctx.currentTime };
      rig!.body(program?.strength ?? 1, program?.sway ?? 0, 0);
      schedule(s, program?.seconds);
    }
    voice ??= buildVoice(ctx, s, rig!.input);
    apply(s);
    ramp(ctx, rig!.fader.gain, 1, s.fade);
    set("on");
    await resumed;
  }

  function stop() {
    if (!ctx || !rig || power !== "on") return;
    const seconds = Math.max(RAMP, current.fade);
    ramp(ctx, rig.fader.gain, 0, seconds);
    set("stopping");
    stopping = setTimeout(() => {
      voice?.end();
      voice = undefined;
      endsAt = undefined;
      session = undefined;
      // Only now that it is silent: sooner, and a program's strength would jump up as it fades.
      rig?.body(1, 0, 0);
      set("off");
      setTimeout(() => power === "off" && ctx?.suspend(), RAMP * 2000);
    }, seconds * 1000 + 50);
  }

  setInterval(() => {
    if (ctx && power === "on" && endsAt !== undefined && ctx.currentTime >= endsAt) stop();
  }, 500);

  return {
    start,
    stop,
    apply,
    body(strength: number, sway: number) {
      rig?.body(strength, sway);
    },
    /** Seconds since the program began, on the audio clock. */
    elapsed: () => (ctx && session ? ctx.currentTime - session.startedAt : 0),
    volume(v: number) {
      level = v;
      if (ctx && rig) rig.volume.gain.setTargetAtTime(loudness(v), ctx.currentTime, 0.03);
    },
    /** Seconds left of the session timer. */
    remaining: () => (ctx && endsAt !== undefined ? Math.max(0, endsAt - ctx.currentTime) : undefined),
    analysers: () => (rig && power !== "off" ? { spectrum: rig.spectrum, meters: rig.meters, sampleRate: ctx!.sampleRate } : undefined),
  };
}

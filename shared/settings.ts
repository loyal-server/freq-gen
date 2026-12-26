// What the instrument is set to, and the sums that go with it. No browser or server APIs, so the
// page, the endpoints and the tests all use this one file.

export const MODES = ["tone", "pulse", "am", "binaural", "monaural"] as const;
export const WAVEFORMS = ["sine", "square", "triangle", "sawtooth"] as const;
/** Minutes. 0 is no timer. */
export const TIMERS = [0, 5, 10, 15, 20, 30, 45, 60] as const;

export type Mode = (typeof MODES)[number];
export type Waveform = (typeof WAVEFORMS)[number];

export type Settings = {
  /** Hz, always a whole number of hundredths. In tone mode the pitch, in the others the rate. */
  frequency: number;
  mode: Mode;
  waveform: Waveform;
  /** Hz. The pitch that carries the rate, in every mode but tone. */
  carrier: number;
  /** How much of the overtones 2 to 6 is added, 0 to 1. */
  harmonics: number;
  /** How far pulse and AM turn the carrier down, 0 to 1. */
  depth: number;
  /** The share of each pulse that is on. */
  duty: number;
  /** How gentle the edges of a pulse are, 0 to 1. */
  softness: number;
  /** -1 is all left, 1 all right. */
  balance: number;
  /** Seconds to fade in and out. */
  fade: number;
  /** Minutes until it stops by itself. */
  timer: number;
};

export const RANGES = {
  frequency: [0.01, 9999.99],
  carrier: [20, 1500],
  harmonics: [0, 1],
  depth: [0, 1],
  duty: [0.1, 0.9],
  softness: [0, 1],
  balance: [-1, 1],
  fade: [0, 10],
} as const;

export const DEFAULTS: Settings = {
  frequency: 7.83,
  mode: "pulse",
  waveform: "sine",
  carrier: 200,
  harmonics: 0,
  depth: 1,
  duty: 0.5,
  softness: 0.3,
  balance: 0,
  fade: 2,
  timer: 0,
};

/** Frequencies are counted in hundredths of a hertz, so that stepping never drifts. */
export const toCenti = (hz: number) => Math.round(hz * 100);
export const fromCenti = (centi: number) => centi / 100;

const within = (value: unknown, [min, max]: readonly [number, number], otherwise: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : otherwise;
const oneOf = <T,>(value: unknown, all: readonly T[], otherwise: T): T => (all.includes(value as T) ? (value as T) : otherwise);

/** Settings that are whole and in range, from whatever was stored or sent. */
export function tidy(input: unknown, base: Settings = DEFAULTS): Settings {
  const v = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const num = (name: keyof typeof RANGES) => fromCenti(toCenti(within(v[name], RANGES[name], base[name])));
  return {
    frequency: num("frequency"),
    mode: oneOf(v.mode, MODES, base.mode),
    waveform: oneOf(v.waveform, WAVEFORMS, base.waveform),
    carrier: num("carrier"),
    harmonics: num("harmonics"),
    depth: num("depth"),
    duty: num("duty"),
    softness: num("softness"),
    balance: num("balance"),
    fade: num("fade"),
    timer: oneOf(v.timer, TIMERS, base.timer as (typeof TIMERS)[number]),
  };
}

/** Such as "7.83 Hz" or "440 Hz". */
export const hz = (value: number) => `${fromCenti(toCenti(value))} Hz`;

/** What a person typed, as a frequency in range, or undefined if it is not a number. */
export function parseFrequency(text: string): number | undefined {
  const match = /^\s*(\d+(?:[.,]\d*)?|[.,]\d+)\s*(k)?\s*(?:hz)?\s*$/i.exec(text);
  if (!match) return undefined;
  const value = Number(match[1]!.replace(",", ".")) * (match[2] ? 1000 : 1);
  return fromCenti(toCenti(Math.min(RANGES.frequency[1], Math.max(RANGES.frequency[0], value))));
}

/**
 * The two tones of binaural and monaural: exactly the frequency apart, around the carrier. A carrier
 * that is too low for that is moved up, so that the lower tone can still be heard.
 */
export function pair(s: Settings): [number, number] {
  const center = Math.max(s.carrier, s.frequency / 2 + 20);
  return [center - s.frequency / 2, center + s.frequency / 2];
}

/** The fastest rate at which a mode still does what it says. */
export const RATE_LIMITS: Partial<Record<Mode, number>> = { pulse: 100, am: 100, binaural: 40, monaural: 40 };

/** What to tell the listener about these settings, if anything. */
export function warning(s: Settings): string {
  if (s.mode === "tone") {
    return s.frequency < 20 ? "Below 20 Hz a tone cannot be heard. Use Pulse or Binaural to hear this rate." : "";
  }
  const limit = RATE_LIMITS[s.mode]!;
  if (s.frequency <= limit) return "";
  if (s.mode === "binaural" || s.mode === "monaural") return `Above ${limit} Hz the two tones are heard apart, not as a beat.`;
  return `Above ${limit} Hz the rate is heard as a tone, not as ${s.mode === "am" ? "a swell" : "pulses"}.`;
}

/** The volume of the carrier at a point of one period of the rate, from 0 to 1. Phase is 0 to 1. */
export function envelope(s: Settings, phase: number): number {
  const p = phase - Math.floor(phase);
  if (s.mode === "am") return 1 - s.depth * (0.5 + 0.5 * Math.cos(2 * Math.PI * p));
  if (s.mode !== "pulse") return 1;
  // Raised-cosine edges, never shorter than 2% of a period, so that they do not click.
  const edge = Math.max(0.02, s.softness * Math.min(s.duty, 1 - s.duty));
  const rise = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x));
  const on = p < s.duty ? Math.min(rise(p / edge), rise((s.duty - p) / edge)) : 0;
  return 1 - s.depth + s.depth * on;
}

/** The sine amplitudes of the waveform and its added overtones. Index is the harmonic number. */
export function partials(waveform: Waveform, harmonics: number, count = 64): number[] {
  return Array.from({ length: count + 1 }, (_, n) => {
    if (n === 0) return 0;
    const odd = n % 2 === 1;
    const own =
      waveform === "sine" ? (n === 1 ? 1 : 0)
      : waveform === "square" ? (odd ? 4 / (Math.PI * n) : 0)
      : waveform === "triangle" ? (odd ? (8 / (Math.PI * n) ** 2) * (n % 4 === 1 ? 1 : -1) : 0)
      : (2 / (Math.PI * n)) * (odd ? 1 : -1);
    return own + (n >= 2 && n <= 6 ? (harmonics * 0.6) / n : 0);
  });
}

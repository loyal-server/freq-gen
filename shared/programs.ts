// A program is a session of timed steps, made to be felt through a speaker or a transducer on the
// body. No browser or server APIs. Names and notes describe the feel, never an effect on health.
import { DEFAULTS, fromCenti, RANGES, tidy, toCenti, WAVEFORMS, type Settings, type Waveform } from "./settings.ts";

/** Binaural is left out: through the body there are no separate ears. */
export const STEP_MODES = ["tone", "pulse", "am", "monaural"] as const;
export type StepMode = (typeof STEP_MODES)[number];

export type Step = {
  name: string;
  seconds: number;
  mode: StepMode;
  waveform: Waveform;
  /** Hz. The rate of the pulse or swell, from the start of the step to its end. Not used by tone. */
  rate: number;
  rateEnd: number;
  /** Hz. The pitch that is felt: the carrier, or in tone mode the tone itself. */
  pitch: number;
  pitchEnd: number;
  /** A share of the volume, 0 to 1. A program can only turn down from where the person set it. */
  strength: number;
  strengthEnd: number;
  /** Seconds for one round from left to right and back. 0 is no movement. */
  sway: number;
  /** -1 is all left, 1 all right. */
  balance: number;
  depth: number;
  duty: number;
  softness: number;
};

export type Program = {
  id: string;
  name: string;
  note: string;
  /** The pitches are played as written, not moved to the body pitch. */
  asWritten: boolean;
  steps: Step[];
};

export const STEP_RANGES = {
  seconds: [5, 3600],
  rate: [0.1, 100],
  pitch: RANGES.carrier,
  strength: [0, 1],
  sway: [2, 60],
} as const;

export const MOST_STEPS = 40;
export const MOST_SECONDS = 3600;
/** The pitch the built-in programs are written around. */
export const WRITTEN_PITCH = 50;
export const PITCH_RANGE = [30, 200] as const;
export const DEFAULT_PITCH = 100;
/** Seconds that a program takes to fade in and out. */
export const PROGRAM_FADE = 3;

export const STEP_DEFAULTS: Step = {
  name: "Step",
  seconds: 120,
  mode: "pulse",
  waveform: "sine",
  rate: 4,
  rateEnd: 4,
  pitch: WRITTEN_PITCH,
  pitchEnd: WRITTEN_PITCH,
  strength: 0.6,
  strengthEnd: 0.6,
  sway: 0,
  balance: 0,
  depth: 1,
  duty: 0.5,
  softness: 0.6,
};

const object = (input: unknown) => (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
const within = (value: unknown, [min, max]: readonly [number, number], otherwise: number) =>
  typeof value === "number" && Number.isFinite(value) ? fromCenti(toCenti(Math.min(max, Math.max(min, value)))) : otherwise;
const words = (value: unknown, most: number, otherwise: string) => (typeof value === "string" ? value.trim().slice(0, most) : "") || otherwise;

/** A step that is whole and in range. */
export function tidyStep(input: unknown): Step {
  const v = object(input);
  const d = STEP_DEFAULTS;
  const rate = within(v.rate, STEP_RANGES.rate, d.rate);
  const pitch = within(v.pitch, STEP_RANGES.pitch, d.pitch);
  const strength = within(v.strength, STEP_RANGES.strength, d.strength);
  return {
    name: words(v.name, 40, d.name),
    seconds: Math.round(within(v.seconds, STEP_RANGES.seconds, d.seconds)),
    mode: STEP_MODES.includes(v.mode as StepMode) ? (v.mode as StepMode) : d.mode,
    waveform: WAVEFORMS.includes(v.waveform as Waveform) ? (v.waveform as Waveform) : d.waveform,
    rate,
    rateEnd: within(v.rateEnd, STEP_RANGES.rate, rate),
    pitch,
    pitchEnd: within(v.pitchEnd, STEP_RANGES.pitch, pitch),
    strength,
    strengthEnd: within(v.strengthEnd, STEP_RANGES.strength, strength),
    sway: typeof v.sway === "number" && v.sway > 0 ? within(v.sway, STEP_RANGES.sway, d.sway) : 0,
    balance: within(v.balance, RANGES.balance, d.balance),
    depth: within(v.depth, RANGES.depth, d.depth),
    duty: within(v.duty, RANGES.duty, d.duty),
    softness: within(v.softness, RANGES.softness, d.softness),
  };
}

export const duration = (program: Program) => program.steps.reduce((sum, s) => sum + s.seconds, 0);

/** A program from whatever was stored: at least one step, and no longer than an hour. */
export function tidyProgram(input: unknown): Program {
  const v = object(input);
  const steps: Step[] = [];
  let left = MOST_SECONDS;
  for (const raw of Array.isArray(v.steps) ? v.steps.slice(0, MOST_STEPS) : []) {
    if (left < STEP_RANGES.seconds[0]) break;
    const step = tidyStep(raw);
    step.seconds = Math.min(step.seconds, left);
    left -= step.seconds;
    steps.push(step);
  }
  return {
    id: words(v.id, 64, "program"),
    name: words(v.name, 40, "Untitled"),
    note: typeof v.note === "string" ? v.note.slice(0, 200) : "",
    asWritten: v.asWritten !== false,
    steps: steps.length ? steps : [STEP_DEFAULTS],
  };
}

export type Body = {
  /** Hz. Where the built-in programs put their pitch: what the speaker can make you feel. */
  pitch: number;
  /** One output for the whole body: no left and right. */
  mono: boolean;
};

const factor = (program: Program, pitch: number) => (program.asWritten ? 1 : pitch / WRITTEN_PITCH);
const moved = (hz: number, by: number) => within(hz * by, STEP_RANGES.pitch, WRITTEN_PITCH);

export type Moment = { settings: Settings; strength: number; sway: number; index: number; done: boolean };

/** What the device does this many seconds into a program. */
export function at(program: Program, seconds: number, body: Body): Moment {
  let into = Math.max(0, seconds);
  let index = 0;
  while (index < program.steps.length - 1 && into >= program.steps[index]!.seconds) into -= program.steps[index++]!.seconds;
  const step = program.steps[index]!;
  const share = Math.min(1, into / step.seconds);
  const between = (from: number, to: number) => from + (to - from) * share;
  const pitch = moved(between(step.pitch, step.pitchEnd), factor(program, body.pitch));
  const tone = step.mode === "tone";
  return {
    settings: tidy({
      ...DEFAULTS,
      mode: step.mode,
      waveform: step.waveform,
      frequency: tone ? pitch : between(step.rate, step.rateEnd),
      carrier: pitch,
      depth: step.depth,
      duty: step.duty,
      softness: step.softness,
      balance: body.mono ? 0 : step.balance,
      fade: PROGRAM_FADE,
      timer: 0,
    }),
    strength: between(step.strength, step.strengthEnd),
    sway: body.mono ? 0 : step.sway,
    index,
    done: seconds >= duration(program),
  };
}

/** A copy to edit, with the pitches as they would be played, so that the numbers are what is felt. */
export function copy(program: Program, id: string, pitch: number): Program {
  const by = factor(program, pitch);
  return {
    id,
    name: `${program.name} copy`.slice(0, 40),
    note: program.note,
    asWritten: true,
    steps: program.steps.map((s) => ({ ...s, pitch: moved(s.pitch, by), pitchEnd: moved(s.pitchEnd, by) })),
  };
}

const step = (name: string, seconds: number, rest: Partial<Step>): Step => tidyStep({ ...rest, name, seconds });
const program = (id: string, name: string, note: string, steps: Step[], asWritten = false): Program => ({ id, name, note, asWritten, steps });

export const PROGRAMS: Program[] = [
  program(
    "check",
    "Speaker check",
    "Left, then right, then a quiet rising tone. Watch the readout and note the lowest pitch you can feel.",
    [
      step("Left only", 10, { mode: "tone", pitch: 150, strength: 0.5, balance: -1 }),
      step("Right only", 10, { mode: "tone", pitch: 150, strength: 0.5, balance: 1 }),
      step("Rising tone", 100, { mode: "tone", pitch: 20, pitchEnd: 200, strength: 0.5 }),
    ],
    true,
  ),
  program("unwind", "Unwind", "Gentle swells that slow down and drift from side to side, then taper away.", [
    step("Settle", 240, { mode: "am", rate: 8, rateEnd: 6, strength: 0.6, strengthEnd: 0.7, sway: 12 }),
    step("Slow", 300, { mode: "am", rate: 6, rateEnd: 4, strength: 0.7, sway: 16 }),
    step("Drift", 240, { mode: "am", rate: 4, rateEnd: 2, strength: 0.7, strengthEnd: 0.5, sway: 20 }),
    step("Taper", 120, { mode: "am", rate: 2, strength: 0.5, strengthEnd: 0.05, sway: 20 }),
  ]),
  program("massage", "Massage", "Fuller pulses and slow sweeps that move from one side to the other.", [
    step("Warm up", 120, { rate: 2, pitch: 45, pitchEnd: 55, strength: 0.6, strengthEnd: 0.9 }),
    step("Knead", 180, { rate: 1.5, duty: 0.6, softness: 0.8, strength: 0.9, sway: 4 }),
    step("Sweep", 180, { mode: "am", rate: 0.5, pitch: 35, pitchEnd: 70, strength: 1, sway: 8 }),
    step("Tap", 120, { rate: 5, pitch: 55, softness: 0.3, strength: 0.85, sway: 3 }),
    step("Ease off", 120, { mode: "am", rate: 1, pitch: 55, pitchEnd: 40, strength: 0.8, strengthEnd: 0.2, sway: 10 }),
  ]),
  program("wake", "Wake up", "Pulses that quicken and build.", [
    step("Begin", 120, { rate: 4, rateEnd: 8, pitchEnd: 55, strength: 0.5, strengthEnd: 0.65 }),
    step("Build", 180, { rate: 8, rateEnd: 12, pitch: 55, pitchEnd: 65, strength: 0.65, strengthEnd: 0.85, sway: 6 }),
    step("Peak", 120, { rate: 12, rateEnd: 16, pitch: 65, pitchEnd: 70, strength: 0.85, strengthEnd: 1, sway: 4 }),
    step("Land", 60, { rate: 16, pitch: 70, strength: 0.9, strengthEnd: 0.5 }),
  ]),
  program("focus", "Focus", "One quiet, unchanging rhythm to sit with.", [
    step("Steady", 1200, { rate: 10, softness: 0.8, strength: 0.45 }),
  ]),
];

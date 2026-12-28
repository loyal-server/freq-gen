// Runs a program, and keeps the person's own programs and body setup in this browser.
import { signal } from "@preact/signals";
import { at, DEFAULT_PITCH, duration, PITCH_RANGE, PROGRAMS, tidyProgram, type Body, type Program } from "../shared/programs.ts";
import { engine, lend, power, running, settings, store, stored } from "./state.ts";

const KEY = "freq.programs";
const BODY = "freq.body";

const readOwn = (): Program[] => {
  const all = stored(KEY);
  return Array.isArray(all) ? all.map(tidyProgram) : [];
};
const readBody = (): Body => {
  const v = (stored(BODY) ?? {}) as Partial<Body>;
  const pitch = typeof v.pitch === "number" && Number.isFinite(v.pitch) ? v.pitch : DEFAULT_PITCH;
  return { pitch: Math.min(PITCH_RANGE[1], Math.max(PITCH_RANGE[0], pitch)), mono: v.mono === true };
};

export const own = signal(readOwn());
export const body = signal(readBody());
/** The step that is playing, from 0. */
export const stepIndex = signal(0);

export function setBody(patch: Partial<Body>) {
  store(BODY, { ...body.value, ...patch });
  body.value = readBody();
}

/** Why it cannot be saved, or an empty string once it is. */
export function saveProgram(program: Program): string {
  const tidy = tidyProgram(program);
  const name = tidy.name.toLowerCase();
  const others = own.value.filter((p) => p.id !== tidy.id);
  if (PROGRAMS.some((p) => p.name.toLowerCase() === name)) return "A built-in program has this name. Choose another";
  if (others.some((p) => p.name.toLowerCase() === name)) return "Another of your programs has this name. Choose another";
  own.value = [...others, tidy];
  store(KEY, own.value);
  return "";
}

export function removeProgram(program: Program) {
  own.value = own.value.filter((p) => p.id !== program.id);
  store(KEY, own.value);
}

// The screen changes twice a second at most, however fast a sweep moves, so that nothing flashes.
const SHOW_EVERY = 500;
const TICK = 100;

/** Must be called from a click or a key, as all sound must. */
export function startProgram(program: Program) {
  if (power.value !== "off" || running.value) return;
  const first = at(program, 0, body.value);
  let shown = performance.now();
  lend(program);
  stepIndex.value = 0;
  settings.value = first.settings;
  void engine.start(first.settings, { seconds: duration(program), strength: first.strength, sway: first.sway });

  const timer = setInterval(() => {
    if (running.value !== program) return clearInterval(timer);
    // While it fades out, it stays as it is.
    if (power.value !== "on") return;
    const now = at(program, engine.elapsed(), body.value);
    if (now.done) return engine.stop();
    engine.apply(now.settings);
    engine.body(now.strength, now.sway);
    if (performance.now() - shown >= SHOW_EVERY) {
      shown = performance.now();
      stepIndex.value = now.index;
      settings.value = now.settings;
    }
  }, TICK);
}

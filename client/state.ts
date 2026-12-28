import { signal } from "@preact/signals";
import { getUser } from "loyal-server/client";
import type { Program } from "../shared/programs.ts";
import { fromCenti, RANGES, tidy, toCenti, type Settings } from "../shared/settings.ts";
import { createEngine, type Power } from "./engine/audio.ts";

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
export const store = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));
export const stored = read;

export const settings = signal(tidy(read("freq.settings")));
/** Kept in this browser only: an agent cannot turn it up. */
export const volume = signal(typeof read("freq.volume") === "number" ? Math.min(1, Math.max(0, read("freq.volume") as number)) : 0.3);
export const power = signal<Power>("off");
/** `undefined` until the server has said who is signed in, then the user or `null`. */
export const user = signal<Awaited<ReturnType<typeof getUser>> | undefined>(undefined);
/** The digit of the readout that the arrows and the dial change: 0 is thousands, 5 hundredths. */
export const place = signal(3);
/** The amount, in hundredths, of one step of the selected digit. */
export const unit = () => 10 ** (5 - place.value);

/** The program that is playing. While there is one, the device is not tuned by hand or by agents. */
export const running = signal<Program | undefined>(undefined);
/** The settings to go back to when the program ends. */
let held: Settings | undefined;

export const engine = createEngine((next) => {
  power.value = next;
  if (next === "off" && running.value) {
    running.value = undefined;
    adopt(held!);
  }
});
engine.volume(volume.value);

let changed: (patch: Partial<Settings>) => void = () => {};
/** Called with each change that was made on this page. */
export const onChange = (listener: typeof changed) => (changed = listener);

/** Show and sound these settings. */
export function adopt(next: Settings) {
  if (running.value) {
    held = next;
    return;
  }
  settings.value = next;
  store("freq.settings", next);
  engine.apply(next);
}

/** A change made here. */
export function change(patch: Partial<Settings>) {
  if (running.value) return;
  const next = tidy(patch, settings.value);
  adopt(next);
  changed(Object.fromEntries(Object.keys(patch).map((key) => [key, next[key as keyof Settings]])));
}

/** Move the frequency by a number of hundredths. */
export function step(centi: number) {
  const [min, max] = RANGES.frequency;
  change({ frequency: fromCenti(Math.min(toCenti(max), Math.max(toCenti(min), toCenti(settings.value.frequency) + centi))) });
}

export function setVolume(next: number) {
  volume.value = next;
  store("freq.volume", next);
  engine.volume(next);
}

/** Hand the device to a program. Its settings are shown and sounded, never stored or sent. */
export function lend(program: Program) {
  held = settings.value;
  running.value = program;
}

export function togglePower() {
  // A program that is fading out is left to finish.
  if (power.value === "on" || running.value) engine.stop();
  else void engine.start(settings.value);
}

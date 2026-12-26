import { signal } from "@preact/signals";
import { getUser } from "loyal-server/client";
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

export const engine = createEngine((next) => (power.value = next));
engine.volume(volume.value);

let changed: (patch: Partial<Settings>) => void = () => {};
/** Called with each change that was made on this page. */
export const onChange = (listener: typeof changed) => (changed = listener);

/** Show and sound these settings. */
export function adopt(next: Settings) {
  settings.value = next;
  store("freq.settings", next);
  engine.apply(next);
}

/** A change made here. */
export function change(patch: Partial<Settings>) {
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

export function togglePower() {
  if (power.value === "on") engine.stop();
  else void engine.start(settings.value);
}

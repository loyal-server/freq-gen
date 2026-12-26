// The presets that come with the instrument. The notes say what a number is associated with, not
// what it does: nothing here is a claim about health.
import { DEFAULTS, type Settings } from "./settings.ts";

export type Preset = { id: string; name: string; note: string; settings: Settings };

const rate = (id: string, name: string, frequency: number, mode: "pulse" | "binaural", note: string): Preset => ({
  id,
  name,
  note,
  settings: { ...DEFAULTS, frequency, mode },
});
const tone = (id: string, name: string, frequency: number, note: string): Preset => ({
  id,
  name,
  note,
  settings: { ...DEFAULTS, frequency, mode: "tone" },
});

export const BUILTIN: Preset[] = [
  rate("delta", "Delta", 2, "binaural", "In the delta band, which EEG shows in deep sleep."),
  rate("theta", "Theta", 6, "binaural", "In the theta band, often associated with drowsiness and daydreaming."),
  rate("schumann", "Schumann", 7.83, "pulse", "The number of the Earth's Schumann resonance, which is electromagnetic, not a sound."),
  rate("alpha", "Alpha", 10, "pulse", "In the alpha band, often associated with relaxed wakefulness."),
  rate("beta", "Beta", 20, "pulse", "In the beta band, often associated with being alert."),
  rate("gamma", "Gamma", 40, "pulse", "In the gamma band. A rate much used in research."),
  tone("om", "Om", 136.1, "A pitch often called the Om tone, taken from the length of the year."),
  tone("s174", "174", 174, "One of the so-called solfeggio frequencies."),
  tone("s285", "285", 285, "One of the so-called solfeggio frequencies."),
  tone("s396", "396", 396, "One of the so-called solfeggio frequencies."),
  tone("s417", "417", 417, "One of the so-called solfeggio frequencies."),
  tone("a432", "A 432", 432, "An alternative tuning pitch for A."),
  tone("a440", "A 440", 440, "Concert pitch: the A that orchestras tune to."),
  tone("s528", "528", 528, "One of the so-called solfeggio frequencies."),
  tone("s639", "639", 639, "One of the so-called solfeggio frequencies."),
  tone("s741", "741", 741, "One of the so-called solfeggio frequencies."),
  tone("s852", "852", 852, "One of the so-called solfeggio frequencies."),
  tone("s963", "963", 963, "One of the so-called solfeggio frequencies."),
];

/** A built-in preset by its ID or name, in any case. */
export const builtin = (name: string) => {
  const wanted = name.trim().toLowerCase();
  return BUILTIN.find((p) => p.id === wanted || p.name.toLowerCase() === wanted);
};

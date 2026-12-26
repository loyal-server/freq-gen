import { expect, test } from "loyal-server/test";
import { BUILTIN, builtin } from "../shared/presets.ts";
import { DEFAULTS, envelope, fromCenti, pair, parseFrequency, tidy, toCenti, warning } from "../shared/settings.ts";

test("frequencies are exact to a hundredth", () => {
  expect(tidy({ frequency: 7.83 }).frequency).toBe(7.83);
  expect(tidy({ frequency: 9999.99 }).frequency).toBe(9999.99);
  expect(tidy({ frequency: 0 }).frequency).toBe(0.01);
  expect(tidy({ frequency: 20000 }).frequency).toBe(9999.99);
  // A thousand steps of a hundredth end exactly where they should.
  let value = 0.01;
  for (let i = 0; i < 1000; i++) value = fromCenti(toCenti(value) + 1);
  expect(value).toBe(10.01);
});

test("what is typed is read, or refused", () => {
  expect(parseFrequency(" 7,83 Hz ")).toBe(7.83);
  expect(parseFrequency("1.5k")).toBe(1500);
  expect(parseFrequency(".5")).toBe(0.5);
  expect(parseFrequency("99999")).toBe(9999.99);
  expect(parseFrequency("seven")).toBe(undefined);
  expect(parseFrequency("")).toBe(undefined);
});

test("stored nonsense becomes settings in range", () => {
  expect(tidy({ mode: "loud", duty: 5, timer: 7, carrier: "high" })).toEqual({ ...DEFAULTS, duty: 0.9 });
  expect(tidy(null)).toEqual(DEFAULTS);
});

test("the two tones are exactly the frequency apart", () => {
  const [low, high] = pair({ ...DEFAULTS, frequency: 7.83, carrier: 200 });
  expect(toCenti(high - low)).toBe(783);
  const [fastLow, fastHigh] = pair({ ...DEFAULTS, frequency: 900, carrier: 100 });
  expect(fastLow).toBe(20);
  expect(fastHigh).toBe(920);
});

test("a pulse is on for its duty, and a swell reaches its depth", () => {
  const pulse = { ...DEFAULTS, mode: "pulse" as const, duty: 0.25, softness: 0, depth: 1 };
  expect(envelope(pulse, 0.1)).toBe(1);
  expect(envelope(pulse, 0.5)).toBe(0);
  expect(envelope(pulse, 1.1)).toBe(1);
  const am = { ...DEFAULTS, mode: "am" as const, depth: 0.5 };
  expect(envelope(am, 0)).toBe(0.5);
  expect(envelope(am, 0.5)).toBe(1);
});

test("there is a warning when a mode cannot do what was asked", () => {
  expect(warning({ ...DEFAULTS, mode: "tone", frequency: 7.83 })).toContain("cannot be heard");
  expect(warning({ ...DEFAULTS, mode: "binaural", frequency: 80 })).toContain("heard apart");
  expect(warning(DEFAULTS)).toBe("");
});

test("every built-in preset is whole, unique and free of warnings", () => {
  expect(new Set(BUILTIN.map((p) => p.id)).size).toBe(BUILTIN.length);
  for (const preset of BUILTIN) {
    expect(tidy(preset.settings)).toEqual(preset.settings);
    expect(warning(preset.settings)).toBe("");
  }
  expect(builtin(" schumann ")?.settings.frequency).toBe(7.83);
});

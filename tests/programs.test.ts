import { expect, test } from "loyal-server/test";
import { at, copy, duration, PROGRAMS, STEP_DEFAULTS, tidyProgram } from "../shared/programs.ts";

const body = { pitch: 50, mono: false };
const sweep = tidyProgram({
  name: "Sweep",
  asWritten: false,
  steps: [
    { seconds: 10, mode: "am", rate: 8, rateEnd: 4, pitch: 40, pitchEnd: 60, strength: 1, strengthEnd: 0, sway: 4 },
    { seconds: 10, mode: "tone", pitch: 100, balance: -1 },
  ],
});

test("a step sweeps from its start to its end, then the next begins", () => {
  expect(at(sweep, 0, body).settings).toMatchObject({ mode: "am", frequency: 8, carrier: 40 });
  expect(at(sweep, 5, body).settings).toMatchObject({ frequency: 6, carrier: 50 });
  expect(at(sweep, 5, body)).toMatchObject({ strength: 0.5, sway: 4, index: 0, done: false });
  expect(at(sweep, 10, body).settings).toMatchObject({ mode: "tone", frequency: 100, balance: -1 });
  expect(at(sweep, 10, body).index).toBe(1);
  expect(at(sweep, 20, body).done).toBe(true);
});

test("the body pitch moves a program's pitches, and stays in range", () => {
  expect(at(sweep, 0, { pitch: 100, mono: false }).settings.carrier).toBe(80);
  expect(at({ ...sweep, asWritten: true }, 0, { pitch: 100, mono: false }).settings.carrier).toBe(40);
  expect(at(sweep, 0, { pitch: 10000, mono: false }).settings.carrier).toBe(1500);
  const copied = copy(sweep, "c", 100);
  expect(copied.asWritten).toBe(true);
  expect(copied.steps[0]).toMatchObject({ pitch: 80, pitchEnd: 120 });
});

test("one output takes away left and right", () => {
  const mono = { pitch: 50, mono: true };
  expect(at(sweep, 0, mono).sway).toBe(0);
  expect(at(sweep, 10, mono).settings.balance).toBe(0);
});

test("stored nonsense becomes a program that can be played", () => {
  expect(tidyProgram(null).steps).toEqual([STEP_DEFAULTS]);
  const wild = tidyProgram({ steps: [{ seconds: 99999, mode: "binaural", strength: 5, sway: 0.1 }, { seconds: 60 }] });
  expect(wild.steps.length).toBe(1);
  expect(wild.steps[0]).toMatchObject({ seconds: 3600, mode: "pulse", strength: 1, sway: 2 });
});

test("every built-in program is whole and never stronger than the volume", () => {
  expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(PROGRAMS.length);
  for (const program of PROGRAMS) {
    expect(tidyProgram(program)).toEqual(program);
    for (let t = 0; t < duration(program); t += 5) expect(at(program, t, body).strength <= 1).toBe(true);
  }
  expect(PROGRAMS.map((p) => duration(p) / 60)).toEqual([2, 15, 12, 8, 20]);
});

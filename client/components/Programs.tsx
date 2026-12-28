import { useSignal, type Signal } from "@preact/signals";
import {
  copy, duration, MOST_STEPS, PITCH_RANGE, PROGRAMS, STEP_DEFAULTS, STEP_MODES, STEP_RANGES, tidyProgram, tidyStep,
  type Program, type Step, type StepMode,
} from "../../shared/programs.ts";
import { hz, WAVEFORMS, type Waveform } from "../../shared/settings.ts";
import { body, own, removeProgram, saveProgram, setBody, startProgram, stepIndex } from "../programs.ts";
import { engine, power, running } from "../state.ts";

const MODE_NAMES: Record<StepMode, string> = { tone: "Tone", pulse: "Pulse", am: "AM", monaural: "Monaural" };

// `crypto.randomUUID` is only there over HTTPS and on localhost.
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");

const length = (seconds: number) => (seconds < 60 ? `${seconds} s` : `${Math.round((seconds / 60) * 10) / 10} min`);

const range = (from: number, to: number, unit: (v: number) => string) => (from === to ? unit(from) : `${unit(from)} to ${unit(to)}`);

const summary = (s: Step) =>
  [
    length(s.seconds),
    MODE_NAMES[s.mode],
    s.mode === "tone" ? "" : range(s.rate, s.rateEnd, hz),
    `pitch ${range(s.pitch, s.pitchEnd, hz)}`,
    `strength ${range(s.strength, s.strengthEnd, (v) => `${Math.round(v * 100)}%`)}`,
    s.sway && !body.value.mono ? "moves side to side" : "",
  ]
    .filter(Boolean)
    .join(" · ");

function BodySetup() {
  const { pitch, mono } = body.value;
  const locked = running.value !== undefined;
  return (
    <div class="body-setup">
      <label>
        Body pitch (Hz)
        <input type="number" min={PITCH_RANGE[0]} max={PITCH_RANGE[1]} step={5} disabled={locked} value={pitch} onChange={(e) => setBody({ pitch: e.currentTarget.valueAsNumber })} />
      </label>
      <label class="check">
        <input type="checkbox" checked={mono} disabled={locked} onChange={(e) => setBody({ mono: e.currentTarget.checked })} />
        One output (mono)
      </label>
    </div>
  );
}

function NumberField({ label, value, min, max, step = "any", onChange }: { label: string; value: number; min: number; max: number; step?: number | "any"; onChange: (v: number) => void }) {
  return (
    <label>
      {label}
      <input type="number" min={min} max={max} step={step} value={value} onChange={(e) => onChange(e.currentTarget.valueAsNumber)} />
    </label>
  );
}

function StepFields({ step, onChange }: { step: Step; onChange: (patch: Partial<Step>) => void }) {
  const [minPitch, maxPitch] = STEP_RANGES.pitch;
  const [minRate, maxRate] = STEP_RANGES.rate;
  const percent = (label: string, value: number, set: (v: number) => void, min = 0, max = 100) => (
    <NumberField label={`${label} (%)`} value={Math.round(value * 100)} min={min} max={max} onChange={(v) => set(v / 100)} />
  );
  const tone = step.mode === "tone";
  return (
    <div class="fields">
      <label>
        Name
        <input maxLength={40} value={step.name} onChange={(e) => onChange({ name: e.currentTarget.value })} />
      </label>
      <NumberField label="Seconds" value={step.seconds} min={STEP_RANGES.seconds[0]} max={STEP_RANGES.seconds[1]} step={1} onChange={(seconds) => onChange({ seconds })} />
      <label>
        Mode
        <select value={step.mode} onChange={(e) => onChange({ mode: e.currentTarget.value as StepMode })}>
          {STEP_MODES.map((m) => (
            <option value={m}>{MODE_NAMES[m]}</option>
          ))}
        </select>
      </label>
      <label>
        Waveform
        <select value={step.waveform} onChange={(e) => onChange({ waveform: e.currentTarget.value as Waveform })}>
          {WAVEFORMS.map((w) => (
            <option value={w}>{w}</option>
          ))}
        </select>
      </label>
      {tone ? null : (
        <>
          <NumberField label="Rate from (Hz)" value={step.rate} min={minRate} max={maxRate} onChange={(rate) => onChange({ rate })} />
          <NumberField label="Rate to (Hz)" value={step.rateEnd} min={minRate} max={maxRate} onChange={(rateEnd) => onChange({ rateEnd })} />
        </>
      )}
      <NumberField label="Pitch from (Hz)" value={step.pitch} min={minPitch} max={maxPitch} onChange={(pitch) => onChange({ pitch })} />
      <NumberField label="Pitch to (Hz)" value={step.pitchEnd} min={minPitch} max={maxPitch} onChange={(pitchEnd) => onChange({ pitchEnd })} />
      {percent("Strength from", step.strength, (strength) => onChange({ strength }))}
      {percent("Strength to", step.strengthEnd, (strengthEnd) => onChange({ strengthEnd }))}
      <NumberField label="Side to side (s, 0 off)" value={step.sway} min={0} max={STEP_RANGES.sway[1]} onChange={(sway) => onChange({ sway })} />
      <label>
        Side
        <select value={Math.sign(step.balance)} onChange={(e) => onChange({ balance: Number(e.currentTarget.value) })}>
          <option value={0}>Both</option>
          <option value={-1}>Left only</option>
          <option value={1}>Right only</option>
        </select>
      </label>
      {step.mode === "pulse" || step.mode === "am" ? percent("Depth", step.depth, (depth) => onChange({ depth })) : null}
      {step.mode === "pulse" ? (
        <>
          {percent("Duty", step.duty, (duty) => onChange({ duty }), 10, 90)}
          {percent("Softness", step.softness, (softness) => onChange({ softness }))}
        </>
      ) : null}
    </div>
  );
}

function Editor({ draft, done }: { draft: Signal<Program | undefined>; done: (saved?: Program) => void }) {
  const problem = useSignal("");
  const program = draft.value!;
  const edit = (patch: Partial<Program>) => (draft.value = { ...program, ...patch });
  const steps = (next: Step[]) => edit({ steps: next });
  const move = (from: number, by: number) => {
    const next = [...program.steps];
    next.splice(from + by, 0, ...next.splice(from, 1));
    steps(next);
  };
  return (
    <form
      class="editor"
      onSubmit={(e) => {
        e.preventDefault();
        problem.value = saveProgram(program);
        if (!problem.value) done(tidyProgram(program));
      }}
    >
      <label>
        Program name
        <input maxLength={40} required value={program.name} onInput={(e) => edit({ name: e.currentTarget.value })} />
      </label>
      {program.steps.map((step, i) => (
        <fieldset class="step">
          <legend>Step {i + 1}</legend>
          <StepFields step={step} onChange={(patch) => steps(program.steps.map((s, n) => (n === i ? tidyStep({ ...s, ...patch }) : s)))} />
          <div class="keys">
            <button type="button" class="key" aria-label={`Move step ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
            <button type="button" class="key" aria-label={`Move step ${i + 1} later`} disabled={i === program.steps.length - 1} onClick={() => move(i, 1)}>▼</button>
            <button type="button" class="key" aria-label={`Remove step ${i + 1}`} disabled={program.steps.length === 1} onClick={() => steps(program.steps.filter((_, n) => n !== i))}>
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      <p class="hint">
        {length(duration(program))} in all. A program stops at 60 minutes.
      </p>
      <div class="keys">
        <button type="button" class="key" disabled={program.steps.length >= MOST_STEPS} onClick={() => steps([...program.steps, { ...(program.steps.at(-1) ?? STEP_DEFAULTS) }])}>
          Add step
        </button>
        <button type="submit" class="key">Save program</button>
        <button type="button" class="key" onClick={() => done()}>Cancel</button>
      </div>
      <p class="warning" role="alert">{problem.value}</p>
    </form>
  );
}

export function Programs() {
  const chosen = useSignal(PROGRAMS[0]!.id);
  const draft = useSignal<Program | undefined>(undefined);
  const playing = running.value;

  if (playing) {
    const step = playing.steps[stepIndex.value]!;
    return (
      <div class="programs">
        <h2>Programs</h2>
        <div class="playing">
          <p role="status">
            <b>{playing.name}</b>: {step.name} (step {stepIndex.value + 1} of {playing.steps.length})
          </p>
          <p class="hint">Volume and Stop still work. Tuning returns when the program ends.</p>
          <button type="button" class="key" disabled={power.value !== "on"} onClick={() => engine.stop()}>
            {power.value === "on" ? "Stop program" : "Fading out"}
          </button>
        </div>
      </div>
    );
  }

  if (draft.value) {
    return (
      <div class="programs">
        <h2>Edit program</h2>
        <Editor
          draft={draft}
          done={(saved) => {
            if (saved) chosen.value = saved.id;
            draft.value = undefined;
          }}
        />
      </div>
    );
  }

  const selected = [...PROGRAMS, ...own.value].find((p) => p.id === chosen.value) ?? PROGRAMS[0]!;
  const mine = own.value.includes(selected);
  const key = (program: Program) => (
    <button type="button" class="preset" key={program.id} aria-pressed={selected.id === program.id} onClick={() => (chosen.value = program.id)}>
      <b>{program.name}</b>
      <small>{length(duration(program))}</small>
    </button>
  );

  return (
    <div class="programs">
      <h2>Programs</h2>
      <BodySetup />
      <div class="bank">{PROGRAMS.map(key)}</div>
      {own.value.length ? (
        <>
          <h2>
            Yours <small>(kept in this browser)</small>
          </h2>
          <div class="bank">{own.value.map(key)}</div>
        </>
      ) : null}
      <p class="hint">{selected.note}</p>
      <ol class="steps">
        {(selected.asWritten ? selected : copy(selected, selected.id, body.value.pitch)).steps.map((step) => (
          <li>
            <b>{step.name}</b>: {summary(step)}
          </li>
        ))}
      </ol>
      <div class="keys">
        <button type="button" class="key" disabled={power.value !== "off"} onClick={() => startProgram(selected)}>
          Start {selected.name}
        </button>
        {mine ? (
          <>
            <button type="button" class="key" onClick={() => (draft.value = selected)}>Edit</button>
            <button type="button" class="key" onClick={() => confirm(`Delete “${selected.name}”?`) && removeProgram(selected)}>Delete</button>
          </>
        ) : null}
        <button type="button" class="key" onClick={() => (draft.value = copy(selected, newId(), body.value.pitch))}>Copy and edit</button>
        <button type="button" class="key" onClick={() => (draft.value = { id: newId(), name: "", note: "", asWritten: true, steps: [{ ...STEP_DEFAULTS, pitch: body.value.pitch, pitchEnd: body.value.pitch }] })}>
          New program
        </button>
      </div>
      {power.value !== "off" ? <p class="hint">Stop the sound to start a program.</p> : null}
    </div>
  );
}

import { useSignal } from "@preact/signals";
import { BUILTIN, type Preset } from "../../shared/presets.ts";
import { hz } from "../../shared/settings.ts";
import { copyGuest, guest, load, mine, problem, remove, save } from "../presets.ts";
import { settings, user } from "../state.ts";

/** Whether the device is set as a preset is, apart from how it fades and for how long. */
const matches = (p: Preset) => {
  const a = settings.value;
  const b = p.settings;
  return a.frequency === b.frequency && a.mode === b.mode && a.waveform === b.waveform && (a.mode === "tone" || a.carrier === b.carrier);
};

const PresetKey = ({ preset }: { preset: Preset }) => (
  <button type="button" class="preset" aria-pressed={matches(preset)} title={preset.note} onClick={() => load(preset)}>
    <b>{preset.name}</b>
    <small>
      {hz(preset.settings.frequency)} · {preset.settings.mode}
    </small>
  </button>
);

export function Presets() {
  const name = useSignal("");
  const active = BUILTIN.find(matches);
  return (
    <div class="presets">
      <h2>Presets</h2>
      <div class="bank">
        {BUILTIN.map((preset) => (
          <PresetKey key={preset.id} preset={preset} />
        ))}
      </div>
      <p class="hint">{active?.note ?? " "}</p>

      <h2>Yours {user.value ? "" : <small>(kept in this browser)</small>}</h2>
      {guest.value.length ? (
        <p class="hint">
          {guest.value.length} preset{guest.value.length === 1 ? "" : "s"} from before you signed in.{" "}
          <button type="button" class="key" onClick={copyGuest}>Copy to your account</button>
        </p>
      ) : null}
      <div class="bank">
        {mine.value.map((preset) => (
          <div class="own" key={preset.id}>
            <PresetKey preset={preset} />
            <button type="button" class="delete" aria-label={`Delete ${preset.name}`} onClick={() => confirm(`Delete “${preset.name}”?`) && remove(preset)}>
              ×
            </button>
          </div>
        ))}
        {mine.value.length ? null : <p class="hint">Nothing saved yet.</p>}
      </div>
      <form
        class="save"
        onSubmit={async (e) => {
          e.preventDefault();
          await save(name.value);
          if (!problem.value) name.value = "";
        }}
      >
        <input aria-label="Name for this preset" placeholder="Name this setting" maxLength={40} required value={name.value} onInput={(e) => (name.value = e.currentTarget.value)} />
        <button type="submit" class="key">Save preset</button>
      </form>
      <p class="warning" role="alert">{problem.value}</p>
    </div>
  );
}

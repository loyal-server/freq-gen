import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { Dial } from "./components/Dial.tsx";
import { Knob } from "./components/Knob.tsx";
import { ModeKeys, Synth } from "./components/Controls.tsx";
import { Meters } from "./components/Meters.tsx";
import { Presets } from "./components/Presets.tsx";
import { Programs } from "./components/Programs.tsx";
import { Readout } from "./components/Readout.tsx";
import { Scope } from "./components/Scope.tsx";
import { Spectrum } from "./components/Spectrum.tsx";
import { engine, power, running, setVolume, settings, togglePower, volume } from "./state.ts";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function PowerKey() {
  const left = useSignal<number | undefined>(undefined);
  useEffect(() => {
    const timer = setInterval(() => (left.value = engine.remaining()), 250);
    return () => clearInterval(timer);
  }, []);
  const on = power.value === "on";
  return (
    <div class="power">
      <button type="button" class="power-key" aria-pressed={on} onClick={togglePower}>
        <span class="led" aria-hidden="true" />
        {on ? "Stop" : "Power"}
      </button>
      <span class="status" role="status">
        {power.value === "stopping" ? "fading out" : on ? (left.value !== undefined ? clock(left.value) : "playing") : "standby"}
      </span>
      {settings.value.mode === "binaural" ? <span class="phones">🎧 headphones</span> : null}
    </div>
  );
}

const TABS = [
  ["tune", "Tune"],
  ["synth", "Synth"],
  ["presets", "Presets"],
  ["programs", "Programs"],
] as const;

/** The front of the device. On a narrow screen one part of the lower half shows at a time. */
export function Controls() {
  const tab = useSignal<(typeof TABS)[number][0]>("tune");
  const locked = running.value !== undefined;
  return (
    <>
      <section class="top" aria-label="Frequency">
        <Readout locked={locked} />
        <div class="output">
          <PowerKey />
          <Knob big label="Volume" value={volume.value} min={0} max={1} step={0.01} reset={0.3} text={`${Math.round(volume.value * 100)}%`} onChange={setVolume} />
        </div>
      </section>
      <section class="screens" aria-label="Screens">
        <Scope />
        <Spectrum />
        <Meters />
      </section>
      <nav class="tabs" aria-label="Parts of the device">
        {TABS.map(([id, label]) => (
          <button type="button" class="key lit" aria-pressed={tab.value === id} onClick={() => (tab.value = id)}>
            {label}
          </button>
        ))}
      </nav>
      <div class="deck" data-tab={tab.value}>
        <section class="pane tune" aria-label="Tuning" inert={locked}>
          <Dial />
          <ModeKeys />
        </section>
        <section class="pane synthesis" aria-label="Synthesis" inert={locked}>
          <Synth />
        </section>
        <section class="pane memory" aria-label="Presets" inert={locked}>
          <Presets />
        </section>
        <section class="pane sessions" aria-label="Programs">
          <Programs />
        </section>
      </div>
    </>
  );
}

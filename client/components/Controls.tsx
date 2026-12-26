import { hz, MODES, pair, RANGES, TIMERS, WAVEFORMS, warning, type Mode, type Waveform } from "../../shared/settings.ts";
import { change, settings } from "../state.ts";
import { Knob } from "./Knob.tsx";

const MODE_NAMES: Record<Mode, [string, string]> = {
  tone: ["Tone", "The frequency itself"],
  pulse: ["Pulse", "A carrier switched on and off at this rate (isochronic)"],
  am: ["AM", "A carrier swelling at this rate"],
  binaural: ["Binaural", "A tone in each ear, this far apart. Use headphones"],
  monaural: ["Monaural", "Two tones this far apart, mixed"],
};

const GLYPHS: Record<Waveform, string> = {
  sine: "M2 10 C7 -2 13 -2 18 10 S29 22 34 10",
  square: "M2 16 V4 H18 V16 H34 V4",
  triangle: "M2 10 L10 3 L26 17 L34 10",
  sawtooth: "M2 16 L18 4 V16 L34 4 V16",
};

const percent = (v: number) => `${Math.round(v * 100)}%`;

export function ModeKeys() {
  const s = settings.value;
  return (
    <div class="modes">
      <div class="keys" role="group" aria-label="Mode">
        {MODES.map((mode) => (
          <button type="button" class="key lit" aria-pressed={s.mode === mode} title={MODE_NAMES[mode][1]} onClick={() => change({ mode })}>
            {MODE_NAMES[mode][0]}
          </button>
        ))}
      </div>
      <p class="hint">
        {MODE_NAMES[s.mode][1]}
        {s.mode === "binaural" || s.mode === "monaural" ? `: ${pair(s).map(hz).join(" and ")}` : ""}
      </p>
      <div class="warning" role="status">
        {warning(s)}
        {s.mode === "tone" && s.frequency < 20 ? (
          <span>
            <button type="button" class="key" onClick={() => change({ mode: "pulse" })}>Use Pulse</button>
            <button type="button" class="key" onClick={() => change({ mode: "binaural" })}>Use Binaural</button>
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function Synth() {
  const s = settings.value;
  const modulated = s.mode === "pulse" || s.mode === "am";
  return (
    <div class="synth">
      <div class="keys" role="group" aria-label="Waveform">
        {WAVEFORMS.map((waveform) => (
          <button type="button" class="key lit wave" aria-pressed={s.waveform === waveform} aria-label={waveform} title={waveform} onClick={() => change({ waveform })}>
            <svg viewBox="0 0 36 20" aria-hidden="true">
              <path d={GLYPHS[waveform]} />
            </svg>
          </button>
        ))}
      </div>
      <div class="knobs">
        {s.mode !== "tone" ? (
          <Knob label="Carrier" value={s.carrier} min={RANGES.carrier[0]} max={RANGES.carrier[1]} step={1} reset={200} log text={hz(s.carrier)} onChange={(carrier) => change({ carrier })} />
        ) : null}
        {modulated ? <Knob label="Depth" value={s.depth} min={0} max={1} step={0.01} reset={1} text={percent(s.depth)} onChange={(depth) => change({ depth })} /> : null}
        {s.mode === "pulse" ? (
          <>
            <Knob label="Duty" value={s.duty} min={0.1} max={0.9} step={0.01} reset={0.5} text={percent(s.duty)} onChange={(duty) => change({ duty })} />
            <Knob label="Softness" value={s.softness} min={0} max={1} step={0.01} reset={0.3} text={percent(s.softness)} onChange={(softness) => change({ softness })} />
          </>
        ) : null}
        <Knob label="Harmonics" value={s.harmonics} min={0} max={1} step={0.01} reset={0} text={percent(s.harmonics)} onChange={(harmonics) => change({ harmonics })} />
        <Knob
          label="Balance"
          value={s.balance}
          min={-1}
          max={1}
          step={0.05}
          reset={0}
          bipolar
          text={s.balance === 0 ? "center" : `${s.balance < 0 ? "L" : "R"} ${percent(Math.abs(s.balance))}`}
          onChange={(balance) => change({ balance })}
        />
        <Knob label="Fade" value={s.fade} min={0} max={10} step={0.5} reset={2} text={`${s.fade} s`} onChange={(fade) => change({ fade })} />
      </div>
      <label class="timer">
        Session timer
        <select value={s.timer} onChange={(e) => change({ timer: Number(e.currentTarget.value) })}>
          {TIMERS.map((t) => (
            <option value={t}>{t ? `${t} minutes` : "Off"}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

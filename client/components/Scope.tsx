import { useRef } from "preact/hooks";
import { envelope, pair, partials, type Settings } from "../../shared/settings.ts";
import { power, settings } from "../state.ts";
import { faint, grid, useCanvas } from "./canvas.ts";

// The scope draws what the settings mean, not what the speaker does, so that 0.01 Hz can be seen.
// What moves is slowed to half a turn a second at most, and the lamp only follows rates of 2 Hz or
// less, so that nothing on the page flashes fast enough to harm anybody.
const FASTEST_SCROLL = 0.5;
const FASTEST_LAMP = 2;

let cache: { key: string; table: Float32Array } | undefined;
/** One cycle of the waveform, as a table scaled to 1. */
function cycle(s: Settings) {
  const key = `${s.waveform} ${s.harmonics}`;
  if (cache?.key !== key) {
    const amps = partials(s.waveform, s.harmonics, 32);
    const table = Float32Array.from({ length: 512 }, (_, i) => amps.reduce((sum, a, n) => sum + a * Math.sin((2 * Math.PI * n * i) / 512), 0));
    const peak = table.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    cache = { key, table: table.map((v) => v / peak) };
  }
  return (phase: number) => cache!.table[Math.floor((phase - Math.floor(phase)) * 512)]!;
}

const span = (seconds: number) => (seconds >= 1 ? `${seconds.toPrecision(3)} s` : `${(seconds * 1000).toPrecision(3)} ms`);

export function Scope() {
  const turn = useRef(0);
  const lamp = useRef<HTMLSpanElement>(null);
  const ref = useCanvas(({ g, width, height, seconds, calm, ink }) => {
    const s = settings.value;
    const running = power.value !== "off";
    const rate = s.mode === "tone" ? 0 : s.frequency;
    turn.current = (turn.current + (running && !calm ? seconds * Math.min(s.mode === "tone" ? 0.25 : rate, FASTEST_SCROLL) : 0)) % 1;
    const phase = turn.current;
    const wave = cycle(s);
    const mid = height / 2;
    const amp = height * 0.4;
    grid(g, width, height, ink.trace);
    g.globalAlpha = running ? 1 : 0.5;
    g.lineJoin = "round";

    const trace = (color: string, y: (x: number) => number) => {
      g.strokeStyle = color;
      g.shadowColor = ink.glow;
      g.shadowBlur = 8;
      g.lineWidth = 1.8;
      g.beginPath();
      for (let x = 0; x <= width; x++) x ? g.lineTo(x, mid - y(x / width) * amp) : g.moveTo(0, mid - y(0) * amp);
      g.stroke();
      g.shadowBlur = 0;
    };
    /** A carrier too fast to draw, as the band it fills. */
    const band = (size: (x: number) => number) => {
      g.fillStyle = ink.trace;
      faint(g, 0.28, () => {
        for (let x = 0; x < width; x += 2) g.fillRect(x, mid - size(x / width) * amp, 1.4, Math.max(1, 2 * size(x / width) * amp));
      });
      trace(ink.trace, (x) => size(x));
      trace(ink.trace, (x) => -size(x));
    };

    let window: number;
    if (s.mode === "tone") {
      window = 3 / s.frequency;
      trace(ink.trace, (x) => wave(x * 3 + phase));
    } else if (s.mode === "binaural") {
      window = 3 / s.carrier;
      // The right ear gains on the left by one turn for each beat.
      trace(ink.trace2, (x) => wave(x * 3));
      trace(ink.trace3, (x) => wave(x * 3 + phase));
    } else {
      window = 2 / s.frequency;
      const size = s.mode === "monaural" ? (x: number) => Math.abs(Math.cos(Math.PI * (x * 2 + phase))) : (x: number) => envelope(s, x * 2 + phase);
      const center = s.mode === "monaural" ? (pair(s)[0] + pair(s)[1]) / 2 : s.carrier;
      const cycles = center * window;
      if (cycles > width / 8) band(size);
      else trace(ink.trace, (x) => wave(x * cycles) * size(x));
    }

    g.globalAlpha = 1;
    g.fillStyle = ink.trace;
    g.font = "11px ui-monospace, monospace";
    g.fillText(span(window), 8, height - 8);
    if (s.mode === "binaural") g.fillText("L amber · R blue", width - 108, height - 8);

    if (lamp.current) {
      const follows = running && !calm && rate > 0 && rate <= FASTEST_LAMP;
      const level = !follows ? (running ? 1 : 0.15) : s.mode === "pulse" || s.mode === "am" ? envelope(s, phaseOfRate()) : Math.abs(Math.cos(Math.PI * phaseOfRate()));
      lamp.current.style.opacity = String(0.15 + 0.85 * level);
    }
    function phaseOfRate() {
      return (performance.now() / 1000) * rate;
    }
  });

  return (
    <div class="screen scope">
      <canvas ref={ref} role="img" aria-label="Oscilloscope: the shape of the signal" />
      <span class="pulse-lamp" ref={lamp} aria-hidden="true" />
    </div>
  );
}

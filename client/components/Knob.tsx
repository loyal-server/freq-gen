import { useRef } from "preact/hooks";

const SWEEP = 270;
const START = -135;

const polar = (angle: number, radius: number): [number, number] => {
  const a = ((angle - 90) * Math.PI) / 180;
  return [50 + radius * Math.cos(a), 50 + radius * Math.sin(a)];
};
const arc = (from: number, to: number) => {
  if (Math.abs(to - from) < 0.5) return "";
  const [x1, y1] = polar(from, 44);
  const [x2, y2] = polar(to, 44);
  return `M ${x1} ${y1} A 44 44 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${x2} ${y2}`;
};

export type KnobProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** What a double-click goes back to. */
  reset: number;
  /** The value as words, shown under the knob and said by a screen reader. */
  text: string;
  onChange: (value: number) => void;
  big?: boolean;
  /** The arc is drawn from the middle, for a value such as balance. */
  bipolar?: boolean;
  /** The range is spread by ratio. */
  log?: boolean;
};

/** A rotary control: drag up or down (Shift for fine), use the wheel or the arrow keys, double-click to reset. */
export function Knob(p: KnobProps) {
  const drag = useRef<{ y: number; at: number } | undefined>(undefined);
  const fraction = p.log ? Math.log(p.value / p.min) / Math.log(p.max / p.min) : (p.value - p.min) / (p.max - p.min);
  const angle = START + SWEEP * fraction;
  const set = (f: number) => {
    const clamped = Math.min(1, Math.max(0, f));
    const raw = p.log ? p.min * (p.max / p.min) ** clamped : p.min + (p.max - p.min) * clamped;
    const next = Number(Math.min(p.max, Math.max(p.min, Math.round(raw / p.step) * p.step)).toFixed(4));
    if (next !== p.value) p.onChange(next);
  };
  /** One step, for a key or a notch of the wheel: at least one `step`, however the range is spread. */
  const nudge = (direction: number, big = false) => {
    const by = direction * Math.max(p.step, ((p.max - p.min) / 100) * (p.log ? 0 : 2)) * (big ? 5 : 1);
    if (p.log) set(fraction + direction * (big ? 0.1 : 0.01));
    else set(fraction + by / (p.max - p.min));
  };

  return (
    <div class={`knob${p.big ? " big" : ""}`}>
      <div
        class="knob-face"
        role="slider"
        tabIndex={0}
        aria-label={p.label}
        aria-valuemin={p.min}
        aria-valuemax={p.max}
        aria-valuenow={p.value}
        aria-valuetext={p.text}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, at: fraction };
        }}
        onPointerMove={(e) => {
          if (drag.current) set(drag.current.at + ((drag.current.y - e.clientY) / 180) * (e.shiftKey ? 0.2 : 1));
        }}
        onPointerUp={() => (drag.current = undefined)}
        onPointerCancel={() => (drag.current = undefined)}
        onDblClick={() => p.onChange(p.reset)}
        onWheel={(e) => {
          e.preventDefault();
          nudge(e.deltaY < 0 ? 1 : -1);
        }}
        onKeyDown={(e) => {
          const up = e.key === "ArrowUp" || e.key === "ArrowRight" || e.key === "PageUp";
          const down = e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "PageDown";
          if (e.key === "Home") set(0);
          else if (e.key === "End") set(1);
          else if (up || down) nudge(up ? 1 : -1, e.shiftKey || e.key.startsWith("Page"));
          else return;
          e.preventDefault();
        }}
      >
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <path class="knob-track" d={arc(START, START + SWEEP)} />
          <path class="knob-arc" d={arc(p.bipolar ? 0 : START, angle)} />
          <circle class="knob-skirt" cx="50" cy="50" r="35" />
          <circle class="knob-cap" cx="50" cy="50" r="27" />
          <line class="knob-pointer" x1="50" y1="30" x2="50" y2="17" transform={`rotate(${angle} 50 50)`} />
        </svg>
      </div>
      <span class="knob-label" aria-hidden="true">{p.label}</span>
      <span class="knob-value" aria-hidden="true">{p.text}</span>
    </div>
  );
}

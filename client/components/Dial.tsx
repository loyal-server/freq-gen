import { useSignal } from "@preact/signals";
import { useRef } from "preact/hooks";
import { fromCenti } from "../../shared/settings.ts";
import { settings, step, unit } from "../state.ts";

/** Degrees of turning for one step. */
const DETENT = 6;

/** The big tuning dial. It turns forever, and each notch is one step of the chosen digit. */
export function Dial() {
  const angle = useSignal(0);
  const drag = useRef<{ last: number; over: number } | undefined>(undefined);

  const pointerAngle = (e: PointerEvent & { currentTarget: HTMLElement }) => {
    const box = e.currentTarget.getBoundingClientRect();
    return (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI;
  };
  const turn = (notches: number, size = unit()) => {
    angle.value += notches * DETENT;
    step(notches * size);
  };

  return (
    <div class="dial-wrap">
      <div
        class="dial"
        role="slider"
        tabIndex={0}
        aria-label="Tuning dial"
        aria-valuemin={0.01}
        aria-valuemax={9999.99}
        aria-valuenow={settings.value.frequency}
        aria-valuetext={`${settings.value.frequency} hertz`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { last: pointerAngle(e), over: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const now = pointerAngle(e);
          // The shortest way round, so that crossing from 180 to -180 is a small move.
          d.over += ((now - d.last + 540) % 360) - 180;
          d.last = now;
          const notches = Math.trunc(d.over / DETENT);
          if (!notches) return;
          d.over -= notches * DETENT;
          turn(notches);
        }}
        onPointerUp={() => (drag.current = undefined)}
        onPointerCancel={() => (drag.current = undefined)}
        onWheel={(e) => {
          e.preventDefault();
          turn(e.deltaY < 0 ? 1 : -1);
        }}
        onKeyDown={(e) => {
          const up = e.key === "ArrowUp" || e.key === "ArrowRight";
          if (!up && e.key !== "ArrowDown" && e.key !== "ArrowLeft") return;
          e.preventDefault();
          // Shift is fine tuning: a tenth of a step.
          turn(up ? 1 : -1, e.shiftKey ? Math.max(1, unit() / 10) : unit());
        }}
      >
        <div class="dial-face" style={{ transform: `rotate(${angle.value}deg)` }}>
          <span class="dimple" />
        </div>
      </div>
      <p class="dial-step">step {fromCenti(unit())} Hz</p>
    </div>
  );
}

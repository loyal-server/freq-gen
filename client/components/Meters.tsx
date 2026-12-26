import { engine } from "../state.ts";
import { useCanvas } from "./canvas.ts";

const FLOOR = -48;
const CELLS = 24;

/** The level of each ear, as two rows of lit cells. */
export function Meters() {
  const data = new Float32Array(1024);
  const shown = [0, 0];
  const ref = useCanvas(({ g, width, height, seconds }) => {
    const live = engine.analysers();
    const row = height / 2;
    [0, 1].forEach((ear) => {
      let peak = 0;
      if (live) {
        live.meters[ear]!.getFloatTimeDomainData(data);
        for (const v of data) peak = Math.max(peak, Math.abs(v));
      }
      const level = Math.max(0, 1 - (20 * Math.log10(peak || 1e-9)) / FLOOR);
      // Up at once, down slowly, so that a fast pulse does not flicker.
      shown[ear] = Math.max(level, shown[ear]! - seconds * 0.6);
      g.fillStyle = "rgba(180, 255, 215, 0.7)";
      g.font = "10px ui-monospace, monospace";
      g.fillText(ear ? "R" : "L", 2, row * ear + row / 2 + 4);
      const cell = (width - 16) / CELLS;
      for (let i = 0; i < CELLS; i++) {
        const lit = i < Math.round(shown[ear]! * CELLS);
        const color = i > CELLS - 4 ? "255, 96, 80" : i > CELLS - 8 ? "255, 190, 80" : "92, 255, 176";
        g.fillStyle = `rgba(${color}, ${lit ? 1 : 0.13})`;
        g.fillRect(16 + i * cell, row * ear + 3, cell - 2, row - 6);
      }
    });
  });
  return (
    <div class="screen meters">
      <canvas ref={ref} role="img" aria-label="Level of the left and right channels" />
    </div>
  );
}

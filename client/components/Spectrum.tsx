import { engine } from "../state.ts";
import { grid, useCanvas } from "./canvas.ts";

const LOW = 20;
const HIGH = 16000;

/** What is being played, by pitch: from the live sound, so it is flat while the power is off. */
export function Spectrum() {
  let data: Uint8Array<ArrayBuffer> | undefined;
  const ref = useCanvas(({ g, width, height }) => {
    grid(g, width, height);
    const at = (hz: number) => (Math.log(hz / LOW) / Math.log(HIGH / LOW)) * width;
    g.fillStyle = "rgba(180, 255, 215, 0.55)";
    g.font = "10px ui-monospace, monospace";
    for (const hz of [100, 1000, 10000]) g.fillText(hz < 1000 ? `${hz}` : `${hz / 1000}k`, at(hz) + 2, height - 3);
    const live = engine.analysers();
    if (!live) return;
    data ??= new Uint8Array(live.spectrum.frequencyBinCount);
    live.spectrum.getByteFrequencyData(data);
    const perBin = live.sampleRate / live.spectrum.fftSize;
    g.fillStyle = "#5cffb0";
    for (let x = 0; x < width; x += 3) {
      const from = Math.floor((LOW * (HIGH / LOW) ** (x / width)) / perBin);
      const to = Math.max(from + 1, Math.ceil((LOW * (HIGH / LOW) ** ((x + 3) / width)) / perBin));
      let peak = 0;
      for (let i = from; i < to && i < data.length; i++) peak = Math.max(peak, data[i]!);
      const h = (peak / 255) * (height - 14);
      g.fillRect(x, height - 12 - h, 2, h);
    }
  });
  return (
    <div class="screen spectrum">
      <canvas ref={ref} role="img" aria-label="Spectrum of the sound" />
    </div>
  );
}

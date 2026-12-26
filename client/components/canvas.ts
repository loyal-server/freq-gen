import { useEffect, useRef } from "preact/hooks";

const calm = matchMedia("(prefers-reduced-motion: reduce)");

export type Frame = { g: CanvasRenderingContext2D; width: number; height: number; seconds: number; calm: boolean };

/** A canvas that is drawn again and again while the page is visible, sharp on any screen. */
export function useCanvas(draw: (frame: Frame) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    let request = 0;
    let before = 0;
    const loop = (now: number) => {
      request = requestAnimationFrame(loop);
      // Fewer, and no moving picture, for those who ask for less motion.
      if (calm.matches && now - before < 250) return;
      const seconds = Math.min(0.1, (now - before) / 1000);
      before = now;
      const canvas = ref.current;
      if (!canvas) return;
      const scale = devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      const g = canvas.getContext("2d")!;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, width, height);
      latest.current({ g, width, height, seconds, calm: calm.matches });
    };
    request = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(request);
  }, []);
  return ref;
}

export function grid(g: CanvasRenderingContext2D, width: number, height: number) {
  g.strokeStyle = "rgba(120, 255, 190, 0.09)";
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < 10; i++) {
    g.moveTo((width * i) / 10, 0);
    g.lineTo((width * i) / 10, height);
  }
  for (let i = 1; i < 4; i++) {
    g.moveTo(0, (height * i) / 4);
    g.lineTo(width, (height * i) / 4);
  }
  g.stroke();
}

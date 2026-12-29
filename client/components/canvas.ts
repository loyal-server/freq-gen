import { useEffect, useRef } from "preact/hooks";

const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** The theme's colors for what is drawn, as they are now. */
export type Ink = Record<"trace" | "trace2" | "trace3" | "hot" | "glow", string>;

export type Frame = { g: CanvasRenderingContext2D; width: number; height: number; seconds: number; calm: boolean; ink: Ink };

/** Draw with a part of a color's strength. */
export function faint(g: CanvasRenderingContext2D, alpha: number, draw: () => void) {
  const before = g.globalAlpha;
  g.globalAlpha = before * alpha;
  draw();
  g.globalAlpha = before;
}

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
      const style = getComputedStyle(canvas);
      const color = (name: string) => style.getPropertyValue(name);
      const ink = { trace: color("--trace"), trace2: color("--trace-2"), trace3: color("--trace-3"), hot: color("--hot"), glow: color("--glow") };
      latest.current({ g, width, height, seconds, calm: calm.matches, ink });
    };
    request = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(request);
  }, []);
  return ref;
}

export function grid(g: CanvasRenderingContext2D, width: number, height: number, color: string) {
  const before = g.globalAlpha;
  g.globalAlpha = 0.14;
  g.strokeStyle = color;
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
  g.globalAlpha = before;
}

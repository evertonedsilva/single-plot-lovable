import type { FitResult } from "./regression";

export interface Series {
  name: string;
  color: string;
  xs: number[];
  ys: number[];
  fit: FitResult | null;
}
export const FONTS = {
  arial: "Arial, Helvetica, sans-serif",
  times: "Times New Roman, Times, serif",
  georgia: "Georgia, serif",
  inter: "Inter, system-ui, sans-serif",
  mono: "IBM Plex Mono, Courier New, monospace",
};
export const POSITIONS = {
  "top-right": { x: 0.98, y: 0.98, xanchor: "right", yanchor: "top" },
  "top-center": { x: 0.5, y: 0.98, xanchor: "center", yanchor: "top" },
  "top-left": { x: 0.02, y: 0.98, xanchor: "left", yanchor: "top" },
  "bottom-right": { x: 0.98, y: 0.02, xanchor: "right", yanchor: "bottom" },
  "bottom-center": { x: 0.5, y: 0.02, xanchor: "center", yanchor: "bottom" },
  "bottom-left": { x: 0.02, y: 0.02, xanchor: "left", yanchor: "bottom" },
} as const;
export type FitPosition = keyof typeof POSITIONS;
// 16 strong, distinct colors (the app's green first, then red, blue and black); defined in styles.css as --plot-ext-1..16.
export const PALETTE = Array.from({ length: 16 }, (_, i) => `--plot-ext-${i + 1}`);
export const DEFAULT_CHART = {
  bars: false,
  points: true,
  lines: false,
  showFit: true,
  font: "arial",
  fontSize: 12,
  lineWidth: 2,
  curveWidth: 2,
  dotSize: 6,
  barWidth: 80,
  position: "top-right",
} as const;
// Preset colors (color-blind friendly, Okabe-Ito based) for the per-element options.
export const COLOR_PRESETS = [
  { name: "Black", hex: "#1A1A1A" },
  { name: "Red", hex: "#E00000" },
  { name: "Blue", hex: "#0072B2" },
  { name: "Green", hex: "#009E73" },
  { name: "Orange", hex: "#E69F00" },
  { name: "Purple", hex: "#CC79A7" },
  { name: "Sky", hex: "#56B4E9" },
  { name: "Gray", hex: "#7F7F7F" },
] as const;
// Optional fixed colors per element; an unset element follows the palette.
// Size choices (px) offered in the UI; defaults (6 and 2) follow Plotly's.
export const DOT_SIZES = [2, 4, 6, 8, 10, 12, 15, 18, 20, 25, 30];
export const LINE_SIZES = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
export interface ElementColors {
  bars?: string;
  dots?: string;
  lines?: string;
  curve?: string;
}
// Plot size. Empty = automatic, in the golden ratio (width : height).
export const GOLDEN_RATIO = 1.618;
export const SIZE_LIMITS = {
  width: { min: 300, max: 2000 },
  height: { min: 200, max: 1500 },
} as const;
export function clampSize(value: number, axis: "width" | "height"): number {
  const { min, max } = SIZE_LIMITS[axis];
  return Math.min(max, Math.max(min, Math.round(value)));
}
/** Size used for export (and for the on-screen proportion): both values, one value plus the golden ratio, or the default 1200 wide. */
export function resolveSize(
  width?: number | null,
  height?: number | null,
): { width: number; height: number; custom: boolean } {
  if (width && height) return { width, height, custom: true };
  if (width) return { width, height: Math.round(width / GOLDEN_RATIO), custom: true };
  if (height) return { width: Math.round(height * GOLDEN_RATIO), height, custom: true };
  return { width: 1200, height: Math.round(1200 / GOLDEN_RATIO), custom: false };
}
export interface ChartOptions {
  bars: boolean;
  points: boolean;
  lines: boolean;
  lineWidth: number; // width of the line linking the dots
  curveWidth: number; // width of the fitted curve
  dotSize: number;
  barWidth: number;
  colors?: ElementColors;
}
export function barSpacing(xs: number[]): number {
  const sorted = [...new Set(xs)].sort((a, b) => a - b);
  const gaps = sorted
    .slice(1)
    .map((x, i) => x - (sorted[i] ?? x))
    .filter((v) => v > 0);
  return gaps.length ? Math.min(...gaps) : 1;
}
export function buildTraces(series: Series[], opts: ChartOptions, logX: boolean): Plotly.Data[] {
  const data: Plotly.Data[] = [];
  const spacing = barSpacing(series.flatMap((s) => s.xs));
  const c = opts.colors;
  for (const s of series) {
    const order = s.xs.map((_, i) => i).sort((a, b) => (s.xs[a] ?? 0) - (s.xs[b] ?? 0));
    if (opts.bars)
      data.push({
        type: "bar",
        name: s.name,
        legendgroup: s.name,
        x: s.xs,
        y: s.ys,
        width: (spacing * opts.barWidth) / 100,
        marker: { color: c?.bars ?? s.color },
        opacity: 0.75,
      });
    if (opts.points || opts.lines)
      data.push({
        type: "scatter",
        name: s.name,
        legendgroup: s.name,
        showlegend: !opts.bars,
        mode: opts.lines ? (opts.points ? "lines+markers" : "lines") : "markers",
        x: opts.lines ? order.map((i) => s.xs[i] ?? 0) : s.xs,
        y: opts.lines ? order.map((i) => s.ys[i] ?? 0) : s.ys,
        marker: { color: c?.dots ?? s.color, size: opts.dotSize, opacity: 0.9 },
        line: { color: c?.lines ?? s.color, width: opts.lineWidth },
      });
    if (!s.fit?.ok || !s.xs.length) continue;
    const lo = Math.min(...s.xs),
      hi = Math.max(...s.xs);
    if (lo === hi) continue;
    const fit = s.fit;
    const x = Array.from({ length: 251 }, (_, i) =>
      logX && lo > 0
        ? 10 ** (Math.log10(lo) + ((Math.log10(hi) - Math.log10(lo)) * i) / 250)
        : lo + ((hi - lo) * i) / 250,
    );
    data.push({
      type: "scatter",
      mode: "lines",
      name: `${s.name} (fit)`,
      legendgroup: s.name,
      showlegend: !opts.bars && !opts.points && !opts.lines,
      x,
      y: x.map((v) => fit.predict(v)),
      line: { color: c?.curve ?? s.color, width: opts.curveWidth },
    });
  }
  return data;
}

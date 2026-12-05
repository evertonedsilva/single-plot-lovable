import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  buildTraces,
  FONTS,
  GOLDEN_RATIO,
  POSITIONS,
  resolveSize,
  type ChartOptions,
  type FitPosition,
  type Series,
} from "@/lib/chart-options";
import { formatR2, localizeDecimal, type Decimal } from "@/lib/number-format";
export type { Series } from "@/lib/chart-options";
export interface PlotHandle {
  downloadPng: () => void;
  downloadSvg: () => void;
}
interface Props extends ChartOptions {
  series: Series[];
  xLabel: string;
  yLabel: string;
  title: string;
  logX: boolean;
  logY: boolean;
  showFit: boolean;
  position: FitPosition;
  font: keyof typeof FONTS;
  fontSize: number;
  decimal: Decimal;
  plotWidth?: number | null; // px; empty = automatic (golden ratio)
  plotHeight?: number | null; // px; empty = automatic (golden ratio)
}
type PlotlyModule = typeof import("plotly.js-dist-min");
function themeColor(token: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return value;
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${r ?? 0}, ${g ?? 0}, ${b ?? 0})`;
}
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const PlotView = forwardRef<PlotHandle, Props>(function PlotView(props, ref) {
  const mainRef = useRef<HTMLDivElement>(null);
  const plotly = useRef<PlotlyModule | null>(null);
  const [error, setError] = useState(false);
  const {
    series: sourceSeries,
    xLabel,
    yLabel,
    title,
    logX,
    logY,
    showFit,
    position,
    font,
    fontSize,
    decimal,
    bars,
    points,
    lines,
    lineWidth,
    curveWidth,
    dotSize,
    barWidth,
    colors,
  } = props;
  // Export size: what the user typed, or the golden ratio. On screen the same proportion is shown.
  const size = resolveSize(props.plotWidth, props.plotHeight);
  const { width: sizeWidth, height: sizeHeight } = size;
  const download = (format: "png" | "svg") => {
    if (plotly.current && mainRef.current)
      void plotly.current.downloadImage(mainRef.current, {
        format,
        filename: "single-plot",
        width: sizeWidth,
        height: sizeHeight,
      });
  };
  useImperativeHandle(ref, () => ({
    downloadPng: () => download("png"),
    downloadSvg: () => download("svg"),
  }));
  // Depends on each value it uses (not on the whole props object), so the plot is redrawn only
  // when one of them changes.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const imported = (await import("plotly.js-basic-dist-min")) as unknown as PlotlyModule & {
        default?: PlotlyModule;
      };
      const mod = imported.default ?? imported;
      if (cancelled || !mainRef.current) return;
      plotly.current = mod;
      const series = sourceSeries.map((s) => ({ ...s, color: themeColor(s.color) }));
      const chartOptions: ChartOptions = {
        bars,
        points,
        lines,
        lineWidth,
        curveWidth,
        dotSize,
        barWidth,
        ...(colors ? { colors } : {}),
      };
      const data = buildTraces(series, chartOptions, logX).map((trace) => ({
        ...trace,
        hovertemplate: `${escape(xLabel)}: %{x}<br>${escape(yLabel)}: %{y}<extra>%{fullData.name}</extra>`,
      }));
      const grid = themeColor("--border");
      const axis = (axisTitle: string, log: boolean): Partial<Plotly.LayoutAxis> => ({
        title: { text: escape(axisTitle) },
        type: log ? "log" : "linear",
        gridcolor: grid,
        zerolinecolor: grid,
        linecolor: grid,
        ticks: "outside",
        automargin: true,
      });
      const fits = series.filter((s) => s.fit?.ok);
      const annotations: Partial<Plotly.Annotations>[] =
        showFit && fits.length
          ? [
              {
                ...POSITIONS[position],
                xref: "paper",
                yref: "paper",
                showarrow: false,
                align:
                  POSITIONS[position].xanchor === "center" ? "center" : POSITIONS[position].xanchor,
                text: fits
                  .map((s) =>
                    s.fit?.ok
                      ? `${series.length > 1 ? `${escape(s.name)}: ` : ""}${escape(localizeDecimal(s.fit.equation, decimal))}<br>R² = ${formatR2(s.fit.r2, decimal)}`
                      : "",
                  )
                  .join("<br><br>"),
                bgcolor: themeColor("--card"),
                bordercolor: grid,
                borderwidth: 1,
                borderpad: 6,
                font: {
                  family: FONTS[font],
                  size: fontSize,
                  color: themeColor("--foreground"),
                },
              },
            ]
          : [];
      await mod.react(
        mainRef.current,
        data,
        {
          font: {
            family: FONTS[font],
            size: fontSize,
            color: themeColor("--foreground"),
          },
          title: { text: escape(title) },
          paper_bgcolor: themeColor("--card"),
          plot_bgcolor: themeColor("--card"),
          margin: { l: 55, r: 20, t: title ? 55 : 25, b: 60 },
          xaxis: axis(xLabel, logX),
          yaxis: axis(yLabel, logY),
          barmode: "overlay",
          showlegend: series.length > 1,
          legend: { orientation: "h", y: -0.22 },
          hovermode: "closest",
          dragmode: "zoom",
          annotations,
          separators: decimal === "," ? ",." : ".,",
        },
        {
          responsive: true,
          displaylogo: false,
          locale: "en",
          toImageButtonOptions: {
            format: "png",
            filename: "single-plot",
            width: sizeWidth,
            height: sizeHeight,
          },
          modeBarButtonsToRemove: ["lasso2d", "select2d"],
        },
      );
    })().catch(() => {
      if (!cancelled) setError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [
    sourceSeries,
    xLabel,
    yLabel,
    title,
    logX,
    logY,
    showFit,
    position,
    font,
    fontSize,
    decimal,
    bars,
    points,
    lines,
    lineWidth,
    curveWidth,
    dotSize,
    barWidth,
    colors,
    sizeWidth,
    sizeHeight,
  ]);
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (plotly.current) void plotly.current.Plots.resize(el);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (plotly.current) plotly.current.purge(el);
    };
  }, []);
  return (
    <div className="min-w-0">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Could not display the plot. Reload the page.
        </p>
      )}
      <div
        ref={mainRef}
        aria-label="Plot"
        className={`mx-auto w-full ${size.custom ? "max-h-[85vh] min-h-[200px]" : "max-h-[70vh] min-h-[280px]"}`}
        style={
          size.custom
            ? { maxWidth: size.width, aspectRatio: `${size.width} / ${size.height}` }
            : { aspectRatio: String(GOLDEN_RATIO) }
        }
      />
    </div>
  );
});

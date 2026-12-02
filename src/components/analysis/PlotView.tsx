import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { FitResult } from "@/lib/regression";

export interface Series {
  name: string;
  color: string;
  xs: number[];
  ys: number[];
  fit: FitResult | null;
}

export interface PlotHandle {
  downloadPng: () => void;
}

interface Props {
  series: Series[];
  xLabel: string;
  yLabel: string;
  logX: boolean;
  logY: boolean;
  lines: boolean;
  showResiduals: boolean;
}

type PlotlyModule = typeof import("plotly.js-dist-min");

// Plotly needs RGB colors; resolve the shared CSS theme in the browser.
function themeColor(token: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return value;
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${r ?? 0}, ${g ?? 0}, ${b ?? 0})`;
}

function curvePoints(s: Series, logX: boolean): { x: number[]; y: number[] } | null {
  if (!s.fit?.ok || s.xs.length === 0) return null;
  const fit = s.fit;
  let lo = Math.min(...s.xs);
  let hi = Math.max(...s.xs);
  if (lo === hi) return null;
  const x: number[] = [];
  const N = 250;
  if (logX && lo > 0) {
    lo = Math.log10(lo);
    hi = Math.log10(hi);
    for (let i = 0; i <= N; i++) x.push(10 ** (lo + ((hi - lo) * i) / N));
  } else for (let i = 0; i <= N; i++) x.push(lo + ((hi - lo) * i) / N);
  return { x, y: x.map((v) => fit.predict(v)) };
}

export const PlotView = forwardRef<PlotHandle, Props>(function PlotView(props, ref) {
  const mainRef = useRef<HTMLDivElement>(null);
  const resRef = useRef<HTMLDivElement>(null);
  const plotly = useRef<PlotlyModule | null>(null);

  useImperativeHandle(ref, () => ({
    downloadPng: () => {
      if (plotly.current && mainRef.current)
        void plotly.current.downloadImage(mainRef.current, { format: "png", filename: "grafico", width: 1200, height: 800 });
    },
  }));

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const imported = (await import("plotly.js-dist-min")) as unknown as PlotlyModule & { default?: PlotlyModule };
      const mod = plotly.current ?? imported.default ?? imported;
      if (cancelled || !mainRef.current) return;
      plotly.current = mod;
      const font = { family: "Plus Jakarta Sans, system-ui, sans-serif", color: themeColor("--muted-foreground"), size: 11 };
      const grid = themeColor("--border");
      const { series, xLabel, yLabel, logX, logY, lines, showResiduals } = props;
      const multi = series.length > 1;
      const data: Plotly.Data[] = [];
      for (const s of series) {
        const order = s.xs.map((_, i) => i).sort((a, b) => (s.xs[a] ?? 0) - (s.xs[b] ?? 0));
        data.push({
          type: "scatter",
          mode: lines ? "lines+markers" : "markers",
          name: s.name,
          legendgroup: s.name,
          x: lines ? order.map((i) => s.xs[i] ?? 0) : s.xs,
          y: lines ? order.map((i) => s.ys[i] ?? 0) : s.ys,
          marker: { color: s.color, size: 7, opacity: 0.85 },
          line: { color: s.color, width: 1.2 },
          hovertemplate: `${multi ? `<b>${s.name}</b><br>` : ""}${xLabel}: %{x}<br>${yLabel}: %{y}<extra></extra>`,
        });
        const c = curvePoints(s, logX);
        if (c)
          data.push({
            type: "scatter",
            mode: "lines",
            name: `${s.name} (ajuste)`,
            legendgroup: s.name,
            showlegend: false,
            x: c.x,
            y: c.y,
            line: { color: s.color, width: 2.5, dash: "solid" },
            hovertemplate: `Ajuste${multi ? ` ${s.name}` : ""}<br>x: %{x:.4g}<br>y: %{y:.4g}<extra></extra>`,
          });
      }
      const axis = (title: string, log: boolean): Partial<Plotly.LayoutAxis> => ({
        title: { text: title },
        type: log ? "log" : "linear",
        gridcolor: grid,
        zerolinecolor: grid,
        linecolor: grid,
        mirror: false,
        ticks: "outside",
      });
      const layout: Partial<Plotly.Layout> = {
        font,
        paper_bgcolor: themeColor("--card"),
        plot_bgcolor: themeColor("--card"),
        margin: { l: 55, r: 15, t: 15, b: 55 },
        xaxis: axis(xLabel, logX),
        yaxis: axis(yLabel, logY),
        showlegend: multi,
        legend: { orientation: "h", y: -0.18 },
        hovermode: "closest",
        dragmode: "zoom",
      };
      const config: Partial<Plotly.Config> = {
        responsive: true,
        displaylogo: false,
        locale: "pt-BR",
        toImageButtonOptions: { format: "png", filename: "grafico", width: 1200, height: 800 },
        modeBarButtonsToRemove: ["lasso2d", "select2d"],
      };
      await mod.react(mainRef.current, data, layout, config);

      if (showResiduals && resRef.current) {
        const rd: Plotly.Data[] = series
          .filter((s) => s.fit?.ok)
          .map((s) => {
            const f = s.fit as Extract<FitResult, { ok: true }>;
            return {
              type: "scatter",
              mode: "markers",
              name: s.name,
              x: s.xs,
              y: s.xs.map((x, i) => (s.ys[i] ?? 0) - f.predict(x)),
              marker: { color: s.color, size: 6 },
              hovertemplate: `${xLabel}: %{x}<br>resíduo: %{y:.4g}<extra></extra>`,
            };
          });
        await mod.react(
          resRef.current,
          rd,
          {
            ...layout,
            height: 260,
            showlegend: false,
            xaxis: axis(xLabel, logX),
            yaxis: { ...axis("Resíduo (y − ŷ)", false), zerolinecolor: themeColor("--foreground"), zerolinewidth: 1.5 },
          },
          config,
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props]);

  useEffect(() => {
    const el = resRef.current;
    return () => {
      if (el && plotly.current) plotly.current.purge(el);
    };
  }, [props.showResiduals]);

  return (
    <div className="space-y-4">
      <div ref={mainRef} className="h-[340px] w-full sm:h-[360px]" aria-label="Gráfico de dispersão" />
      {props.showResiduals && (
        <div>
          <h3 className="mb-1 font-mono text-xs uppercase tracking-wider text-muted-foreground">Resíduos</h3>
          <div ref={resRef} className="h-[260px] w-full" aria-label="Gráfico de resíduos" />
        </div>
      )}
    </div>
  );
});

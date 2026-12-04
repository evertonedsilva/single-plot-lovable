import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { buildTraces, FONTS, POSITIONS, type ChartOptions, type FitPosition, type Series } from '@/lib/chart-options';
export type { Series } from '@/lib/chart-options';
export interface PlotHandle { downloadPng: () => void }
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
  showResiduals?: boolean;
}
type PlotlyModule = typeof import('plotly.js-dist-min');
function themeColor(token: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return value;
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${r ?? 0}, ${g ?? 0}, ${b ?? 0})`;
}
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const PlotView = forwardRef<PlotHandle, Props>(function PlotView(props, ref) {
  const mainRef = useRef<HTMLDivElement>(null);
  const resRef = useRef<HTMLDivElement>(null);
  const plotly = useRef<PlotlyModule | null>(null);
  const [error, setError] = useState(false);
  useImperativeHandle(ref, () => ({ downloadPng: () => {
    if (plotly.current && mainRef.current) void plotly.current.downloadImage(mainRef.current,
      { format: 'png', filename: 'single-plot', width: 1200, height: 800 });
  } }));
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const imported = (await import('plotly.js-dist-min')) as unknown as PlotlyModule & { default?: PlotlyModule };
      const mod = imported.default ?? imported;
      if (cancelled || !mainRef.current) return;
      plotly.current = mod;
      const series = props.series.map((s) => ({ ...s, color: themeColor(s.color) }));
      const data = buildTraces(series, props, props.logX).map((trace) => ({
        ...trace,
        hovertemplate: `${escape(props.xLabel)}: %{x}<br>${escape(props.yLabel)}: %{y}<extra>%{fullData.name}</extra>`,
      }));
      const grid = themeColor('--border');
      const axis = (title: string, log: boolean): Partial<Plotly.LayoutAxis> => ({
        title: { text: escape(title) }, type: log ? 'log' : 'linear', gridcolor: grid, zerolinecolor: grid,
        linecolor: grid, ticks: 'outside', automargin: true,
      });
      const fits = series.filter((s) => s.fit?.ok);
      const annotations: Partial<Plotly.Annotation>[] = props.showFit && fits.length ? [{
        ...POSITIONS[props.position], xref: 'paper', yref: 'paper', showarrow: false,
        align: POSITIONS[props.position].xanchor === 'center' ? 'center' : POSITIONS[props.position].xanchor,
        text: fits.map((s) => s.fit?.ok ? `${series.length > 1 ? `${escape(s.name)}: ` : ''}${escape(s.fit.equation)}<br>R² = ${s.fit.r2.toFixed(4).replace('.', ',')}` : '').join('<br><br>'),
        bgcolor: themeColor('--card'), bordercolor: grid, borderwidth: 1, borderpad: 6,
        font: { family: FONTS[props.font], size: props.fontSize, color: themeColor('--foreground') },
      }] : [];
      await mod.react(mainRef.current, data, {
        font: { family: FONTS[props.font], size: props.fontSize, color: themeColor('--foreground') },
        title: { text: escape(props.title) }, paper_bgcolor: themeColor('--card'), plot_bgcolor: themeColor('--card'),
        margin: { l: 55, r: 20, t: props.title ? 55 : 25, b: 60 },
        xaxis: axis(props.xLabel, props.logX), yaxis: axis(props.yLabel, props.logY),
        barmode: 'overlay', showlegend: series.length > 1, legend: { orientation: 'h', y: -0.22 },
        hovermode: 'closest', dragmode: 'zoom', annotations,
      }, { responsive: true, displaylogo: false, locale: 'pt-BR',
        toImageButtonOptions: { format: 'png', filename: 'single-plot', width: 1200, height: 800 },
        modeBarButtonsToRemove: ['lasso2d', 'select2d'] });
      if (cancelled || !props.showResiduals || !resRef.current) return;
      const residualData: Plotly.Data[] = [];
      for (const s of series) {
        const fit = s.fit;
        if (!fit?.ok) continue;
        residualData.push({ type: 'scatter', mode: 'markers', name: s.name, x: s.xs,
          y: s.xs.map((x, i) => (s.ys[i] ?? 0) - fit.predict(x)),
          marker: { color: s.color, size: 6 },
          hovertemplate: `${escape(props.xLabel)}: %{x}<br>resíduo: %{y:.4g}<extra></extra>` });
      }
      await mod.react(resRef.current, residualData, {
        font: { family: FONTS[props.font], size: props.fontSize, color: themeColor('--foreground') },
        paper_bgcolor: themeColor('--card'), plot_bgcolor: themeColor('--card'),
        margin: { l: 55, r: 20, t: 15, b: 55 }, showlegend: false,
        xaxis: axis(props.xLabel, props.logX), yaxis: axis('Resíduo (y − ŷ)', false),
      }, { responsive: true, displaylogo: false });
    })().catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [props]);
  useEffect(() => {
    const el = resRef.current;
    return () => { if (el && plotly.current) plotly.current.purge(el); };
  }, [props.showResiduals]);
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => { if (plotly.current) void plotly.current.Plots.resize(el); });
    observer.observe(el);
    return () => { observer.disconnect(); if (plotly.current) plotly.current.purge(el); };
  }, []);
  return <div className="min-w-0">{error && <p role="alert" className="text-sm text-destructive">Não foi possível exibir o gráfico. Recarregue a página.</p>}
    <div ref={mainRef} className="h-[340px] w-full sm:h-[360px]" aria-label="Gráfico" />
    {props.showResiduals && <div className="mt-4">
      <h3 className="mb-1 text-xs text-muted-foreground">Resíduos</h3>
      <div ref={resRef} className="h-[260px] w-full" aria-label="Gráfico de resíduos" />
    </div>}
  </div>;
});

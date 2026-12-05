import { describe, expect, it } from "vitest";
import { buildTraces, DEFAULT_CHART, POSITIONS, type Series } from "@/lib/chart-options";
import { fitModel } from "@/lib/regression";
const series: Series[] = [
  {
    name: "Dados",
    color: "--chart-2",
    xs: [1, 2, 3],
    ys: [2, 4, 6],
    fit: fitModel("linear", [1, 2, 3], [2, 4, 6]),
  },
];
describe("opções do gráfico", () => {
  it("inicia com pontos, sem barras ou linhas, e resultado visível", () => {
    expect(DEFAULT_CHART.points).toBe(true);
    expect(DEFAULT_CHART.bars).toBe(false);
    expect(DEFAULT_CHART.lines).toBe(false);
    expect(DEFAULT_CHART.showFit).toBe(true);
    expect(fitModel("none", [1, 2], [2, 4])).toBeNull();
  });
  it("sobrepõe barras, pontos e ajuste", () => {
    const traces = buildTraces(series, { ...DEFAULT_CHART, bars: true }, false);
    expect(traces.map((t) => t.type)).toEqual(["bar", "scatter", "scatter"]);
    expect(traces[1]).toMatchObject({ mode: "markers" });
    expect(traces[2]).toMatchObject({ mode: "lines" });
  });
  it("permite ligar pontos sem mostrar marcadores", () => {
    const traces = buildTraces(
      series,
      { ...DEFAULT_CHART, points: false, lines: true, lineWidth: 5 },
      false,
    );
    expect(traces[0]).toMatchObject({ mode: "lines", line: { width: 5 } });
  });
  it("barras aceitam mínimo de 10% e padrão de 80%", () => {
    expect(DEFAULT_CHART.barWidth).toBe(80);
    const traces = buildTraces(series, { ...DEFAULT_CHART, bars: true, barWidth: 10 }, false);
    expect(traces[0]).toMatchObject({ type: "bar", width: 0.1 });
  });
  it("possui seis posições incluindo superior e inferior central", () => {
    expect(Object.keys(POSITIONS)).toHaveLength(6);
    expect(POSITIONS["top-center"]).toMatchObject({ x: 0.5, y: 0.98 });
    expect(POSITIONS["bottom-center"]).toMatchObject({ x: 0.5, y: 0.02 });
  });
});

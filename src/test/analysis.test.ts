import { describe, expect, it } from "vitest";
import { buildTable, detectOptions, parseNumber } from "@/lib/table-parse";
import { fitModel } from "@/lib/regression";

describe("leitura de dados", () => {
  it("lê CSV com ponto e vírgula e vírgula decimal sem configuração", () => {
    const txt = "a;b;c\n1;0,5;x\n2;1,5;y\n3;2,25;x\n";
    const o = detectOptions(txt);
    expect(o).toEqual({ delimiter: ";", decimal: ",", header: true, headerLines: 1 });
    const t = buildTable(txt, o);
    expect(t.columns[1]?.values).toEqual([0.5, 1.5, 2.25]);
    expect(t.columns[2]?.type).toBe("categorical");
  });
  it("funciona sem cabeçalho", () => {
    const txt = "1,2\n2,4\n3,6\n";
    const o = detectOptions(txt);
    expect(o.header).toBe(false);
    const t = buildTable(txt, o);
    expect(t.columns.map((c) => c.name)).toEqual(["Column 1", "Column 2"]);
    expect(t.rowCount).toBe(3);
  });
  it("detecta cinco linhas de cabeçalho e usa a última para os nomes", () => {
    const txt = "Relatório\nExperimento\nObservações\nUnidades\na;b\n1;2\n2;4\n3;6";
    const o = detectOptions(txt);
    expect(o.delimiter).toBe(";");
    expect(o.headerLines).toBe(5);
    const t = buildTable(txt, o);
    expect(t.columns.map((c) => c.name)).toEqual(["a", "b"]);
    expect(t.rowCount).toBe(3);
  });
  it("permite corrigir manualmente a quantidade de linhas de cabeçalho", () => {
    const txt = "nota\na;b\n1;2\n2;4";
    const t = buildTable(txt, { delimiter: ";", decimal: ".", header: true, headerLines: 2 });
    expect(t.columns[0]?.values).toEqual([1, 2]);
    expect(t.headerRow).toEqual(["a", "b"]);
  });
  it("desmarcar cabeçalho inclui a primeira linha como dado", () => {
    const txt = "a;b\n1;2\n2;4\n3;6\n4;8";
    const options = { ...detectOptions(txt), header: false, headerLines: 0 };
    const t = buildTable(txt, options);
    expect(t.headerRow).toBeNull();
    expect(t.dataRows[0]).toEqual(["a", "b"]);
    expect(t.rowCount).toBe(5);
  });
  it("trata separador de milhar e faltantes", () => {
    expect(parseNumber("1.234,5", ",")).toBe(1234.5);
    expect(parseNumber("1,234.5", ".")).toBe(1234.5);
    expect(parseNumber("1,5", ",")).toBe(parseNumber("1.5", "."));
    expect(parseNumber("NA", ".")).toBeNull();
  });
  it("ignora coluna de numeração de linhas", () => {
    const t = buildTable(",x,y\n1,1,2\n2,2,3\n", detectOptions(",x,y\n1,1,2\n2,2,3\n"));
    expect(t.columns[0]?.ignored).toBe(true);
  });
});

describe("regressão", () => {
  const xs = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  it("linear exato", () => {
    const r = fitModel(
      "linear",
      xs,
      xs.map((x) => 2 * x + 1),
    );
    expect(r?.ok && r.params[1]).toBeCloseTo(2);
    expect(r?.ok && r.r2).toBeCloseTo(1);
  });
  it("exponencial recupera parâmetros", () => {
    const r = fitModel(
      "exp",
      xs,
      xs.map((x) => 3 * Math.exp(-0.4 * x)),
    );
    expect(r?.ok).toBe(true);
    if (r?.ok) {
      expect(r.params[0]).toBeCloseTo(3, 3);
      expect(r.params[1]).toBeCloseTo(-0.4, 3);
    }
  });
  it("logística recupera ponto médio", () => {
    const r = fitModel(
      "logistic",
      xs,
      xs.map((x) => 1 + 9 / (1 + Math.exp(-1.5 * (x - 4)))),
    );
    expect(r?.ok).toBe(true);
    if (r?.ok) expect(r.params[2]).toBeCloseTo(4, 2);
  });
  it("polinomial grau 3", () => {
    const r = fitModel(
      "poly",
      xs,
      xs.map((x) => x ** 3 - 2 * x),
      3,
    );
    expect(r?.ok && r.params[3]).toBeCloseTo(1, 5);
  });
});

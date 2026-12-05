import { describe, expect, it } from "vitest";
import { buildTable, detectOptions, parseNumber } from "@/lib/table-parse";
import { fitModel } from "@/lib/regression";

describe("reading data", () => {
  it("reads a semicolon-delimited CSV with decimal commas without configuration", () => {
    const txt = "a;b;c\n1;0,5;x\n2;1,5;y\n3;2,25;x\n";
    const o = detectOptions(txt);
    expect(o).toEqual({ delimiter: ";", decimal: ",", header: true, headerLines: 1 });
    const t = buildTable(txt, o);
    expect(t.columns[1]?.values).toEqual([0.5, 1.5, 2.25]);
    expect(t.columns[2]?.type).toBe("categorical");
  });
  it("works without a header", () => {
    const txt = "1,2\n2,4\n3,6\n";
    const o = detectOptions(txt);
    expect(o.header).toBe(false);
    const t = buildTable(txt, o);
    expect(t.columns.map((c) => c.name)).toEqual(["Column 1", "Column 2"]);
    expect(t.rowCount).toBe(3);
  });
  it("detects five header rows and uses the last one for the names", () => {
    const txt = "Relatório\nExperimento\nObservações\nUnidades\na;b\n1;2\n2;4\n3;6";
    const o = detectOptions(txt);
    expect(o.delimiter).toBe(";");
    expect(o.headerLines).toBe(5);
    const t = buildTable(txt, o);
    expect(t.columns.map((c) => c.name)).toEqual(["a", "b"]);
    expect(t.rowCount).toBe(3);
  });
  it("lets the user correct the number of header rows manually", () => {
    const txt = "nota\na;b\n1;2\n2;4";
    const t = buildTable(txt, { delimiter: ";", decimal: ".", header: true, headerLines: 2 });
    expect(t.columns[0]?.values).toEqual([1, 2]);
    expect(t.headerRow).toEqual(["a", "b"]);
  });
  it("turning the header off includes the first row as data", () => {
    const txt = "a;b\n1;2\n2;4\n3;6\n4;8";
    const options = { ...detectOptions(txt), header: false, headerLines: 0 };
    const t = buildTable(txt, options);
    expect(t.headerRow).toBeNull();
    expect(t.dataRows[0]).toEqual(["a", "b"]);
    expect(t.rowCount).toBe(5);
  });
  it("handles thousands separators and missing values", () => {
    expect(parseNumber("1.234,5", ",")).toBe(1234.5);
    expect(parseNumber("1,234.5", ".")).toBe(1234.5);
    expect(parseNumber("1,5", ",")).toBe(parseNumber("1.5", "."));
    expect(parseNumber("NA", ".")).toBeNull();
  });
  it("ignores a row-number column", () => {
    const t = buildTable(",x,y\n1,1,2\n2,2,3\n", detectOptions(",x,y\n1,1,2\n2,2,3\n"));
    expect(t.columns[0]?.ignored).toBe(true);
  });
});

describe("regression", () => {
  const xs = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  it("exact linear fit", () => {
    const r = fitModel(
      "linear",
      xs,
      xs.map((x) => 2 * x + 1),
    );
    expect(r?.ok && r.params[1]).toBeCloseTo(2);
    expect(r?.ok && r.r2).toBeCloseTo(1);
  });
  it("exponential recovers the parameters", () => {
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
  it("logistic recovers the midpoint", () => {
    const r = fitModel(
      "logistic",
      xs,
      xs.map((x) => 1 + 9 / (1 + Math.exp(-1.5 * (x - 4)))),
    );
    expect(r?.ok).toBe(true);
    if (r?.ok) expect(r.params[2]).toBeCloseTo(4, 2);
  });
  it("degree 3 polynomial", () => {
    const r = fitModel(
      "poly",
      xs,
      xs.map((x) => x ** 3 - 2 * x),
      3,
    );
    expect(r?.ok && r.params[3]).toBeCloseTo(1, 5);
  });
});

import { describe, expect, it } from "vitest";
import { buildTable, detectOptions } from "@/lib/table-parse";
import { buildPlotData } from "@/lib/plot-data";

const txt = "g;t;a;b\nx;1;10;5\nx;2;20;6\ny;3;30;NA\ny;4;40;8\n";
const table = buildTable(txt, detectOptions(txt));

describe("plot data", () => {
  it("splits one Y column by a group column", () => {
    const d = buildPlotData(table, 1, 2, 0, false, false);
    expect(d.groups.map((g) => g.name)).toEqual(["x", "y"]);
  });
  it("makes one series per Y column, named after the column", () => {
    const d = buildPlotData(table, 1, 2, null, false, false, [3]);
    expect(d.groups.map((g) => g.name)).toEqual(["a", "b"]);
    expect(d.groups[0]?.ys).toEqual([10, 20, 30, 40]);
    expect(d.groups[1]?.ys).toEqual([5, 6, 8]);
    expect(d.missing).toBe(1);
  });
  it("combines Split by with extra Y columns: one series per column and group", () => {
    const d = buildPlotData(table, 1, 2, 0, false, false, [3]);
    expect(d.groups.map((g) => g.name)).toEqual(["a · x", "a · y", "b · x", "b · y"]);
  });
});

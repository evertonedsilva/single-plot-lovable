import { describe, expect, it } from "vitest";
import { buildTable, detectOptions } from "@/lib/table-parse";
import { buildPlotData, findRepeatedSeries, setExtraXAt } from "@/lib/plot-data";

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
  it("lets an extra Y column use its own X column, or the main X when none is given", () => {
    const own = buildPlotData(table, 1, 2, null, false, false, [3], [2]);
    expect(own.groups[0]?.xs).toEqual([1, 2, 3, 4]);
    expect(own.groups[1]?.xs).toEqual([10, 20, 40]);
    const same = buildPlotData(table, 1, 2, null, false, false, [3], [null]);
    expect(same.groups[1]?.xs).toEqual([1, 2, 4]);
  });
  it("mixes extra Y columns that use their own X with ones that use the main X", () => {
    const four = "t;a;b;c\n1;10;5;7\n2;20;6;8\n3;30;7;9\n";
    const tbl = buildTable(four, detectOptions(four));
    const first = buildPlotData(tbl, 0, 1, null, false, false, [2, 3], [null, 1]);
    expect(first.groups.map((g) => g.name)).toEqual(["a", "b", "c"]);
    expect(first.groups[1]?.xs).toEqual([1, 2, 3]);
    expect(first.groups[2]?.xs).toEqual([10, 20, 30]);
    const second = buildPlotData(tbl, 0, 1, null, false, false, [2, 3], [1, null]);
    expect(second.groups[1]?.xs).toEqual([10, 20, 30]);
    expect(second.groups[2]?.xs).toEqual([1, 2, 3]);
  });
  it("combines Split by with extra Y columns: one series per column and group", () => {
    const d = buildPlotData(table, 1, 2, 0, false, false, [3]);
    expect(d.groups.map((g) => g.name)).toEqual(["a · x", "a · y", "b · x", "b · y"]);
  });
});

// findRepeatedSeries drives the warning "Y1 and Y2 use the same X and Y".
// Arguments: (X1, Y1, [Y2, Y3...], [X2, X3...]); columns are positions (0 = first column).
describe("findRepeatedSeries (warning for series with the same X and Y)", () => {
  it("finds Y2 repeating Y1 when X1=0, Y1=1, X2=0, Y2=1", () => {
    expect(findRepeatedSeries(0, 1, [1], [0])).toEqual([[1, 2]]);
  });
  it("counts X2 left on 'Same as X1' as X1", () => {
    expect(findRepeatedSeries(0, 1, [1], [null])).toEqual([[1, 2]]);
  });
  it("finds nothing when the Y differs or the X differs", () => {
    expect(findRepeatedSeries(0, 1, [2], [null])).toEqual([]);
    expect(findRepeatedSeries(0, 1, [1], [2])).toEqual([]);
  });
  it("pairs every repeated series with the first one", () => {
    expect(findRepeatedSeries(0, 1, [1, 1])).toEqual([
      [1, 2],
      [1, 3],
    ]);
  });
});

// Regression test: removing a Y used to move the own X of another series onto the wrong one.
describe("extra X boxes after removing a Y", () => {
  it("keeps each extra Y with its own X when an earlier Y is removed", () => {
    // Column positions: 0=t, 1=a, 2=b, 3=c, 4=d, 5=e. X1=t, Y1=a, Y2=b, Y3=c, Y4=d.
    const six = "t;a;b;c;d;e\n1;10;5;7;2;100\n2;20;6;8;3;200\n";
    const tbl = buildTable(six, detectOptions(six));
    // Same steps as the screen: only the X of Y4 is picked (column e = 5). The list of extra Xs
    // is by position (X2, X3, X4); the two earlier positions become null ("Same as X1").
    const picked = setExtraXAt([], 2, 5); // [null, null, 5]
    // Y2 is removed: its position (0) leaves the list, giving [null, 5].
    const afterRemoving = picked.filter((_, j) => j !== 0);
    // The remaining extra Ys are c (3) and d (4).
    const d = buildPlotData(tbl, 0, 1, null, false, false, [3, 4], afterRemoving);
    expect(d.groups.map((g) => g.name)).toEqual(["a", "c", "d"]);
    expect(d.groups[1]?.xs).toEqual([1, 2]); // c still uses X1 (t)
    expect(d.groups[2]?.xs).toEqual([100, 200]); // d still uses its own X (e)
  });
});

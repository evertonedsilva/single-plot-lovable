import { isMissing, type ParsedTable } from "./table-parse";

export interface GroupData {
  name: string;
  xs: number[];
  ys: number[];
}

export interface PlotData {
  groups: GroupData[];
  missing: number;
  logDropped: number;
}

/**
 * Name for a series of Y number `k`. If another Y already uses the name (same Y column with
 * another X), it gets a suffix: "a", "a (2)", ... so the two series are not merged.
 */
function uniqueName(
  base: string,
  k: number,
  owners: Map<string, number>,
  resolved: Map<string, string>,
): string {
  const id = `${k}|${base}`;
  const known = resolved.get(id);
  if (known !== undefined) return known;
  let name = base;
  for (let n = 2; owners.has(name) && owners.get(name) !== k; n++) name = `${base} (${n})`;
  owners.set(name, k);
  resolved.set(id, name);
  return name;
}

/**
 * Builds the series to plot.
 * - One Y column, no split: a single series.
 * - One Y column + `groupIdx`: one series per value of the group column.
 * - Extra Y columns (`extraYIdx`): one series per Y column, named after the column.
 * - Extra Y columns + `groupIdx`: one series per Y column and group, named "column · group".
 * - `extraXIdx[k]` is the X column of the extra Y number k; null (or missing) means the main X.
 */
export function buildPlotData(
  t: ParsedTable,
  xIdx: number,
  yIdx: number,
  groupIdx: number | null,
  logX: boolean,
  logY: boolean,
  extraYIdx: number[] = [],
  extraXIdx: (number | null)[] = [],
): PlotData {
  const xc = t.columns[xIdx];
  const multi = extraYIdx.length > 0;
  const yIdxs = multi ? [yIdx, ...extraYIdx] : [yIdx];
  const gc = groupIdx === null ? undefined : t.columns[groupIdx];
  const map = new Map<string, GroupData>();
  const owners = new Map<string, number>(); // series name -> Y number that owns it
  const resolved = new Map<string, string>(); // `${k}|${base name}` -> final series name
  let missing = 0;
  let logDropped = 0;
  if (!xc) return { groups: [], missing, logDropped };
  for (const [k, yi] of yIdxs.entries()) {
    const yc = t.columns[yi];
    if (!yc) continue;
    const seriesX = (k > 0 ? t.columns[extraXIdx[k - 1] ?? xIdx] : xc) ?? xc;
    for (let i = 0; i < t.rowCount; i++) {
      const x = seriesX.values[i];
      const y = yc.values[i];
      if (x === null || x === undefined || y === null || y === undefined) {
        missing++;
        continue;
      }
      if ((logX && x <= 0) || (logY && y <= 0)) {
        logDropped++;
        continue;
      }
      const raw = gc?.raw[i];
      const group = gc ? (isMissing(raw) ? "(no value)" : (raw ?? "").trim()) : null;
      const base = multi ? (group === null ? yc.name : `${yc.name} · ${group}`) : (group ?? "Data");
      const key = uniqueName(base, k, owners, resolved);
      let g = map.get(key);
      if (!g) map.set(key, (g = { name: key, xs: [], ys: [] }));
      g.xs.push(x);
      g.ys.push(y);
    }
  }
  return { groups: [...map.values()], missing, logDropped };
}

/**
 * Returns a copy of the list of extra X columns with position `k` set to `value`.
 * Position 0 is the X of Y2, position 1 the X of Y3, and so on. Earlier empty positions become
 * null ("Same as X1"), so the list never has empty slots that would shift when a Y is removed.
 */
export function setExtraXAt(
  xs: (number | null)[],
  k: number,
  value: number | null,
): (number | null)[] {
  const next = Array.from({ length: Math.max(xs.length, k + 1) }, (_, j) => xs[j] ?? null);
  next[k] = value;
  return next;
}

/**
 * Finds series that repeat an earlier one: same X column and same Y column.
 * Columns are given by their position in the table (0 is the first column).
 * Series are numbered from 1 (Y1, Y2...); each pair is [earlier, later].
 * `extraXIdx[k]` is the X column of the extra Y number k; null (or missing) means the main X.
 */
export function findRepeatedSeries(
  xIdx: number,
  yIdx: number,
  extraYIdx: number[],
  extraXIdx: (number | null)[] = [],
): [number, number][] {
  const columns: [number, number][] = [
    [xIdx, yIdx],
    ...extraYIdx.map((y, k): [number, number] => [extraXIdx[k] ?? xIdx, y]),
  ];
  const repeated: [number, number][] = [];
  columns.forEach(([x, y], later) => {
    const earlier = columns.findIndex(([ex, ey]) => ex === x && ey === y);
    if (earlier < later) repeated.push([earlier + 1, later + 1]);
  });
  return repeated;
}

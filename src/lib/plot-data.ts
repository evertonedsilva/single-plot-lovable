import { isMissing, type ParsedTable } from "./table-parse";

export const PALETTE = ["#1f6f78", "#d1603d", "#6a4c93", "#e0a526", "#3a7d44", "#b8336a", "#2e5c8a", "#8c6d46", "#5aa9a3", "#7a7a7a"];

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

export function buildPlotData(
  t: ParsedTable,
  xIdx: number,
  yIdx: number,
  groupIdx: number | null,
  logX: boolean,
  logY: boolean,
): PlotData {
  const xc = t.columns[xIdx];
  const yc = t.columns[yIdx];
  const gc = groupIdx === null ? undefined : t.columns[groupIdx];
  const map = new Map<string, GroupData>();
  let missing = 0;
  let logDropped = 0;
  if (!xc || !yc) return { groups: [], missing, logDropped };
  for (let i = 0; i < t.rowCount; i++) {
    const x = xc.values[i];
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
    const key = gc ? (isMissing(raw) ? "(sem valor)" : (raw ?? "").trim()) : "Dados";
    let g = map.get(key);
    if (!g) map.set(key, (g = { name: key, xs: [], ys: [] }));
    g.xs.push(x);
    g.ys.push(y);
  }
  return { groups: [...map.values()], missing, logDropped };
}

import Papa from "papaparse";

export type Delimiter = "," | ";" | "\t" | " ";
export type DecimalSep = "." | ",";
export type ColumnType = "numeric" | "categorical" | "empty";

export interface ParseOptions {
  delimiter: Delimiter;
  decimal: DecimalSep;
  header: boolean;
  headerLines?: number;
}

export interface Column {
  index: number;
  name: string;
  type: ColumnType;
  raw: string[];
  values: (number | null)[];
  distinct: number;
  ignored: boolean;
  ignoreReason: string | null;
}

export interface ParsedTable {
  options: ParseOptions;
  columns: Column[];
  rowCount: number;
  headerRow: string[] | null;
  dataRows: string[][];
  error: string | null;
}

const MISSING = new Set(["", "na", "n/a", "nan", "-", "null", "none", "#n/a", "#n/d", "?"]);

export function isMissing(s: string | undefined): boolean {
  return s === undefined || MISSING.has(s.trim().toLowerCase());
}

const NUM_RE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/** Parses a cell as a number using the given decimal separator; returns null when it isn't one. */
export function parseNumber(input: string | undefined, decimal: DecimalSep): number | null {
  if (input === undefined || isMissing(input)) return null;
  let s = input.trim().replace(/[\s\u00a0\u202f]/g, "");
  if (decimal === ",") {
    if (/^[+-]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "");
    s = s.replace(",", ".");
  } else if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    s = s.replace(/,/g, "");
  }
  if (!NUM_RE.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

export function splitRows(text: string, delimiter: Delimiter): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  if (delimiter === " ") {
    return clean
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => l.split(/[ ]+|\t+/));
  }
  const res = Papa.parse<string[]>(clean, { delimiter, skipEmptyLines: "greedy" });
  return res.data.map((r) => r.map((c) => (c ?? "").trim()));
}

function consistency(rows: string[][]): { mode: number; frac: number } {
  const counts = new Map<number, number>();
  for (const r of rows) counts.set(r.length, (counts.get(r.length) ?? 0) + 1);
  let mode = 0;
  let best = 0;
  for (const [k, v] of counts) if (v > best || (v === best && k > mode)) [mode, best] = [k, v];
  return { mode, frac: rows.length ? best / rows.length : 0 };
}

export function detectDelimiter(text: string): Delimiter {
  const sample = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .slice(0, 60)
    .join("\n");
  const order: Delimiter[] = ["\t", ";", ",", " "];
  for (const d of order) {
    const rows = splitRows(sample, d);
    const { mode, frac } = consistency(rows.filter((r) => r.length > 1));
    if (mode < 2 || frac < 0.8) continue;
    if (d === ",") {
      // "1,5 2,3" is space-separated with decimal commas, not comma-separated.
      const cells = rows.flat();
      const spaced = cells.filter((c) => /\d\s+[\d-]/.test(c)).length;
      if (cells.length && spaced / cells.length > 0.3) continue;
    }
    return d;
  }
  return ",";
}

export function detectDecimal(rows: string[][], delimiter: Delimiter): DecimalSep {
  if (delimiter === ",") return ".";
  let comma = 0;
  let dot = 0;
  for (const r of rows.slice(0, 300)) {
    for (const c of r) {
      if (/^[+-]?(\d{1,3}(\.\d{3})+)?\d*,\d+([eE][+-]?\d+)?$/.test(c)) comma++;
      else if (/^[+-]?\d*\.\d+([eE][+-]?\d+)?$/.test(c)) dot++;
    }
  }
  return comma > dot ? "," : ".";
}

export function detectHeader(rows: string[][], decimal: DecimalSep): boolean {
  const first = rows[0];
  if (!first || rows.length < 2) return false;
  const rest = rows.slice(1, 300);
  let allText = true;
  for (let j = 0; j < first.length; j++) {
    const cell = first[j] ?? "";
    const cellNum = parseNumber(cell, decimal) !== null;
    if (cellNum) allText = false;
    if (cellNum || isMissing(cell)) continue;
    let num = 0;
    let tot = 0;
    for (const r of rest) {
      const c = r[j];
      if (isMissing(c)) continue;
      tot++;
      if (parseNumber(c, decimal) !== null) num++;
    }
    if (tot > 0 && num / tot >= 0.8) return true;
  }
  return allText && first.some((c) => !isMissing(c));
}

/** Heuristic: locate the first stable numeric block, without assuming column names. */
export function detectHeaderLines(rows: string[][], decimal: DecimalSep): number {
  const { mode } = consistency(rows);
  const sample = rows.slice(0, 300);
  const numericColumns = Array.from({ length: mode }, (_, j) => j).filter((j) => {
    const cells = sample
      .filter((r) => r.length === mode && r.some((c) => parseNumber(c, decimal) !== null))
      .slice(-30)
      .map((r) => r[j])
      .filter((c) => !isMissing(c));
    return (
      cells.length > 0 &&
      cells.filter((c) => parseNumber(c, decimal) !== null).length / cells.length >= 0.8
    );
  });
  if (!numericColumns.length) return detectHeader(rows, decimal) ? 1 : 0;
  const looksLikeData = (r: string[]) =>
    r.length === mode &&
    numericColumns.some((j) => parseNumber(r[j], decimal) !== null) &&
    numericColumns.every((j) => isMissing(r[j]) || parseNumber(r[j], decimal) !== null);
  const start = sample.findIndex(
    (r, i) => looksLikeData(r) && sample.slice(i, i + 3).every(looksLikeData),
  );
  return start < 0 ? (detectHeader(rows, decimal) ? 1 : 0) : start;
}

export function detectOptions(text: string): ParseOptions {
  const delimiter = detectDelimiter(text);
  const rows = splitRows(text, delimiter);
  const decimal = detectDecimal(rows, delimiter);
  const headerLines = detectHeaderLines(rows, decimal);
  return { delimiter, decimal, header: headerLines > 0, headerLines };
}

const INDEX_NAME = /^(rownames|row\.names|row_names|unnamed:?\s*\d*|\.\.\.\d+)$/i;

export function buildTable(text: string, options: ParseOptions): ParsedTable {
  const empty: ParsedTable = {
    options,
    columns: [],
    rowCount: 0,
    headerRow: null,
    dataRows: [],
    error: null,
  };
  if (!text.trim()) return { ...empty, error: "The file or text is empty." };
  const rows = splitRows(text, options.delimiter);
  if (rows.length === 0) return { ...empty, error: "No data rows found." };
  const width = Math.max(...rows.map((r) => r.length));
  const padded = rows.map((r) => Array.from({ length: width }, (_, j) => r[j] ?? ""));
  const count = Math.min(
    rows.length,
    Math.max(0, Math.floor(options.headerLines ?? (options.header ? 1 : 0))),
  );
  const headerRow = count > 0 ? (padded[count - 1] ?? null) : null;
  const dataRows = padded.slice(count);
  if (dataRows.length === 0)
    return { ...empty, headerRow, error: "Only the header was found, with no data rows." };

  const used = new Map<string, number>();
  const columns: Column[] = [];
  for (let j = 0; j < width; j++) {
    const headerName = headerRow ? (headerRow[j] ?? "").trim() : "";
    let name = headerName || `Column ${j + 1}`;
    const seen = used.get(name) ?? 0;
    used.set(name, seen + 1);
    if (seen > 0) name = `${name} (${seen + 1})`;
    const raw = dataRows.map((r) => r[j] ?? "");
    const values = raw.map((c) => parseNumber(c, options.decimal));
    const present = raw.filter((c) => !isMissing(c));
    const numCount = values.filter((v) => v !== null).length;
    const type: ColumnType =
      present.length === 0 ? "empty" : numCount / present.length >= 0.8 ? "numeric" : "categorical";
    const distinct = new Set(present).size;
    let ignoreReason: string | null = null;
    if (type === "empty") ignoreReason = "coluna vazia";
    else if (headerRow && (headerName === "" || INDEX_NAME.test(headerName)))
      ignoreReason = "row numbers";
    columns.push({
      index: j,
      name,
      type,
      raw,
      values: type === "numeric" ? values : raw.map(() => null),
      distinct,
      ignored: ignoreReason !== null,
      ignoreReason,
    });
  }
  const result: ParsedTable = {
    options,
    columns,
    rowCount: dataRows.length,
    headerRow,
    dataRows,
    error: null,
  };
  if (!columns.some((c) => !c.ignored && c.type === "numeric"))
    result.error = "No numeric column found. Check the column delimiter and the decimal separator.";
  return result;
}

/** Columns suitable for "Agrupar por": categorical, or numeric with few distinct values. */
export function groupCandidates(t: ParsedTable): Column[] {
  return t.columns.filter(
    (c) =>
      !c.ignored &&
      ((c.type === "categorical" && c.distinct <= 50) ||
        (c.type === "numeric" && c.distinct <= 12 && c.distinct < t.rowCount)),
  );
}

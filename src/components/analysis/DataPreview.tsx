import { ChevronDown, Eye, Table } from "lucide-react";
import type { ParsedTable } from "@/lib/table-parse";

/** The table that was read (first 50 rows), collapsed by default. */
export function DataPreview({ table }: { table: ParsedTable }) {
  return (
    <details className="group min-w-0 rounded-lg border border-border bg-card">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-3">
        <span className="flex items-center gap-1">
          <Eye className="h-6 w-6 text-foreground" aria-hidden />
          <Table className="h-6 w-6 text-foreground" aria-hidden />
        </span>
        <span className="text-sm font-medium">Data</span>
        <span className="text-xs text-muted-foreground">
          ({table.rowCount} rows · {table.columns.length} columns)
        </span>
        <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="overflow-x-auto border-t border-border">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {table.columns.map((c) => (
                <th
                  key={c.index}
                  className={`whitespace-nowrap border-b border-border px-3 py-2 text-left font-medium ${c.ignored ? "opacity-50" : ""}`}
                >
                  <div>{c.name}</div>
                  <div className="mt-0.5 font-mono text-[10px] font-normal text-muted-foreground">
                    {c.ignored
                      ? `ignored · ${c.ignoreReason}`
                      : c.type === "numeric"
                        ? "numeric"
                        : c.type === "categorical"
                          ? `categorical · ${c.distinct}`
                          : "empty"}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono text-xs">
            {table.dataRows.slice(0, 50).map((r, i) => (
              <tr key={i} className="border-b border-border last:border-b-0 even:bg-muted/40">
                {table.columns.map((c) => (
                  <td
                    key={c.index}
                    className={`whitespace-nowrap px-3 py-1.5 ${c.type === "numeric" ? "text-right" : ""} ${c.ignored ? "opacity-50" : ""}`}
                  >
                    {r[c.index]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

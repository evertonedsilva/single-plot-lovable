import { AlertTriangle } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Check, ErrorBox, InlineField } from "@/components/analysis/form-controls";
import type { Series } from "@/components/analysis/PlotView";
import type { ElementColors, FitPosition } from "@/lib/chart-options";
import type { ModelKind } from "@/lib/regression";
import { formatR2, localizeDecimal, type Decimal } from "@/lib/number-format";

const POSITION_OPTIONS: { v: FitPosition; label: string }[] = [
  { v: "top-right", label: "Top right" },
  { v: "top-center", label: "Top center" },
  { v: "top-left", label: "Top left" },
  { v: "bottom-right", label: "Bottom right" },
  { v: "bottom-center", label: "Bottom center" },
  { v: "bottom-left", label: "Bottom left" },
];

interface Props {
  series: Series[];
  model: ModelKind;
  modelLabel: string | undefined;
  degree: number;
  elementColors: ElementColors;
  decimal: Decimal;
  showFit: boolean;
  setShowFit: (v: boolean) => void;
  position: FitPosition;
  setPosition: (v: FitPosition) => void;
}

/** Equation, R� and number of points for each series, plus where to show them on the plot. */
export function FitResult({
  series,
  model,
  modelLabel,
  degree,
  elementColors,
  decimal,
  showFit,
  setShowFit,
  position,
  setPosition,
}: Props) {
  const failed = series.filter((s) => s.fit && !s.fit.ok);
  return (
    <section className="min-w-0 rounded-lg border border-border bg-card">
      <h2 className="border-b border-border px-5 py-3 text-sm font-semibold">
        Fit result — {modelLabel}
        {model === "poly" ? ` (degree ${degree})` : ""}
      </h2>
      {failed.length > 0 && (
        <div className="px-5 pt-3">
          <ErrorBox>
            Could not fit{" "}
            {failed.length === series.length ? "the curve" : `${failed.length} group(s)`}. No curve
            is shown for these cases.
          </ErrorBox>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              {series.length > 1 && <th className="px-5 py-2 font-medium">Series</th>}
              <th className="px-5 py-2 font-medium">Equation</th>
              <th className="px-5 py-2 font-medium">R²</th>
              <th className="px-5 py-2 font-medium">n</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.name} className="border-t border-border align-top">
                {series.length > 1 && (
                  <td className="whitespace-nowrap px-5 py-2">
                    <span
                      className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: elementColors.dots ?? `var(${s.color})` }}
                    />
                    {s.name}
                  </td>
                )}
                {s.fit?.ok ? (
                  <>
                    <td className="px-5 py-2 font-mono text-xs">
                      {localizeDecimal(s.fit.equation, decimal)}
                      {s.fit.note && (
                        <div className="mt-1 font-sans text-muted-foreground">{s.fit.note}</div>
                      )}
                    </td>
                    <td className="px-5 py-2 font-mono text-xs">{formatR2(s.fit.r2, decimal)}</td>
                  </>
                ) : (
                  <td colSpan={2} className="px-5 py-2 text-xs text-destructive">
                    <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />
                    {s.fit?.reason}
                  </td>
                )}
                <td className="px-5 py-2 font-mono text-xs">{s.fit?.n ?? s.xs.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border px-5 py-3">
        <Check id="showfit" label="Show on plot" checked={showFit} onChange={setShowFit} />
        {showFit && (
          <InlineField label="Position">
            <Select value={position} onValueChange={(v) => setPosition(v as FitPosition)}>
              <SelectTrigger className="h-8 w-44 bg-card" aria-label="Position">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {POSITION_OPTIONS.map((p) => (
                  <SelectItem key={p.v} value={p.v}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </InlineField>
        )}
      </div>
    </section>
  );
}

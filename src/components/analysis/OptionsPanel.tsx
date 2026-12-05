import { ChevronDown, Layers, Ruler, SlidersHorizontal, Tag } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AbcIcon, ReadIcon } from "@/components/analysis/custom-icons";
import {
  Check,
  ColorPicker,
  Drawer,
  InlineField,
  LabeledSelect,
  NONE,
  OPTION_GRID,
  SizeInput,
} from "@/components/analysis/form-controls";
import { DOT_SIZES, FONTS, LINE_SIZES } from "@/lib/chart-options";
import type { Decimal } from "@/lib/number-format";
import type { Column, DecimalSep, Delimiter, ParseOptions } from "@/lib/table-parse";
import type { ChartSettings } from "@/hooks/use-chart-settings";

const DELIMS: { v: Delimiter; label: string }[] = [
  { v: ",", label: "Comma ( , )" },
  { v: ";", label: "Semicolon ( ; )" },
  { v: "\t", label: "Tab" },
  { v: " ", label: "Space" },
];
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const FONT_OPTIONS = [
  { v: "arial", label: "Arial" },
  { v: "times", label: "Times New Roman" },
  { v: "georgia", label: "Georgia" },
  { v: "inter", label: "Inter" },
  { v: "mono", label: "IBM Plex Mono" },
];

interface Props {
  settings: ChartSettings;
  opts: ParseOptions;
  changeOpts: (patch: Partial<ParseOptions>) => void;
  headerCount: number;
  groupCols: Column[];
  groupIdx: number | null;
  setGroupIdx: (v: number | null) => void;
  xLabel: string;
  setXName: (v: string) => void;
  yLabel: string;
  setYName: (v: string) => void;
  /** Only the Read drawer, already open: for when the file could not be read. */
  readOnly?: boolean;
}

/** The collapsible Options box: how the file is read, labels, scales and style. */
export function OptionsPanel({
  settings,
  opts,
  changeOpts,
  headerCount,
  groupCols,
  groupIdx,
  setGroupIdx,
  xLabel,
  setXName,
  yLabel,
  setYName,
  readOnly,
}: Props) {
  const {
    title,
    setTitle,
    plotWidth,
    setPlotWidth,
    plotHeight,
    setPlotHeight,
    logX,
    setLogX,
    logY,
    setLogY,
    font,
    setFont,
    fontSize,
    setFontSize,
    decimal,
    setDecimal,
    dotSize,
    setDotSize,
    barWidth,
    setBarWidth,
    lineWidth,
    setLineWidth,
    curveWidth,
    setCurveWidth,
    elementColors,
    setElementColors,
  } = settings;
  return (
    <section aria-label="Options">
      <details open={readOnly} className="group/adv rounded-lg border border-border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
          <SlidersHorizontal className="h-5 w-5 text-foreground" aria-hidden /> Options
          <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-open/adv:rotate-180" />
        </summary>
        <div className="space-y-2 rounded-b-lg border-t border-border bg-muted px-4 py-3">
          <Drawer title="Read" icon={<ReadIcon className="text-foreground" />} open={readOnly}>
            <LabeledSelect
              label="Delimiter"
              value={opts.delimiter}
              options={DELIMS}
              onChange={(v) => changeOpts({ delimiter: v as Delimiter })}
            />
            <LabeledSelect
              label="Decimal"
              value={opts.decimal}
              options={[
                { v: ".", label: "Dot (1.5)" },
                { v: ",", label: "Comma (1,5)" },
              ]}
              onChange={(v) => changeOpts({ decimal: v as DecimalSep })}
            />
            <LabeledSelect
              label="Header rows"
              value={String(headerCount)}
              options={range(0, Math.max(10, headerCount)).map((n) => ({
                v: String(n),
                label: String(n),
              }))}
              onChange={(v) => {
                const n = Number(v);
                changeOpts({ header: n > 0, headerLines: n });
              }}
            />
          </Drawer>
          {!readOnly && (
            <>
              <Drawer title="Labels" icon={<Tag className="h-5 w-5 text-foreground" aria-hidden />}>
                <InlineField label="Plot title">
                  <Input
                    aria-label="Plot title"
                    className="w-44"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="No title"
                  />
                </InlineField>
                <InlineField label="X label">
                  <Input
                    aria-label="X label"
                    className="w-44"
                    value={xLabel}
                    onChange={(e) => setXName(e.target.value)}
                  />
                </InlineField>
                <InlineField label="Y label">
                  <Input
                    aria-label="Y label"
                    className="w-44"
                    value={yLabel}
                    onChange={(e) => setYName(e.target.value)}
                  />
                </InlineField>
              </Drawer>
              <Drawer
                title="Scales"
                icon={<Ruler className="h-5 w-5 text-foreground" aria-hidden />}
              >
                <SizeInput label="Width" axis="x" value={plotWidth} onChange={setPlotWidth} />
                <SizeInput label="Height" axis="y" value={plotHeight} onChange={setPlotHeight} />
                <InlineField
                  label={
                    <>
                      Split by
                      <Layers className="h-5 w-5 text-foreground" aria-hidden />
                    </>
                  }
                >
                  <Select
                    value={groupIdx === null ? NONE : String(groupIdx)}
                    onValueChange={(v) => setGroupIdx(v === NONE ? null : Number(v))}
                  >
                    <SelectTrigger className="bg-card" aria-label="Split by">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>No grouping</SelectItem>
                      {groupCols.map((c) => (
                        <SelectItem key={c.index} value={String(c.index)}>
                          {c.name} ({c.distinct} values)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </InlineField>
                <div className="flex items-center gap-x-6">
                  <Check id="logx" label="Log X" checked={logX} onChange={setLogX} />
                  <Check id="logy" label="Log Y" checked={logY} onChange={setLogY} />
                </div>
              </Drawer>
              <Drawer title="Style" icon={<AbcIcon />}>
                <LabeledSelect
                  label="Font"
                  value={font}
                  options={FONT_OPTIONS}
                  onChange={(v) => setFont(v as keyof typeof FONTS)}
                />
                <LabeledSelect
                  label="Font size"
                  value={String(fontSize)}
                  options={range(8, 20).map((n) => ({ v: String(n), label: String(n) }))}
                  onChange={(v) => setFontSize(Number(v))}
                />
                <LabeledSelect
                  label="Number format"
                  value={decimal}
                  options={[
                    { v: ".", label: "EN ( . )" },
                    { v: ",", label: "PT ( , )" },
                  ]}
                  onChange={(v) => setDecimal(v as Decimal)}
                />
                <div className="space-y-1.5 col-span-full">
                  <Label className="text-xs">Size:</Label>
                  <div className={`grid gap-2 ${OPTION_GRID}`}>
                    <LabeledSelect
                      label="Dots"
                      value={String(dotSize)}
                      options={DOT_SIZES.map((n) => ({ v: String(n), label: `${n} px` }))}
                      onChange={(v) => setDotSize(Number(v))}
                    />
                    <LabeledSelect
                      label="Bars"
                      value={String(barWidth)}
                      options={[10, 20, 40, 60, 80, 100].map((n) => ({
                        v: String(n),
                        label: `${n}%`,
                      }))}
                      onChange={(v) => setBarWidth(Number(v))}
                    />
                    <LabeledSelect
                      label="Link"
                      value={String(lineWidth)}
                      options={LINE_SIZES.map((n) => ({ v: String(n), label: `${n} px` }))}
                      onChange={(v) => setLineWidth(Number(v))}
                    />
                    <LabeledSelect
                      label="Curve"
                      value={String(curveWidth)}
                      options={LINE_SIZES.map((n) => ({ v: String(n), label: `${n} px` }))}
                      onChange={(v) => setCurveWidth(Number(v))}
                    />
                  </div>
                </div>
                <div className="space-y-1.5 col-span-full">
                  <Label className="text-xs">Color:</Label>
                  <div className={`grid gap-2 ${OPTION_GRID}`}>
                    {(
                      [
                        ["dots", "Dots"],
                        ["bars", "Bars"],
                        ["lines", "Link"],
                        ["curve", "Curve"],
                      ] as const
                    ).map(([key, label]) => (
                      <ColorPicker
                        key={key}
                        label={label}
                        value={elementColors[key]}
                        disabled={false}
                        onChange={(hex) =>
                          setElementColors((c) => {
                            const { [key]: _removed, ...rest } = c;
                            return hex ? { ...rest, [key]: hex } : rest;
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              </Drawer>
            </>
          )}
        </div>
      </details>
    </section>
  );
}

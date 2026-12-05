import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState, type DragEvent } from "react";
import {
  AlertTriangle,
  ChartColumn,
  ChartLine,
  ChartScatter,
  ChevronDown,
  Download,
  Layers,
  Ruler,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Waypoints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildTable,
  detectOptions,
  groupCandidates,
  type DecimalSep,
  type Delimiter,
  type ParseOptions,
} from "@/lib/table-parse";
import { fitModel, type ModelKind } from "@/lib/regression";
import { buildPlotData } from "@/lib/plot-data";
import {
  DEFAULT_CHART,
  DOT_SIZES,
  FONTS,
  LINE_SIZES,
  PALETTE,
  type ElementColors,
  type FitPosition,
} from "@/lib/chart-options";
import { type Decimal } from "@/lib/number-format";
import { PlotView, type PlotHandle, type Series } from "@/components/analysis/PlotView";
import { AbcIcon, ReadIcon } from "@/components/analysis/custom-icons";
import { DataLoader } from "@/components/analysis/DataLoader";
import { DataPreview } from "@/components/analysis/DataPreview";
import { FitResult } from "@/components/analysis/FitResult";
import {
  Check,
  ColorPicker,
  ColSelect,
  Drawer,
  ErrorBox,
  InlineField,
  LabeledSelect,
  NONE,
  OPTION_GRID,
  OptionalColSelect,
  SizeInput,
} from "@/components/analysis/form-controls";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Single Plot — plot tables and fit curves in your browser" },
      {
        name: "description",
        content:
          "Load a CSV, plot your data and fit regressions. Everything is processed in your browser.",
      },
      { property: "og:title", content: "Single Plot" },
      {
        property: "og:description",
        content: "Scatter plots and regressions from CSV files, with no data sent to any server.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const DELIMS: { v: Delimiter; label: string }[] = [
  { v: ",", label: "Comma ( , )" },
  { v: ";", label: "Semicolon ( ; )" },
  { v: "\t", label: "Tab" },
  { v: " ", label: "Space" },
];
const MODELS: { v: ModelKind; label: string }[] = [
  { v: "none", label: "None" },
  { v: "linear", label: "Linear" },
  { v: "poly", label: "Polynomial" },
  { v: "exp", label: "Exponential" },
  { v: "power", label: "Power" },
  { v: "logistic", label: "Logistic" },
];
const MAX_EXTRA_Y = 4; // Y2..Y5

function Index() {
  const [text, setText] = useState("");
  const [source, setSource] = useState<string | null>(null);
  const [opts, setOpts] = useState<ParseOptions | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [xIdx, setXIdx] = useState<number | null>(null);
  const [yIdx, setYIdx] = useState<number | null>(null);
  const [extraYs, setExtraYs] = useState<number[]>([]); // Y2, Y3, ...
  const [allY, setAllY] = useState(false); // Y = every numeric column except X
  const [groupIdx, setGroupIdx] = useState<number | null>(null);
  const [bars, setBars] = useState<boolean>(DEFAULT_CHART.bars);
  const [points, setPoints] = useState<boolean>(DEFAULT_CHART.points);
  const [lines, setLines] = useState<boolean>(DEFAULT_CHART.lines);
  const [logX, setLogX] = useState(false);
  const [logY, setLogY] = useState(false);
  const [model, setModel] = useState<ModelKind>("none");
  const [degree, setDegree] = useState(2);
  const [title, setTitle] = useState("");
  const [xName, setXName] = useState<string | null>(null);
  const [yName, setYName] = useState<string | null>(null);
  const [font, setFont] = useState<keyof typeof FONTS>(DEFAULT_CHART.font);
  const [fontSize, setFontSize] = useState<number>(DEFAULT_CHART.fontSize);
  const [elementColors, setElementColors] = useState<ElementColors>({});
  const [lineWidth, setLineWidth] = useState<number>(DEFAULT_CHART.lineWidth);
  const [curveWidth, setCurveWidth] = useState<number>(DEFAULT_CHART.curveWidth);
  const [dotSize, setDotSize] = useState<number>(DEFAULT_CHART.dotSize);
  const [barWidth, setBarWidth] = useState<number>(DEFAULT_CHART.barWidth);
  const [showFit, setShowFit] = useState<boolean>(DEFAULT_CHART.showFit);
  const [position, setPosition] = useState<FitPosition>(DEFAULT_CHART.position);
  const [decimal, setDecimal] = useState<Decimal>(".");
  const [plotWidth, setPlotWidth] = useState<number | null>(null); // px; null = automatic
  const [plotHeight, setPlotHeight] = useState<number | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);
  const plotRef = useRef<PlotHandle>(null);

  const table = useMemo(() => (opts && text ? buildTable(text, opts) : null), [text, opts]);
  const numericCols = useMemo(
    () => table?.columns.filter((c) => !c.ignored && c.type === "numeric") ?? [],
    [table],
  );
  const groupCols = useMemo(() => (table ? groupCandidates(table) : []), [table]);
  // The boxes (X + Y + Y2, Y3...) never outnumber the numeric columns.
  const canAddY = 2 + extraYs.length < numericCols.length;

  const pickDefaults = useCallback((t: ReturnType<typeof buildTable>) => {
    const nums = t.columns.filter((c) => !c.ignored && c.type === "numeric");
    setXIdx(nums[0]?.index ?? null);
    setYIdx(nums[1]?.index ?? nums[0]?.index ?? null);
    setGroupIdx(null);
    setExtraYs([]);
    setAllY(false);
    setXName(null);
    setYName(null);
  }, []);

  const loadText = useCallback(
    (raw: string, name: string) => {
      setLoadError(null);
      if (!raw.trim()) {
        setLoadError("The file or text is empty.");
        return;
      }
      const o = detectOptions(raw);
      setText(raw);
      setSource(name);
      setOpts(o);
      setPasteOpen(false);
      pickDefaults(buildTable(raw, o));
    },
    [pickDefaults],
  );

  const changeOpts = (patch: Partial<ParseOptions>) => {
    if (!opts) return;
    const o = { ...opts, ...patch };
    setOpts(o);
    pickDefaults(buildTable(text, o));
  };

  const readFile = (f: File) => {
    if (!/\.(csv|txt|tsv)$/i.test(f.name)) {
      setLoadError("Unsupported format. Use .csv, .txt or .tsv files.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => loadText(String(reader.result ?? ""), f.name);
    reader.onerror = () => setLoadError("Could not read the file.");
    reader.readAsText(f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) readFile(f);
  };

  const plot = useMemo(() => {
    if (!table || table.error || xIdx === null || yIdx === null) return null;
    const ys = allY
      ? numericCols.filter((c) => c.index !== xIdx).map((c) => c.index)
      : [yIdx, ...extraYs];
    return buildPlotData(table, xIdx, ys[0] ?? yIdx, groupIdx, logX, logY, ys.slice(1));
  }, [table, numericCols, xIdx, yIdx, groupIdx, logX, logY, extraYs, allY]);

  const series: Series[] = useMemo(() => {
    return (
      plot?.groups.map((g, i) => ({
        ...g,
        color: PALETTE[i % PALETTE.length] ?? "--chart-2",
        fit: fitModel(model, g.xs, g.ys, degree),
      })) ?? []
    );
  }, [plot, model, degree]);

  const colName = (i: number | null) => (i === null ? "" : (table?.columns[i]?.name ?? ""));
  const xLabel = xName ?? colName(xIdx);
  const yLabel = yName ?? (allY ? "Value" : [yIdx, ...extraYs].map(colName).join(", "));
  const totalPoints = series.reduce((a, s) => a + s.xs.length, 0);
  const hasData = !!(table && !table.error);
  const headerCount = opts?.headerLines ?? (opts?.header ? 1 : 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <ChartScatter
              className="h-10 w-10 shrink-0 text-primary"
              strokeWidth={1.8}
              aria-hidden
            />
            <h1 className="truncate text-lg font-bold text-primary">Single Plot</h1>
          </div>
          <div className="flex items-center gap-1.5 text-right text-xs text-muted-foreground">
            <ShieldCheck className="h-6 w-6 shrink-0 text-primary" />
            <span>Privacy guaranteed</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-5 py-5 sm:px-8">
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain,text/tab-separated-values"
          className="hidden"
          data-testid="file-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) readFile(f);
            e.target.value = "";
          }}
        />
        <DataLoader
          hasData={hasData}
          source={source}
          dragging={dragging}
          setDragging={setDragging}
          onDrop={onDrop}
          onUpload={() => fileInput.current?.click()}
          pasteOpen={pasteOpen}
          setPasteOpen={setPasteOpen}
          pasteText={pasteText}
          setPasteText={setPasteText}
          loadText={loadText}
          loadError={loadError}
        />

        {table?.error && <ErrorBox>{table.error}</ErrorBox>}

        {hasData && plot && opts && (
          <>
            <section
              aria-label="Plot and options"
              className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_240px]"
            >
              <div className="min-w-0">
                <div className="min-w-0 rounded-lg border border-border bg-card p-2">
                  {totalPoints === 0 ? (
                    <ErrorBox>No valid points for these columns.</ErrorBox>
                  ) : (
                    <PlotView
                      ref={plotRef}
                      series={series}
                      xLabel={xLabel}
                      yLabel={yLabel}
                      title={title}
                      logX={logX}
                      logY={logY}
                      bars={bars}
                      points={points}
                      lines={lines}
                      lineWidth={lineWidth}
                      curveWidth={curveWidth}
                      dotSize={dotSize}
                      barWidth={barWidth}
                      font={font}
                      fontSize={fontSize}
                      colors={elementColors}
                      showFit={showFit && model !== "none"}
                      position={position}
                      decimal={decimal}
                      plotWidth={plotWidth}
                      plotHeight={plotHeight}
                    />
                  )}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 pt-2 text-xs text-muted-foreground">
                  <span>{totalPoints} points plotted</span>
                  {plot.missing > 0 && (
                    <span>{plot.missing} row(s) with missing values ignored</span>
                  )}
                  {plot.logDropped > 0 && (
                    <span className="text-warning-foreground">
                      <AlertTriangle className="mr-1 inline h-3 w-3" />
                      {plot.logDropped} point(s) with value ≤ 0 ignored by the log scale
                    </span>
                  )}
                </div>
              </div>

              <aside aria-label="Plot options" className="space-y-4">
                <div className="space-y-2">
                  <ColSelect
                    label="X"
                    value={xIdx}
                    cols={numericCols}
                    onChange={(v) => {
                      setXIdx(v);
                      setXName(null);
                    }}
                  />
                  <ColSelect
                    label="Y"
                    value={yIdx}
                    cols={numericCols}
                    onChange={(v) => {
                      setAllY(false);
                      setYIdx(v);
                      setYName(null);
                      setExtraYs((e) => e.filter((i) => i !== v));
                    }}
                    {...(numericCols.length >= 3
                      ? {
                          allOption: {
                            selected: allY,
                            disabled: false,
                            onSelect: () => {
                              setAllY(true);
                              setExtraYs([]);
                              setYName(null);
                            },
                          },
                        }
                      : {})}
                  />
                  {Array.from(
                    {
                      length:
                        yIdx === null || allY
                          ? 0
                          : Math.min(extraYs.length + (canAddY ? 1 : 0), MAX_EXTRA_Y),
                    },
                    (_, k) => (
                      <OptionalColSelect
                        key={k}
                        label={`Y${k + 2}`}
                        value={extraYs[k] ?? null}
                        disabled={false}
                        cols={numericCols.filter(
                          (c) =>
                            c.index !== xIdx &&
                            c.index !== yIdx &&
                            !extraYs.some((e, j) => j !== k && e === c.index),
                        )}
                        onChange={(v) => {
                          setYName(null);
                          setExtraYs((e) => {
                            const next = [...e];
                            if (v === null) next.splice(k, 1);
                            else next[k] = v;
                            return next;
                          });
                        }}
                      />
                    ),
                  )}
                </div>
                <div className="space-y-1">
                  <Check
                    id="bars"
                    label="Bars"
                    icon={<ChartColumn className="h-8 w-8 text-foreground" aria-hidden />}
                    checked={bars}
                    onChange={setBars}
                  />
                  <Check
                    id="points"
                    label="Dots"
                    icon={<ChartScatter className="h-8 w-8 text-foreground" aria-hidden />}
                    checked={points}
                    onChange={setPoints}
                  />
                  <Check
                    id="lines"
                    label="Link Dots"
                    icon={<Waypoints className="h-8 w-8 text-foreground" aria-hidden />}
                    checked={lines}
                    onChange={setLines}
                  />
                </div>
                <InlineField
                  label={
                    <>
                      Curve
                      <span className="inline-flex items-center">
                        <ChartLine className="h-8 w-8 text-foreground" aria-hidden />:
                      </span>
                    </>
                  }
                >
                  <Select value={model} onValueChange={(v) => setModel(v as ModelKind)}>
                    <SelectTrigger className="min-w-0 flex-1 bg-card" aria-label="Curve">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MODELS.map((m) => (
                        <SelectItem key={m.v} value={m.v}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </InlineField>
                {model === "poly" && (
                  <InlineField label="Degree">
                    <Select value={String(degree)} onValueChange={(v) => setDegree(Number(v))}>
                      <SelectTrigger
                        className="min-w-0 flex-1 bg-card"
                        aria-label="Polynomial degree"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[2, 3, 4, 5, 6].map((d) => (
                          <SelectItem key={d} value={String(d)}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </InlineField>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => plotRef.current?.downloadPng()}
                  >
                    <Download /> PNG
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => plotRef.current?.downloadSvg()}
                  >
                    <Download /> SVG
                  </Button>
                </div>
              </aside>
            </section>

            <section aria-label="Options">
              <details className="group/adv rounded-lg border border-border bg-card">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
                  <SlidersHorizontal className="h-5 w-5 text-foreground" aria-hidden /> Options
                  <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-open/adv:rotate-180" />
                </summary>
                <div className="space-y-2 border-t border-border px-4 py-3">
                  <Drawer title="Read" icon={<ReadIcon className="text-foreground" />}>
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
                  <Drawer
                    title="Labels"
                    icon={<Tag className="h-5 w-5 text-foreground" aria-hidden />}
                  >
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
                    <SizeInput
                      label="Height"
                      axis="y"
                      value={plotHeight}
                      onChange={setPlotHeight}
                    />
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
                </div>
              </details>
            </section>
          </>
        )}

        {hasData && model !== "none" && series.length > 0 && (
          <FitResult
            series={series}
            model={model}
            modelLabel={MODELS.find((m) => m.v === model)?.label}
            degree={degree}
            elementColors={elementColors}
            decimal={decimal}
            showFit={showFit}
            setShowFit={setShowFit}
            position={position}
            setPosition={setPosition}
          />
        )}

        {table && table.columns.length > 0 && <DataPreview table={table} />}
      </main>
    </div>
  );
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const FONT_OPTIONS = [
  { v: "arial", label: "Arial" },
  { v: "times", label: "Times New Roman" },
  { v: "georgia", label: "Georgia" },
  { v: "inter", label: "Inter" },
  { v: "mono", label: "IBM Plex Mono" },
];

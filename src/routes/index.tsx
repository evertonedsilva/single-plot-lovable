import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import {
  AlertTriangle,
  ChartColumn,
  ChartLine,
  ChartScatter,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Download,
  Eye,
  FlaskConical,
  Layers,
  Ruler,
  ShieldCheck,
  SlidersHorizontal,
  Table,
  Tag,
  Upload,
  Waypoints,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  clampSize,
  COLOR_PRESETS,
  DEFAULT_CHART,
  DOT_SIZES,
  FONTS,
  LINE_SIZES,
  SIZE_LIMITS,
  PALETTE,
  type ElementColors,
  type FitPosition,
} from "@/lib/chart-options";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { formatR2, localizeDecimal, type Decimal } from "@/lib/number-format";
import { PlotView, type PlotHandle, type Series } from "@/components/analysis/PlotView";
import { AbcIcon, DragIcon, PlotSizeIcon, ReadIcon } from "@/components/analysis/custom-icons";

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
const NONE = "__none";
const MAX_EXTRA_Y = 4; // Y2..Y5
const ALL_COLS = "__all_columns";

function Field({
  label,
  icon,
  large,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  large?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label
        className={`flex items-center gap-1.5 ${large ? "text-sm font-normal" : "text-xs text-muted-foreground"}`}
      >
        {label}
        {icon}
      </Label>
      {children}
    </div>
  );
}

/** Label and control on the same line. */
function InlineField({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Label className="flex shrink-0 items-center gap-1.5 text-sm font-normal">{label}</Label>
      {children}
    </div>
  );
}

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
  const failed = series.filter((s) => s.fit && !s.fit.ok);
  const hasData = !!(table && !table.error);
  const headerCount = opts?.headerLines ?? (opts?.header ? 1 : 0);

  const fileButton = (
    <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
      <Upload /> Upload
    </Button>
  );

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
        <section aria-label="Load data" className="space-y-3">
          {hasData ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className="flex flex-wrap items-center gap-2"
            >
              <span
                className={`inline-flex h-8 items-center rounded-md border-2 border-dashed px-3 text-sm font-semibold transition-colors ${dragging ? "border-primary bg-secondary" : "border-input bg-white text-black"}`}
              >
                Drop here
              </span>
              {fileButton}
              <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}>
                <ClipboardPaste /> Paste
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadText(SAMPLE_DATA, "Example data")}
              >
                <FlaskConical /> Example
              </Button>
              {source && (
                <span className="min-w-0 truncate text-xs text-muted-foreground">{source}</span>
              )}
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`mx-auto flex w-fit max-w-full flex-col items-center gap-6 rounded-lg border-2 border-dashed px-8 py-8 text-center transition-colors ${dragging ? "border-primary bg-secondary" : "border-input bg-card"}`}
            >
              <div className="flex flex-col items-center gap-2">
                <DragIcon className="h-16 w-16 shrink-0 text-primary" />
                <p className="text-2xl font-bold">Drop File Here</p>
                <p className="text-sm text-muted-foreground">.csv, .txt or .tsv</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {fileButton}
                <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}>
                  <ClipboardPaste /> Paste
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => loadText(SAMPLE_DATA, "Example data")}
                >
                  <FlaskConical /> Example
                </Button>
              </div>
            </div>
          )}
          {pasteOpen && (
            <div className="space-y-2">
              <Textarea
                aria-label="Paste data"
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste your data here (for example, copied from a spreadsheet)"
                className="h-32 font-mono text-xs"
              />
              <Button size="sm" onClick={() => loadText(pasteText, "Pasted data")}>
                Use pasted data
              </Button>
            </div>
          )}
          {loadError && <ErrorBox>{loadError}</ErrorBox>}
        </section>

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
                      label="Graphic language"
                      value={decimal}
                      options={[
                        { v: ".", label: "English" },
                        { v: ",", label: "Portuguese" },
                      ]}
                      onChange={(v) => setDecimal(v as Decimal)}
                    />
                    <div className="space-y-1.5 col-span-full">
                      <Label className="text-xs text-muted-foreground">Size:</Label>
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
                      <Label className="text-xs text-muted-foreground">Color:</Label>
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
          <section className="min-w-0 rounded-lg border border-border bg-card">
            <h2 className="border-b border-border px-5 py-3 text-sm font-semibold">
              Fit result — {MODELS.find((m) => m.v === model)?.label}
              {model === "poly" ? ` (degree ${degree})` : ""}
            </h2>
            {failed.length > 0 && (
              <div className="px-5 pt-3">
                <ErrorBox>
                  Could not fit{" "}
                  {failed.length === series.length ? "the curve" : `${failed.length} group(s)`}. No
                  curve is shown for these cases.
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
                              <div className="mt-1 font-sans text-muted-foreground">
                                {s.fit.note}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-2 font-mono text-xs">
                            {formatR2(s.fit.r2, decimal)}
                          </td>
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
        )}

        {table && table.columns.length > 0 && (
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
        )}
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
const POSITION_OPTIONS: { v: FitPosition; label: string }[] = [
  { v: "top-right", label: "Top right" },
  { v: "top-center", label: "Top center" },
  { v: "top-left", label: "Top left" },
  { v: "bottom-right", label: "Bottom right" },
  { v: "bottom-center", label: "Bottom center" },
  { v: "bottom-left", label: "Bottom left" },
];

/** Same columns for every row of the Options drawers, so the fields line up from one row to the next. */
const OPTION_GRID = "grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]";

function Drawer({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-lg border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-[500]">
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-90" />
        {icon}
        {title}
      </summary>
      <div
        className={`grid gap-2 border-t border-border px-3 py-2.5 ${OPTION_GRID} [&_*]:font-[500]! [&_label]:text-[11px] [&_button[role=combobox]]:h-7 [&_button[role=combobox]]:w-40 [&_button[role=combobox]]:text-xs [&_input]:h-7 [&_input]:text-xs [&_input]:md:text-xs`}
      >
        {children}
      </div>
    </details>
  );
}

function Check({
  id,
  label,
  icon,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  icon?: React.ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="flex cursor-pointer items-center gap-1.5 text-sm font-normal">
        {icon}
        {label}
      </Label>
    </div>
  );
}

/** Plot width or height in px: digits only, applied on Enter or when leaving the field, kept inside the limits. Empty = automatic. */
function SizeInput({
  label,
  axis,
  value,
  onChange,
}: {
  label: string;
  axis: "x" | "y";
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const limits = SIZE_LIMITS[axis === "x" ? "width" : "height"];
  useEffect(() => {
    setText(value === null ? "" : String(value));
  }, [value]);
  const commit = () => {
    const digits = text.replace(/\D/g, "");
    if (!digits) {
      setText("");
      onChange(null);
      return;
    }
    const v = clampSize(Number(digits), axis === "x" ? "width" : "height");
    setText(String(v));
    onChange(v);
  };
  return (
    <div className="flex min-w-0 items-center gap-2">
      <PlotSizeIcon axis={axis} className="h-5 w-5 text-foreground" />
      <Label className="shrink-0">{label}</Label>
      <Input
        aria-label={`${label} (px)`}
        inputMode="numeric"
        autoComplete="off"
        placeholder="Auto"
        title={`${limits.min} to ${limits.max} px`}
        className="w-20 shrink-0 bg-card"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 4))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
      />
      <span className="shrink-0 text-xs text-muted-foreground">px</span>
    </div>
  );
}

const RAINBOW = "linear-gradient(90deg, #D55E00, #E69F00, #009E73, #0072B2, #CC79A7)";

function ColorPicker({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string | undefined;
  disabled: boolean;
  onChange: (hex: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const current = COLOR_PRESETS.find((c) => c.hex === value);
  return (
    <InlineField label={label}>
      {/* Plain dropdown (not a floating popover) so it always opens downwards and scrolls with the page. */}
      <div
        className="relative w-40"
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            setOpen(false);
            triggerRef.current?.focus();
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-label={`${label}: ${current?.name ?? "Automatic"}`}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex h-7 w-full items-center gap-2 rounded-md border border-input bg-card p-1 pr-2 disabled:opacity-50"
        >
          <span
            className="h-full flex-1 rounded-sm"
            style={value ? { backgroundColor: value } : { background: RAINBOW }}
          />
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
        {open && <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />}
        {open && (
          <div className="absolute left-0 top-full z-50 mt-1 w-full min-w-28 rounded-md border border-border bg-popover p-1.5 shadow-md">
            <div className="flex flex-col">
              <button
                type="button"
                title="Automatic"
                aria-label={`${label}: Automatic`}
                aria-pressed={!value}
                onClick={() => {
                  onChange(null);
                  setOpen(false);
                }}
                style={{ background: RAINBOW }}
                className={`h-4 w-full rounded-sm ${!value ? "border-2 border-foreground" : "border border-popover"}`}
              />
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  aria-label={`${label}: ${c.name}`}
                  aria-pressed={value === c.hex}
                  onClick={() => {
                    onChange(c.hex);
                    setOpen(false);
                  }}
                  style={{ backgroundColor: c.hex }}
                  className={`h-4 w-full rounded-sm ${value === c.hex ? "border-2 border-foreground" : "border border-popover"}`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </InlineField>
  );
}

/** Dropdown with its label beside it, from a list of { v, label } options. */
function LabeledSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { v: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <InlineField label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="bg-card" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.v} value={o.v}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </InlineField>
  );
}

/** Column picker. With `allOption`, the list also offers "All columns" (every numeric column except X). */
function ColSelect({
  label,
  value,
  cols,
  onChange,
  allOption,
}: {
  label: string;
  value: number | null;
  cols: { index: number; name: string }[];
  onChange: (v: number) => void;
  allOption?: { selected: boolean; disabled: boolean; onSelect: () => void };
}) {
  const current = allOption?.selected ? ALL_COLS : value === null ? undefined : String(value);
  return (
    <Field label={label}>
      <Select
        {...(current === undefined ? {} : { value: current })}
        onValueChange={(v) => (v === ALL_COLS ? allOption?.onSelect() : onChange(Number(v)))}
      >
        <SelectTrigger className="bg-card" aria-label={label}>
          <SelectValue placeholder="Choose a numeric column" />
        </SelectTrigger>
        <SelectContent>
          {allOption && (
            <SelectItem value={ALL_COLS} disabled={allOption.disabled}>
              All columns
            </SelectItem>
          )}
          {cols.map((c) => (
            <SelectItem key={c.index} value={String(c.index)}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** Extra Y column (Y2, Y3...): empty until chosen, can be cleared with the "None" item. */
function OptionalColSelect({
  label,
  value,
  cols,
  disabled,
  onChange,
}: {
  label: string;
  value: number | null;
  cols: { index: number; name: string }[];
  disabled: boolean;
  onChange: (v: number | null) => void;
}) {
  return (
    <Field label={label}>
      <Select
        value={value === null ? "" : String(value)}
        disabled={disabled}
        onValueChange={(v) => onChange(v === NONE ? null : Number(v))}
      >
        <SelectTrigger className="bg-card" aria-label={label}>
          <SelectValue placeholder="Add another column" />
        </SelectTrigger>
        <SelectContent>
          {value !== null && <SelectItem value={NONE}>None</SelectItem>}
          {cols.map((c) => (
            <SelectItem key={c.index} value={String(c.index)}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      <X className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

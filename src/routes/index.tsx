import { createFileRoute } from "@tanstack/react-router";
import {
  Fragment,
  useCallback,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  ChartColumn,
  ChartLine,
  ChartScatter,
  Download,
  ShieldCheck,
  Waypoints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buildTable, detectOptions, groupCandidates, type ParseOptions } from "@/lib/table-parse";
import { fitModel, type ModelKind } from "@/lib/regression";
import { buildPlotData } from "@/lib/plot-data";
import { PALETTE } from "@/lib/chart-options";
import { useChartSettings } from "@/hooks/use-chart-settings";
import { PlotView, type PlotHandle, type Series } from "@/components/analysis/PlotView";
import { DataLoader } from "@/components/analysis/DataLoader";
import { DataPreview } from "@/components/analysis/DataPreview";
import { FitResult } from "@/components/analysis/FitResult";
import { OptionsPanel } from "@/components/analysis/OptionsPanel";
import {
  Check,
  ColSelect,
  ErrorBox,
  InlineField,
  OptionalColSelect,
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

const MODELS: { v: ModelKind; label: string }[] = [
  { v: "none", label: "None" },
  { v: "linear", label: "Linear" },
  { v: "poly", label: "Polynomial" },
  { v: "exp", label: "Exponential" },
  { v: "power", label: "Power" },
  { v: "logistic", label: "Logistic" },
];
const MAX_EXTRA_Y = 4; // Y2..Y5

/** Width of the "All others" button column. The empty spacers under it keep every column box the same width. */
const SIDE_SLOT = "w-[4.5rem] shrink-0";

/** One column box on its own row, with an empty slot at the end when the "All others" button takes one. */
function ColRow({ spacer, children }: { spacer: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">{children}</div>
      {spacer && <div className={SIDE_SLOT} aria-hidden />}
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
  const [extraXs, setExtraXs] = useState<(number | null)[]>([]); // X2, X3... (one per extra Y; empty = same as X1)
  const [allY, setAllY] = useState(false); // Y = every numeric column except X
  const [groupIdx, setGroupIdx] = useState<number | null>(null);
  const settings = useChartSettings();
  const {
    bars,
    setBars,
    points,
    setPoints,
    lines,
    setLines,
    logX,
    setLogX,
    logY,
    setLogY,
    model,
    setModel,
    degree,
    setDegree,
    title,
    setTitle,
    font,
    setFont,
    fontSize,
    setFontSize,
    elementColors,
    setElementColors,
    lineWidth,
    setLineWidth,
    curveWidth,
    setCurveWidth,
    dotSize,
    setDotSize,
    barWidth,
    setBarWidth,
    showFit,
    setShowFit,
    position,
    setPosition,
    decimal,
    setDecimal,
    plotWidth,
    setPlotWidth,
    plotHeight,
    setPlotHeight,
  } = settings;
  const [xName, setXName] = useState<string | null>(null);
  const [yName, setYName] = useState<string | null>(null);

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
  // Each extra Y gets its own X (X2 for Y2...), only when X1, X2, Y1 and Y2 can all be different columns.
  const showX2 = numericCols.length >= 4 && !allY && yIdx !== null;

  const pickDefaults = useCallback((t: ReturnType<typeof buildTable>) => {
    const nums = t.columns.filter((c) => !c.ignored && c.type === "numeric");
    setXIdx(nums[0]?.index ?? null);
    setYIdx(nums[1]?.index ?? nums[0]?.index ?? null);
    setGroupIdx(null);
    setExtraYs([]);
    setExtraXs([]);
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
    return buildPlotData(
      table,
      xIdx,
      ys[0] ?? yIdx,
      groupIdx,
      logX,
      logY,
      ys.slice(1),
      allY ? [] : extraXs,
    );
  }, [table, numericCols, xIdx, yIdx, extraXs, groupIdx, logX, logY, extraYs, allY]);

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
  // X columns actually used: X1, plus the own X of each extra Y that has been chosen.
  const usedXs = allY ? [xIdx] : [xIdx, ...extraYs.map((_, k) => extraXs[k] ?? xIdx)];
  const xLabel = xName ?? [...new Set(usedXs.map(colName))].join(", ");
  const yLabel = yName ?? (allY ? "All" : [yIdx, ...extraYs].map(colName).join(", "));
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
          hasData={!!table}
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
              className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]"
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
                  <ColRow spacer={numericCols.length >= 3}>
                    <ColSelect
                      label={showX2 ? "X1" : "X"}
                      value={xIdx}
                      cols={numericCols.filter((c) => !extraYs.includes(c.index))}
                      onChange={(v) => {
                        setXIdx(v);
                        setXName(null);
                        setExtraXs((xs) => xs.map((i) => (i === v ? null : i)));
                      }}
                    />
                  </ColRow>
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <ColSelect
                        label={showX2 ? "Y1" : "Y"}
                        value={yIdx}
                        cols={numericCols.filter((c) => !extraXs.includes(c.index))}
                        onChange={(v) => {
                          setAllY(false);
                          setYIdx(v);
                          setYName(null);
                          setExtraXs(extraXs.filter((_, j) => extraYs[j] !== v));
                          setExtraYs((e) => e.filter((i) => i !== v));
                        }}
                        {...(numericCols.length >= 3
                          ? {
                              allOption: {
                                selected: allY,
                                disabled: false,
                                onSelect: () => {
                                  setAllY(true);
                                  setYName(null);
                                },
                              },
                            }
                          : {})}
                      />
                    </div>
                    {numericCols.length >= 3 && (
                      <div className={SIDE_SLOT}>
                        <Check
                          id="all-y"
                          label={
                            <span className="block text-xs leading-tight">
                              All <br />
                              others
                            </span>
                          }
                          checked={allY}
                          onChange={(v) => {
                            setAllY(v);
                            setYName(null);
                          }}
                        />
                      </div>
                    )}
                  </div>
                  {Array.from(
                    {
                      length:
                        yIdx === null || allY
                          ? 0
                          : Math.min(extraYs.length + (canAddY ? 1 : 0), MAX_EXTRA_Y),
                    },
                    (_, k) => (
                      <Fragment key={k}>
                        {showX2 && (
                          <ColRow spacer={numericCols.length >= 3}>
                            <OptionalColSelect
                              label={`X${k + 2}`}
                              placeholder="Same as X1"
                              value={extraXs[k] ?? null}
                              disabled={false}
                              cols={numericCols.filter(
                                (c) =>
                                  c.index !== xIdx &&
                                  c.index !== yIdx &&
                                  !extraYs.includes(c.index),
                              )}
                              onChange={(v) =>
                                setExtraXs((xs) => {
                                  const next = [...xs];
                                  next[k] = v;
                                  return next;
                                })
                              }
                            />
                          </ColRow>
                        )}
                        <ColRow spacer={numericCols.length >= 3}>
                          <OptionalColSelect
                            label={`Y${k + 2}`}
                            value={extraYs[k] ?? null}
                            disabled={false}
                            cols={numericCols.filter(
                              (c) =>
                                c.index !== xIdx &&
                                c.index !== yIdx &&
                                !extraXs.includes(c.index) &&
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
                              // The X of a removed Y goes with it, so the others keep their own X.
                              if (v === null) setExtraXs((xs) => xs.filter((_, j) => j !== k));
                            }}
                          />
                        </ColRow>
                      </Fragment>
                    ),
                  )}
                </div>
                <div className="w-fit space-y-1">
                  <Check
                    id="points"
                    label="Dots"
                    icon={<ChartScatter className="h-8 w-8 text-foreground" aria-hidden />}
                    checked={points}
                    onChange={setPoints}
                    boxAfter
                  />
                  <Check
                    id="bars"
                    label="Bars"
                    icon={<ChartColumn className="h-8 w-8 text-foreground" aria-hidden />}
                    checked={bars}
                    onChange={setBars}
                    boxAfter
                  />
                  <Check
                    id="lines"
                    label="Link Dots"
                    icon={<Waypoints className="h-8 w-8 text-foreground" aria-hidden />}
                    checked={lines}
                    onChange={setLines}
                    boxAfter
                  />
                </div>
                <InlineField
                  label={
                    <>
                      Curve
                      <span className="inline-flex items-center">
                        <ChartLine className="h-8 w-8 text-foreground" aria-hidden />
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

            <OptionsPanel
              settings={settings}
              opts={opts}
              changeOpts={changeOpts}
              headerCount={headerCount}
              groupCols={groupCols}
              groupIdx={groupIdx}
              setGroupIdx={setGroupIdx}
              xLabel={xLabel}
              setXName={setXName}
              yLabel={yLabel}
              setYName={setYName}
            />
          </>
        )}

        {table?.error && opts && (
          <>
            <div
              aria-label="Empty plot"
              className="h-80 min-w-0 rounded-lg border border-border bg-card"
            />
            <OptionsPanel
              settings={settings}
              opts={opts}
              changeOpts={changeOpts}
              headerCount={headerCount}
              groupCols={groupCols}
              groupIdx={groupIdx}
              setGroupIdx={setGroupIdx}
              xLabel={xLabel}
              setXName={setXName}
              yLabel={yLabel}
              setYName={setYName}
              readOnly
            />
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

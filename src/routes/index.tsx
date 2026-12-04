import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState, type DragEvent } from "react";
import { AlertTriangle, ChevronDown, Download, FileUp, FlaskConical, ClipboardPaste, ShieldCheck, ChartScatter, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildTable, detectOptions, groupCandidates, type DecimalSep, type Delimiter, type ParseOptions } from "@/lib/table-parse";
import { fitModel, type ModelKind } from "@/lib/regression";
import { buildPlotData } from "@/lib/plot-data";
import { DEFAULT_CHART, PALETTES } from "@/lib/chart-options";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { PlotView, type PlotHandle, type Series } from "@/components/analysis/PlotView";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Single Plot — gráficos a partir de tabelas, no navegador" },
      { name: "description", content: "Carregue um CSV, visualize a dispersão e ajuste regressões. Tudo processado no seu navegador." },
      { property: "og:title", content: "Single Plot" },
      { property: "og:description", content: "Gráficos de dispersão e regressões a partir de CSV, sem enviar dados a servidores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const DELIMS: { v: Delimiter; label: string }[] = [
  { v: ",", label: "Vírgula ( , )" },
  { v: ";", label: "Ponto e vírgula ( ; )" },
  { v: "\t", label: "Tabulação" },
  { v: " ", label: "Espaço" },
];
const MODELS: { v: ModelKind; label: string }[] = [
  { v: "none", label: "Nenhum" },
  { v: "linear", label: "Linear  y = a·x + b" },
  { v: "poly", label: "Polinomial" },
  { v: "exp", label: "Exponencial  y = a·e^(bx)" },
  { v: "power", label: "Potência  y = a·x^b" },
  { v: "logistic", label: "Logística (4 parâmetros)" },
];
const NONE = "__none";
const delimName = (d: Delimiter) => DELIMS.find((x) => x.v === d)?.label ?? d;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="text-sm font-normal">{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function Index() {
  const [text, setText] = useState("");
  const [source, setSource] = useState<string | null>(null);
  const [detected, setDetected] = useState<ParseOptions | null>(null);
  const [opts, setOpts] = useState<ParseOptions | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [xIdx, setXIdx] = useState<number | null>(null);
  const [yIdx, setYIdx] = useState<number | null>(null);
  const [groupIdx, setGroupIdx] = useState<number | null>(null);
  const [lines, setLines] = useState(false);
  const [logX, setLogX] = useState(false);
  const [logY, setLogY] = useState(false);
  const [model, setModel] = useState<ModelKind>("none");
  const [degree, setDegree] = useState(2);
  const [residuals, setResiduals] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);
  const plotRef = useRef<PlotHandle>(null);

  const table = useMemo(() => (opts && text ? buildTable(text, opts) : null), [text, opts]);
  const numericCols = useMemo(() => table?.columns.filter((c) => !c.ignored && c.type === "numeric") ?? [], [table]);
  const groupCols = useMemo(() => (table ? groupCandidates(table) : []), [table]);

  const pickDefaults = useCallback((t: ReturnType<typeof buildTable>) => {
    const nums = t.columns.filter((c) => !c.ignored && c.type === "numeric");
    setXIdx(nums[0]?.index ?? null);
    setYIdx(nums[1]?.index ?? nums[0]?.index ?? null);
    setGroupIdx(null);
  }, []);

  const loadText = useCallback(
    (raw: string, name: string) => {
      setLoadError(null);
      if (!raw.trim()) {
        setLoadError("O arquivo ou texto está vazio.");
        return;
      }
      const o = detectOptions(raw);
      setText(raw);
      setSource(name);
      setDetected(o);
      setOpts(o);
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
      setLoadError("Formato não suportado. Use arquivos .csv, .txt ou .tsv.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => loadText(String(reader.result ?? ""), f.name);
    reader.onerror = () => setLoadError("Não foi possível ler o arquivo.");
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
    return buildPlotData(table, xIdx, yIdx, groupIdx, logX, logY);
  }, [table, xIdx, yIdx, groupIdx, logX, logY]);

  const series: Series[] = useMemo(
    () =>
      plot?.groups.map((g, i) => ({
        ...g,
        color: PALETTES.balanced[i % PALETTES.balanced.length] ?? "--chart-2",
        fit: fitModel(model, g.xs, g.ys, degree),
      })) ?? [],
    [plot, model, degree],
  );

  const colName = (i: number | null) => (i === null ? "" : (table?.columns[i]?.name ?? ""));
  const totalPoints = series.reduce((a, s) => a + s.xs.length, 0);
  const failed = series.filter((s) => s.fit && !s.fit.ok);

  const dropzone = (big: boolean) => (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onClick={() => fileInput.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.current?.click(); } }}
      aria-label={big ? "Carregar arquivo" : "Trocar arquivo"}
      className={`cursor-pointer rounded-lg border border-dashed text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${big ? "px-5 py-10 sm:py-14" : "flex items-center gap-3 px-3 py-2 text-left"} ${dragging ? "border-primary bg-secondary" : "border-input bg-card hover:border-primary hover:bg-secondary/40"}`}
    >
      <div className={big ? "mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-secondary text-primary" : "text-primary"}><FileUp className={big ? "h-6 w-6" : "h-4 w-4"} /></div>
      <div className="min-w-0">
        <p className={`${big ? "text-base" : "text-sm"} font-semibold`}>{big ? "Arraste sua tabela aqui" : "Trocar arquivo"}</p>
        <p className="text-xs text-muted-foreground">.csv, .txt ou .tsv{big ? " · ou clique para escolher" : ""}</p>
      </div>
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
    </div>
  );

  const hasData = !!(table && !table.error);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <ChartScatter className="h-7 w-7 text-primary" strokeWidth={1.8} aria-hidden />
            <h1 className="text-lg font-bold">Single Plot<span className="text-primary">.</span></h1>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>Dados só no seu dispositivo</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
        {/* Dados */}
        <section aria-label="Carregar dados" className={hasData ? "border-b border-border pb-4" : "mx-auto max-w-2xl py-4 sm:py-8"}>
          {hasData ? (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              {dropzone(false)}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}>
                  <ClipboardPaste /> Colar dados
                </Button>
                <Button variant="outline" size="sm" onClick={() => loadText(SAMPLE_DATA, "Dados de exemplo")}>
                  <FlaskConical /> Dados de exemplo
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="mb-7 text-center">
                <h2 className="text-3xl font-semibold">Comece com seus dados</h2>
              </div>
              {dropzone(true)}
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={() => setPasteOpen((v) => !v)}>
                  <ClipboardPaste /> Colar dados
                </Button>
                <Button variant="secondary" onClick={() => loadText(SAMPLE_DATA, "Dados de exemplo")}>
                  <FlaskConical /> Dados de exemplo
                </Button>
              </div>
            </div>
          )}
          {pasteOpen && (
            <div className="mt-4 space-y-2">
              <Textarea
                aria-label="Colar dados"
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Cole aqui os dados (por exemplo, copiados de uma planilha)"
                className="h-32 font-mono text-xs"
              />
              <Button size="sm" onClick={() => loadText(pasteText, "Dados colados")}>
                Usar dados colados
              </Button>
            </div>
          )}
          {loadError && <div className="mt-3"><ErrorBox>{loadError}</ErrorBox></div>}
          {source && opts && detected && (
            <details className="group mt-3">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm">
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                <span className="min-w-0 truncate text-xs text-muted-foreground">{source}</span><span className="ml-auto shrink-0 text-xs text-muted-foreground">Opções avançadas</span>
              </summary>
              <div className="mt-3 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Detectado: {delimName(detected.delimiter)}, decimal “{detected.decimal}”, {detected.header ? "com" : "sem"} cabeçalho.
                </p>
                <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                  <Field label="Separador de colunas">
                    <Select value={opts.delimiter} onValueChange={(v) => changeOpts({ delimiter: v as Delimiter })}>
                      <SelectTrigger className="bg-card" aria-label="Separador de colunas"><SelectValue /></SelectTrigger>
                      <SelectContent>{DELIMS.map((d) => <SelectItem key={d.label} value={d.v}>{d.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="Separador decimal">
                    <Select value={opts.decimal} onValueChange={(v) => changeOpts({ decimal: v as DecimalSep })}>
                      <SelectTrigger className="bg-card" aria-label="Separador decimal"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value=".">Ponto (1.5)</SelectItem>
                        <SelectItem value=",">Vírgula (1,5)</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <div className="pb-2"><Toggle id="hdr" label="Primeira linha é cabeçalho" checked={opts.header} onChange={(v) => changeOpts({ header: v, headerLines: v ? 1 : 0 })} /></div>
                </div>
              </div>
            </details>
          )}
        </section>

        {table?.error && <ErrorBox>{table.error}</ErrorBox>}

        {hasData && plot && (
          <section aria-label="Gráfico e opções" className="min-w-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pb-3">
              <h2 className="truncate text-base font-semibold">
                {colName(yIdx)} <span className="font-normal text-muted-foreground">vs</span> {colName(xIdx)}
              </h2>
              <Button size="sm" variant="ghost" onClick={() => plotRef.current?.downloadPng()}>
                <Download /> Baixar PNG
              </Button>
            </div>
            <div className="min-w-0 bg-card">
              {totalPoints === 0 ? (
                <ErrorBox>Nenhum ponto válido para essas colunas.</ErrorBox>
              ) : (
                <PlotView {...DEFAULT_CHART} title="" showFit={false} ref={plotRef} series={series} xLabel={colName(xIdx)} yLabel={colName(yIdx)} logX={logX} logY={logY} lines={lines} showResiduals={residuals && model !== "none"} />
              )}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 py-3 text-xs text-muted-foreground">
              <span>{totalPoints} pontos plotados</span>
              {plot.missing > 0 && <span>{plot.missing} linha(s) com valor faltante ignorada(s)</span>}
              {plot.logDropped > 0 && (
                <span className="text-warning-foreground">
                  <AlertTriangle className="mr-1 inline h-3 w-3" />
                  {plot.logDropped} ponto(s) com valor ≤ 0 ignorado(s) pela escala log
                </span>
              )}
            </div>

            {/* Barra de controles */}
            <div className="space-y-4 border-y border-border py-4">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <ColSelect label="Eixo X" value={xIdx} cols={numericCols} onChange={setXIdx} />
                <ColSelect label="Eixo Y" value={yIdx} cols={numericCols} onChange={setYIdx} />
                <Field label="Agrupar por">
                  <Select value={groupIdx === null ? NONE : String(groupIdx)} onValueChange={(v) => setGroupIdx(v === NONE ? null : Number(v))}>
                    <SelectTrigger className="bg-card" aria-label="Agrupar por"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Sem agrupamento</SelectItem>
                      {groupCols.map((c) => (
                        <SelectItem key={c.index} value={String(c.index)}>
                          {c.name} ({c.distinct} valores)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Linha de tendência">
                  <Select value={model} onValueChange={(v) => setModel(v as ModelKind)}>
                    <SelectTrigger className="bg-card" aria-label="Modelo"><SelectValue /></SelectTrigger>
                    <SelectContent>{MODELS.map((m) => <SelectItem key={m.v} value={m.v}>{m.label}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              </div>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs text-muted-foreground"><ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" /> Mais opções do gráfico</summary>
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Toggle id="lines" label="Ligar pontos" checked={lines} onChange={setLines} />
                <Toggle id="logx" label="X logarítmico" checked={logX} onChange={setLogX} />
                <Toggle id="logy" label="Y logarítmico" checked={logY} onChange={setLogY} />
                {model === "poly" && (
                  <div className="flex items-center gap-2">
                    <Label className="text-sm font-normal">Grau</Label>
                    <Select value={String(degree)} onValueChange={(v) => setDegree(Number(v))}>
                      <SelectTrigger className="h-8 w-16 bg-card" aria-label="Grau do polinômio"><SelectValue /></SelectTrigger>
                      <SelectContent>{[2, 3, 4, 5, 6].map((d) => <SelectItem key={d} value={String(d)}>{d}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
                {model !== "none" && <Toggle id="res" label="Mostrar resíduos" checked={residuals} onChange={setResiduals} />}
                </div>
              </details>
            </div>
          </section>
        )}

          {table && !table.error && model !== "none" && series.length > 0 && (
            <section className="min-w-0 border-b border-border pb-4">
              <h2 className="border-b border-border px-5 py-3 text-sm font-semibold">Resultado do ajuste — {MODELS.find((m) => m.v === model)?.label}{model === "poly" ? ` (grau ${degree})` : ""}</h2>
              {failed.length > 0 && (
                <div className="px-5 pt-3">
                  <ErrorBox>Não foi possível ajustar {failed.length === series.length ? "o modelo" : `${failed.length} grupo(s)`}. Nenhuma curva é mostrada para esses casos.</ErrorBox>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      {series.length > 1 && <th className="px-5 py-2 font-medium">Grupo</th>}
                      <th className="px-5 py-2 font-medium">Equação</th>
                      <th className="px-5 py-2 font-medium">R²</th>
                      <th className="px-5 py-2 font-medium">n</th>
                    </tr>
                  </thead>
                  <tbody>
                    {series.map((s) => (
                      <tr key={s.name} className="border-t border-border align-top">
                        {series.length > 1 && (
                          <td className="whitespace-nowrap px-5 py-2">
                            <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `var(${s.color})` }} />
                            {s.name}
                          </td>
                        )}
                        {s.fit?.ok ? (
                          <>
                            <td className="px-5 py-2 font-mono text-xs">
                              {s.fit.equation}
                              {s.fit.note && <div className="mt-1 font-sans text-muted-foreground">{s.fit.note}</div>}
                            </td>
                            <td className="px-5 py-2 font-mono text-xs">{s.fit.r2.toFixed(4).replace(".", ",")}</td>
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
            </section>
          )}

          {table && table.columns.length > 0 && (
            <details className="group min-w-0 border-b border-border pb-4">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 py-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Prévia dos dados</span>
                <span className="text-xs text-muted-foreground">{table.rowCount} linhas · {table.columns.length} colunas</span>
                <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      {table.columns.map((c) => (
                        <th key={c.index} className={`whitespace-nowrap border-b border-border px-3 py-2 text-left font-medium ${c.ignored ? "opacity-50" : ""}`}>
                          <div>{c.name}</div>
                          <div className="mt-0.5 font-mono text-[10px] font-normal text-muted-foreground">
                            {c.ignored ? `ignorada · ${c.ignoreReason}` : c.type === "numeric" ? "numérica" : c.type === "categorical" ? `categórica · ${c.distinct}` : "vazia"}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="font-mono text-xs">
                    {table.dataRows.slice(0, 10).map((r, i) => (
                      <tr key={i} className="border-b border-border last:border-b-0 even:bg-muted/40">
                        {table.columns.map((c) => (
                          <td key={c.index} className={`whitespace-nowrap px-3 py-1.5 ${c.type === "numeric" ? "text-right" : ""} ${c.ignored ? "opacity-50" : ""}`}>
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

function ColSelect({ label, value, cols, onChange }: { label: string; value: number | null; cols: { index: number; name: string }[]; onChange: (v: number) => void }) {
  return (
    <Field label={label}>
      <Select {...(value === null ? {} : { value: String(value) })} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger className="bg-card" aria-label={label}><SelectValue placeholder="Escolha uma coluna numérica" /></SelectTrigger>
        <SelectContent>{cols.map((c) => <SelectItem key={c.index} value={String(c.index)}>{c.name}</SelectItem>)}</SelectContent>
      </Select>
    </Field>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      <X className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

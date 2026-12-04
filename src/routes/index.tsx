import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState, type DragEvent } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, Download, FileUp, FlaskConical, ClipboardPaste, ShieldCheck, ChartScatter, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildTable, detectOptions, groupCandidates, type DecimalSep, type Delimiter, type ParseOptions } from "@/lib/table-parse";
import { fitModel, type ModelKind } from "@/lib/regression";
import { buildPlotData } from "@/lib/plot-data";
import { DEFAULT_CHART, FONTS, PALETTES, type FitPosition } from "@/lib/chart-options";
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
  { v: "none", label: "Nenhuma" },
  { v: "linear", label: "Reta (linear)" },
  { v: "poly", label: "Curva polinomial" },
  { v: "exp", label: "Curva exponencial" },
  { v: "power", label: "Curva de potência" },
  { v: "logistic", label: "Curva em S (logística)" },
];
const NONE = "__none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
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
  const [palette, setPalette] = useState<keyof typeof PALETTES>(DEFAULT_CHART.palette);
  const [lineWidth, setLineWidth] = useState<number>(DEFAULT_CHART.lineWidth);
  const [barWidth, setBarWidth] = useState<number>(DEFAULT_CHART.barWidth);
  const [showFit, setShowFit] = useState<boolean>(DEFAULT_CHART.showFit);
  const [position, setPosition] = useState<FitPosition>(DEFAULT_CHART.position);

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
    setXName(null);
    setYName(null);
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

  const series: Series[] = useMemo(() => {
    const colors = PALETTES[palette];
    return (
      plot?.groups.map((g, i) => ({
        ...g,
        color: colors[i % colors.length] ?? "--chart-2",
        fit: fitModel(model, g.xs, g.ys, degree),
      })) ?? []
    );
  }, [plot, model, degree, palette]);

  const colName = (i: number | null) => (i === null ? "" : (table?.columns[i]?.name ?? ""));
  const xLabel = xName ?? colName(xIdx);
  const yLabel = yName ?? colName(yIdx);
  const totalPoints = series.reduce((a, s) => a + s.xs.length, 0);
  const failed = series.filter((s) => s.fit && !s.fit.ok);
  const hasData = !!(table && !table.error);
  const headerCount = opts?.headerLines ?? (opts?.header ? 1 : 0);

  const fileButton = (
    <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
      <FileUp /> Carregar arquivo
    </Button>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <ChartScatter className="h-7 w-7 shrink-0 text-primary" strokeWidth={1.8} aria-hidden />
            <h1 className="truncate text-lg font-bold">Single Plot<span className="text-primary">.</span></h1>
          </div>
          <div className="flex items-center gap-1.5 text-right text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            <span>Seus dados protegidos<span className="hidden sm:inline"> · Sem envio para servidores</span></span>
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
        <section aria-label="Carregar dados" className="space-y-3">
          {hasData ? (
            <div className="flex flex-wrap items-center gap-2">
              {fileButton}
              <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}><ClipboardPaste /> Colar dados</Button>
              <Button variant="outline" size="sm" onClick={() => loadText(SAMPLE_DATA, "Dados de exemplo")}><FlaskConical /> Dados de exemplo</Button>
              {source && <span className="min-w-0 truncate text-xs text-muted-foreground">{source}</span>}
            </div>
          ) : (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-6 text-center transition-colors sm:flex-row sm:justify-between sm:text-left ${dragging ? "border-primary bg-secondary" : "border-input bg-card"}`}
            >
              <div className="flex items-center gap-3">
                <FileUp className="h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">Arraste sua tabela aqui</p>
                  <p className="text-xs text-muted-foreground">.csv, .txt ou .tsv</p>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {fileButton}
                <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}><ClipboardPaste /> Colar dados</Button>
                <Button variant="secondary" size="sm" onClick={() => loadText(SAMPLE_DATA, "Dados de exemplo")}><FlaskConical /> Dados de exemplo</Button>
              </div>
            </div>
          )}
          {pasteOpen && (
            <div className="space-y-2">
              <Textarea aria-label="Colar dados" value={pasteText} onChange={(e) => setPasteText(e.target.value)}
                placeholder="Cole aqui os dados (por exemplo, copiados de uma planilha)" className="h-32 font-mono text-xs" />
              <Button size="sm" onClick={() => loadText(pasteText, "Dados colados")}>Usar dados colados</Button>
            </div>
          )}
          {loadError && <ErrorBox>{loadError}</ErrorBox>}
        </section>

        {table?.error && <ErrorBox>{table.error}</ErrorBox>}

        {hasData && plot && opts && (
          <>
            <section aria-label="Gráfico e opções" className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div className="min-w-0">
                <div className="min-w-0 rounded-lg border border-border bg-card p-2">
                  {totalPoints === 0 ? (
                    <ErrorBox>Nenhum ponto válido para essas colunas.</ErrorBox>
                  ) : (
                    <PlotView ref={plotRef} series={series} xLabel={xLabel} yLabel={yLabel} title={title}
                      logX={logX} logY={logY} bars={bars} points={points} lines={lines}
                      lineWidth={lineWidth} barWidth={barWidth} font={font} fontSize={fontSize}
                      showFit={showFit && model !== "none"} position={position} />
                  )}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 pt-2 text-xs text-muted-foreground">
                  <span>{totalPoints} pontos plotados</span>
                  {plot.missing > 0 && <span>{plot.missing} linha(s) com valor faltante ignorada(s)</span>}
                  {plot.logDropped > 0 && (
                    <span className="text-warning-foreground">
                      <AlertTriangle className="mr-1 inline h-3 w-3" />
                      {plot.logDropped} ponto(s) com valor ≤ 0 ignorado(s) pela escala log
                    </span>
                  )}
                </div>
              </div>

              <aside aria-label="Opções do gráfico" className="space-y-4">
                <div className="space-y-2">
                  <ColSelect label="Eixo X" value={xIdx} cols={numericCols} onChange={(v) => { setXIdx(v); setXName(null); }} />
                  <ColSelect label="Eixo Y" value={yIdx} cols={numericCols} onChange={(v) => { setYIdx(v); setYName(null); }} />
                </div>
                <div className="space-y-1">
                  <Check id="bars" label="Barras" checked={bars} onChange={setBars} />
                  <Check id="points" label="Pontos" checked={points} onChange={setPoints} />
                  <Check id="lines" label="Ligar pontos" checked={lines} onChange={setLines} />
                </div>
                <Field label="Curva">
                  <Select value={model} onValueChange={(v) => setModel(v as ModelKind)}>
                    <SelectTrigger className="bg-card" aria-label="Curva"><SelectValue /></SelectTrigger>
                    <SelectContent>{MODELS.map((m) => <SelectItem key={m.v} value={m.v}>{m.label}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                {model === "poly" && (
                  <Field label="Grau">
                    <Select value={String(degree)} onValueChange={(v) => setDegree(Number(v))}>
                      <SelectTrigger className="bg-card" aria-label="Grau do polinômio"><SelectValue /></SelectTrigger>
                      <SelectContent>{[2, 3, 4, 5, 6].map((d) => <SelectItem key={d} value={String(d)}>{d}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                )}
                <Button size="sm" variant="outline" className="w-full" onClick={() => plotRef.current?.downloadPng()}>
                  <Download /> Baixar PNG
                </Button>
              </aside>
            </section>

            <section aria-label="Opções avançadas" className="space-y-2">
              <p className="text-sm font-medium">Opções avançadas <span className="font-normal text-muted-foreground">(clique para expandir):</span></p>
              <Drawer title="Leitura do arquivo">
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
                <Field label="Linhas do cabeçalho">
                  <Select value={String(headerCount)} onValueChange={(v) => { const n = Number(v); changeOpts({ header: n > 0, headerLines: n }); }}>
                    <SelectTrigger className="bg-card" aria-label="Linhas do cabeçalho"><SelectValue /></SelectTrigger>
                    <SelectContent>{Array.from({ length: Math.max(11, headerCount + 1) }, (_, n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              </Drawer>
              <Drawer title="Títulos e rótulos">
                <Field label="Título do gráfico"><Input aria-label="Título do gráfico" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sem título" /></Field>
                <Field label="Nome do eixo X"><Input aria-label="Nome do eixo X" value={xLabel} onChange={(e) => setXName(e.target.value)} /></Field>
                <Field label="Nome do eixo Y"><Input aria-label="Nome do eixo Y" value={yLabel} onChange={(e) => setYName(e.target.value)} /></Field>
              </Drawer>
              <Drawer title="Escalas e agrupamento">
                <Field label="Agrupar por">
                  <Select value={groupIdx === null ? NONE : String(groupIdx)} onValueChange={(v) => setGroupIdx(v === NONE ? null : Number(v))}>
                    <SelectTrigger className="bg-card" aria-label="Agrupar por"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Sem agrupamento</SelectItem>
                      {groupCols.map((c) => <SelectItem key={c.index} value={String(c.index)}>{c.name} ({c.distinct} valores)</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="flex items-end pb-2"><Check id="logx" label="Eixo X em log" checked={logX} onChange={setLogX} /></div>
                <div className="flex items-end pb-2"><Check id="logy" label="Eixo Y em log" checked={logY} onChange={setLogY} /></div>
              </Drawer>
              <Drawer title="Estilo e aparência">
                <NumSelect label="Fonte" value={font} options={FONT_OPTIONS} onChange={(v) => setFont(v as keyof typeof FONTS)} />
                <NumSelect label="Tamanho da fonte" value={String(fontSize)} options={range(8, 20).map((n) => ({ v: String(n), label: String(n) }))} onChange={(v) => setFontSize(Number(v))} />
                <NumSelect label="Paleta de cores" value={palette} options={PALETTE_OPTIONS} onChange={(v) => setPalette(v as keyof typeof PALETTES)} />
                <NumSelect label="Espessura da linha" value={String(lineWidth)} options={range(1, 5).map((n) => ({ v: String(n), label: `${n} px` }))} onChange={(v) => setLineWidth(Number(v))} />
                <NumSelect label="Largura das barras" value={String(barWidth)} options={[10, 20, 40, 60, 80, 100].map((n) => ({ v: String(n), label: `${n}%` }))} onChange={(v) => setBarWidth(Number(v))} />
              </Drawer>
            </section>
          </>
        )}

        {hasData && model !== "none" && series.length > 0 && (
          <section className="min-w-0 rounded-lg border border-border bg-card">
            <h2 className="border-b border-border px-5 py-3 text-sm font-semibold">Resultado do ajuste — {MODELS.find((m) => m.v === model)?.label}{model === "poly" ? ` (grau ${degree})` : ""}</h2>
            {failed.length > 0 && (
              <div className="px-5 pt-3">
                <ErrorBox>Não foi possível ajustar {failed.length === series.length ? "a curva" : `${failed.length} grupo(s)`}. Nenhuma curva é mostrada para esses casos.</ErrorBox>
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
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border px-5 py-3">
              <Check id="showfit" label="Mostrar no gráfico" checked={showFit} onChange={setShowFit} />
              {showFit && (
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-normal">Posição</Label>
                  <Select value={position} onValueChange={(v) => setPosition(v as FitPosition)}>
                    <SelectTrigger className="h-8 w-44 bg-card" aria-label="Posição"><SelectValue /></SelectTrigger>
                    <SelectContent>{POSITION_OPTIONS.map((p) => <SelectItem key={p.v} value={p.v}>{p.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </section>
        )}

        {table && table.columns.length > 0 && (
          <details className="group min-w-0 rounded-lg border border-border bg-card">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-3">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Ver tabela de dados</span>
              <span className="text-xs text-muted-foreground">({table.rowCount} linhas · {table.columns.length} colunas)</span>
              <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <div className="overflow-x-auto border-t border-border">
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
                  {table.dataRows.slice(0, 50).map((r, i) => (
                    <tr key={i} className="border-b border-border last:border-b-0 even:bg-muted/40">
                      {table.columns.map((c) => (
                        <td key={c.index} className={`whitespace-nowrap px-3 py-1.5 ${c.type === "numeric" ? "text-right" : ""} ${c.ignored ? "opacity-50" : ""}`}>{r[c.index]}</td>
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
  { v: "default", label: "Padrão" },
  { v: "classic", label: "Clássica (artigo)" },
  { v: "corporate", label: "Corporativa" },
  { v: "technical", label: "Técnica" },
];
const PALETTE_OPTIONS = [
  { v: "balanced", label: "Padrão" },
  { v: "soft", label: "Suave" },
  { v: "contrast", label: "Alto contraste" },
];
const POSITION_OPTIONS: { v: FitPosition; label: string }[] = [
  { v: "top-right", label: "Superior direito" },
  { v: "top-center", label: "Superior central" },
  { v: "top-left", label: "Superior esquerdo" },
  { v: "bottom-right", label: "Inferior direito" },
  { v: "bottom-center", label: "Inferior central" },
  { v: "bottom-left", label: "Inferior esquerdo" },
];

function Drawer({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-lg border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm">
        <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-90" />
        {title}
      </summary>
      <div className="grid gap-3 border-t border-border px-4 py-3 sm:grid-cols-3">{children}</div>
    </details>
  );
}

function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="cursor-pointer text-sm font-normal">{label}</Label>
    </div>
  );
}

function NumSelect({ label, value, options, onChange }: { label: string; value: string; options: { v: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="bg-card" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o.v} value={o.v}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
    </Field>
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

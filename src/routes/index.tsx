import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState, type DragEvent } from "react";
import { AlertTriangle, Download, FileUp, FlaskConical, ClipboardPaste, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildTable, detectOptions, groupCandidates, type DecimalSep, type Delimiter, type ParseOptions } from "@/lib/table-parse";
import { fitModel, fmt, type ModelKind } from "@/lib/regression";
import { buildPlotData, PALETTE } from "@/lib/plot-data";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { PlotView, type PlotHandle, type Series } from "@/components/analysis/PlotView";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dispersa — análise de dados tabulares no navegador" },
      { name: "description", content: "Carregue um CSV, visualize a dispersão e ajuste regressões. Tudo processado no seu navegador." },
      { property: "og:title", content: "Dispersa — análise de dados tabulares" },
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

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-border px-5 py-5 last:border-b-0">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary font-mono text-[11px] text-primary-foreground">{n}</span>
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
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
        color: PALETTE[i % PALETTE.length]!,
        fit: fitModel(model, g.xs, g.ys, degree),
      })) ?? [],
    [plot, model, degree],
  );

  const colName = (i: number | null) => (i === null ? "" : (table?.columns[i]?.name ?? ""));
  const totalPoints = series.reduce((a, s) => a + s.xs.length, 0);
  const failed = series.filter((s) => s.fit && !s.fit.ok);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-5 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
              <rect width="32" height="32" rx="7" className="fill-primary" />
              <path d="M6 24 C 12 22, 16 12, 26 8" className="stroke-primary-foreground" strokeWidth="2" fill="none" />
              {[[8, 21], [13, 19], [17, 13], [22, 11]].map(([cx, cy]) => (
                <circle key={cx} cx={cx} cy={cy} r="1.8" className="fill-accent" />
              ))}
            </svg>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight">Dispersa</h1>
              <p className="truncate text-xs text-muted-foreground">Análise simples de dados tabulares · processado só no seu navegador</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1500px] gap-5 p-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* Painel de configuração */}
        <aside className="h-fit overflow-hidden rounded-lg border border-border bg-card lg:sticky lg:top-5">
          <Section n={1} title="Dados">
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
              onKeyDown={(e) => e.key === "Enter" && fileInput.current?.click()}
              className={`cursor-pointer rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors ${dragging ? "border-primary bg-secondary" : "border-border hover:border-primary/60"}`}
            >
              <FileUp className="mx-auto mb-2 h-6 w-6 text-primary" />
              <p className="text-sm font-medium">Clique ou arraste um arquivo</p>
              <p className="text-xs text-muted-foreground">.csv, .txt ou .tsv</p>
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
            <div className="grid gap-2">
              <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}>
                <ClipboardPaste /> Colar dados
              </Button>
              <Button variant="outline" size="sm" onClick={() => loadText(SAMPLE_DATA, "Dados de exemplo")}>
                <FlaskConical /> Carregar dados de exemplo
              </Button>
            </div>
            {pasteOpen && (
              <div className="space-y-2">
                <Textarea
                  aria-label="Colar dados"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Cole aqui os dados (por exemplo, copiados de uma planilha)"
                  className="h-32 font-mono text-xs"
                />
                <Button size="sm" className="w-full" onClick={() => loadText(pasteText, "Dados colados")}>
                  Usar dados colados
                </Button>
              </div>
            )}
            {loadError && <ErrorBox>{loadError}</ErrorBox>}
            {source && opts && detected && (
              <div className="space-y-3 rounded-md bg-secondary p-3">
                <p className="truncate text-xs">
                  <span className="text-muted-foreground">Fonte: </span>
                  <span className="font-medium">{source}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Detectado: {delimName(detected.delimiter)}, decimal “{detected.decimal}”, {detected.header ? "com" : "sem"} cabeçalho. Ajuste se necessário:
                </p>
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
                <Toggle id="hdr" label="Primeira linha é cabeçalho" checked={opts.header} onChange={(v) => changeOpts({ header: v })} />
              </div>
            )}
          </Section>

          {table && !table.error && (
            <>
              <Section n={2} title="Colunas">
                <ColSelect label="Eixo X" value={xIdx} cols={numericCols} onChange={setXIdx} />
                <ColSelect label="Eixo Y" value={yIdx} cols={numericCols} onChange={setYIdx} />
                <Field label="Agrupar por (opcional)">
                  <Select value={groupIdx === null ? NONE : String(groupIdx)} onValueChange={(v) => setGroupIdx(v === NONE ? null : Number(v))}>
                    <SelectTrigger aria-label="Agrupar por"><SelectValue /></SelectTrigger>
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
              </Section>
              <Section n={3} title="Gráfico">
                <Toggle id="lines" label="Ligar pontos com linhas" checked={lines} onChange={setLines} />
                <Toggle id="logx" label="Eixo X logarítmico" checked={logX} onChange={setLogX} />
                <Toggle id="logy" label="Eixo Y logarítmico" checked={logY} onChange={setLogY} />
              </Section>
              <Section n={4} title="Regressão">
                <Field label="Modelo">
                  <Select value={model} onValueChange={(v) => setModel(v as ModelKind)}>
                    <SelectTrigger aria-label="Modelo"><SelectValue /></SelectTrigger>
                    <SelectContent>{MODELS.map((m) => <SelectItem key={m.v} value={m.v}>{m.label}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                {model === "poly" && (
                  <Field label="Grau do polinômio">
                    <Select value={String(degree)} onValueChange={(v) => setDegree(Number(v))}>
                      <SelectTrigger aria-label="Grau do polinômio"><SelectValue /></SelectTrigger>
                      <SelectContent>{[2, 3, 4, 5, 6].map((d) => <SelectItem key={d} value={String(d)}>{d}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                )}
                {model !== "none" && <Toggle id="res" label="Mostrar gráfico de resíduos" checked={residuals} onChange={setResiduals} />}
              </Section>
            </>
          )}
        </aside>

        {/* Área principal */}
        <div className="min-w-0 space-y-5">
          {!table && (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card p-10 text-center">
              <FileUp className="mb-3 h-8 w-8 text-muted-foreground" />
              <h2 className="text-lg font-semibold">Comece carregando uma tabela</h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Qualquer área, qualquer cabeçalho. O separador, o formato decimal e o cabeçalho são detectados automaticamente. Seus dados não saem deste computador.
              </p>
              <Button className="mt-5" onClick={() => loadText(SAMPLE_DATA, "Dados de exemplo")}>
                <FlaskConical /> Experimentar com dados de exemplo
              </Button>
            </div>
          )}

          {table?.error && <ErrorBox>{table.error}</ErrorBox>}

          {table && !table.error && plot && (
            <div className="rounded-lg border border-border bg-card">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-5 py-3">
                <h2 className="truncate text-sm font-semibold">
                  {colName(yIdx)} <span className="font-normal text-muted-foreground">vs</span> {colName(xIdx)}
                </h2>
                <Button size="sm" variant="outline" onClick={() => plotRef.current?.downloadPng()}>
                  <Download /> Baixar PNG
                </Button>
              </div>
              <div className="p-3">
                {totalPoints === 0 ? (
                  <ErrorBox>Nenhum ponto válido para essas colunas.</ErrorBox>
                ) : (
                  <PlotView ref={plotRef} series={series} xLabel={colName(xIdx)} yLabel={colName(yIdx)} logX={logX} logY={logY} lines={lines} showResiduals={residuals && model !== "none"} />
                )}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border px-5 py-2 font-mono text-xs text-muted-foreground">
                <span>{totalPoints} pontos plotados</span>
                {plot.missing > 0 && <span>{plot.missing} linha(s) com valor faltante ignorada(s)</span>}
                {plot.logDropped > 0 && (
                  <span className="text-warning-foreground">
                    <AlertTriangle className="mr-1 inline h-3 w-3" />
                    {plot.logDropped} ponto(s) com valor ≤ 0 ignorado(s) pela escala log
                  </span>
                )}
                <span className="ml-auto">Arraste para dar zoom · duplo clique para voltar</span>
              </div>
            </div>
          )}

          {table && !table.error && model !== "none" && series.length > 0 && (
            <div className="rounded-lg border border-border bg-card">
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
                            <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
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
            </div>
          )}

          {table && table.columns.length > 0 && (
            <div className="rounded-lg border border-border bg-card">
              <div className="border-b border-border px-5 py-3">
                <h2 className="text-sm font-semibold">Prévia dos dados</h2>
                <p className="text-xs text-muted-foreground">
                  {table.rowCount} linhas · {table.columns.length} colunas · primeiras 10 linhas
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      {table.columns.map((c) => (
                        <th key={c.index} className={`whitespace-nowrap border-b border-border px-3 py-2 text-left font-medium ${c.ignored ? "opacity-50" : ""}`}>
                          <div>{c.name}</div>
                          <div className="mt-0.5 font-mono text-[10px] font-normal uppercase tracking-wide text-muted-foreground">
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
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function ColSelect({ label, value, cols, onChange }: { label: string; value: number | null; cols: { index: number; name: string }[]; onChange: (v: number) => void }) {
  return (
    <Field label={label}>
      <Select {...(value === null ? {} : { value: String(value) })} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger aria-label={label}><SelectValue placeholder="Escolha uma coluna numérica" /></SelectTrigger>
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

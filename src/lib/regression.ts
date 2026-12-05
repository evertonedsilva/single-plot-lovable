export type ModelKind = "none" | "linear" | "poly" | "exp" | "power" | "logistic";

export type FitResult =
  | {
      ok: true;
      params: number[];
      predict: (x: number) => number;
      equation: string;
      r2: number;
      n: number;
      note: string | null;
    }
  | { ok: false; reason: string; n: number };

export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i] ?? 0]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    if (Math.abs(M[piv]![c]!) < 1e-300) return null;
    [M[c], M[piv]] = [M[piv]!, M[c]!];
    const rowC = M[c]!;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const rowR = M[r]!;
      const f = rowR[c]! / rowC[c]!;
      if (f === 0) continue;
      for (let k = c; k <= n; k++) rowR[k] = rowR[k]! - f * rowC[k]!;
    }
  }
  const x = M.map((row, i) => row[n]! / row[i]!);
  return x.every(Number.isFinite) ? x : null;
}

export function rSquared(xs: number[], ys: number[], f: (x: number) => number): number {
  const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
  let ssr = 0;
  let sst = 0;
  xs.forEach((x, i) => {
    const y = ys[i]!;
    ssr += (y - f(x)) ** 2;
    sst += (y - mean) ** 2;
  });
  return sst === 0 ? (ssr === 0 ? 1 : 0) : 1 - ssr / sst;
}

export function fmt(v: number): string {
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-3) {
    const [m, e] = v.toExponential(3).split("e");
    return `${Number(m)}×10^${Number(e)}`;
  }
  return String(Number(v.toPrecision(4)));
}

const signed = (v: number) => (v < 0 ? ` − ${fmt(-v)}` : ` + ${fmt(v)}`);

function linearFit(xs: number[], ys: number[]): [number, number] | null {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  xs.forEach((x, i) => {
    sxy += (x - mx) * (ys[i]! - my);
    sxx += (x - mx) ** 2;
  });
  if (sxx === 0) return null;
  const b = sxy / sxx;
  return [my - b * mx, b];
}

function binom(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

function polyFit(xs: number[], ys: number[], deg: number): FitResult {
  const n = xs.length;
  if (n <= deg) return { ok: false, reason: `At least ${deg + 1} points are required.`, n };
  const m = xs.reduce((a, b) => a + b, 0) / n;
  const s = Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / n) || 1;
  const k = deg + 1;
  const A = Array.from({ length: k }, () => Array<number>(k).fill(0));
  const b = Array<number>(k).fill(0);
  xs.forEach((x, i) => {
    const t = (x - m) / s;
    const pw = Array.from({ length: 2 * k }, (_, p) => t ** p);
    for (let r = 0; r < k; r++) {
      b[r] = b[r]! + pw[r]! * ys[i]!;
      for (let c = 0; c < k; c++) A[r]![c] = A[r]![c]! + pw[r + c]!;
    }
  });
  const c = solveLinear(A, b);
  if (!c)
    return {
      ok: false,
      reason: "Singular system: not enough distinct X values for this degree.",
      n,
    };
  const predict = (x: number) => {
    const t = (x - m) / s;
    return c.reduce((acc, ci, p) => acc + ci * t ** p, 0);
  };
  // Expand into raw coefficients for display.
  const raw = Array<number>(k).fill(0);
  for (let p = 0; p < k; p++)
    for (let j = 0; j <= p; j++)
      raw[j] = raw[j]! + (c[p]! / s ** p) * binom(p, j) * (-m) ** (p - j);
  let eq = "y = ";
  for (let p = deg; p >= 0; p--) {
    const v = raw[p]!;
    const term = p === 0 ? "" : p === 1 ? "·x" : `·x^${p}`;
    eq += p === deg ? `${fmt(v)}${term}` : `${signed(v)}${term}`;
  }
  return {
    ok: true,
    params: raw,
    predict,
    equation: eq,
    r2: rSquared(xs, ys, predict),
    n,
    note: null,
  };
}

type Model = (x: number, p: number[]) => number;

export function levenbergMarquardt(
  f: Model,
  xs: number[],
  ys: number[],
  p0: number[],
  maxIter = 500,
): { p: number[]; converged: boolean; sse: number } {
  const sseOf = (p: number[]) => xs.reduce((a, x, i) => a + (ys[i]! - f(x, p)) ** 2, 0);
  let p = p0.slice();
  let sse = sseOf(p);
  if (!Number.isFinite(sse)) return { p, converged: false, sse };
  let lambda = 1e-3;
  const k = p.length;
  for (let it = 0; it < maxIter; it++) {
    const JTJ = Array.from({ length: k }, () => Array<number>(k).fill(0));
    const JTr = Array<number>(k).fill(0);
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i]!;
      const fx = f(x, p);
      const r = ys[i]! - fx;
      const J = p.map((pj, j) => {
        const h = Math.max(Math.abs(pj) * 1e-6, 1e-9);
        const q = p.slice();
        q[j] = pj + h;
        return (f(x, q) - fx) / h;
      });
      for (let a = 0; a < k; a++) {
        JTr[a] = JTr[a]! + J[a]! * r;
        for (let b = 0; b < k; b++) JTJ[a]![b] = JTJ[a]![b]! + J[a]! * J[b]!;
      }
    }
    if (!JTJ.flat().every(Number.isFinite)) return { p, converged: false, sse };
    let improved = false;
    while (lambda < 1e12) {
      const A = JTJ.map((row, a) =>
        row.map((v, b) => (a === b ? v + lambda * Math.max(v, 1e-12) : v)),
      );
      const delta = solveLinear(A, JTr);
      if (delta) {
        const pn = p.map((v, j) => v + delta[j]!);
        const sn = sseOf(pn);
        if (Number.isFinite(sn) && sn <= sse) {
          const relSse = (sse - sn) / (sse + 1e-300);
          const relStep = Math.max(...delta.map((d, j) => Math.abs(d) / (Math.abs(p[j]!) + 1e-12)));
          p = pn;
          sse = sn;
          lambda = Math.max(lambda / 10, 1e-12);
          improved = true;
          if (relSse < 1e-12 || relStep < 1e-10 || sse < 1e-300) return { p, converged: true, sse };
          break;
        }
      }
      lambda *= 10;
    }
    if (!improved) {
      // No step reduces the error: accept only if the gradient is ~0 (a true minimum).
      const g = Math.max(...JTr.map(Math.abs));
      return { p, converged: g < 1e-6 * (1 + sse), sse };
    }
  }
  return { p, converged: false, sse };
}

const GOOD_ENOUGH_R2 = 0.99999;

function nonlinear(
  f: Model,
  xs: number[],
  ys: number[],
  starts: number[][],
  eq: (p: number[]) => string,
  note: string | null,
): FitResult {
  const n = xs.length;
  let best: { p: number[]; sse: number } | null = null;
  for (const s of starts) {
    if (!s.every(Number.isFinite)) continue;
    const r = levenbergMarquardt(f, xs, ys, s);
    if (r.converged && r.p.every(Number.isFinite) && (!best || r.sse < best.sse)) best = r;
    // A start that already fits very well: skip the remaining ones.
    if (best && rSquared(xs, ys, (x) => f(x, best!.p)) >= GOOD_ENOUGH_R2) break;
  }
  if (!best)
    return {
      ok: false,
      reason: "The fit did not converge. Try another model or check the data.",
      n,
    };
  const p = best.p;
  const predict = (x: number) => f(x, p);
  const r2 = rSquared(xs, ys, predict);
  if (!Number.isFinite(r2) || r2 < 0)
    return { ok: false, reason: "The fit did not converge to a valid solution (negative R²).", n };
  return { ok: true, params: p, predict, equation: eq(p), r2, n, note };
}

export function fitModel(
  kind: ModelKind,
  xIn: number[],
  yIn: number[],
  degree = 2,
): FitResult | null {
  if (kind === "none") return null;
  let xs = xIn;
  let ys = yIn;
  if (xs.length < 2) return { ok: false, reason: "Not enough points.", n: xs.length };

  if (kind === "linear") {
    const r = linearFit(xs, ys);
    if (!r) return { ok: false, reason: "All X values are equal.", n: xs.length };
    const [a, b] = r;
    const predict = (x: number) => a + b * x;
    return {
      ok: true,
      params: [a, b],
      predict,
      equation: `y = ${fmt(b)}·x${signed(a)}`,
      r2: rSquared(xs, ys, predict),
      n: xs.length,
      note: null,
    };
  }
  if (kind === "poly") return polyFit(xs, ys, Math.min(6, Math.max(2, Math.round(degree))));

  if (kind === "exp") {
    const pos = xs.map((x, i) => [x, ys[i]!] as const).filter(([, y]) => y > 0);
    const lf =
      pos.length >= 2
        ? linearFit(
            pos.map((q) => q[0]),
            pos.map((q) => Math.log(q[1])),
          )
        : null;
    const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
    const starts = lf
      ? [
          [Math.exp(lf[0]), lf[1]],
          [meanY, 0],
        ]
      : [[meanY, 0]];
    return nonlinear(
      (x, p) => p[0]! * Math.exp(p[1]! * x),
      xs,
      ys,
      starts,
      (p) => `y = ${fmt(p[0]!)}·e^(${fmt(p[1]!)}·x)`,
      null,
    );
  }
  if (kind === "power") {
    const keep = xs.map((x, i) => i).filter((i) => xs[i]! > 0);
    const dropped = xs.length - keep.length;
    xs = keep.map((i) => xIn[i]!);
    ys = keep.map((i) => yIn[i]!);
    if (xs.length < 2)
      return { ok: false, reason: "The power model needs positive X values.", n: xs.length };
    const pos = keep.filter((i) => yIn[i]! > 0);
    const lf =
      pos.length >= 2
        ? linearFit(
            pos.map((i) => Math.log(xIn[i]!)),
            pos.map((i) => Math.log(yIn[i]!)),
          )
        : null;
    const starts = lf
      ? [
          [Math.exp(lf[0]), lf[1]],
          [1, 1],
        ]
      : [[1, 1]];
    return nonlinear(
      (x, p) => p[0]! * Math.pow(x, p[1]!),
      xs,
      ys,
      starts,
      (p) => `y = ${fmt(p[0]!)}·x^${fmt(p[1]!)}`,
      dropped ? `${dropped} point(s) with X ≤ 0 ignored` : null,
    );
  }
  // 4-parameter logistic: y = A + (B − A) / (1 + e^(−k(x − x0)))
  if (xs.length < 4)
    return { ok: false, reason: "The logistic model needs at least 4 points.", n: xs.length };
  const sorted = xs.map((x, i) => [x, ys[i]!] as const).sort((a, b) => a[0] - b[0]);
  const minX = sorted[0]![0];
  const maxX = sorted[sorted.length - 1]![0];
  const range = maxX - minX || 1;
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const lf = linearFit(xs, ys);
  const sgn = lf && lf[1] < 0 ? -1 : 1;
  const starts: number[][] = [];
  for (const q of [0.5, 0.25, 0.75, 0.1, 0.9])
    for (const kk of [4, 10, 1]) starts.push([minY, maxY, minX + q * range, (sgn * kk) / range]);
  return nonlinear(
    (x, p) => p[0]! + (p[1]! - p[0]!) / (1 + Math.exp(-p[3]! * (x - p[2]!))),
    xs,
    ys,
    starts,
    (p) =>
      `y = ${fmt(p[0]!)} + (${fmt(p[1]!)}${signed(-p[0]!)}) / (1 + e^(${fmt(-p[3]!)}·(x${signed(-p[2]!)})))`,
    null,
  );
}

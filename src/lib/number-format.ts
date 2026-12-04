export type Decimal = "." | ",";

/** Numbers in equations are always generated with a dot; show a decimal comma when asked. */
export function localizeDecimal(text: string, decimal: Decimal): string {
  return decimal === "," ? text.replace(/(\d)\.(\d)/g, "$1,$2") : text;
}

export function formatR2(r2: number, decimal: Decimal): string {
  return localizeDecimal(r2.toFixed(4), decimal);
}

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { clampSize, COLOR_PRESETS, SIZE_LIMITS } from "@/lib/chart-options";
import { PlotSizeIcon } from "@/components/analysis/custom-icons";

// Values of the "no choice" items in the column pickers.
export const NONE = "__none";
const ALL_COLS = "__all_columns";

export function Field({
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
export function InlineField({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Label className="flex shrink-0 items-center gap-1.5 text-sm font-normal">{label}</Label>
      {children}
    </div>
  );
}

/** Same columns for every row of the Options drawers, so the fields line up from one row to the next. */
export const OPTION_GRID = "grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]";

export function Drawer({
  title,
  icon,
  open,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  /** Starts open. */
  open?: boolean | undefined;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="group rounded-lg border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-[500]">
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-90" />
        {icon}
        {title}
      </summary>
      <div
        className={`grid gap-2 rounded-b-lg border-t border-border bg-muted px-3 py-2.5 ${OPTION_GRID} [&_*]:font-[500]! [&_label]:text-[11px] [&_button[role=combobox]]:h-7 [&_button[role=combobox]]:w-40 [&_button[role=combobox]]:text-xs [&_input]:h-7 [&_input]:text-xs [&_input]:md:text-xs`}
      >
        {children}
      </div>
    </details>
  );
}

export function Check({
  id,
  label,
  icon,
  checked,
  onChange,
  boxAfter,
}: {
  id: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Put the tick box after the text instead of before it. */
  boxAfter?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 py-0.5 ${boxAfter ? "justify-end" : ""}`}>
      {!boxAfter && (
        <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      )}
      <Label htmlFor={id} className="flex cursor-pointer items-center gap-1.5 text-sm font-normal">
        {icon}
        {label}
      </Label>
      {boxAfter && (
        <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      )}
    </div>
  );
}

/** Plot width or height in px: digits only, applied on Enter or when leaving the field, kept inside the limits. Empty = automatic. */
export function SizeInput({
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

export function ColorPicker({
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
export function LabeledSelect({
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

/** Column picker. With `allOption`, the list also offers "All others columns" (every numeric column except X). */
export function ColSelect({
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
    <InlineField label={label}>
      <Select
        {...(current === undefined ? {} : { value: current })}
        onValueChange={(v) => (v === ALL_COLS ? allOption?.onSelect() : onChange(Number(v)))}
      >
        <SelectTrigger className="min-w-0 flex-1 bg-card" aria-label={label}>
          <SelectValue placeholder="Choose a numeric column" />
        </SelectTrigger>
        <SelectContent>
          {allOption && (
            <SelectItem value={ALL_COLS} disabled={allOption.disabled}>
              All others columns
            </SelectItem>
          )}
          {cols.map((c) => (
            <SelectItem key={c.index} value={String(c.index)}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </InlineField>
  );
}

/** Extra Y column (Y2, Y3...): empty until chosen, can be cleared with the "None" item. */
export function OptionalColSelect({
  label,
  value,
  cols,
  disabled,
  placeholder = "Specify another",
  onChange,
}: {
  label: string;
  value: number | null;
  cols: { index: number; name: string }[];
  disabled: boolean;
  /** Text shown while nothing is chosen. */
  placeholder?: string;
  onChange: (v: number | null) => void;
}) {
  return (
    <InlineField label={label}>
      <Select
        value={value === null ? "" : String(value)}
        disabled={disabled}
        onValueChange={(v) => onChange(v === NONE ? null : Number(v))}
      >
        <SelectTrigger
          className={`min-w-0 flex-1 ${value === null ? "bg-muted" : "bg-card"}`}
          aria-label={label}
        >
          <SelectValue placeholder={placeholder} />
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
    </InlineField>
  );
}

export function ErrorBox({ children }: { children: React.ReactNode }) {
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

import "@fontsource/patrick-hand";

/** "Abc" with each letter in a different dark color, in the Patrick Hand font (SIL OFL). */
export function AbcIcon({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 select-none leading-none ${className}`}
      style={{ fontFamily: '"Patrick Hand", cursive', fontSize: 18, WebkitTextStroke: "0.6px" }}
    >
      <span className="text-blue-900 dark:text-blue-300">A</span>
      <span className="text-orange-800 dark:text-orange-300">b</span>
      <span className="text-green-800 dark:text-green-300">c</span>
    </span>
  );
}

/** A sheet of paper (A4 shape with a folded corner) with the classic solid mouse arrow in front of it. */
export function DragIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 21a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 1.4.6l3 3A2 2 0 0 1 17 7v12a2 2 0 0 1-2 2z" />
      <path d="M12 2v4a1 1 0 0 0 1 1h4" />
      <path
        d="M10.5 10.5v11l2.9-2.6 2 3.9 2.1-1-2-3.8h4z"
        style={{ fill: "currentColor", stroke: "var(--card)", strokeWidth: 2.5, paintOrder: "stroke" }}
      />
    </svg>
  );
}

/** A sheet of paper with a big ";" (the delimiter the file reader detects), drawn like a mono-font semicolon with round dots. */
export function ReadIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="3 1 18 22"
      width={17}
      height={21}
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5" />
      <circle cx="12.2" cy="10.6" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="12.2" cy="14.8" r="1.7" fill="currentColor" stroke="none" />
      <path d="M12.4 15.6l-1.8 3.8" strokeWidth={1.8} />
    </svg>
  );
}

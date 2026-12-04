import "@fontsource/patrick-hand";

/** "Abc" with each letter in a different dark color, in the Patrick Hand font (SIL OFL). */
export function AbcIcon({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 select-none leading-none ${className}`}
      style={{ fontFamily: '"Patrick Hand", cursive', fontSize: 26, WebkitTextStroke: "0.6px" }}
    >
      <span className="text-blue-900 dark:text-blue-300">A</span>
      <span className="text-orange-800 dark:text-orange-300">b</span>
      <span className="text-green-800 dark:text-green-300">c</span>
    </span>
  );
}

/** A square (the drop area) with the classic solid mouse arrow in front of it. */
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
      <rect x="3" y="3" width="15" height="15" rx="2" />
      <path
        d="M10.5 10.5v11l2.9-2.6 2 3.9 2.1-1-2-3.8h4z"
        style={{ fill: "currentColor", stroke: "var(--card)", strokeWidth: 2.5, paintOrder: "stroke" }}
      />
    </svg>
  );
}

/** A sheet of paper with ".;" over "tab": the delimiters the file reader detects. */
export function ReadIcon({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 select-none flex-col items-center justify-end font-mono font-extrabold leading-none ${className}`}
      style={{ width: 26, height: 31, paddingBottom: 4, boxSizing: "border-box" }}
    >
      <svg
        className="absolute inset-0"
        style={{ width: "100%", height: "100%" }}
        viewBox="3 1 18 22"
        preserveAspectRatio="none"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          vectorEffect="non-scaling-stroke"
          d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"
        />
        <path vectorEffect="non-scaling-stroke" d="M14 2v5a1 1 0 0 0 1 1h5" />
      </svg>
      <span style={{ position: "relative", fontSize: 11, letterSpacing: 1 }}>.;</span>
      <span style={{ position: "relative", fontSize: 8 }}>tab</span>
    </span>
  );
}

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All data parsing and fitting runs in the browser (src/lib/table-parse.ts, src/lib/regression.ts); no backend. Why: user requires data never leaves the device.
- Never hard-code column names or dataset themes in logic; detection is generic. Why: app must work for any domain.
- Plotly is loaded via dynamic import inside useEffect (src/components/analysis/PlotView.tsx). Why: it is browser-only and must not run during SSR.
- Plot backgrounds, axes and typography resolve the global CSS theme tokens in the browser. Why: the chart must match the page theme without a separate color system.
- Non-linear fits use Levenberg–Marquardt and must return ok:false instead of a bad result when not converged or R² < 0.
- Chart trace composition and presentation defaults live in browser-safe src/lib/chart-options.ts; PlotView resolves semantic palette tokens and renders them. Why: combine bars, points, connecting lines and fits without duplicating display rules.
- Multi-row headers use the last skipped row for column labels, with heuristic detection and an editable count. Why: support generic files while allowing correction of ambiguous metadata.

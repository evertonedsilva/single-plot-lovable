import type { Dispatch, DragEvent, SetStateAction } from "react";
import { ClipboardPaste, FlaskConical, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { DragIcon } from "@/components/analysis/custom-icons";
import { ErrorBox } from "@/components/analysis/form-controls";

interface Props {
  hasData: boolean;
  source: string | null;
  dragging: boolean;
  setDragging: (v: boolean) => void;
  onDrop: (e: DragEvent) => void;
  onUpload: () => void;
  pasteOpen: boolean;
  setPasteOpen: Dispatch<SetStateAction<boolean>>;
  pasteText: string;
  setPasteText: (v: string) => void;
  loadText: (raw: string, name: string) => void;
  loadError: string | null;
}

/** Where the data comes in: drop a file, upload one, paste text or load the example. */
export function DataLoader({
  hasData,
  source,
  dragging,
  setDragging,
  onDrop,
  onUpload,
  pasteOpen,
  setPasteOpen,
  pasteText,
  setPasteText,
  loadText,
  loadError,
}: Props) {
  const fileButton = (
    <Button variant="outline" size="sm" onClick={() => onUpload()}>
      <Upload /> Upload
    </Button>
  );

  return (
    <section aria-label="Load data" className="space-y-3">
      {hasData ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className="flex flex-wrap items-center gap-2"
        >
          <span
            className={`inline-flex h-8 items-center rounded-md border-2 border-dashed px-3 text-sm font-semibold transition-colors ${dragging ? "border-primary bg-secondary" : "border-input bg-white text-black"}`}
          >
            Drop file here
          </span>
          {fileButton}
          <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}>
            <ClipboardPaste /> Paste
          </Button>
          <Button variant="outline" size="sm" onClick={() => loadText(SAMPLE_DATA, "Example data")}>
            <FlaskConical /> Example
          </Button>
          {source && (
            <span className="min-w-0 truncate text-xs text-muted-foreground">{source}</span>
          )}
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`mx-auto flex w-fit max-w-full flex-col items-center gap-6 rounded-lg border-2 border-dashed px-8 py-8 text-center transition-colors ${dragging ? "border-primary bg-secondary" : "border-input bg-card"}`}
        >
          <div className="flex flex-col items-center gap-2">
            <DragIcon className="h-16 w-16 shrink-0 text-primary" />
            <p className="text-2xl font-bold">Drop file here</p>
            <p className="text-sm text-muted-foreground">.csv, .txt or .tsv</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {fileButton}
            <Button variant="outline" size="sm" onClick={() => setPasteOpen((v) => !v)}>
              <ClipboardPaste /> Paste
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => loadText(SAMPLE_DATA, "Example data")}
            >
              <FlaskConical /> Example
            </Button>
          </div>
        </div>
      )}
      {pasteOpen && (
        <div className="space-y-2">
          <Textarea
            aria-label="Paste data"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste your data here (for example, copied from a spreadsheet)"
            className="h-32 font-mono text-xs"
          />
          <Button size="sm" onClick={() => loadText(pasteText, "Pasted data")}>
            Use pasted data
          </Button>
        </div>
      )}
      {loadError && <ErrorBox>{loadError}</ErrorBox>}
    </section>
  );
}

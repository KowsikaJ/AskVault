import { useState } from "react";
import { Source } from "./api";

export default function SourceList({ sources }: { sources: Source[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const selected = open === null ? null : sources[open];

  return (
    <>
      <div className="sources">
        <span>Sources:</span>
        {sources.map((s, i) => (
          <button type="button" className="chip" key={`${s.source}-${s.page}`}
            aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
            {s.source}, page {s.page}
          </button>
        ))}
      </div>
      {selected && (
        <blockquote className="passage">
          {selected.text || "No text was saved for this older answer."}
        </blockquote>
      )}
    </>
  );
}

import React from "react";
import { Note } from "c-interpreter/lib/interpreter/notes";
import { getSourceRange, SourceRange } from "./utils/executionSource";

interface NotesPanelProps {
  notes: Note[];
  source: string | null;
  // Where a note without a source span of its own points: its step's statement.
  statementRange: (step: number) => SourceRange | null;
  onHighlight: (range: SourceRange | null) => void;
  onJump: (step: number, range: SourceRange | null) => void;
}

const KIND_LABEL: Record<Note["kind"], [string, string]> = {
  "implementation-defined": ["implementation-defined", "text-bg-info"],
  "string-literal-identity": ["string literals", "text-bg-warning"],
  "unspecified-order": ["unspecified order", "text-bg-warning"],
  unsequenced: ["undefined behaviour", "text-bg-danger"],
};

// One range covering every span the note names, in the execution source.
export function noteRange(
  note: Note,
  source: string | null,
  fallback: SourceRange | null,
): SourceRange | null {
  if (source === null) return fallback;
  const ranges = note.ranges
    .map((span) => getSourceRange(span, source))
    .filter((range): range is SourceRange => range !== null);
  if (ranges.length === 0) return fallback;
  return {
    from: Math.min(...ranges.map((r) => r.from)),
    to: Math.max(...ranges.map((r) => r.to)),
  };
}

const when = (note: Note): string => {
  if (note.phase === "static") return "before execution";
  const first = `first at step ${note.firstStep}`;
  if (note.count === 1) return first;
  return `${first}, ×${note.count}, last at step ${note.lastStep}`;
};

export default function NotesPanel({
  notes,
  source,
  statementRange,
  onHighlight,
  onJump,
}: NotesPanelProps) {
  if (notes.length === 0) return null;
  return (
    <section className="card mt-2" aria-label="Notes">
      <div className="card-header py-2 d-flex align-items-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          fill="currentColor"
          className="bi bi-info-circle flex-shrink-0 me-2"
          viewBox="0 0 16 16"
        >
          <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16" />
          <path d="m8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0" />
        </svg>
        <strong>Notes</strong>
        <span className="badge text-bg-secondary ms-2">{notes.length}</span>
      </div>
      <div className="list-group list-group-flush">
        {notes.map((note, i) => {
          const range = noteRange(note, source, statementRange(note.firstStep));
          const [label, badge] = KIND_LABEL[note.kind];
          return (
            <button
              key={i}
              type="button"
              className="list-group-item list-group-item-action text-start"
              title="Highlight in Execution source; click to jump to the step"
              onMouseEnter={() => onHighlight(range)}
              onMouseLeave={() => onHighlight(null)}
              onFocus={() => onHighlight(range)}
              onBlur={() => onHighlight(null)}
              onClick={() => onJump(note.firstStep, range)}
            >
              <div className="small text-secondary mb-1">
                <span className={"badge " + badge + " me-2"}>{label}</span>
                {when(note)}
              </div>
              <div style={{ whiteSpace: "pre-wrap" }}>{note.message}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

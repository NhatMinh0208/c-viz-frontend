import React from "react";
import { StatementContext } from "./utils/statement-context";
import { SourceRange } from "./utils/executionSource";

interface StatementBreadcrumbProps {
  context: StatementContext | null;
  recorded: boolean;
  finished: boolean;
  stopped: boolean;
  onHighlight: (range: SourceRange | null) => void;
}

export default function StatementBreadcrumb({
  context,
  recorded,
  finished,
  stopped,
  onHighlight,
}: StatementBreadcrumbProps) {
  return (
    <section
      className="card mb-1 border-primary-subtle"
      aria-label="Current statement"
    >
      <div className="card-header py-1 small">
        {stopped ? "Stopped at" : "Current statement"}
      </div>
      {context ? (
        <button
          type="button"
          className="btn btn-light text-start rounded-0 p-2"
          aria-label="Highlight current statement"
          title="Highlight this statement in Execution source"
          onMouseEnter={() => onHighlight(context.range)}
          onMouseLeave={() => onHighlight(null)}
          onFocus={() => onHighlight(context.range)}
          onBlur={() => onHighlight(null)}
          onClick={() => onHighlight(context.range)}
        >
          <span className="d-block small text-secondary mb-1">
            {context.functionName ? `${context.functionName} · ` : ""}
            Line {context.line}:{context.column}
          </span>
          <code
            className="d-block"
            style={{
              whiteSpace: "pre-wrap",
              maxHeight: "8em",
              overflowY: "auto",
            }}
          >
            {context.text}
          </code>
        </button>
      ) : (
        <div className="p-2 small text-secondary">
          {!recorded
            ? "Run a program to follow its statements."
            : finished
              ? "Execution finished."
              : "No active source statement."}
        </div>
      )}
    </section>
  );
}

import interpreter from "c-interpreter";
import { BaseNode } from "c-interpreter/lib/ast/types";
import { RuntimeConfig } from "c-interpreter/lib/config";
import { isASTNode } from "c-interpreter/lib/interpreter/agenda";

export interface ExecutionSource {
  original: string;
  text: string;
}

export interface SourceRange {
  from: number;
  to: number;
}

export function startExecution(
  original: string,
  config: Partial<RuntimeConfig> = {},
) {
  const runtime = interpreter.run(original, config);
  const root = runtime.agenda.peek();
  // Capture the parser input before the first step consumes the root.
  if (
    !isASTNode(root) ||
    root.type !== "TranslationUnit" ||
    root.start.offset !== 0 ||
    root.end.offset !== root.src.length
  ) {
    throw new Error(
      "Execution source unavailable: expected a complete translation unit.",
    );
  }
  return { runtime, source: { original, text: root.src } };
}

export function getSourceRange(
  node: Pick<BaseNode, "start" | "end" | "src">,
  source: string,
): SourceRange | null {
  const { start, end, src } = node;
  const from = start.offset;
  const to = end.offset;
  if (
    ![start.line, start.column, end.line, end.column].every(
      (value) => Number.isInteger(value) && value > 0,
    ) ||
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    from >= to ||
    to > source.length ||
    source.slice(from, to) !== src
  ) {
    return null;
  }
  return { from, to };
}

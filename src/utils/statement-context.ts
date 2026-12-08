import { AgendaItem, isASTNode } from "c-interpreter/lib/interpreter/agenda";
import { Runtime } from "c-interpreter/lib/interpreter/runtime";
import { getSourceRange, SourceRange } from "./executionSource";

export interface StatementContext {
  text: string;
  range: SourceRange;
  line: number;
  column: number;
  functionName: string | null;
}

const statementTypes = new Set([
  "Declaration",
  "TypedefDeclaration",
  "ExpressionStatement",
  "JumpStatementReturn",
  "JumpStatementBreak",
  "JumpStatementContinue",
  "SelectionStatementIf",
  "SelectionStatementSwitch",
  "IterationStatementWhile",
  "IterationStatementDoWhile",
  "IterationStatementFor",
  "LabeledStatementCase",
  "LabeledStatementDefault",
]);

/** Frontend-only provenance, parallel to the live agenda's entries. */
export class StatementTracker {
  private readonly origins: (StatementContext | null)[];
  private readonly functions: { name: string; range: SourceRange }[] = [];

  constructor(
    private readonly runtime: Runtime,
    private readonly source: string,
  ) {
    const root = runtime.agenda.peek();
    if (isASTNode(root) && root.type === "TranslationUnit") {
      for (const node of root.value) {
        if (node.type !== "FunctionDefinition") continue;
        const range = getSourceRange(node, source);
        if (range) this.functions.push({ name: node.identifier, range });
      }
    }
    this.origins = runtime.agenda
      .getArr()
      .map((item) => this.origin(item, null));
  }

  get current(): StatementContext | null {
    if (this.runtime.exitCode !== undefined) return null;
    return this.origins[this.origins.length - 1] ?? null;
  }

  private origin(item: AgendaItem, parent: StatementContext | null) {
    if (!isASTNode(item) || !statementTypes.has(item.type)) return parent;
    const rawRange = getSourceRange(item, this.source);
    const text = item.src.trim();
    if (!rawRange || !text) return parent;
    // Parser spans also consume whitespace after the statement.
    const from = rawRange.from + item.src.indexOf(text);
    const range = { from, to: from + text.length };
    const preceding = this.source.slice(0, from);
    return {
      text,
      range,
      line: preceding.split("\n").length,
      column: from - preceding.lastIndexOf("\n"),
      functionName:
        this.functions.find(
          (fn) => fn.range.from <= range.from && range.to <= fn.range.to,
        )?.name ?? null,
    };
  }

  next(): void {
    const agenda = this.runtime.agenda;
    const parent = this.current;
    const methods = ["push", "pushAsLvalue", "pop"] as const;
    const descriptors = methods.map((key) =>
      Object.getOwnPropertyDescriptor(agenda, key),
    );
    const { push, pushAsLvalue, pop } = agenda;

    // Observe every push/pop, including return/break/continue unwinding.
    agenda.push = (item) => {
      push.call(agenda, item);
      this.origins.push(this.origin(item, parent));
    };
    agenda.pushAsLvalue = (item) => {
      pushAsLvalue.call(agenda, item);
      this.origins.push(this.origin(item, parent));
    };
    agenda.pop = () => {
      const item = pop.call(agenda);
      this.origins.pop();
      return item;
    };
    try {
      this.runtime.next();
    } finally {
      methods.forEach((key, i) => {
        const descriptor = descriptors[i];
        if (descriptor) Object.defineProperty(agenda, key, descriptor);
        else Reflect.deleteProperty(agenda, key);
      });
    }
  }
}

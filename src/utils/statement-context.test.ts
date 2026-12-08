import interpreter from "c-interpreter";
import { AgendaItem } from "c-interpreter/lib/interpreter/agenda";
import { StatementContext, StatementTracker } from "./statement-context";
import { startExecution } from "./executionSource";

function record(source: string) {
  const execution = startExecution(source);
  const runtime = execution.runtime;
  const tracker = new StatementTracker(runtime, execution.source.text);
  const steps: {
    item: AgendaItem;
    context: StatementContext | null;
    depth: number;
  }[] = [];
  for (let i = 0; runtime.exitCode === undefined && i < 1000; i++) {
    steps.push({
      item: runtime.agenda.peek(),
      context: tracker.current,
      depth: runtime.functionCalls.size(),
    });
    tracker.next();
  }
  expect(runtime.exitCode).toBeDefined();
  expect(tracker.current).toBeNull();
  return steps;
}

test("retains the first statement through increment, assignment, and cleanup", () => {
  const steps = record(
    "int main() { int a = 1, b = 0; b = a++; b = ++a; return b; }",
  );
  const index = steps.findIndex(({ item }) => item.type === "IncrDecr");
  expect(steps.slice(index, index + 3).map(({ item }) => item.type)).toEqual([
    "IncrDecr",
    "Assign",
    "Pop",
  ]);
  expect(
    steps.slice(index, index + 3).map(({ context }) => context?.text),
  ).toEqual(["b = a++;", "b = a++;", "b = a++;"]);
  expect(steps[index + 3].context?.text).toBe("b = ++a;");
  expect(
    steps
      .filter(({ item }) => item.type === "IncrDecr")
      .map(({ context }) => context?.text),
  ).toEqual(["b = a++;", "b = ++a;"]);
  expect(steps[index].context?.functionName).toBe("main");
});

test("restores callers through recursion and implicit void returns", () => {
  const steps = record(`
int f(int n) { if (n) return f(n - 1) + 1; return 0; }
void show(void) { print(1); }
int main(void) { int b; b = f(2); show(); b++; return b; }
`);
  const returns = steps.filter(
    ({ item }) => item.type === "BinaryOp" && item.op === "+",
  );
  expect(
    returns.map(({ context, depth }) => [
      context?.text,
      context?.functionName,
      depth,
    ]),
  ).toEqual([
    ["return f(n - 1) + 1;", "f", 3],
    ["return f(n - 1) + 1;", "f", 2],
  ]);
  expect(
    steps.some(
      ({ item, context, depth }) =>
        item.type === "Assign" &&
        context?.text === "b = f(2);" &&
        context.functionName === "main" &&
        depth === 1,
    ),
  ).toBe(true);
  expect(
    steps.some(
      ({ context }) =>
        context?.text === "print(1);" && context.functionName === "show",
    ),
  ).toBe(true);
  expect(
    steps.find(({ item }) => item.type === "IncrDecr")?.context?.text,
  ).toBe("b++;");
});

test("loop continuations and jumps keep their own origins", () => {
  const loop =
    "for (i = 0; i < 4; i++) { if (i == 1) continue; if (i == 3) break; i += 0; }";
  const steps = record(`int main() { int i; ${loop} return i; }`);
  const updates = steps.filter(({ item }) => item.type === "IncrDecr");
  expect(updates).toHaveLength(3);
  expect(updates.every(({ context }) => context?.text === loop)).toBe(true);
  expect(
    steps
      .filter(({ item }) => item.type === "CompoundAssign")
      .map(({ context }) => context?.text),
  ).toEqual(["i += 0;", "i += 0;"]);
  expect(steps.find(({ item }) => item.type === "Return")?.context?.text).toBe(
    "return i;",
  );
});

test("uses execution-source ranges and restores agenda methods after a fault", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    const { runtime, source } = startExecution(
      "#define ZERO 0\nint main() { return 7 / ZERO; }",
    );
    const tracker = new StatementTracker(runtime, source.text);
    const methods = ["push", "pushAsLvalue", "pop"] as const;
    const descriptors = methods.map((key) =>
      Object.getOwnPropertyDescriptor(runtime.agenda, key),
    );
    for (let step = 0; step < 100; step++) {
      const next = runtime.agenda.peek();
      if (next.type === "BinaryOp" && next.op === "/") break;
      tracker.next();
    }
    const context = tracker.current!;
    expect(context.text).toBe("return 7 / 0;");
    expect(source.text.slice(context.range.from, context.range.to)).toBe(
      context.text,
    );
    expect(() => tracker.next()).toThrow(/division by zero/i);
    expect(
      methods.map((key) =>
        Object.getOwnPropertyDescriptor(runtime.agenda, key),
      ),
    ).toEqual(descriptors);
    expect(context.text).toBe("return 7 / 0;");
    const nextRun = new StatementTracker(
      interpreter.run("int main() {}"),
      "int main() {}",
    );
    expect(nextRun.current).toBeNull();
  } finally {
    jest.restoreAllMocks();
  }
});

import interpreter from "c-interpreter";
import { BaseNode } from "c-interpreter/lib/ast/types";
import { isASTNode } from "c-interpreter/lib/interpreter/agenda";
import { RuntimeView } from "c-interpreter/lib/interpreter/runtime";
import { getSourceRange, startExecution } from "./executionSource";

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each([
  [
    "macros and conditionals",
    "#define X 123\n#if X > 0\nint main() { return X; }\n#else\ninvalid\n#endif",
  ],
  ["system includes", "#include <stdio.h>\nint main() { return 2; }"],
  ["line splicing", "int ma\\\nin() { return 1\\\n2; }"],
  ["unchanged source", "\n/* lead */\nint main() { return 0; }\n"],
])(
  "captures exact parser input and valid snapshot spans for %s",
  (_, original) => {
    const preprocess = jest.spyOn(interpreter, "preprocess");
    const { runtime, source } = startExecution(original);
    expect(source.original).toBe(original);
    expect(source.text).toBe(preprocess.mock.results[0].value.text);
    const snapshots: RuntimeView[] = [];
    for (let step = 0; step < 100 && runtime.exitCode === undefined; step++) {
      snapshots.push(new RuntimeView(runtime));
      runtime.next();
    }
    expect(runtime.exitCode).toBeDefined();
    let located = 0;
    for (const snapshot of snapshots.reverse()) {
      for (const node of snapshot.agenda.filter(isASTNode)) {
        const range = getSourceRange(node, source.text);
        if (node.start.line === 0) expect(range).toBeNull();
        else {
          expect(range).toEqual({
            from: node.start.offset,
            to: node.end.offset,
          });
          expect(source.text.slice(range!.from, range!.to)).toBe(node.src);
          located++;
        }
      }
    }
    expect(located).toBeGreaterThan(1);
    expect(preprocess).toHaveBeenCalledTimes(1);
  },
);

test("keeps time-dependent expansion from the run's single preprocessing pass", () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-10-12T01:02:03Z"));
  const preprocess = jest.spyOn(interpreter, "preprocess");
  const { runtime, source } = startExecution(
    "#define UNUSED 1\nint main() { print(__TIME__); return 0; }",
  );
  const parsed = preprocess.mock.results[0].value.text;
  expect(parsed).toMatch(/"\d\d:\d\d:\d\d"/);
  expect(parsed).not.toContain("__TIME__");
  jest.setSystemTime(new Date("2026-10-13T12:34:56Z"));
  for (let step = 0; step < 100 && runtime.exitCode === undefined; step++)
    runtime.next();
  expect(runtime.exitCode).toBe(0);
  expect(source.text).toBe(parsed);
  expect(preprocess).toHaveBeenCalledTimes(1);
});

test("rejects generated, non-finite, reversed, empty, out-of-bounds and mismatched spans", () => {
  const node: BaseNode = {
    type: "IntegerConstant",
    src: "1",
    start: { offset: 0, line: 1, column: 1 },
    end: { offset: 1, line: 1, column: 2 },
  };
  expect(getSourceRange(node, "1")).toEqual({ from: 0, to: 1 });
  const invalid = [
    { ...node, start: { ...node.start, line: 0 } },
    { ...node, start: { ...node.start, offset: NaN } },
    { ...node, start: { ...node.start, offset: -1 } },
    { ...node, start: { ...node.start, offset: 0.5 } },
    { ...node, start: { ...node.start, offset: 2 } },
    { ...node, end: { ...node.end, offset: 0 } },
    { ...node, end: { ...node.end, offset: Infinity } },
    { ...node, end: { ...node.end, offset: 2 } },
    { ...node, src: "2" },
  ];
  for (const bad of invalid) expect(getSourceRange(bad, "1")).toBeNull();
});

test("preserves original-source preprocessing, syntax and type diagnostics", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  expect(() => startExecution("\n#error fix this")).toThrow(/line 2 col 2/);
  expect(() =>
    startExecution("#define X 1\n#define Y 2\n\n\nint main( {"),
  ).toThrow(/line 5/);
  expect(() =>
    startExecution(
      "#define X 1\n#define Y 2\n\n\nint main() { return missing; }",
    ),
  ).toThrow(/line 5/);
});

test("fails clearly if the initial agenda cannot provide the complete parser input", () => {
  const runtime = interpreter.run("int main() {}");
  runtime.next();
  jest.spyOn(interpreter, "run").mockReturnValue(runtime);
  expect(() => startExecution("int main() {}")).toThrow(
    /Execution source unavailable/,
  );
});

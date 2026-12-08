import React from "react";
import { readFileSync } from "fs";
import { render, screen } from "@testing-library/react";
import { EditorView } from "@codemirror/view";
import { RuntimeView } from "c-interpreter/lib/interpreter/runtime";
import { bytesToBigint } from "c-interpreter/lib/typing/representation";
import SourceEditor from "./SourceEditor";
import { startExecution } from "./utils/executionSource";
import { StatementTracker } from "./utils/statement-context";

const program = readFileSync("../c-slang/c-interpreter/test/b1-string-demo.c", "utf8");

beforeAll(() => {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

test.each(["little", "big"] as const)("string library values, memory, and highlighting (%s)", endianness => {
  const { runtime, source } = startExecution(program, { endianness });
  const tracker = new StatementTracker(runtime, source.text);
  const statement = "returned = memcpy(copied, source, sizeof source);";
  for (let i = 0; i < 1000 && tracker.current?.text !== statement; i++) tracker.next();
  const context = tracker.current!;
  expect(context.text).toBe(statement);
  expect(source.text).toContain("typedef unsigned size_t;");
  const before = new RuntimeView(runtime);
  const address = runtime.symbolTable.getAddress("copied");
  expect(before.memory.getBytes(address, 4)).toEqual([9, 9, 9, 9]);

  render(<SourceEditor source={program} onChange={() => {}} execution={source}
    tab="execution" onTabChange={() => {}} highlight={context.range} />);
  const editor = EditorView.findFromDOM(screen.getByRole("textbox", { name: "Execution source" }))!;
  expect(editor.state.doc.sliceString(context.range.from, context.range.to)).toBe(statement);
  const ranges: { from: number; to: number }[] = [];
  for (const value of editor.state.facet(EditorView.decorations)) {
    const decorations = typeof value === "function" ? value(editor) : value;
    decorations.between(0, editor.state.doc.length, (from, to, decoration) => {
      if (decoration.spec.class === "code-highlight") ranges.push({ from, to });
    });
  }
  expect(ranges).toEqual([context.range]);

  while (runtime.exitCode === undefined) tracker.next();
  expect(runtime.exitCode).toBe(0);
  expect(runtime.memory.getBytes(address, 4)).toEqual([0, 128, 255, 7]);
  expect(before.memory.getBytes(address, 4)).toEqual([9, 9, 9, 9]);
  for (const [name, expected] of [["length", 5], ["order", 0], ["returned", address]] as const) {
    const object = runtime.textAndData.find(o => o.identifier === name)!;
    expect(bytesToBigint(runtime.memory.getBytes(object.address, 4), false, endianness)).toBe(BigInt(expected));
  }
});

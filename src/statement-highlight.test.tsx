import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { EditorView } from "@codemirror/view";
import StatementBreadcrumb from "./StatementBreadcrumb";
import SourceEditor from "./SourceEditor";
import { SourceRange, startExecution } from "./utils/executionSource";
import { StatementTracker } from "./utils/statement-context";

beforeAll(() => {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

test.each([
  [
    "newlines, blank lines, and indentation",
    "int main() {\n  int b = 0;\n  b++;\n\n\t  return b;\n}",
    "b++;",
  ],
  [
    "a neighboring statement on the same line",
    "int main() { int b = 0; b++;   b++; return b; }",
    "b++;",
  ],
  [
    "a multiline statement with significant spaces inside a string",
    'int main() {\n  print(\n    "  padded  "\n  );\n\n  return 0;\n}',
    'print(\n    "  padded  "\n  );',
  ],
  [
    "preprocessed execution source",
    "#define VALUE 12345\nint main() {\n  print(VALUE);\n  return 0;\n}",
    "print( 12345);",
  ],
])("highlights exactly the breadcrumb text with %s", (_, program, expected) => {
  const { runtime, source } = startExecution(program);
  const tracker = new StatementTracker(runtime, source.text);
  for (
    let i = 0;
    i < 100 &&
    runtime.exitCode === undefined &&
    tracker.current?.text !== expected;
    i++
  ) {
    tracker.next();
  }
  const context = tracker.current!;
  expect(context.text).toBe(expected);

  function View() {
    const [highlight, setHighlight] = useState<SourceRange | null>(null);
    return (
      <>
        <SourceEditor
          source={program}
          onChange={() => {}}
          execution={source}
          tab="execution"
          onTabChange={() => {}}
          highlight={highlight}
        />
        <StatementBreadcrumb
          context={context}
          recorded
          finished={false}
          stopped={false}
          onHighlight={setHighlight}
        />
      </>
    );
  }
  render(<View />);
  const button = screen.getByRole("button", {
    name: "Highlight current statement",
  });
  fireEvent.mouseEnter(button);
  const editor = EditorView.findFromDOM(
    screen.getByRole("textbox", { name: "Execution source" }),
  )!;
  const highlights = () => {
    const ranges: SourceRange[] = [];
    for (const value of editor.state.facet(EditorView.decorations)) {
      const decorations = typeof value === "function" ? value(editor) : value;
      decorations.between(
        0,
        editor.state.doc.length,
        (from, to, decoration) => {
          if (decoration.spec.class === "code-highlight")
            ranges.push({ from, to });
        },
      );
    }
    return ranges;
  };
  const from = source.text.indexOf(expected);
  expect(highlights()).toEqual([{ from, to: from + expected.length }]);
  expect(
    editor.state.doc.sliceString(context.range.from, context.range.to),
  ).toBe(expected);
  expect(source.text.slice(context.range.from, context.range.to)).toBe(
    context.text,
  );
  fireEvent.mouseLeave(button);
  expect(highlights()).toEqual([]);
});

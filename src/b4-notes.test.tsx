import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import interpreter from "c-interpreter";
import App from "./App";

jest.mock("@jsplumb/browser-ui", () => ({
  BezierConnector: { type: "Bezier" },
  StraightConnector: { type: "Straight" },
  FlowchartConnector: { type: "Flowchart" },
  StateMachineConnector: { type: "StateMachine" },
  newInstance: jest.fn(),
  JsPlumbListManager: jest.fn(),
}));
jest.mock("bootstrap", () => ({
  Tooltip: function () {
    return { disable() {}, dispose() {}, enable() {}, hide() {} };
  },
  Popover: function () {
    return { disable() {}, dispose() {}, setContent() {} };
  },
}));
jest.mock("./viz/Text", () => () => null);
jest.mock("./viz/Data", () => () => null);
jest.mock("./viz/Stash", () => () => null);
jest.mock("./viz/Stack", () => () => null);
jest.mock("./viz/Heap", () => () => null);
jest.mock("./viz/Agenda", () => () => <div id="agenda-list" />);
jest.mock("./PreprocessorPreview", () => () => null);
jest.mock(
  "./SourceEditor",
  () =>
    ({ source, onChange, execution, highlight, tab }: any) => (
      <>
        <textarea
          aria-label="Source"
          value={source}
          onChange={(event) => onChange(event.target.value)}
        />
        <output data-testid="highlight">
          {tab === "execution" && highlight
            ? execution.text.slice(highlight.from, highlight.to)
            : ""}
        </output>
      </>
    ),
);

beforeAll(() => {
  global.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
});
afterEach(() => jest.restoreAllMocks());

function run(source: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Source" }), {
    target: { value: source },
  });
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
}

function step(index: number) {
  fireEvent.change(screen.getByRole("spinbutton"), {
    target: { value: index },
  });
}

const SOURCE =
  "int main() { int a = 0; signed char c = 200; a = c; return a + 56; }";

// The step at which the interpreter itself first raises the note.
function firstNoteStep(source: string): number {
  const runtime = interpreter.run(source);
  let steps = 0;
  while (runtime.notes.getNotes().length === 0) {
    if (runtime.exitCode !== undefined) throw new Error("no note raised");
    runtime.next();
    steps++;
  }
  return steps;
}

test("a note appears at the step it was raised and not before", () => {
  const noteStep = firstNoteStep(SOURCE);
  expect(noteStep).toBeGreaterThan(1);
  render(<App />);
  expect(screen.queryByRole("region", { name: "Notes" })).toBeNull();
  run(SOURCE);
  const panel = screen.getByRole("region", { name: "Notes" });
  expect(panel).toHaveTextContent("converting 200 to signed char");
  expect(panel).toHaveTextContent(`step ${noteStep}`);
  step(0);
  expect(screen.queryByRole("region", { name: "Notes" })).toBeNull();
  step(noteStep - 1);
  expect(screen.queryByRole("region", { name: "Notes" })).toBeNull();
  step(noteStep);
  expect(screen.getByRole("region", { name: "Notes" })).toHaveTextContent(
    "C17 6.3.1.3p3",
  );
});

test("selecting a note jumps to its step and highlights its source", () => {
  const noteStep = firstNoteStep(SOURCE);
  render(<App />);
  run(SOURCE);
  const spinner = screen.getByRole("spinbutton");
  expect(spinner).not.toHaveValue(noteStep);
  const note = within(screen.getByRole("region", { name: "Notes" })).getByRole(
    "button",
    { name: /converting 200 to signed char/ },
  );
  fireEvent.focus(note);
  expect(screen.getByTestId("highlight").textContent).toBe("200");
  fireEvent.blur(note);
  expect(screen.getByTestId("highlight")).toBeEmptyDOMElement();
  fireEvent.click(note);
  expect(spinner).toHaveValue(noteStep);
  expect(screen.getByTestId("highlight").textContent).toBe("200");
});

test("the slider marks the step of each note", () => {
  const noteStep = firstNoteStep(SOURCE);
  render(<App />);
  run(SOURCE);
  const mark = screen.getByLabelText(`Note at step ${noteStep}`);
  expect(mark).toBeInTheDocument();
  expect(screen.queryByLabelText(/Note at step/)).toBe(mark);
});

// The subtraction is a whole initializer: the inner node of a chain such as
// `next() - next() + 1` carries the chain's span (see open-issues.md).
const ORDER_SOURCE =
  "int c; int next(void) { return ++c; } int main() { int d = next() - next(); return d + 1; }";

// The step that breaks `next() - next()` down and so commits to an order.
function breakdownStep(source: string): number {
  const runtime = interpreter.run(source);
  let steps = 0;
  while (runtime.exitCode === undefined) {
    const top = runtime.agenda.peek() as { type: string; src?: string };
    const isTarget = top.type === "BinaryExpr" && top.src?.trim() === "next() - next()";
    runtime.next();
    steps++;
    if (isTarget) return steps;
  }
  throw new Error("construct not found");
}

test("an evaluation-order note is listed from the step that chose the order", () => {
  const step0 = breakdownStep(ORDER_SOURCE);
  render(<App />);
  run(ORDER_SOURCE);
  step(step0 - 1);
  expect(screen.queryByRole("region", { name: "Notes" })).toBeNull();
  step(step0);
  const panel = screen.getByRole("region", { name: "Notes" });
  expect(panel).toHaveTextContent("both modified 'c'");
  expect(panel).toHaveTextContent(`first at step ${step0}`);
  expect(screen.getByLabelText(`Note at step ${step0}`)).toBeInTheDocument();
  expect(screen.getAllByLabelText(/Note at step/)).toHaveLength(1);
});

test("a static note is listed from step 0 onwards", () => {
  render(<App />);
  run("int main() { int i = 0; i = i++ + 1; return i; }");
  const panel = screen.getByRole("region", { name: "Notes" });
  expect(panel).toHaveTextContent("before execution");
  expect(panel).toHaveTextContent("`i` is modified twice");
  step(0);
  expect(screen.getByRole("region", { name: "Notes" })).toHaveTextContent(
    "undefined behaviour",
  );
  expect(screen.queryByLabelText(/Note at step/)).toBeNull();
});

test("a program with no notes shows no panel", () => {
  render(<App />);
  run("int main() { signed char c = 100; return c - 100; }");
  expect(screen.getByText(/exited with code 0/)).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Notes" })).toBeNull();
  expect(screen.queryByLabelText(/Note at step/)).toBeNull();
});

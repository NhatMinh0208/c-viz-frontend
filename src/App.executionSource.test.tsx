import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import interpreter from "c-interpreter";
import App from "./App";
import ASTNode from "./viz/components/ASTNode";
import { isASTNode } from "c-interpreter/lib/interpreter/agenda";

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
    return {
      disable() {},
      dispose() {},
      enable() {},
      hide() {},
    };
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
jest.mock("./viz/components/Instruction", () => () => null);

beforeAll(() => {
  // jsdom has no layout; keep real CodeMirror state and decorations.
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  global.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
});
afterEach(() => jest.restoreAllMocks());

function editor(name: string) {
  return EditorView.findFromDOM(screen.getByRole("textbox", { name }))!;
}
function edit(source: string) {
  const view = editor("Source");
  act(() =>
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: source },
    }),
  );
}
function run(source: string) {
  fireEvent.click(screen.getByRole("tab", { name: "Source", exact: true }));
  edit(source);
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
}
function step(index: number) {
  fireEvent.change(screen.getByRole("spinbutton"), {
    target: { value: index },
  });
}
function control(type: string) {
  return screen.getByRole("button", { name: new RegExp(`^${type} `) });
}
function marks() {
  return Array.from(
    screen
      .getByRole("tabpanel", { name: "Execution source" })
      .querySelectorAll(".code-highlight"),
  )
    .map((node) => node.textContent)
    .join("");
}

test("Run selects read-only execution text; hovering control reveals and marks that text", () => {
  render(<App />);
  expect(screen.getByRole("tab", { name: "Execution source" })).toBeDisabled();
  run("#define ANSWER 123\nint main() { return ANSWER; }");
  const text = editor("Execution source").state.doc.toString();
  expect(text).toBe("int main() { return 123; }");
  expect(editor("Execution source").state.facet(EditorState.readOnly)).toBe(
    true,
  );
  expect(editor("Execution source").state.facet(EditorView.editable)).toBe(
    false,
  );
  step(0);
  fireEvent.click(screen.getByRole("tab", { name: "Source", exact: true }));
  fireEvent.mouseEnter(control("TranslationUnit"));
  expect(screen.getByRole("tab", { name: "Execution source" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(marks()).toBe(text);
  expect(
    document
      .getElementById(
        screen
          .getByRole("tab", { name: "Source", exact: true })
          .getAttribute("aria-controls")!,
      )!
      .querySelector(".code-highlight"),
  ).toBeNull();
  expect(
    screen.getAllByText("Location in execution source (end exclusive)").length,
  ).toBeGreaterThan(0);
  fireEvent.mouseLeave(control("TranslationUnit"));
  expect(marks()).toBe("");
});

test("editing, previewing and rewinding retain the recorded document; a new run replaces it", async () => {
  const preprocess = jest.spyOn(interpreter, "preprocess");
  render(<App />);
  run("#define N 12345\nint main() { return N; }");
  const recorded = editor("Execution source").state.doc.toString();
  fireEvent.click(screen.getByRole("tab", { name: "Source", exact: true }));
  edit("int main() {}");
  expect(screen.getByRole("status")).toHaveTextContent("Source has changed");
  fireEvent.click(screen.getByRole("button", { name: "Preprocess" }));
  expect(
    within(screen.getByRole("dialog")).getByRole("textbox"),
  ).toHaveTextContent("int main() {}");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  step(0);
  fireEvent.mouseEnter(control("TranslationUnit"));
  expect(editor("Execution source").state.doc.toString()).toBe(recorded);
  expect(marks()).toBe(recorded);
  step(1);
  expect(marks()).toBe("");
  step(0);
  fireEvent.mouseEnter(control("TranslationUnit"));
  expect(marks()).toBe(recorded);
  expect(preprocess).toHaveBeenCalledTimes(2); // Run and explicit preview only.
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(editor("Execution source").state.doc.toString()).toBe("int main() {}");
  expect(marks()).toBe("");
  expect(screen.queryByText(/Source has changed/)).not.toBeInTheDocument();
});

test("synthetic main and implicit for conditions show no dummy coordinates or highlights", () => {
  render(<App />);
  run("int main() { for (;;) { break; } return 0; }");
  const lastStep = Number(
    (screen.getByRole("spinbutton") as HTMLInputElement).value,
  );
  step(0);
  const generatedMain = control("PrimaryExprIdentifier");
  expect(generatedMain).toHaveTextContent("Generated node");
  fireEvent.mouseEnter(control("TranslationUnit"));
  fireEvent.mouseEnter(generatedMain);
  expect(marks()).toBe("");
  const inspector = document.getElementById(
    generatedMain.getAttribute("href")!.slice(1),
  )!;
  expect(within(inspector).getByText("Generated node")).toBeInTheDocument();
  expect(within(inspector).queryByText("Offset")).not.toBeInTheDocument();
  let sawCondition = false;
  for (let index = 1; index < lastStep; index++) {
    step(index);
    const condition = screen.queryByRole("button", {
      name: /^PrimaryExprConstant Generated node/,
    });
    if (condition) {
      fireEvent.mouseEnter(condition);
      expect(marks()).toBe("");
      sawCondition = true;
      break;
    }
  }
  expect(sawCondition).toBe(true);
});

test("failed compilation clears old execution, while runtime failures retain their captured source", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  render(<App />);
  run("int main() {}");
  step(0);
  fireEvent.mouseEnter(control("TranslationUnit"));
  run("#define X 1\n\n\nint main( {");
  expect(screen.getByRole("alert")).toHaveTextContent("line 4");
  expect(
    screen.getByRole("tab", { name: "Source", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: "Execution source" })).toBeDisabled();
  expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  run("#define ZERO 0\nint main() { return 1 / ZERO; }");
  expect(screen.getByRole("alert")).toHaveTextContent(/division by zero/i);
  expect(editor("Execution source").state.doc.toString()).toBe(
    "int main() { return 1 / 0; }",
  );
  expect(marks()).toBe("");
  step(0);
  fireEvent.mouseEnter(control("TranslationUnit"));
  expect(marks()).toBe("int main() { return 1 / 0; }");
});

test("invalid source spans show an unavailable location and never request a highlight", () => {
  const source = "int main() {}";
  const root = interpreter.run(source).agenda.peek();
  if (!isASTNode(root)) throw new Error("Expected an AST node");
  const onHighlight = jest.fn();
  render(
    <ASTNode
      node={{ ...root, end: { ...root.end, offset: source.length + 1 } }}
      executionSource={source}
      onHighlight={onHighlight}
      asLvalue={false}
    />,
  );
  fireEvent.mouseEnter(control("TranslationUnit"));
  expect(onHighlight).toHaveBeenLastCalledWith(null);
  expect(screen.getAllByText("Source location unavailable")).toHaveLength(2);
  expect(screen.queryByText("Offset")).not.toBeInTheDocument();
});

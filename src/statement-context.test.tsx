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

test("the pinned breadcrumb follows rewind and highlights the recorded statement", () => {
  const source = "int main() { int a = 1, b = 0; b = a++; b = ++a; return b; }";
  const runtime = interpreter.run(source);
  const increments: number[] = [];
  for (let i = 0; i < 100 && runtime.exitCode === undefined; i++) {
    if (runtime.agenda.peek().type === "IncrDecr") increments.push(i);
    runtime.next();
  }
  expect(increments).toHaveLength(2);
  render(<App />);
  const breadcrumb = screen.getByRole("region", { name: "Current statement" });
  expect(breadcrumb).toHaveTextContent("Run a program");
  run(source);
  expect(breadcrumb).toHaveTextContent("Execution finished");
  step(increments[0]);
  expect(breadcrumb).toHaveTextContent("b = a++;");
  const highlight = within(breadcrumb).getByRole("button", {
    name: "Highlight current statement",
  });
  fireEvent.focus(highlight);
  expect(screen.getByTestId("highlight").textContent).toBe("b = a++;");
  step(increments[1]);
  expect(breadcrumb).toHaveTextContent("b = ++a;");
  expect(screen.getByTestId("highlight")).toBeEmptyDOMElement();
  step(increments[0] + 2);
  expect(breadcrumb).toHaveTextContent("b = a++;");
  fireEvent.change(screen.getByRole("textbox", { name: "Source" }), {
    target: { value: "int main() {}" },
  });
  fireEvent.click(within(breadcrumb).getByRole("button"));
  expect(screen.getByTestId("highlight").textContent).toBe("b = a++;");
});

test("faults retain the failing statement while a new run clears old context", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  render(<App />);
  run("#define ZERO 0\nint main() { return 1 / ZERO; }");
  const breadcrumb = screen.getByRole("region", { name: "Current statement" });
  expect(breadcrumb).toHaveTextContent("Stopped at");
  expect(breadcrumb).toHaveTextContent("return 1 / 0;");
  fireEvent.click(within(breadcrumb).getByRole("button"));
  expect(screen.getByTestId("highlight").textContent).toBe("return 1 / 0;");
  run("int main( {");
  expect(breadcrumb).toHaveTextContent("Run a program");
  expect(within(breadcrumb).queryByRole("button")).not.toBeInTheDocument();
  run("int main() {}");
  expect(breadcrumb).toHaveTextContent("Execution finished");
  step(0);
  expect(breadcrumb).toHaveTextContent("No active source statement");
});

/* eslint-disable testing-library/no-node-access */
import React from "react";
import { readFileSync } from "fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BrowserJsPlumbInstance, newInstance } from "@jsplumb/browser-ui";
import interpreter from "c-interpreter";
import App from "./App";

jest.mock("@jsplumb/browser-ui", () => {
  const actual = jest.requireActual("@jsplumb/browser-ui");
  return { ...actual, newInstance: jest.fn(actual.newInstance) };
});
jest.mock("bootstrap", () => ({
  Tooltip: function () {
    return { disable() {}, dispose() {}, enable() {}, hide() {} };
  },
  Popover: function () {
    return { disable() {}, dispose() {}, setContent() {} };
  },
}));
jest.mock("./SourceEditor", () => ({ source, onChange }: any) => (
  <textarea
    aria-label="Source"
    value={source}
    onChange={(event) => onChange(event.target.value)}
  />
));
jest.mock("./PreprocessorPreview", () => () => null);

const sample = readFileSync("public/samples/statement-context.c", "utf8");
const instances = () =>
  (newInstance as jest.Mock).mock.results.map(
    ({ value }) => value as BrowserJsPlumbInstance,
  );
let errors: Error[];
const onError = (event: ErrorEvent) => {
  errors.push(event.error);
  event.preventDefault();
};

beforeEach(() => {
  (newInstance as jest.Mock).mockImplementation(
    jest.requireActual("@jsplumb/browser-ui").newInstance,
  );
  errors = [];
  window.addEventListener("error", onError);
  global.IntersectionObserver = jest.fn(() => ({
    observe() {},
    unobserve() {},
    disconnect: jest.fn(),
  })) as any;
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
  // Supply layout geometry while using real jsPlumb routing and hover events.
  jest
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const x = this.closest("#stack-list") ? 400 : 0;
      return {
        x,
        y: 0,
        left: x,
        top: 0,
        width: 100,
        height: 50,
        right: x + 100,
        bottom: 50,
        toJSON() {},
      };
    });
  jest.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(500);
});

afterEach(() => {
  cleanup();
  // Also clean leaked instances when running this regression against old code.
  instances().forEach((instance) => instance.destroy());
  window.removeEventListener("error", onError);
  jest.restoreAllMocks();
});

function runSample() {
  fireEvent.change(screen.getByRole("textbox", { name: "Source" }), {
    target: { value: sample },
  });
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  const runtime = interpreter.run(sample);
  for (let i = 0; i < 100 && runtime.exitCode === undefined; i++) {
    if (runtime.agenda.peek().type === "IncrDecr") return i;
    runtime.next();
  }
  throw new Error("Sample did not reach postfix increment");
}

function step(index: number) {
  fireEvent.change(screen.getByRole("spinbutton"), {
    target: { value: index },
  });
}

function hoverB() {
  const active = instances()[instances().length - 1];
  const connection = active.connections.find(
    ({ source, target }) =>
      source.closest("#stash-list") &&
      target.closest(".list-group-item")?.querySelector("h5")?.textContent ===
        "b",
  );
  expect(connection).toBeDefined();
  const path = (connection!.connector as any).canvas.querySelector("path");
  expect(path).not.toBeNull();
  fireEvent.mouseOver(path);
  expect((connection!.connector as any).canvas).toHaveClass("jtk-hover");
  fireEvent.mouseOut(path);
  expect((connection!.connector as any).canvas).not.toHaveClass("jtk-hover");
  expect(errors.map((error) => error.message)).toEqual([]);
}

test("hovers the stash pointer to b during ordinary mounting", () => {
  render(<App />);
  step(runSample());
  hoverB();
});

test("hovers the stash pointer after Strict Mode setup and backward stepping", () => {
  render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  expect(instances()).toHaveLength(2);
  const index = runSample();
  step(index);
  hoverB();
  step(index + 3);
  step(index);
  hoverB();
});

test("Strict Mode leaves one agenda scroll handler and disconnects old observers", () => {
  render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  const [old, active] = instances();
  const oldRepaint = jest.spyOn(old, "repaintEverything");
  const repaint = jest.spyOn(active, "repaintEverything");
  fireEvent.scroll(document.getElementById("agenda-list")!);
  expect(oldRepaint).not.toHaveBeenCalled();
  expect(repaint).toHaveBeenCalledTimes(1);
  const observers = (IntersectionObserver as jest.Mock).mock.results;
  expect(observers[0].value.disconnect).toHaveBeenCalledTimes(1);
  expect(observers[1].value.disconnect).not.toHaveBeenCalled();
});

test("Strict Mode cleanup preserves React's visualization lists", () => {
  render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  for (const name of ["text", "data", "stash", "stack", "heap", "agenda"]) {
    expect(document.getElementById(`${name}-list`)).toBeInTheDocument();
  }
});

test("unmount releases connections and listeners before a fresh mount", () => {
  const { unmount } = render(<App />);
  step(runSample());
  hoverB();
  const old = instances()[0];
  const destroy = jest.spyOn(old, "destroy");
  const agenda = document.getElementById("agenda-list")!;
  const repaint = jest.spyOn(old, "repaintEverything");
  unmount();
  expect(destroy).toHaveBeenCalledTimes(1);
  expect(old.connections).toHaveLength(0);
  fireEvent.scroll(agenda);
  expect(repaint).not.toHaveBeenCalled();
  expect(
    (IntersectionObserver as jest.Mock).mock.results[0].value.disconnect,
  ).toHaveBeenCalledTimes(1);
  render(<App />);
  step(runSample());
  hoverB();
});

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import interpreter from "c-interpreter";
import PreprocessorPreview from "./PreprocessorPreview";

jest.mock("@uiw/react-codemirror", () => ({
  __esModule: true,
  EditorView: jest.requireActual("@uiw/react-codemirror").EditorView,
  default: ({ value, readOnly, editable }: any) => (
    <textarea
      aria-label="Preview text"
      value={value}
      readOnly={readOnly && editable === false}
    />
  ),
}));

afterEach(() => jest.restoreAllMocks());

const openPreview = () => {
  const button = screen.getByRole("button", { name: "Preprocess" });
  button.focus();
  fireEvent.click(button);
};

const closePreview = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
};

test("previews real macro expansion and conditional selection without running code", () => {
  const source = [
    "#include <stdio.h>",
    "#define VALUE 6",
    "#define DOUBLE(x) ((x) + (x))",
    "#if VALUE > 5",
    "int main() { return DOUBLE(VALUE); }",
    "#else",
    "int main() { return 0; }",
    "#endif",
  ].join("\n");
  const preprocess = jest.spyOn(interpreter, "preprocess");
  const run = jest.spyOn(interpreter, "run");
  render(<PreprocessorPreview source={source} />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(preprocess).not.toHaveBeenCalled();

  openPreview();

  expect(
    screen.getByRole("dialog", { name: "Preprocessed source" }),
  ).toBeVisible();
  expect(screen.getByRole("textbox")).toHaveValue(
    "int main() { return (( 6) + ( 6)); }",
  );
  expect(screen.getByRole("textbox")).toHaveAttribute("readonly");
  expect(preprocess).toHaveBeenCalledWith(source);
  expect(run).not.toHaveBeenCalled();
});

test("previews incomplete C without parsing or type checking it", () => {
  const parse = jest.spyOn(interpreter, "parseProgram");
  const typeCheck = jest.spyOn(interpreter, "typeCheck");
  render(
    <PreprocessorPreview source={"#define VALUE 42\nint main( { VALUE"} />,
  );

  openPreview();

  expect(screen.getByRole("textbox")).toHaveValue("int main( { 42");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(parse).not.toHaveBeenCalled();
  expect(typeCheck).not.toHaveBeenCalled();
});

test("closes with Escape and regenerates from the latest source when reopened", async () => {
  const original = "int main() {\n  return 1;\n}\n";
  const { rerender } = render(<PreprocessorPreview source={original} />);
  openPreview();
  expect(screen.getByRole("textbox")).toHaveValue(original);

  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.getByRole("button", { name: "Preprocess" })).toHaveFocus();

  rerender(<PreprocessorPreview source={"#define NEXT 9\nNEXT"} />);
  openPreview();
  expect(screen.getByRole("textbox")).toHaveValue("9");
  await closePreview();
});

test("shows a clear empty result for an empty source or directives-only input", async () => {
  const { rerender } = render(<PreprocessorPreview source="" />);
  for (const source of ["", "#define UNUSED 1\n#if 0\nskipped\n#endif\n"]) {
    rerender(<PreprocessorPreview source={source} />);
    openPreview();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Preprocessing produced no text.",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await closePreview();
  }
});

test("shows preprocessing diagnostics without stale output and recovers after correction", async () => {
  const { rerender } = render(
    <PreprocessorPreview source={"#define OK 1\nOK"} />,
  );
  openPreview();
  expect(screen.getByRole("textbox")).toHaveValue("1");
  await closePreview();

  for (const [source, message] of [
    ["\n#error fix this", /line 2 col 2: #error fix this/],
    ['#include "missing.h"', /missing.h/],
    ["#if 1\nint x;", /unterminated #if/],
  ] as const) {
    rerender(<PreprocessorPreview source={source} />);
    openPreview();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await closePreview();
  }

  rerender(<PreprocessorPreview source={"#define FIXED 7\nFIXED"} />);
  openPreview();
  expect(screen.getByRole("textbox")).toHaveValue("7");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

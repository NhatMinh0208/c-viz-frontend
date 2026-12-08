/* eslint-disable testing-library/no-node-access */
import React from "react";
import { render } from "@testing-library/react";
import { RuntimeView } from "c-interpreter/lib/interpreter/runtime";
import { EndiannessContext, RuntimeViewContext } from "./App";
import Text from "./viz/Text";
import { startExecution } from "./utils/executionSource";
import { decimalAddressToHex } from "./utils/utils";

beforeAll(() => {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

test.each(["little", "big"] as const)("a called builtin gets a TEXT entry for its pointer's arrow (%s)", endianness => {
  const { runtime } = startExecution(
    "int twice(int x) { return 2 * x; } int main(void) { print(twice(2)); return 0; }",
    { endianness },
  );
  while (runtime.exitCode === undefined) runtime.next();
  const view = new RuntimeView(runtime);
  render(
    <RuntimeViewContext.Provider value={view}>
      <EndiannessContext.Provider value={endianness}>
        <Text textAndData={view.textAndData} />
      </EndiannessContext.Provider>
    </RuntimeViewContext.Provider>,
  );
  // The same lookup the arrow code uses to find a pointer's target.
  const entry = (name: string) =>
    document.getElementById("0x" + decimalAddressToHex(view.fileScope[name]));
  expect(entry("print")).toHaveTextContent("print");
  expect(entry("print")).toHaveTextContent("built-in");
  expect(entry("twice")).toHaveTextContent("return 2 * x;");
});

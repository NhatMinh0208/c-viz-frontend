import React from "react";
import { render, screen } from "@testing-library/react";
import interpreter from "c-interpreter";
import { isInstruction } from "c-interpreter/lib/interpreter/agenda";
import { InstructionType } from "c-interpreter/lib/interpreter/instructions";
import Instruction from "./Instruction";

jest.mock("../../App", () => ({
  EndiannessContext: require("react").createContext("little"),
}));

test.each<[string, InstructionType, string, string[]]>([
  ["0 && 1;", InstructionType.LOGICAL, "Logical Operator", ["&&", "1"]],
  [
    "++x;",
    InstructionType.INCR_DECR,
    "Increment / Decrement",
    ["++", "prefix (new value)"],
  ],
  [
    "x--;",
    InstructionType.INCR_DECR,
    "Increment / Decrement",
    ["--", "postfix (old value)"],
  ],
  ["x <<= 1;", InstructionType.COMPOUND_ASSIGN, "Compound Assignment", ["<<="]],
  ["switch (x) { case 1: break; }", InstructionType.SWITCH, "Switch", []],
])("renders %s from the local runtime", (statement, type, title, args) => {
  const runtime = interpreter.run(
    `int main() { int x = 1; ${statement} return x; }`,
  );
  for (let step = 0; step < 1000 && runtime.exitCode === undefined; step++) {
    const next = runtime.agenda.peek();
    if (isInstruction(next) && next.type === type) {
      render(<Instruction inst={next} isLvalue={false} />);
      expect(screen.getByText(title)).toBeTruthy();
      for (const arg of args) expect(screen.getByText(arg)).toBeTruthy();
      return;
    }
    runtime.next();
  }
  throw new Error(`Program did not reach ${type}`);
});

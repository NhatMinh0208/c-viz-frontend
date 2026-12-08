import interpreter from "c-interpreter";
import { Endianness } from "c-interpreter/lib/config";
import { RuntimeView } from "c-interpreter/lib/interpreter/runtime";
import { FLOAT_TO_BYTES } from "c-interpreter/lib/typing/representation";
import {
  char,
  doubleType,
  floatType,
  int,
  isObjectTypeInfo,
  pointer,
  unsignedLongLongInt,
} from "c-interpreter/lib/typing/types";
import { displayValue } from "./object";

const byteOrders: Endianness[] = ["little", "big"];
const floatingTypes = [floatType(), doubleType()];

test("decodes known IEEE float and double bytes in both byte orders", () => {
  for (const endianness of byteOrders) {
    for (const [type, bigEndianBytes, expected] of [
      [floatType(), [0x3f, 0xa0, 0, 0], "1.25"],
      [floatType(), [0xc0, 0x20, 0, 0], "-2.5"],
      [doubleType(), [0x3f, 0xf4, 0, 0, 0, 0, 0, 0], "1.25"],
      [doubleType(), [0xc0, 0x04, 0, 0, 0, 0, 0, 0], "-2.5"],
    ] as const) {
      const bytes = [...bigEndianBytes];
      if (endianness === "little") bytes.reverse();
      expect(displayValue(bytes, type, endianness)).toBe(expected);
    }
  }
});

test("shows stored precision, subnormal values, and large finite values", () => {
  for (const endianness of byteOrders) {
    for (const [type, value, expected] of [
      [floatType(), 0.1, "0.10000000149011612"],
      [floatType(), 2 ** -149, "1.401298464324817e-45"],
      [floatType(), (2 - 2 ** -23) * 2 ** 127, "3.4028234663852886e+38"],
      [doubleType(), 0.1, "0.1"],
      [doubleType(), Number.MIN_VALUE, "5e-324"],
      [doubleType(), Number.MAX_VALUE, "1.7976931348623157e+308"],
    ] as const) {
      const bytes = FLOAT_TO_BYTES[type.type](value, endianness);
      expect(displayValue(bytes, type, endianness)).toBe(expected);
    }
  }
});

test("distinguishes signed zero and displays infinities and NaN", () => {
  for (const endianness of byteOrders) {
    for (const type of floatingTypes) {
      for (const [value, expected] of [
        [0, "0"],
        [-0, "-0"],
        [Infinity, "Infinity"],
        [-Infinity, "-Infinity"],
        [NaN, "NaN"],
      ] as const) {
        const bytes = FLOAT_TO_BYTES[type.type](value, endianness);
        expect(displayValue(bytes, type, endianness)).toBe(expected);
      }
    }
  }
});

test("formats floating arrays, padded structs, unions, and long double from a program", () => {
  for (const endianness of byteOrders) {
    const runtime = interpreter.run(
      `
        float values[2] = {1.25f, 2.5f};
        struct Sample { char tag; double value; float entries[2]; };
        struct Sample sample = {'A', 3.5, {4.5f, 6.25f}};
        union Alias { float first; float second; } alias = {1.25f};
        long double wide = 9.125L;
        int main() { return 0; }
      `,
      { endianness },
    );
    for (let step = 0; step < 1000 && runtime.exitCode === undefined; step++) {
      runtime.next();
    }
    expect(runtime.exitCode).toBe(0);
    const view = new RuntimeView(runtime);
    for (const [name, expected] of [
      ["values", "[1.25, 2.5]"],
      ["sample", "Sample{'A', 3.5, [4.5, 6.25]}"],
      ["alias", "Alias{1.25, 1.25}"],
      ["wide", "9.125"],
    ]) {
      const object = view.textAndData.find(
        (entry) => entry.identifier === name,
      );
      if (!object || !isObjectTypeInfo(object.typeInfo)) {
        throw new Error(`Missing runtime object ${name}`);
      }
      const bytes = view.memory.getObjectBytes(object.address, object.typeInfo);
      expect(displayValue(bytes, object.typeInfo, endianness)).toBe(expected);
    }
  }
});

test("preserves integer, character, and pointer displays and rejects wrong byte counts", () => {
  for (const endianness of byteOrders) {
    expect(displayValue([255, 255, 255, 255], int(), endianness)).toBe("-1");
    expect(
      displayValue(new Array(8).fill(255), unsignedLongLongInt(), endianness),
    ).toBe("18446744073709551615");
    expect(displayValue([65], char(), endianness)).toBe("'A'");
    expect(displayValue([0, 0, 0, 0], pointer(floatType()), endianness)).toBe(
      "NULL",
    );
    const address = endianness === "little" ? [0, 16, 0, 0] : [0, 0, 16, 0];
    expect(displayValue(address, pointer(doubleType()), endianness)).toBe(
      "0x00001000",
    );
    for (const type of floatingTypes) {
      expect(() => displayValue([], type, endianness)).toThrow(
        "number of bytes do not match type given",
      );
    }
  }
});

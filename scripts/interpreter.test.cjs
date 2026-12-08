const assert = require("node:assert/strict");
const { test } = require("node:test");
const interpreter = require("c-interpreter").default;
const { CSyntaxError } = require("c-interpreter/lib/errors");
const { DEFAULT_CONFIG } = require("c-interpreter/lib/config");
const { RuntimeView } = require("c-interpreter/lib/interpreter/runtime");
const { isInstruction } = require("c-interpreter/lib/interpreter/agenda");
const { isTemporaryObject } = require("c-interpreter/lib/interpreter/stash");
const {
  InstructionType,
} = require("c-interpreter/lib/interpreter/instructions");
const { bytesToBigint } = require("c-interpreter/lib/typing/representation");

function record(source, endianness = "little") {
  const memory = Object.fromEntries(
    Object.entries(DEFAULT_CONFIG.memory).map(([name, region]) => [
      name,
      { ...region, size: 1024 },
    ]),
  );
  const runtime = interpreter.run(source, { memory, endianness });
  const views = [new RuntimeView(runtime)];
  const instructions = new Set();
  while (runtime.exitCode === undefined && views.length <= 1000) {
    const item = runtime.agenda.peek();
    if (isInstruction(item)) instructions.add(item.type);
    runtime.next();
    views.push(new RuntimeView(runtime));
  }
  assert.notEqual(runtime.exitCode, undefined, "program exceeded 1000 steps");
  return { runtime, views, instructions };
}

test("empty main initializes finite addresses and returns zero", () => {
  for (const endianness of ["little", "big"]) {
    const { runtime, views } = record("int main() {}", endianness);
    assert.equal(runtime.exitCode, 0);
    for (const view of views) {
      for (const address of Object.values(view.fileScope)) {
        assert.ok(Number.isFinite(address), "invalid runtime address");
      }
    }
  }
});

test("records stdout and immutable memory snapshots for rewind", () => {
  const { runtime, views } = record(
    "int x = 1; int main() { print(x); x = 7; return x; }",
  );
  assert.equal(runtime.exitCode, 7);
  assert.equal(runtime.stdout.trim(), "1");
  assert.equal(views[0].stdout, "");
  const initialized = views.find((view) => view.stdout.trim() === "1");
  assert.ok(initialized);
  const object = initialized.textAndData.find(
    (entry) => entry.identifier === "x",
  );
  const read = (view) =>
    bytesToBigint(
      view.memory.getObjectBytes(object.address, object.typeInfo),
      true,
      "little",
    );
  assert.equal(read(initialized), BigInt(1));
  assert.equal(read(views[views.length - 1]), BigInt(7));
  assert.ok(views.some((view) => view.stash.some(isTemporaryObject)));
});

test("uses local enum, switch, and implicit void return support", () => {
  const { runtime, instructions } = record(`
    enum Choice { FIRST = 3 };
    void show() { print("local interpreter"); }
    int main() {
      show();
      switch (FIRST) { case 3: return 42; default: return 0; }
    }
  `);
  assert.equal(runtime.exitCode, 42);
  assert.match(runtime.stdout, /local interpreter/);
  assert.ok(instructions.has(InstructionType.SWITCH));
});

test("short-circuits side effects and records increment and compound assignment", () => {
  const { runtime, instructions } = record(`
    int main() {
      int x = 2;
      int old = x++;
      ++x;
      x += 3;
      0 && ++x;
      1 || ++x;
      return old * 10 + x;
    }
  `);
  assert.equal(runtime.exitCode, 27);
  for (const type of [
    InstructionType.LOGICAL,
    InstructionType.INCR_DECR,
    InstructionType.COMPOUND_ASSIGN,
  ]) {
    assert.ok(instructions.has(type), `missing ${type}`);
  }
});

test("forwards both endianness settings to memory snapshots", () => {
  for (const endianness of ["little", "big"]) {
    const { runtime, views } = record(
      "int x = 258; int main() { return x; }",
      endianness,
    );
    assert.equal(runtime.exitCode, 258);
    const last = views[views.length - 1];
    const object = last.textAndData.find((entry) => entry.identifier === "x");
    const bytes = last.memory.getObjectBytes(object.address, object.typeInfo);
    assert.equal(bytesToBigint(bytes, true, endianness), BigInt(258));
    assert.equal(
      endianness === "little" ? bytes[0] : bytes[bytes.length - 1],
      2,
    );
  }
});

test("propagates syntax errors and read-only string write errors", () => {
  assert.throws(() => interpreter.run("int main( {"), CSyntaxError);
  assert.throws(
    () => record('int main() { char *p = "hello"; p[0] = 65; return 0; }'),
    /WriteSegmentationFault|read.?only|write/i,
  );
});

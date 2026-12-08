const assert = require("node:assert/strict");
const {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { publishInterpreter } = require("./publish-interpreter.cjs");

function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), "c-viz-publish-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const compiled = path.join(root, "compiled");
  const output = path.join(root, "node_modules/c-interpreter/lib");
  const cache = path.join(root, "node_modules/.cache");
  mkdirSync(compiled);
  return { root, compiled, output, cache };
}

test("publishes JavaScript, declarations, and source maps in nested directories", (t) => {
  const { compiled, output, cache } = fixture(t);
  mkdirSync(path.join(compiled, "typing"));
  const files = {
    "index.js": "exports.value = 42;\n",
    "typing/types.js": "exports.int = () => ({ size: 4 });\n",
    "typing/types.d.ts": "export declare const int: () => { size: number };\n",
    "typing/types.js.map": '{"version":3,"sourcesContent":["original source"]}',
  };
  for (const [name, contents] of Object.entries(files)) {
    writeFileSync(path.join(compiled, name), contents);
  }
  publishInterpreter(compiled, output, cache);
  for (const [name, contents] of Object.entries(files)) {
    assert.equal(readFileSync(path.join(output, name), "utf8"), contents);
  }
});

test("a reader holding the old file never sees it truncated or overwritten", (t) => {
  const { compiled, output, cache } = fixture(t);
  mkdirSync(output, { recursive: true });
  const file = path.join(output, "constants.js");
  const oldCode = "exports.SHRT_ALIGN = 2;\n";
  const newCode = oldCode + "exports.FLT_ALIGN = 4;\n";
  writeFileSync(file, oldCode);
  writeFileSync(path.join(compiled, "constants.js"), newCode);
  const reader = openSync(file, "r");
  try {
    publishInterpreter(compiled, output, cache);
    assert.equal(readFileSync(reader, "utf8"), oldCode);
    assert.equal(readFileSync(file, "utf8"), newCode);
    assert.deepEqual(readdirSync(output), ["constants.js"]);
  } finally {
    closeSync(reader);
  }
});

test("clears cached partial modules and Webpack packs while preserving dependencies", (t) => {
  const { root, compiled, output, cache } = fixture(t);
  for (const name of [
    "babel-loader",
    "default-development",
    "default-production",
  ]) {
    mkdirSync(path.join(cache, name), { recursive: true });
    writeFileSync(path.join(cache, name, "stale"), "partial module");
  }
  const dependency = path.join(root, "node_modules/keep.js");
  writeFileSync(dependency, "unrelated dependency");
  writeFileSync(
    path.join(compiled, "constants.js"),
    "exports.SHRT_ALIGN = 2;\n",
  );
  publishInterpreter(compiled, output, cache);
  assert.equal(existsSync(cache), false);
  assert.equal(readFileSync(dependency, "utf8"), "unrelated dependency");
  assert.equal(existsSync(path.join(output, "constants.js")), true);
});

test("missing compilation output leaves the installed library and cache intact", (t) => {
  const { compiled, output, cache } = fixture(t);
  mkdirSync(output, { recursive: true });
  mkdirSync(cache, { recursive: true });
  writeFileSync(path.join(output, "index.js"), "previous build");
  writeFileSync(path.join(cache, "keep"), "previous cache");
  assert.throws(
    () => publishInterpreter(path.join(compiled, "missing"), output, cache),
    /ENOENT/,
  );
  assert.equal(
    readFileSync(path.join(output, "index.js"), "utf8"),
    "previous build",
  );
  assert.equal(
    readFileSync(path.join(cache, "keep"), "utf8"),
    "previous cache",
  );
});

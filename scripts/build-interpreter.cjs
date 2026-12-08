const {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} = require("node:fs");
const { createRequire } = require("node:module");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { publishInterpreter } = require("./publish-interpreter.cjs");

const frontend = path.resolve(__dirname, "..");
const interpreter = path.resolve(frontend, "../c-slang/c-interpreter");
const installed = path.join(frontend, "node_modules/c-interpreter");
const output = path.join(installed, "lib");
const staging = path.join(frontend, ".interpreter-build");
const compiled = path.join(staging, "lib");

// Never emit into the interpreter checkout through an npm symlink.
if (!existsSync(installed) || realpathSync(installed) !== installed) {
  throw new Error(
    "c-interpreter must be a local copy. Run npm ci in c-viz-frontend.",
  );
}

const interpreterRequire = createRequire(
  path.join(interpreter, "package.json"),
);
const peg = interpreterRequire("pegjs");
rmSync(staging, { recursive: true, force: true });
mkdirSync(staging, { recursive: true });
cpSync(path.join(interpreter, "src"), path.join(staging, "src"), {
  recursive: true,
  filter: (source) => path.basename(source) !== "cparser.js",
});
cpSync(
  path.join(interpreter, "tsconfig.json"),
  path.join(staging, "tsconfig.json"),
);
symlinkSync(
  path.join(interpreter, "node_modules"),
  path.join(staging, "node_modules"),
  "dir",
);
writeFileSync(
  path.join(staging, "src/cparser.js"),
  peg.generate(
    readFileSync(path.join(interpreter, "parsers/cparser.pegjs"), "utf8"),
    {
      output: "source",
      format: "commonjs",
    },
  ),
);

execFileSync(
  process.execPath,
  [
    interpreterRequire.resolve("typescript/bin/tsc"),
    "--project",
    path.join(staging, "tsconfig.json"),
    "--outDir",
    compiled,
    "--inlineSources",
    "--typeRoots",
    path.join(interpreter, "node_modules/@types"),
    "--noEmitOnError",
    "--incremental",
    "false",
  ],
  { cwd: frontend, stdio: "inherit" },
);

publishInterpreter(
  compiled,
  output,
  path.join(frontend, "node_modules/.cache"),
);

console.log(
  "Built c-slang/c-interpreter into c-viz-frontend/node_modules/c-interpreter/lib",
);

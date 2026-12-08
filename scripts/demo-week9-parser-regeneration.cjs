const {
  cpSync,
  existsSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
} = require("node:fs");
const { execFileSync } = require("node:child_process");
const { tmpdir } = require("node:os");
const path = require("node:path");

const checkout = path.resolve(__dirname, "../../c-slang/c-interpreter");
const scratch = mkdtempSync(path.join(tmpdir(), "week9-parser-demo-"));
try {
  for (const name of [
    "package.json",
    "Gruntfile.js",
    "tsconfig.json",
    "tsconfig.test.json",
    "parsers",
    "src",
    "test",
  ]) {
    cpSync(path.join(checkout, name), path.join(scratch, name), {
      recursive: true,
      filter: (file) => path.basename(file) !== "cparser.js",
    });
  }
  symlinkSync(
    path.join(checkout, "node_modules"),
    path.join(scratch, "node_modules"),
    "dir",
  );
  const parser = path.join(scratch, "src/cparser.js");
  console.log("Generated parser exists before npm test:", existsSync(parser));
  execFileSync("npm", ["test", "--", "--grep", "^constant-"], {
    cwd: scratch,
    stdio: "inherit",
    timeout: 120000,
  });
  console.log("Generated parser exists after npm test:", existsSync(parser));
  if (!existsSync(parser))
    throw new Error("npm test did not regenerate the parser");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

const {
  copyFileSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
} = require("node:fs");
const path = require("node:path");

function publishInterpreter(compiled, output, cache) {
  const files = [];
  function collect(directory, relative = "") {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const source = path.join(directory, entry.name);
      const target = path.join(relative, entry.name);
      if (entry.isDirectory()) collect(source, target);
      else files.push([source, path.join(output, target)]);
    }
  }
  collect(compiled);

  for (const [source, target] of files) {
    mkdirSync(path.dirname(target), { recursive: true });
    const temporary = `${target}.${process.pid}.tmp`;
    try {
      copyFileSync(source, temporary);
      // Readers see either the complete old file or the complete new file.
      renameSync(temporary, target);
    } finally {
      rmSync(temporary, { force: true });
    }
  }

  // CRA otherwise caches this local dependency under its unchanged version.
  rmSync(cache, { recursive: true, force: true });
}

module.exports = { publishInterpreter };

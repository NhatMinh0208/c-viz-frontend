// B3.1: runaway recursion hits a StackOverflowError that names the stack size,
// the depth and the recursing function. The sandbox stops after 1000 steps and
// has no stack-size control yet (roadmap C6), so this runs the interpreter
// directly with `memory.stack.size`, the same knob a config page would expose.
// Pass --default-stack to also overflow the default 500 KB stack (takes ~10 s).
const interpreter = require("c-interpreter").default;
const { DEFAULT_CONFIG } = require("c-interpreter/lib/config");
const {
  MemoryError,
  SegmentationFault,
  StackOverflowError,
} = require("c-interpreter/lib/memory/errors");

const withStack = (size) => ({
  memory: { ...DEFAULT_CONFIG.memory, stack: { ...DEFAULT_CONFIG.memory.stack, size } },
});

function run(label, source, config) {
  console.log(`\n${label}\n${source.trim()}`);
  const started = Date.now();
  const runtime = interpreter.run(source, config);
  try {
    while (runtime.exitCode === undefined) runtime.next();
    console.log(`exit code ${runtime.exitCode} after ${runtime.stepCount} steps, ${Date.now() - started} ms`);
    return null;
  } catch (error) {
    console.log(`${error.message} (after ${runtime.stepCount} steps, ${Date.now() - started} ms)`);
    return error;
  }
}

const deep = `
int depth(int n) { return n == 0 ? 0 : 1 + depth(n - 1); }
int main(void) { return depth(10000); }
`;
const runaway = `
int f(int n) { return f(n + 1); }
int main(void) { return f(0); }
`;

if (run("Deep but finite recursion completes (linear in depth since the B3 follow-ups):", deep, {}))
  process.exitCode = 1;

const fault = run("Runaway recursion against a 256-byte stack:", runaway, withStack(256));
for (const ErrorClass of [StackOverflowError, SegmentationFault, MemoryError, Error])
  console.log(`instanceof ${ErrorClass.name}: ${fault instanceof ErrorClass}`);
if (!(fault instanceof StackOverflowError)) process.exitCode = 1;

if (process.argv.includes("--default-stack")) {
  const slow = run("The same program against the default 500 KB stack:", runaway, {});
  if (!(slow instanceof StackOverflowError)) process.exitCode = 1;
}

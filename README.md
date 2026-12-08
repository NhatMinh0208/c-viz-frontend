# C visualizer with the local interpreter

This frontend uses `../c-slang/c-interpreter` instead of the published `c-viz`
package. Keep the two repositories beside each other:

```text
CinSourceAcademy/
  c-slang/c-interpreter/
  c-viz-frontend/
```

Use Node.js 18 or newer and npm. The interpreter's development dependencies
must already be installed in `c-slang/c-interpreter/node_modules` (the build
reads its TypeScript compiler, PEG.js generator, and type declarations).

From `c-viz-frontend`:

```sh
npm ci
npm start
```

Open <http://localhost:3000>. Paste C code, run it, and use the step slider to
inspect control, stash, memory, and stdout.

Edit programs in **Source**. Once a run parses and type-checks successfully,
the editor selects **Execution source**, a read-only copy of the exact text
parsed for that run. Hover or focus a control AST item to reveal and highlight
its span there. Its inspector reports positions in execution source, with an
exclusive end offset. Generated nodes show **Generated node** instead of dummy
positions; invalid or mismatched spans are not highlighted.

Editing Source leaves the recorded execution text and snapshots intact.
Stepping clears the previous highlight, and Run replaces the recording.
Compilation errors return to Source with the interpreter's original-source
diagnostics; runtime errors retain their execution text for inspection.

Click **Preprocess** beside **Run** to open a read-only view of the current
editor contents after macro expansion and conditional compilation. You can
select and copy the generated text. Close the preview with **Close** or Escape;
opening it again regenerates the text from your latest edits. Previewing does
not execute the program or replace your source or recorded execution.

The preview uses the interpreter's A7 preprocessor directly, so it also works
on incomplete C code. Preprocessing errors appear in the preview with the
interpreter's line/column diagnostics. System includes currently contribute
no text; quoted local includes report an error because this editor has no
local-header resolver yet.

The **Sample** menu includes these A7 demos. Select a file, inspect it with
**Preprocess**, then use **Run**. These programs use the interpreter's `print`
builtin, which displays strings with quotes; it is not a C standard-library
function. Successful programs return zero.

| Sample | Feature | Expected output or diagnostic |
| --- | --- | --- |
| [a7-0-strings.c](public/samples/a7-0-strings.c) | A7.0: adjacent string literals | `"Hello, A7!"` |
| [a7-1-line-splicing.c](public/samples/a7-1-line-splicing.c) | A7.1: multiline macro, string splicing, continued comment | `42`, `"line splice"`, `1` |
| [a7-2-macros.c](public/samples/a7-2-macros.c) | A7.2: object/function macros, `#undef`, redefinition | `16`, `25` |
| [a7-2-stringize-paste.c](public/samples/a7-2-stringize-paste.c) | A7.2: `#`, `##`, two-stage expansion | `"hello A7"`, `"VALUE"`, `"42"`, `42` |
| [a7-2-variadic.c](public/samples/a7-2-variadic.c) | A7.2: `__VA_ARGS__` | `42` |
| [a7-2-recursion.c](public/samples/a7-2-recursion.c) | A7.2: self-reference and mutual expansion with hide sets | `7`, `54` |
| [a7-3-system-includes.c](public/samples/a7-3-system-includes.c) | A7.3: system includes contribute no text | `"system includes accepted"` |
| [a7-4-conditionals.c](public/samples/a7-4-conditionals.c) | A7.4: guards, nested conditions, `defined`, `#elif` | `"mode 2"`, `10` |
| [a7-5-predefined.c](public/samples/a7-5-predefined.c) | A7.5: predefined macros and `#line` | `1`, `201710`, date, time, `100`, `"demo.c"` |
| [a7-5-pragmas.c](public/samples/a7-5-pragmas.c) | A7.5: `#pragma` and `_Pragma` | `"pragmas removed"` |
| [a7-5-error.c](public/samples/a7-5-error.c) | A7.5: deliberate `#error` | Preprocess and Run fail on line 4; change `ENABLED` to `1` to print `"enabled"` |
| [a7-6-diagnostics.c](public/samples/a7-6-diagnostics.c) | A7.6: preprocessing independent of parsing, mapped diagnostics | Preprocess succeeds; Run reports a syntax error on original line 5 |

Adjacent string concatenation happens after preprocessing, so the A7.0 preview
still shows separate literals. In the recursion demo, `SELF` remains an
identifier and `f(2)(9)` becomes `2*9*g`; expansion terminates without losing
the later valid expansion. Date and time reflect each preprocessing invocation.

For A7.3's **quoted local includes**, run the API demo from this directory:

```sh
node scripts/demo-a7-includes.cjs
```

It supplies an in-memory `demo.h` through `resolveLocalInclude`, includes it
twice, and prints the expanded C source. The guard leaves one `answer`
declaration; macros defined before and inside the header are both visible.
Paste this generated C into the editor and run it to print `42`.

`npm start`, `npm test`, and `npm run build` first rebuild the local interpreter.
After changing interpreter code, stop the dev server and run `npm start` again
to rebuild and pick up the changes. `npm run build:interpreter` also builds the
package independently while the server is stopped.
There is no automatic interpreter source watcher.

The build copies source into the ignored `.interpreter-build/` directory,
generates the parser there, and compiles into `.interpreter-build/lib`. After
compilation succeeds, it replaces each installed file atomically in
`node_modules/c-interpreter/lib` and clears the frontend's Babel/Webpack cache.
This prevents the dev server from caching partially written files or retaining
an older build of the local package. It only reads the interpreter
checkout. `.npmrc` sets `install-links=true` so npm installs a copy of the local
package; the build rejects a symlink that could write into `c-slang`.

Verification commands:

```sh
npm run test:interpreter
npm run test:build
npm test -- --watchAll=false --runInBand
npm run build
```

The interpreter smoke tests cover snapshot rewind, stdout, local language
features, endianness, and error propagation. The component tests exercise the
instruction displays and the preprocessing preview. `print`, `malloc`, and
`free` are interpreter builtins; preprocessing and language semantics come
from `c-interpreter`.

Execution-source tests cover transformed spans, generated nodes, edits and
rewinding, failed runs, and time-dependent macros. The run captures the initial
translation unit's complete `src` before stepping, so displaying execution
source does not invoke preprocessing a second time.

## Week 9 fix demos — 12–18 October 2026

Select these files from **Sample**, then click **Run**. Each C demo returns zero.
Outputs below are in order, one per line. They use the interpreter's `print`
builtin and its default type sizes (8-bit char, 16-bit short, 32-bit int).
The two API/tooling demos below run from this directory in a terminal.

| Fix | Demo | Expected result and what it shows |
| --- | --- | --- |
| `sizeof` name resolution | [week9-sizeof.c](public/samples/week9-sizeof.c) | `4, 12, 4, 1, 4, 1, 4, 7`. Parenthesized variables, arrays, and elements work; a local variable hides a typedef until block exit; `sizeof(value++)` leaves `value` at 7. |
| Declaration timing and array completion | [week9-declaration-scope.c](public/samples/week9-declaration-scope.c) | `4, 4, 8, 8, 12`. A variable is visible in its own initializer, so `int T = sizeof(T)` uses the new int rather than the outer char typedef. Two arrays complete independently from the same incomplete typedef. |
| A9.1 integer conversion truncation | [week9-integer-conversions.c](public/samples/week9-integer-conversions.c) | `44, -56, 31072, -1`. Initialization, compound-assignment store-back, and casts use the interpreter's chosen low-bit truncation policy. Out-of-range signed conversion is implementation-defined in C17; these are this interpreter's results, not a universal C guarantee. Signed arithmetic overflow remains a separate error. |
| A9.2 constant folding: designators/assertions | [week9-constant-expressions.c](public/samples/week9-constant-expressions.c) | `6, 0, 30, 50, 4`. Computed designators infer a six-element array and leave other slots zero. Assertions run during type checking; the unchosen `1 / 0` is not evaluated. `_Alignof` supplies the last value. |
| A9.2 constant folding: enums/cases | [week9-enum-case.c](public/samples/week9-enum-case.c) | `3, 4, 30, 99`. Enumerators refer to earlier folded values, implicit numbering continues, and expression case labels dispatch. `case -1` matches `~0u` after conversion to the unsigned switch type. |
| Predefined macros without directives | [week9-predefined-macros.c](public/samples/week9-predefined-macros.c) | Date string, time string, `4`, `""`, `1`, `201710`. There are deliberately no directives. Use **Preprocess** to see all six expansions. The editor has no filename, so `__FILE__` is empty; date/time vary by preprocessing invocation. |
| Statement ownership after AST decomposition | [statement-context.c](public/samples/statement-context.c) | Prints `4`. At steps **22–24**, the breadcrumb remains `b = a++;` through increment, assignment, and cleanup. At step **49**, it shows `value++;` inside `increment`; at **54**, it returns to `b = increment(a);` in `main`. |
| Extra whitespace/lines highlighted | [week9-highlight.c](public/samples/week9-highlight.c) | Prints `"  padded  "`, then `3`. Hover the breadcrumb at **13**: the first `b++;` excludes the following blank line. At **19** and **25**, only the corresponding same-line statement is selected. At **32**, multiline formatting and spaces inside the string remain highlighted. |
| Stash pointer hover crash | [week9-pointer-hover.c](public/samples/week9-pointer-hover.c) | Prints `1`, then `2`. At **21** or **22**, hover the stash pointer whose arrow leads to `b`, then move onto/off its arrow. No error overlay should appear. Step forward and backward and repeat. |

Step numbers refer to the numeric box between **Prev** and **Next** for these
unchanged samples on the current interpreter. The breadcrumb describes the
statement owning the next instruction. Highlighting appears in **Execution
source**. For the pointer demo, use `npm start` (development Strict Mode), and
fully reload the tab once to clear instances leaked before the cleanup fix.

To demonstrate a failed static assertion, change the first assertion's condition
to `0`: Run should report its supplied message before execution begins. Restore
the sample afterward.

### Memory-fault subtype identity

```sh
node scripts/demo-week9-memory-errors.cjs
```

[The demo](scripts/demo-week9-memory-errors.cjs) deliberately attempts to write
through a cast to a const object. It prints the C source, catches the runtime
fault, and shows these results:

```text
instanceof WriteSegmentationFault: true
instanceof SegmentationFault: true
instanceof MemoryError: true
instanceof Error: true
instanceof ReadSegmentationFault: false
instanceof ExecuteSegmentationFault: false
```

The write is deliberately invalid C behavior used to trigger the interpreter's
memory protection. A C-only demo would show the same fault message before and
after the fix; these JavaScript checks demonstrate the repaired prototype chain.

### Automatic parser regeneration before tests

```sh
node scripts/demo-week9-parser-regeneration.cjs
```

[The demo](scripts/demo-week9-parser-regeneration.cjs) copies the interpreter's
source, grammar, configuration, and tests to a temporary directory, omitting the
generated parser. It shares the installed dependencies and runs the real
`npm test -- --grep '^constant-'` command there. Expect:

1. `Generated parser exists before npm test: false`
2. npm runs `pretest` / `grunt peg`, then the 18 constant-expression C fixtures pass.
3. `Generated parser exists after npm test: true`

The temporary copy is removed afterward; the shared interpreter checkout is
unchanged. This demonstrates the test-workflow fix, which has no distinct C
language behavior. Interpreter development dependencies must already be installed.

## Week 10 demos — 19–26 October 2026

Track B: the string/memory library (B1), stack overflow and memory-fault
diagnostics (B3), and notes on unspecified and implementation-defined
behaviour (B4), plus three fixes found on the way. Select each file from
**Sample** and click **Run**; outputs are listed in order, one per line. Step
numbers refer to the numeric box between **Prev** and **Next** on the current
interpreter. A fault shows as the red **Error** card, with the breadcrumb
reading "Stopped at" the faulting statement. "Declared at line N" in a fault
counts lines of the preprocessed text, so `#define` and comment lines are
missing from the count (a known A7 limitation, recorded in `open-issues.md`).

The **Notes** card (below the run summary) lists what the standard left open
and what this interpreter chose. Hover a note to highlight its source; click
it to jump to its step. The step slider marks those steps with a warning icon.

| Work | Demo | Expected result and what it shows |
| --- | --- | --- |
| B1 string/memory library | [week10-string-library.c](public/samples/week10-string-library.c) | `5`, `"hello"`, `0`, `-1`, `258`, `0`; exits 0. `#include <string.h>` is enough: the embedded header declares the five functions. `strcmp` returns the sign only (`-1`); GCC happens to return `-4`, and both are valid. |
| B1 checks the destination first | [week10-string-overflow.c](public/samples/week10-string-overflow.c) | Stops at step **17** with `strcpy: invalid storage range`. The library validates the whole span before writing a byte, so `small` is untouched. |
| B3 fault messages | [week10-memory-faults.c](public/samples/week10-memory-faults.c) | `FAULT 0` exits 0. `FAULT 1`: `segmentation fault (tried to access 24 byte(s) past the end of 'a' (arr of int, 16 byte(s)), declared at line 7)` at step **104**. `FAULT 2`: `... an unnamed object, freed (use-after-free)` at **109**. `FAULT 3`: `... null pointer` at **101**. `FAULT 4`: `invalid pointer use: pointer arithmetic from 'b' ... produced an address inside the unrelated 'c' ...` at **103**: `b[5]` lands exactly on `c`'s bytes, which used to be accepted as a valid read of `c`. |
| Callee scope fix (C17 6.2.1) | [week10-scope.c](public/samples/week10-scope.c) | `1`, then `2`. Before the fix `g` returned main's `x`, 2: name lookup walked every active call's scopes. Step through `g()` and the Stack panel shows main's frame is not consulted. |
| Builtin function pointers in TEXT | [week10-builtin-pointer.c](public/samples/week10-builtin-pointer.c) | Prints `7`, exits 0. At step **16** the pointer to `free` is on the stash with an arrow into a new TEXT entry, `free · built-in`, which appears at that step (the first reference). Click the entry: it has no C source. Before, builtins never entered TEXT and the arrow had no target. |
| B4: unsequenced conflict | [week10-unsequenced-fault.c](public/samples/week10-unsequenced-fault.c) | The Notes card lists `undefined behaviour: \`i\` is modified twice ...` from step **0** (the static pass), and the run stops at step **20** with `undefined behaviour: 'i' is modified by both \`i++\` and \`i++\` in the same expression with no sequence point between them (C17 6.5p2)`. Compare with `b4-evaluation-order.c`, where the same conflict through calls is only a note. |
| B4.2 implementation-defined conversions | [b4-conversions.c](public/samples/b4-conversions.c) | Prints `44, -56, -4, 44`, exits 0. Four notes at steps **8**, **13**, **27**, **35**: `200` into `signed char`, `200` into plain `char` (the note says `char` is signed here), `-8 >> 1`, and `(long)&x`. A fifth note for the loop's `c = 100 + i * 100` is counted twice (iterations with 200 and 300). `unsigned char u = 300` gets no note: that conversion is well-defined. |
| B4.4–B4.6 evaluation order, string literals, static check | [b4-evaluation-order.c](public/samples/b4-evaluation-order.c) | Prints `1, 2, -1, 3, 34, 0, 1`, exits 0. At step **0** the static note for `i = i++ + 1` is already listed ("before execution"); the program still runs. Runtime notes at **14** (`next() - next()`: both calls modified `count`), **38** (`show(1) + show(2)`: both printed, so the printed order depends on the choice), **78** (the initializer `{ next(), next() }`, unspecified under 6.7.9p23 even though both modify directly), and **117** (`p == "abc"`: 0 here, 1 under a compiler that merges literals). An order note is dated to the step that broke the construct down and so chose the order; step forward from there to watch the operands run, and the conflict is confirmed when the operator itself runs. |
| Parser: chain spans | [week10-chain-spans.c](public/samples/week10-chain-spans.c) | Prints `-2`. Two notes, at **18** and **20**; hovering the first highlights `x >> 1`, the second `x >> 1 >> 1`. Before the fix every level of a binary chain carried the whole chain's span, so these two notes merged into one. The agenda's hover highlight for an inner node is fixed the same way. |

### Stack overflow against a configured stack

```sh
node scripts/demo-week10-stack-overflow.cjs
```

[The demo](scripts/demo-week10-stack-overflow.cjs) runs the interpreter
directly, since the sandbox stops after 1000 steps and has no stack-size
control yet (roadmap C6). It first completes a 10,000-deep recursion, which the
B3 follow-ups made linear in depth, then runs `int f(int n) { return f(n + 1); }`
against a 256-byte stack. Expect:

```text
segmentation fault (tried to grow the stack (exceeded the configured 256-byte stack at depth 64 (recursing into 'f')))
instanceof StackOverflowError: true
instanceof SegmentationFault: true
instanceof MemoryError: true
```

Add `--default-stack` to overflow the default 500 KB stack as well; that takes
about ten seconds and reports a depth in the tens of thousands.

### Runtime errors reach Source Academy

```sh
cd ../c-slang/c-interpreter && yarn test:conductor
```

Eight `ok` lines, including `a memory fault names the overrun object, not a
bare address` (B3) and `an unsequenced conflict is reported as a runtime error`
(B4): both messages arrive through Conductor's `sendError` as ordinary runtime
errors, so they already reach a Source Academy host. The non-fatal notes do not
yet; that needs a host-side channel, tracked under the roadmap's B4 entry.

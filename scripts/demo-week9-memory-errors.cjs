const interpreter = require("c-interpreter").default;
const {
  MemoryError,
  SegmentationFault,
  ReadSegmentationFault,
  WriteSegmentationFault,
  ExecuteSegmentationFault,
} = require("c-interpreter/lib/memory/errors");

const source = `
const int protected_value = 7;
int main(void) {
  int *p = (int *)&protected_value;
  *p = 9;
  return 0;
}
`;

console.log(source.trim());
const runtime = interpreter.run(source);
let fault;
try {
  for (let step = 0; step < 100 && runtime.exitCode === undefined; step++) {
    runtime.next();
  }
} catch (error) {
  fault = error;
}
if (!fault) throw new Error("Expected a write fault on the const object");

console.log(fault.message);
for (const ErrorClass of [
  WriteSegmentationFault,
  SegmentationFault,
  MemoryError,
  Error,
  ReadSegmentationFault,
  ExecuteSegmentationFault,
]) {
  console.log(`instanceof ${ErrorClass.name}: ${fault instanceof ErrorClass}`);
}
if (!(fault instanceof WriteSegmentationFault)) process.exitCode = 1;

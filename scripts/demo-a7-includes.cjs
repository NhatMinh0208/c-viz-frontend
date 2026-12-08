const interpreter = require("c-interpreter").default;

const headers = {
  "demo.h": `
#ifndef DEMO_H
#define DEMO_H
#define OFFSET 2
int answer = BASE + OFFSET;
#endif
`,
};

const source = `
#define BASE 40
#include "demo.h"
#include "demo.h"
int main(void) {
  print(answer);
  return 0;
}
`;

const { text } = interpreter.preprocess(source, {
  fileName: "main.c",
  resolveLocalInclude: (name) => headers[name] ?? null,
});

console.log(text);

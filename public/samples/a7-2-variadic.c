// A7.2: forward several arguments through __VA_ARGS__.
#define APPLY(fn, ...) fn(__VA_ARGS__)

int add(int a, int b) {
  return a + b;
}

int main(void) {
  print(APPLY(add, 20, 22));
  return 0;
}

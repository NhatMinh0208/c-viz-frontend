// A7.2: object/function macros and redefining after #undef.
#define VALUE 3
#define SQUARE(x) ((x) * (x))

int main(void) {
  print(SQUARE(VALUE + 1));
#undef VALUE
#define VALUE 5
  print(SQUARE(VALUE));
  return 0;
}

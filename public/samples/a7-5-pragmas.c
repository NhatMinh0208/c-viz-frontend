// A7.5: both forms of pragma are accepted and ignored here.
#pragma demo

int main(void) {
  _Pragma("demo")
  print("pragmas removed");
  return 0;
}

/* A callee sees file scope, never its caller's locals (C17 6.2.1). Before
   the fix, g returned main's x. */
int x = 1;

int g(void) { return x; }

int main(void) {
  int x = 2;
  print(g());
  print(x);
  return 0;
}

// A7.2: hide sets stop repeated expansion of the same macro token.
#define SELF SELF
#define f(a) a*g
#define g(a) f(a)

int main(void) {
  int SELF = 7;
  int g = 3;
  print(SELF);
  print(f(2)(9));
  return 0;
}

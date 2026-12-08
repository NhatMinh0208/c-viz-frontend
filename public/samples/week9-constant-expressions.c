_Static_assert(1 || (1 / 0), "unchosen arithmetic is not evaluated");
_Static_assert(_Alignof(int[3]) == _Alignof(int), "array alignment");

enum { BASE = 2 };

int main(void) {
  int slots[] = { [BASE + 1] = 30, [(1 << 2) + 1] = 50 };
  print(sizeof(slots) / sizeof(slots[0]));
  print(slots[0]);
  print(slots[3]);
  print(slots[5]);
  print(_Alignof(int));
  return 0;
}

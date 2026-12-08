/* A pointer to a builtin now has a target in the TEXT panel: `free` joins
   it the first time the program refers to it, and the arrow follows. */
int main(void) {
  int *cell = malloc(4);
  void (*release)(void *) = free;
  *cell = 7;
  print(*cell);
  release(cell);
  return 0;
}

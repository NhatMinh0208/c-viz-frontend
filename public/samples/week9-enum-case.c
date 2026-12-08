enum Flags {
  READ = 1 << 0,
  WRITE = 1 << 1,
  READ_WRITE = READ | WRITE,
  NEXT
};

int main(void) {
  unsigned int all = ~0u;
  print(READ_WRITE);
  print(NEXT);
  switch (READ_WRITE) {
    case 1 + 2: print(30); break;
    default: print(0);
  }
  switch (all) {
    case -1: print(99); break;
    default: print(0);
  }
  return 0;
}

int main(void) {
  signed char small = 300;
  signed char total = 100;
  short narrowed = -100000;
  total += 100;
  print(small);
  print(total);
  print(narrowed);
  print((int)~0u);
  return 0;
}

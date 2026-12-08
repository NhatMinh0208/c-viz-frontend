int increment(int value) {
  value++;
  return value;
}

int main(void) {
  int a = 1, b = 0;
  b = a++;
  b = ++a;
  b = increment(a);
  print(b);
  return 0;
}

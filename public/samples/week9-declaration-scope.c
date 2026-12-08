typedef char T;
typedef int Row[];

int main(void) {
  int T = sizeof(T);
  int x = sizeof(x), y = sizeof(x) + sizeof(y);
  Row first = {1, 2};
  Row second = {3, 4, 5};
  print(T);
  print(x);
  print(y);
  print(sizeof(first));
  print(sizeof(second));
  return 0;
}

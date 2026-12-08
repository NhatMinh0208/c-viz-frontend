typedef char T;

int main(void) {
  int value = 7;
  int values[3] = {1, 2, 3};
  print(sizeof(value));
  print(sizeof(values));
  print(sizeof(values[1]));
  print(sizeof(T));
  {
    int T = 100;
    print(sizeof(T));
  }
  print(sizeof(T));
  print(sizeof(value++));
  print(value);
  return 0;
}

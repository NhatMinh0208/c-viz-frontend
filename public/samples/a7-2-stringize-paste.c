// A7.2: # stringizes an argument; ## joins tokens into a new token.
#define VALUE 42
#define TEXT(x) #x
#define EXPAND_TEXT(x) TEXT(x)
#define JOIN(a, b) a##b

int main(void) {
  int JOIN(answer, 42) = VALUE;
  print(TEXT(hello   A7));
  print(TEXT(VALUE));
  print(EXPAND_TEXT(VALUE));
  print(answer42);
  return 0;
}

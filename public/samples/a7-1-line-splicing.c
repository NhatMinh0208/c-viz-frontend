// A7.1: backslash-newline removal happens before comment recognition.
#define ADD(a, b) \
  ((a) + \
   (b))

int main(void) {
  print(ADD(20, 22));
  print("line \
splice");
  int value = 1;
  // This comment continues onto the next physical line. \
  value = 99;
  print(value);
  return 0;
}

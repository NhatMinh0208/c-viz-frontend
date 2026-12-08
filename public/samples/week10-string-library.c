#include <string.h>

/* B1: the string/memory slice, declared by the embedded <string.h>. */
int main(void) {
  char greeting[16] = "hello";
  char copy[16];
  int raw[2] = { 258, 0 };
  int moved[2];
  int zeros[2] = { 9, 9 };
  print(strlen(greeting));
  strcpy(copy, greeting);
  print(copy);
  print(strcmp(copy, greeting));
  print(strcmp(copy, "help"));
  memcpy(moved, raw, 8);
  print(moved[0]);
  memset(zeros, 0, 8);
  print(zeros[1]);
  return 0;
}

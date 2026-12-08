#include <string.h>

/* B1 checks the whole destination before writing a byte: the run stops
   with the library's own diagnostic, and `small` is left untouched. */
int main(void) {
  char small[4];
  strcpy(small, "too long");
  return 0;
}

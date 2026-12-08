/* B4: choices C17 leaves to the implementation get a note, not an error. */
int main(void) {
  signed char c = 200;   /* out of range for signed char (6.3.1.3p3) */
  char d = 200;          /* plain char is signed in this interpreter (6.2.5p15) */
  int x = -8;
  int y = x >> 1;        /* right shift of a negative value (6.5.7p5) */
  long p = (long)&x;     /* pointer to integer (6.3.2.3p6) */
  unsigned char u = 300; /* well-defined (6.3.1.3p2): no note */
  int i;
  for (i = 0; i < 3; i++) c = 100 + i * 100; /* overflows twice: one note, x2 */
  print(c);
  print(d + 0);
  print(y);
  print(u);
  return p == 0;
}

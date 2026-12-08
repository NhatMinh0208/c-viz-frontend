/* Two right shifts of a negative value give two notes. Hover each: the
   first highlights `x >> 1`, the second the whole chain. Before the parser
   fix both carried the chain's span and merged into one note. */
int main(void) {
  int x = -8;
  int y = x >> 1 >> 1;
  print(y);
  return 0;
}

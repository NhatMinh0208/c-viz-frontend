/* B4: orderings C17 leaves open become notes; a conflict with no sequence
   point between its accesses is undefined behaviour and stops the run. */
int count = 0;

int next(void) { return ++count; }

int show(int n) {
  print(n);
  return n;
}

int main(void) {
  int d = next() - next();        /* the calls' order is unspecified (6.5.2.2p10) */
  int s = show(1) + show(2);      /* so is which call prints first */
  int a[2] = { next(), next() };  /* and the order of initializers (6.7.9p23) */
  const char *p = "abc";
  int same = p == "abc";          /* 0 here; a compiler may merge literals (6.4.5p7) */
  int i = 0;
  i = i++ + 1;                    /* flagged before the run (6.5p2) */
  print(d);
  print(s);
  print(a[0] * 10 + a[1]);
  print(same);
  print(i);
  return 0;
}

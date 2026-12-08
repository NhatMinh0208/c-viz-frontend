/* B3: a memory fault names the object involved. Set FAULT to 1, 2, 3 or 4
   and run again; 0 runs cleanly. Locals sit on the stack in declaration
   order, so `a` is last: nothing lives past its end. */
#define FAULT 1

int main(void) {
  int b[4] = { 5, 6, 7, 8 };
  int c[4] = { 1, 1, 1, 1 };
  int *heap = malloc(8);
  int *null = 0;
  int result = 0;
  int a[4] = { 1, 2, 3, 4 };
  heap[0] = 42;
#if FAULT == 1
  a[10] = 1;          /* 24 bytes past the end of a */
#elif FAULT == 2
  free(heap);
  result = heap[0];   /* use after free */
#elif FAULT == 3
  result = *null;     /* null pointer */
#elif FAULT == 4
  result = b[5];      /* lands inside c, the next object on the stack */
#endif
  return result + a[0] + c[0] - 2;
}

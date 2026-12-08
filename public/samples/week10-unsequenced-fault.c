/* B4: flagged before the run (Notes at step 0) and stopped during it, once
   both operands have modified i with no sequence point between them. */
int main(void) {
  int i = 1;
  int j = i++ + i++;
  return j;
}

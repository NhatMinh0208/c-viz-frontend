// A7.5: set ENABLED to 1 to remove the deliberate preprocessing error.
#define ENABLED 0
#if !ENABLED
#error Set ENABLED to 1 before running
#endif

int main(void) {
  print("enabled");
  return 0;
}

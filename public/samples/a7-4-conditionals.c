// A7.4: a guard, nested conditionals, and an inactive #error.
#define MODE 2
#ifndef DEMO_H
#define DEMO_H
#define SCALE 10
#endif

#ifndef DEMO_H
#error This guarded block must be skipped
#endif

int main(void) {
#ifdef DEMO_H
#if defined(MODE) && MODE == 2
  print("mode 2");
#elif MODE == 1
  print("mode 1");
#else
  print("fallback");
#endif
#endif
#ifndef DISABLE_SCALE
  print(SCALE);
#endif
  return 0;
}

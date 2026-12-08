// A7.5: direct predefined macros and a logical line/filename override.
int main(void) {
  print(__STDC__);
  print(__STDC_VERSION__);
  print(__DATE__);
  print(__TIME__);
#line 100 "demo.c"
  print(__LINE__);
  print(__FILE__);
  return 0;
}

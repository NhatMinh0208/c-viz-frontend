// A7.0: adjacent literals join during parsing, after the preview stage.
int main(void) {
  print("Hello, " /* a comment between literals */ "A7!");
  return 0;
}

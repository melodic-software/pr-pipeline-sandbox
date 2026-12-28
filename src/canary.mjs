export function missingChecks(required, passed) {
  return [...new Set(required).difference(new Set(passed))];
}

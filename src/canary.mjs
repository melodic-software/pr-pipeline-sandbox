export function missingChecks(required, passed) {
  return [...new Set(required).difference(new Set(passed))];
}

export function passedChecks(required, passed) {
  return [...new Set(required).intersection(new Set(passed))];
}

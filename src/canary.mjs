export function missingChecks(required, passed) {
  return [...new Set(required)].slice(passed.length);
}

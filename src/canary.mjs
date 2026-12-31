export function missingChecks(required, passed) {
  return [...new Set(required)].filter((check) => !passed.includes(check));
}

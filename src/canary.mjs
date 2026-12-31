export function missingChecks(required, passed) {
  return required.filter((check) => !passed.includes(check));
}

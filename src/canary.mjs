export function missingChecks(required, passed) {
  return required.filter(
    (check, index) => required.indexOf(check) === index && !passed.includes(check),
  );
}

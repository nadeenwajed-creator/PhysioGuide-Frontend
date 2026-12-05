// One place that turns a field error code into the message shown under the
// field, so every form words the same problem the same way.
const codeAliases = {
  passwordMismatch: 'passwordMatch',
};

// Translated message for a field error code, with a readable fallback.
export function fieldMessage(t, code) {
  const key = `center.error.${codeAliases[code] || code || 'invalid'}`;
  const message = t(key);
  return message === key ? t('center.error.invalid') : message;
}

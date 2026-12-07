function safeLabel(value, fallback) {
  return typeof value === "string" && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(value)
    ? value
    : fallback;
}

function safeCode(value) {
  if (Number.isSafeInteger(value)) return value;
  return typeof value === "string" && /^[A-Z0-9_-]{1,32}$/.test(value) ? value : undefined;
}

export function sanitizeDiagnosticMessage(value) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  return value
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "[redacted-uri]")
    .replace(/https?:\/\/\S+/gi, "[redacted-url]")
    .replace(/(?:[A-Za-z]:)?(?:[\\/][\w.-]+){2,}/g, "[redacted-path]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

export function logSafeError(context, error, { includeMessage = false } = {}) {
  const diagnostic = { name: safeLabel(error?.name, "Error") };
  const code = safeCode(error?.code);
  if (code !== undefined) diagnostic.code = code;
  if (includeMessage) {
    const message = sanitizeDiagnosticMessage(error?.message);
    if (message) diagnostic.message = message;
  }

  // Context is a fixed call-site label. Never pass request data,
  // stacks, headers, cookies, or environment values to this logger.
  console.error(`[${context}]`, diagnostic);
}

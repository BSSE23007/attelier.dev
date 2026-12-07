const DEFAULT_DEV_ORIGIN = "http://localhost:5173";

export function normalizeOrigin(origin) {
  return typeof origin === "string" ? origin.trim().replace(/\/+$/, "") : "";
}

export function getAllowedOrigins(rawOrigin = process.env.CLIENT_ORIGIN, nodeEnv = process.env.NODE_ENV) {
  const configured = typeof rawOrigin === "string"
    ? rawOrigin.split(",").map(normalizeOrigin).filter(Boolean)
    : [];

  if (configured.includes("*")) {
    throw new Error("CLIENT_ORIGIN cannot contain wildcard '*' when credentials are enabled.");
  }

  if (configured.length > 0) {
    return configured;
  }

  if (nodeEnv === "production") {
    throw new Error("CLIENT_ORIGIN must be configured in production.");
  }

  return [DEFAULT_DEV_ORIGIN];
}

export function getPrimaryOrigin(rawOrigin = process.env.CLIENT_ORIGIN, nodeEnv = process.env.NODE_ENV) {
  return getAllowedOrigins(rawOrigin, nodeEnv)[0];
}

export function isAllowedOrigin(origin, allowedOrigins) {
  const normalized = normalizeOrigin(origin);
  return Boolean(normalized) && allowedOrigins.includes(normalized);
}

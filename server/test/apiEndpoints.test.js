import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../src/app.js";
import { getAllowedOrigins, getPrimaryOrigin, isAllowedOrigin } from "../src/config/origins.js";
import { createInquiryHandler } from "../src/controllers/inquiryController.js";
import { ADMIN_SESSION_COOKIE } from "../src/middleware/adminAuth.js";
import AdminSession from "../src/models/AdminSession.js";
import { hashSessionToken } from "../src/security/adminCredentials.js";
import { sanitizeDiagnosticMessage } from "../src/utils/safeErrorLogger.js";

async function startTestServer(expressApp = app) {
  const server = http.createServer(expressApp);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test("getAllowedOrigins normalizes comma-separated origins and requires CLIENT_ORIGIN in production", () => {
  assert.deepEqual(getAllowedOrigins(undefined, "development"), ["http://localhost:5173"]);
  assert.deepEqual(
    getAllowedOrigins("http://localhost:5173/, https://attelier.dev/// ", "production"),
    ["http://localhost:5173", "https://attelier.dev"]
  );
  assert.throws(() => getAllowedOrigins("", "production"), /CLIENT_ORIGIN/);
  assert.throws(() => getAllowedOrigins("*", "production"), /wildcard/);
  assert.equal(getPrimaryOrigin("https://attelier.dev/, https://www.attelier.dev", "production"), "https://attelier.dev");
  assert.equal(isAllowedOrigin("https://attelier.dev/", ["https://attelier.dev"]), true);
  assert.equal(isAllowedOrigin("https://evil.example", ["https://attelier.dev"]), false);
});

test("GET /api/health responds 200 with CORS headers for http://localhost:5173", async (t) => {
  const { baseUrl, close } = await startTestServer();
  t.after(close);

  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "http://localhost:5173" },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.message, "Attelier.dev API is running");
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:5173");
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
});

test("CORS preflight allows http://localhost:5173 and omits headers for untrusted origins", async (t) => {
  const { baseUrl, close } = await startTestServer();
  t.after(close);

  const allowedPreflight = await fetch(`${baseUrl}/api/inquiries`, {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:5173",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  assert.equal(allowedPreflight.status, 204);
  assert.equal(allowedPreflight.headers.get("access-control-allow-origin"), "http://localhost:5173");
  assert.equal(allowedPreflight.headers.get("access-control-allow-credentials"), "true");

  const blockedPreflight = await fetch(`${baseUrl}/api/inquiries`, {
    method: "OPTIONS",
    headers: {
      Origin: "https://untrusted.example",
      "Access-Control-Request-Method": "POST",
    },
  });
  assert.equal(blockedPreflight.headers.get("access-control-allow-origin"), null);
});

test("POST /api/inquiries rejects invalid payloads with 400", async (t) => {
  const { baseUrl, close } = await startTestServer();
  t.after(close);

  const response = await fetch(`${baseUrl}/api/inquiries`, {
    method: "POST",
    headers: {
      Origin: "http://localhost:5173",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: "A", email: "bad", service: "Invalid", message: "short" }),
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
  assert.equal(Array.isArray(body.errors), true);
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:5173");
});

test("createInquiryHandler persists valid inquiry and returns 201", async () => {
  let persisted;
  const handler = createInquiryHandler({
    persistInquiry: async (data) => {
      persisted = data;
      return { _id: "inq-123", ...data };
    },
    notifyInquiry: async () => {},
  });

  const req = {
    body: {
      name: "  Alex Rivera  ",
      email: "  ALEX@EXAMPLE.COM ",
      service: "Web Development",
      message: "Need a production web application built with React and Node.",
    },
  };
  let statusCode;
  let jsonBody;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      jsonBody = payload;
      return this;
    },
  };

  await handler(req, res);
  assert.equal(statusCode, 201);
  assert.equal(jsonBody.success, true);
  assert.equal(jsonBody.inquiryId, "inq-123");
  assert.equal(persisted.name, "Alex Rivera");
  assert.equal(persisted.email, "alex@example.com");
});

test("GET /api/admin/auth/session returns 401 when unauthenticated and 200 for a valid session", async (t) => {
  const { baseUrl, close } = await startTestServer();
  t.after(close);

  const unauthRes = await fetch(`${baseUrl}/api/admin/auth/session`, {
    headers: { Origin: "http://localhost:5173" },
  });
  const unauthBody = await unauthRes.json();
  assert.equal(unauthRes.status, 401);
  assert.equal(unauthBody.success, false);
  assert.equal(unauthRes.headers.get("access-control-allow-origin"), "http://localhost:5173");
  assert.equal(unauthRes.headers.get("access-control-allow-credentials"), "true");

  const originalFindOne = AdminSession.findOne;
  const token = "valid-session-token";
  const expiresAt = new Date(Date.now() + 60_000);
  AdminSession.findOne = (query) => {
    assert.equal(query.tokenHash, hashSessionToken(token));
    return {
      populate: async () => ({
        _id: "sess-1",
        credentialVersion: 1,
        expiresAt,
        adminId: {
          _id: "admin-1",
          email: "admin@attelier.dev",
          role: "admin",
          isActive: true,
          credentialVersion: 1,
        },
      }),
    };
  };
  t.after(() => {
    AdminSession.findOne = originalFindOne;
  });

  const authRes = await fetch(`${baseUrl}/api/admin/auth/session`, {
    headers: {
      Origin: "http://localhost:5173",
      Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
    },
  });
  const authBody = await authRes.json();
  assert.equal(authRes.status, 200);
  assert.equal(authBody.success, true);
  assert.equal(authBody.admin.email, "admin@attelier.dev");
});

test("sanitizeDiagnosticMessage preserves safe error context while redacting URIs and file paths", () => {
  const raw = "Client must be connected before running operations against mongodb+srv://user:secret@cluster.example/db at /var/task/server/src/app.js";
  const sanitized = sanitizeDiagnosticMessage(raw);

  assert.match(sanitized, /Client must be connected before running operations/);
  assert.match(sanitized, /\[redacted-uri\]/);
  assert.match(sanitized, /\[redacted-path\]/);
  assert.doesNotMatch(sanitized, /secret|cluster\.example|app\.js/);
});

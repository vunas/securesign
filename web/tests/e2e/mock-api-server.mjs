import { createServer } from "node:http";

const port = Number(process.env.MOCK_API_PORT ?? 8001);
let dashboardDelayMs = 0;

const profile = {
  id: 1,
  username: "demo",
  full_name: "Demo User",
  email: "demo@example.test",
  role: "TENANT_ADMIN",
  tenant_id: 1,
  tenant_name: "SecureSign Demo",
};

const summary = {
  stats: {
    total_keys: 1,
    total_credentials: 1,
    total_sigs: 1,
    monthly_signing_limit: 100,
    monthly_signing_used: 1,
    period_start: "2026-01-01",
    period_end: "2026-01-31",
  },
  permissions: {
    can_manage_api_keys: true,
    can_revoke_keys: true,
    can_revoke_credentials: true,
  },
  keys: [],
  credentials: [],
  signatures: [],
};

function readCookies(request) {
  return Object.fromEntries(
    (request.headers.cookie ?? "")
      .split(";")
      .map((part) => part.trim().split("="))
      .filter(([name]) => name),
  );
}

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    "content-type": "application/json",
    ...headers,
  });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);

  if (url.pathname === "/health") {
    response.writeHead(200).end("ok");
    return;
  }

  if (url.pathname === "/__test__/dashboard-delay" && request.method === "POST") {
    let body = "";
    for await (const chunk of request) body += chunk;
    dashboardDelayMs = Math.max(
      0,
      Math.min(1500, Number(JSON.parse(body || "{}").delayMs) || 0),
    );
    sendJson(response, 200, { delayMs: dashboardDelayMs });
    return;
  }

  if (url.pathname === "/auth/login" && request.method === "POST") {
    sendJson(
      response,
      200,
      { ...profile, role: "TENANT_ADMIN" },
      {
        "set-cookie": [
          "access_token=e2e-access; HttpOnly; Path=/; SameSite=Lax",
          "refresh_token=e2e-refresh; HttpOnly; Path=/; SameSite=Lax",
        ],
      },
    );
    return;
  }

  if (url.pathname === "/auth/refresh" && request.method === "POST") {
    const cookies = readCookies(request);
    if (cookies.refresh_token !== "e2e-refresh") {
      sendJson(response, 401, { detail: "Invalid refresh token" });
      return;
    }
    sendJson(response, 200, { message: "refreshed" }, {
      "set-cookie": [
        "access_token=e2e-refreshed; HttpOnly; Path=/; SameSite=Lax",
      ],
    });
    return;
  }

  if (url.pathname === "/auth/logout" && request.method === "POST") {
    sendJson(response, 200, { message: "logged out" });
    return;
  }

  if (url.pathname === "/auth/me") {
    const cookies = readCookies(request);
    if (!["e2e-access", "e2e-refreshed"].includes(cookies.access_token)) {
      sendJson(response, 401, { detail: "Invalid access token" });
      return;
    }
    sendJson(response, 200, profile);
    return;
  }

  if (url.pathname === "/api/keys") {
    const cookies = readCookies(request);
    if (!["e2e-access", "e2e-refreshed"].includes(cookies.access_token)) {
      sendJson(response, 401, { detail: "Invalid access token" });
      return;
    }
    sendJson(response, 200, [
      {
        id: 42,
        key_name: "E2E Signing Key",
        algorithm: "RSA",
        key_size: 2048,
        key_fingerprint: "e2e-fingerprint",
      },
    ]);
    return;
  }

  if (url.pathname === "/api/credentials/issue" && request.method === "POST") {
    const cookies = readCookies(request);
    if (!["e2e-access", "e2e-refreshed"].includes(cookies.access_token)) {
      sendJson(response, 401, { detail: "Invalid access token" });
      return;
    }
    response.writeHead(200, {
      "content-type": "application/pdf",
      "x-tracking-id": "TRK-E2E-001",
    });
    response.end("%PDF-1.7\nE2E signed document");
    return;
  }

  if (url.pathname === "/dashboard-api/summary") {
    const cookies = readCookies(request);
    if (!["e2e-access", "e2e-refreshed"].includes(cookies.access_token)) {
      sendJson(response, 401, { detail: "Invalid access token" });
      return;
    }
    const delay = dashboardDelayMs;
    dashboardDelayMs = 0;
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    sendJson(response, 200, summary);
    return;
  }

  sendJson(response, 404, { detail: "Not found" });
});

server.listen(port, "127.0.0.1");

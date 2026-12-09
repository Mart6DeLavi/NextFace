import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SDK_FILE = join(ROOT, "..", "sdk", "javascript", "nextface.js");
const INDEX_FILE = join(ROOT, "public", "index.html");

const PORT = Number(process.env.PORT ?? 3001);
const NEXTFACE_URL = process.env.NEXTFACE_URL ?? "http://localhost:3000";
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";
const CLIENT_ID = process.env.CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.CLIENT_SECRET ?? "";
const REDIRECT_URI =
  process.env.REDIRECT_URI ?? `http://localhost:${PORT}/callback`;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error(
    "Set CLIENT_ID and CLIENT_SECRET (create an application in NextFace first).",
  );
  process.exit(1);
}

function json(response, status, payload) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(payload));
}

async function serveFile(response, path, contentType) {
  try {
    const content = await readFile(path, "utf8");
    response.writeHead(200, { "Content-Type": contentType });
    response.end(content);
  } catch {
    response.writeHead(500, { "Content-Type": "text/plain" });
    response.end("Failed to read file.");
  }
}

function html(response) {
  return readFile(INDEX_FILE, "utf8").then((content) => {
    const config = {
      clientId: CLIENT_ID,
      nextfaceUrl: NEXTFACE_URL,
      redirectUri: REDIRECT_URI,
    };
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(
      content.replace("__CONFIG_JSON__", JSON.stringify(config)),
    );
  });
}

async function readJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

async function exchangeCode(code) {
  const response = await fetch(`${BACKEND_URL}/api/integration/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      code,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message ?? "Token exchange failed.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);

  if (request.method === "GET" && url.pathname === "/") {
    await html(response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/callback") {
    await html(response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/sdk/nextface.js") {
    await serveFile(response, SDK_FILE, "text/javascript; charset=utf-8");
    return;
  }

  if (request.method === "POST" && url.pathname === "/session") {
    try {
      const body = await readJsonBody(request);
      if (!body.code || typeof body.code !== "string") {
        json(response, 400, { error: "INVALID_REQUEST", message: "Missing code." });
        return;
      }
      const tokens = await exchangeCode(body.code);
      json(response, 200, {
        accessToken: tokens.accessToken,
        tokenType: tokens.tokenType,
        expiresIn: tokens.expiresIn,
        user: tokens.user,
      });
    } catch (error) {
      json(response, error.status ?? 502, {
        error: "TOKEN_EXCHANGE_FAILED",
        message: error.message ?? "Token exchange failed.",
      });
    }
    return;
  }

  response.writeHead(404, { "Content-Type": "text/plain" });
  response.end("Not found");
});

server.listen(PORT, () => {
  console.log(`Demo client running at http://localhost:${PORT}`);
});

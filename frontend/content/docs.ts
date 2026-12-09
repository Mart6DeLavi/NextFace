export type CodeSample = {
  language: "curl" | "node" | "python";
  label: string;
  code: string;
};

export type DocBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "list"; items: string[] }
  | { type: "code"; title?: string; samples: CodeSample[] }
  | { type: "note"; tone?: "info" | "warning"; title?: string; text: string }
  | { type: "diagram"; title: string; steps: string[] }
  | { type: "image"; src: string; alt: string; caption?: string };

export type Doc = {
  slug: string;
  title: string;
  description: string;
  category: string;
  blocks: DocBlock[];
};

const exchangeSamples: CodeSample[] = [
  {
    language: "curl",
    label: "curl",
    code: `curl -X POST http://localhost:8080/api/integration/token \\
  -H "Content-Type: application/json" \\
  -d '{
    "clientId": "nf_your_client_id",
    "clientSecret": "your_client_secret",
    "code": "code_from_callback"
  }'`,
  },
  {
    language: "node",
    label: "Node.js",
    code: `const response = await fetch("http://localhost:8080/api/integration/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ clientId, clientSecret, code }),
});

const { accessToken, user } = await response.json();`,
  },
  {
    language: "python",
    label: "Python",
    code: `import requests

response = requests.post(
    "http://localhost:8080/api/integration/token",
    json={"clientId": client_id, "clientSecret": client_secret, "code": code},
)
payload = response.json()
access_token = payload["accessToken"]`,
  },
];

const sdkSamples: CodeSample[] = [
  {
    language: "curl",
    label: "Script tag",
    code: `<!-- The bundle is served by the demo client in this repository. -->
<script src="/sdk/nextface.js"></script>`,
  },
  {
    language: "node",
    label: "ESM import",
    code: `import { NextFace } from "@nextface/sdk";

const nextface = new NextFace({
  clientId: "nf_your_client_id",
  nextfaceUrl: "http://localhost:3000",
});`,
  },
  {
    language: "python",
    label: "Callbacks",
    code: `# On the callback page, read the parameters and validate state.
# The SDK does the same in the browser:
code = request.args["code"]
state = request.args["state"]
assert verify_state(state)`,
  },
];

export const docs: Doc[] = [
  {
    slug: "overview",
    title: "Overview",
    description: "How NextFace lets a third-party website authenticate users with their face.",
    category: "Getting started",
    blocks: [
      {
        type: "paragraph",
        text: "NextFace is a centralized biometric authentication service. Users create an account on NextFace, enroll a face profile, and then sign in to partner websites without sharing a password, a photo or an embedding with those websites.",
      },
      {
        type: "diagram",
        title: "Authorization flow",
        steps: [
          "The user clicks Sign in with NextFace on your website.",
          "The browser is redirected to the NextFace consent screen.",
          "After confirmation, NextFace redirects back with a one-time code.",
          "Your server exchanges the code for an access token.",
          "You receive the user id and email; the token is optional.",
        ],
      },
      {
        type: "image",
        src: "/docs/flow.svg",
        alt: "Sequence diagram of the NextFace authorization flow",
        caption: "The authorization code never leaves the server-to-server channel.",
      },
      { type: "heading", text: "What you receive" },
      {
        type: "list",
        items: [
          "A user id and an email address.",
          "An access token signed by NextFace (HS256).",
          "No passwords, photographs or biometric embeddings.",
        ],
      },
      {
        type: "note",
        tone: "info",
        title: "Prototype",
        text: "This project is an educational prototype. Do not use it as the only authentication factor for real biometric data without an independent security review.",
      },
    ],
  },
  {
    slug: "quickstart",
    title: "Quick start",
    description: "Register an application and complete your first authorization in five minutes.",
    category: "Getting started",
    blocks: [
      { type: "heading", text: "1. Create an application" },
      {
        type: "paragraph",
        text: "Sign in to NextFace, open the Developer portal and create an application. Provide a name and an absolute redirect URL. The Client Secret is shown once — store it in your server environment.",
      },
      {
        type: "code",
        title: "Create an application through the API",
        samples: [
          {
            language: "curl",
            label: "curl",
            code: `curl -X POST http://localhost:8080/api/applications \\
  -H "Authorization: Bearer $NEXTFACE_JWT" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"My site","redirectUrl":"http://localhost:3001/callback"}'`,
          },
          {
            language: "node",
            label: "Node.js",
            code: `await fetch("http://localhost:8080/api/applications", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: \`Bearer \${nextfaceJwt}\`,
  },
  body: JSON.stringify({ name: "My site", redirectUrl }),
});`,
          },
          {
            language: "python",
            label: "Python",
            code: `requests.post(
    "http://localhost:8080/api/applications",
    headers={"Authorization": f"Bearer {jwt}"},
    json={"name": "My site", "redirectUrl": redirect_uri},
)`,
          },
        ],
      },
      { type: "heading", text: "2. Add the SDK" },
      { type: "code", samples: sdkSamples },
      { type: "heading", text: "3. Start the authorization" },
      {
        type: "code",
        title: "Browser",
        samples: [
          {
            language: "node",
            label: "JavaScript",
            code: `const nextface = new NextFace({
  clientId: "nf_your_client_id",
  nextfaceUrl: "http://localhost:3000",
});

nextface.login(); // stores state and redirects`,
          },
        ],
      },
      { type: "heading", text: "4. Exchange the code" },
      {
        type: "paragraph",
        text: "On your callback route, validate state, then send the code to your own server. The server exchanges it for a token using the Client Secret.",
      },
      { type: "code", samples: exchangeSamples },
      {
        type: "note",
        tone: "warning",
        title: "Never expose the Client Secret",
        text: "The exchange must happen on the server. A browser request with the secret can be inspected by any user.",
      },
    ],
  },
  {
    slug: "authorization-flow",
    title: "Authorization flow",
    description: "Request parameters, redirect validation and the one-time code lifecycle.",
    category: "Concepts",
    blocks: [
      { type: "heading", text: "Request parameters" },
      {
        type: "list",
        items: [
          "client_id — the public identifier of your application.",
          "redirect_uri — must exactly match the URL registered in the Developer portal.",
          "state — an opaque value that you generate and verify on return.",
        ],
      },
      { type: "heading", text: "Redirect URL rules" },
      {
        type: "list",
        items: [
          "Absolute http or https URL with a host.",
          "Userinfo and fragments are rejected.",
          "Plain http is accepted only for localhost, 127.0.0.1 and ::1.",
        ],
      },
      { type: "heading", text: "Code lifecycle" },
      {
        type: "list",
        items: [
          "Codes are 256-bit random values stored as SHA-256 hashes.",
          "A code is bound to one application and expires after two minutes by default.",
          "Codes are single-use: a second exchange returns INVALID_GRANT.",
        ],
      },
      { type: "heading", text: "Consent" },
      {
        type: "paragraph",
        text: "The consent screen shows the application name and the signed-in account. Declining sends the user back with error=access_denied and does not create a code.",
      },
    ],
  },
  {
    slug: "sdk",
    title: "JavaScript SDK",
    description: "Browser helper for building the authorization URL and validating state.",
    category: "SDK",
    blocks: [
      { type: "heading", text: "Constructor" },
      {
        type: "list",
        items: [
          "clientId — required public client identifier.",
          "nextfaceUrl — NextFace origin, defaults to http://localhost:3000.",
          "redirectUri — optional override for the default callback URL.",
        ],
      },
      { type: "heading", text: "Methods" },
      {
        type: "list",
        items: [
          "authorizationUrl({ state }) — builds the URL without navigating.",
          "login({ redirect }) — stores state in sessionStorage and redirects.",
          "handleCallback(search) — returns { code, state } or null.",
          "verifyState(state) — compares and clears the stored state.",
        ],
      },
      {
        type: "code",
        title: "Callback page",
        samples: [
          {
            language: "node",
            label: "JavaScript",
            code: `const result = nextface.handleCallback(window.location.search);

if (!result || !nextface.verifyState(result.state)) {
  throw new Error("Invalid state");
}

const response = await fetch("/session", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ code: result.code }),
});`,
          },
        ],
      },
      {
        type: "note",
        text: "The SDK is distributed as an ES module in sdk/javascript. The demo client also serves an IIFE bundle at /sdk/nextface.js for script tags.",
      },
    ],
  },
  {
    slug: "api",
    title: "API reference",
    description: "Endpoints used by integrators and the shapes they return.",
    category: "Reference",
    blocks: [
      { type: "heading", text: "Authorization" },
      {
        type: "paragraph",
        text: "GET /api/integration/authorize requires a NextFace user session (JWT) and returns a redirect URL with code and state. GET /api/integration/authorize/context returns the application name for the consent screen.",
      },
      { type: "heading", text: "Token exchange" },
      {
        type: "paragraph",
        text: "POST /api/integration/token is public, rate limited to 30 requests per minute per client and address, and returns accessToken, tokenType, expiresIn and user { id, email }.",
      },
      { type: "code", samples: exchangeSamples },
      { type: "heading", text: "User info" },
      {
        type: "code",
        samples: [
          {
            language: "curl",
            label: "curl",
            code: `curl http://localhost:8080/api/integration/userinfo \\
  -H "Authorization: Bearer $ACCESS_TOKEN"`,
          },
          {
            language: "node",
            label: "Node.js",
            code: `const user = await fetch("http://localhost:8080/api/integration/userinfo", {
  headers: { Authorization: \`Bearer \${accessToken}\` },
}).then((response) => response.json());`,
          },
          {
            language: "python",
            label: "Python",
            code: `user = requests.get(
    "http://localhost:8080/api/integration/userinfo",
    headers={"Authorization": f"Bearer {access_token}"},
).json()`,
          },
        ],
      },
      { type: "heading", text: "Error codes" },
      {
        type: "list",
        items: [
          "INVALID_CLIENT — unknown client or wrong secret (401).",
          "INVALID_REDIRECT_URI — redirect does not match the registration (400).",
          "INVALID_GRANT — missing, expired or already used code (400).",
          "RATE_LIMITED — too many token requests (429).",
        ],
      },
    ],
  },
  {
    slug: "security",
    title: "Security notes",
    description: "Rules to follow and known limitations of the prototype.",
    category: "Reference",
    blocks: [
      { type: "heading", text: "Rules" },
      {
        type: "list",
        items: [
          "Keep the Client Secret on your server and rotate it if it leaks.",
          "Generate a fresh state for every authorization and verify it on return.",
          "Register exact redirect URLs; do not accept arbitrary return addresses.",
          "Treat the access token as a bearer credential and never log it.",
        ],
      },
      { type: "heading", text: "Prototype limitations" },
      {
        type: "list",
        items: [
          "The token endpoint rate limiter is in memory and per backend instance.",
          "Audit records store user and application ids without database foreign keys.",
          "The frontend keeps the NextFace session token in localStorage.",
          "Liveness detection is a landmark-movement demonstration, not anti-spoofing.",
        ],
      },
      {
        type: "note",
        tone: "info",
        text: "For production use, add httpOnly cookies, shared rate-limit storage, database constraints and a formal privacy review for biometric data.",
      },
    ],
  },
];

export function getDoc(slug: string): Doc | undefined {
  return docs.find((doc) => doc.slug === slug);
}

export function docNeighbours(slug: string): { previous?: Doc; next?: Doc } {
  const index = docs.findIndex((doc) => doc.slug === slug);
  return { previous: docs[index - 1], next: docs[index + 1] };
}

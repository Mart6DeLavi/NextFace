# NextFace demo client

A minimal third-party website that authorizes users through NextFace.

Flow:

1. The user clicks **Sign in with NextFace** (the SDK redirects to the NextFace
   frontend).
2. NextFace authenticates the user (password or face) and redirects back to
   `/callback` with a one-time `code` and `state`.
3. The demo server exchanges the code for a token using the Client Secret and
   shows the returned user email.

The Client Secret stays on the demo server and never reaches the browser.

## Setup

1. Create an application (the Developer Portal UI is not implemented yet):

```bash
TOKEN="<your NextFace JWT>"
curl -X POST http://localhost:8080/api/applications \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Demo client","redirectUrl":"http://localhost:3001/callback"}'
```

2. Configure the environment (copy `.env.example` to `.env`):

```bash
export CLIENT_ID=nf_...
export CLIENT_SECRET=...
export NEXTFACE_URL=http://localhost:3000
export BACKEND_URL=http://localhost:8080
```

3. Start the demo client:

```bash
node server.js
```

4. Open http://localhost:3001 and click **Sign in with NextFace**.

## Notes

- The demo server uses only Node.js built-in modules; no dependencies.
- The authorization code is one-time and expires after two minutes by default.
- The demo stores no biometric data and does not request face images.

# NextFace SDK (JavaScript)

Minimal browser SDK that starts the NextFace authorization flow.

It only builds the authorization URL, remembers the `state` value and sends the
browser to NextFace. It never exchanges authorization codes, never receives
biometric data and must not be given the Client Secret.

## Usage

With a script tag (prebuilt bundle):

```html
<script src="/sdk/nextface.min.js"></script>
<script>
  const nextface = new NextFace({
    clientId: "nf_your_client_id",
    nextfaceUrl: "http://localhost:3000",
  });
  nextface.login();
</script>
```

With a bundler:

```js
import { NextFace } from "@nextface/sdk";
```

Rebuild the bundle after changing the SDK:

```bash
cd sdk/javascript
npm install
npm run build
```

`login()` redirects to NextFace, which asks the user to sign in (password or
face) and then sends the browser back to your callback URL with `code` and
`state` query parameters.

On the callback page:

```js
const nextface = new NextFace({ clientId: "nf_your_client_id" });
const callback = nextface.handleCallback();

if (callback && nextface.verifyState(callback.state)) {
  // Send callback.code to your server, which exchanges it for a token.
}
```

## Server-side exchange

The code exchange requires the Client Secret, so it must happen on your server:

```bash
curl -X POST http://localhost:8080/api/integration/token \
  -H "Content-Type: application/json" \
  -d '{"clientId":"nf_...","clientSecret":"...","code":"..."}'
```

The response contains an access token and the permitted user data (`id`,
`email`). The code is one-time and expires after two minutes by default.

## Limitations

This is an educational prototype. The SDK does not validate tokens, refresh
sessions, or protect against all redirect/state attacks beyond the basic `state`
check.

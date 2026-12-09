const DEFAULT_NEXTFACE_URL = "http://localhost:3000";
const STATE_STORAGE_KEY = "nextface.oauth_state";

function randomState() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * Minimal NextFace SDK.
 *
 * It builds the authorization URL and sends the browser to NextFace. It does
 * not exchange authorization codes and never touches biometric data: the code
 * exchange must happen on the third-party server with the Client Secret.
 */
export class NextFace {
  constructor({ clientId, nextfaceUrl = DEFAULT_NEXTFACE_URL, redirectUri } = {}) {
    if (!clientId || typeof clientId !== "string") {
      throw new Error("NextFace SDK: clientId is required.");
    }
    this.clientId = clientId;
    this.nextfaceUrl = String(nextfaceUrl).replace(/\/+$/, "");
    this.redirectUri = redirectUri;
  }

  authorizationUrl({ state = randomState(), redirectUri } = {}) {
    const target =
      redirectUri ??
      this.redirectUri ??
      (typeof window !== "undefined"
        ? window.location.href.split("#")[0]
        : null);

    if (!target) {
      throw new Error(
        "NextFace SDK: redirectUri is required outside the browser.",
      );
    }

    const url = new URL(`${this.nextfaceUrl}/authorize`);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", target);
    url.searchParams.set("state", state);

    return { url: url.toString(), state };
  }

  login({ redirect = true, ...options } = {}) {
    const result = this.authorizationUrl(options);
    this.#rememberState(result.state);

    if (redirect) {
      window.location.assign(result.url);
    }

    return result;
  }

  /** Compares the returned state with the one stored before login(). */
  verifyState(state) {
    if (typeof window === "undefined") {
      return true;
    }
    const expected = window.sessionStorage.getItem(STATE_STORAGE_KEY);
    window.sessionStorage.removeItem(STATE_STORAGE_KEY);
    return !expected || expected === state;
  }

  /** Reads code and state from the callback URL. */
  handleCallback(search = typeof window !== "undefined" ? window.location.search : "") {
    const params = new URLSearchParams(search);
    const code = params.get("code");
    if (!code) {
      return null;
    }
    return { code, state: params.get("state") };
  }

  #rememberState(state) {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(STATE_STORAGE_KEY, state);
    }
  }
}

export default NextFace;

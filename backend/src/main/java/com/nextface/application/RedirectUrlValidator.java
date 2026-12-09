package com.nextface.application;

import java.net.URI;
import java.util.Locale;
import java.util.Set;

/**
 * Validates application redirect URLs.
 *
 * <p>Only absolute {@code https} URLs are accepted. Plain {@code http} is allowed
 * exclusively for localhost during development. Fragments and embedded credentials
 * are rejected so that the URL cannot be abused to leak the authorization code.
 */
public final class RedirectUrlValidator {

    private static final Set<String> LOCAL_HOSTS = Set.of("localhost", "127.0.0.1", "::1");

    private RedirectUrlValidator() {
    }

    public static void validate(String redirectUrl) {
        URI uri;
        try {
            uri = URI.create(redirectUrl);
        } catch (IllegalArgumentException exception) {
            throw new InvalidRedirectUrlException("Redirect URL is not a valid URI.");
        }

        if (!uri.isAbsolute() || uri.getHost() == null) {
            throw new InvalidRedirectUrlException("Redirect URL must be absolute and include a host.");
        }

        String scheme = uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("https") && !scheme.equals("http")) {
            throw new InvalidRedirectUrlException("Redirect URL must use http or https.");
        }

        if (uri.getRawUserInfo() != null) {
            throw new InvalidRedirectUrlException("Redirect URL must not contain credentials.");
        }

        if (uri.getRawFragment() != null) {
            throw new InvalidRedirectUrlException("Redirect URL must not contain a fragment.");
        }

        if (scheme.equals("http") && !LOCAL_HOSTS.contains(uri.getHost().toLowerCase(Locale.ROOT))) {
            throw new InvalidRedirectUrlException("Plain http is only allowed for localhost.");
        }
    }
}

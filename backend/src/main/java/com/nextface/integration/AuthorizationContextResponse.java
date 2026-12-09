package com.nextface.integration;

/**
 * Data required to render the consent screen for an authorization request.
 */
public record AuthorizationContextResponse(String applicationName, String clientId, String redirectUri) {
}

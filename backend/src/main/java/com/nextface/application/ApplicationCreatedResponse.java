package com.nextface.application;

import java.time.Instant;
import java.util.UUID;

/**
 * Returned only when an application is created or its secret is reissued.
 * The plaintext secret is never persisted and cannot be retrieved later.
 */
public record ApplicationCreatedResponse(
        UUID id,
        String name,
        String clientId,
        String clientSecret,
        String redirectUrl,
        Instant createdAt
) {
    public static ApplicationCreatedResponse from(Application application, String clientSecret) {
        return new ApplicationCreatedResponse(
                application.getId(),
                application.getName(),
                application.getClientId(),
                clientSecret,
                application.getRedirectUrl(),
                application.getCreatedAt());
    }
}

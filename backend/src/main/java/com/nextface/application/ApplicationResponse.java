package com.nextface.application;

import java.time.Instant;
import java.util.UUID;

public record ApplicationResponse(
        UUID id,
        String name,
        String clientId,
        String redirectUrl,
        boolean enabled,
        Instant createdAt
) {
    public static ApplicationResponse from(Application application) {
        return new ApplicationResponse(
                application.getId(),
                application.getName(),
                application.getClientId(),
                application.getRedirectUrl(),
                application.isEnabled(),
                application.getCreatedAt());
    }
}

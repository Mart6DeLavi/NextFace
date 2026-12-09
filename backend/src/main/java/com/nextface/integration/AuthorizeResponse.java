package com.nextface.integration;

import java.time.Instant;

public record AuthorizeResponse(String redirectUrl, Instant expiresAt) {
}

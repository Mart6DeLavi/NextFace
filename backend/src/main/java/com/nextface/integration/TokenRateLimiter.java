package com.nextface.integration;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * In-memory sliding-window limiter for the public token endpoint.
 * The key combines the client id and the caller address; state is per instance.
 */
@Component
public class TokenRateLimiter {

    private final int limit;
    private final Duration window;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public TokenRateLimiter(
            @Value("${nextface.integration.token-rate-limit}") int limit,
            @Value("${nextface.integration.token-rate-window}") Duration window) {
        this.limit = limit;
        this.window = window;
    }

    public void check(String clientId, String address) {
        String key = clientId + "|" + address;
        Instant now = Instant.now();

        Window updated = windows.compute(key, (ignored, existing) -> {
            if (existing == null || existing.start().plus(window).isBefore(now)) {
                return new Window(now, 1);
            }
            return new Window(existing.start(), existing.count() + 1);
        });

        if (updated.count() > limit) {
            throw new RateLimitExceededException(
                    "Too many token requests; retry later.");
        }
    }

    private record Window(Instant start, int count) {
    }
}

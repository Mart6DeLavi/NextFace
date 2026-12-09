package com.nextface.integration;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.time.Duration;

import org.junit.jupiter.api.Test;

class TokenRateLimiterTest {

    @Test
    void allowsRequestsUpToTheLimit() {
        TokenRateLimiter limiter = new TokenRateLimiter(2, Duration.ofMinutes(1));

        assertThatCode(() -> {
            limiter.check("nf_client", "127.0.0.1");
            limiter.check("nf_client", "127.0.0.1");
        }).doesNotThrowAnyException();
    }

    @Test
    void blocksRequestsAboveTheLimit() {
        TokenRateLimiter limiter = new TokenRateLimiter(1, Duration.ofMinutes(1));
        limiter.check("nf_client", "127.0.0.1");

        assertThatThrownBy(() -> limiter.check("nf_client", "127.0.0.1"))
                .isInstanceOf(RateLimitExceededException.class);
    }

    @Test
    void countsDifferentAddressesSeparately() {
        TokenRateLimiter limiter = new TokenRateLimiter(1, Duration.ofMinutes(1));
        limiter.check("nf_client", "127.0.0.1");

        assertThatCode(() -> limiter.check("nf_client", "127.0.0.2"))
                .doesNotThrowAnyException();
    }
}

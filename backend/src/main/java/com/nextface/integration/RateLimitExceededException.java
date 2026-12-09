package com.nextface.integration;

/**
 * Raised when a client exceeds the token endpoint request limit.
 */
public class RateLimitExceededException extends RuntimeException {

    public RateLimitExceededException(String message) {
        super(message);
    }
}

package com.nextface.integration;

public record TokenResponse(
        String accessToken,
        String tokenType,
        long expiresIn,
        UserInfoResponse user
) {
    public static TokenResponse bearer(String accessToken, long expiresIn, UserInfoResponse user) {
        return new TokenResponse(accessToken, "Bearer", expiresIn, user);
    }
}

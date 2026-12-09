package com.nextface.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class RedirectUrlValidatorTest {

    @Test
    void acceptsHttpsUrl() {
        RedirectUrlValidator.validate("https://demo.example.com/callback");
    }

    @Test
    void acceptsHttpLocalhost() {
        RedirectUrlValidator.validate("http://localhost:3001/callback");
        RedirectUrlValidator.validate("http://127.0.0.1:3001/callback");
    }

    @Test
    void rejectsHttpForRemoteHost() {
        assertThatThrownBy(() -> RedirectUrlValidator.validate("http://demo.example.com/callback"))
                .isInstanceOf(InvalidRedirectUrlException.class);
    }

    @Test
    void rejectsRelativeUrl() {
        assertThatThrownBy(() -> RedirectUrlValidator.validate("/callback"))
                .isInstanceOf(InvalidRedirectUrlException.class);
    }

    @Test
    void rejectsFragment() {
        assertThatThrownBy(() -> RedirectUrlValidator.validate("https://demo.example.com/callback#token"))
                .isInstanceOf(InvalidRedirectUrlException.class);
    }

    @Test
    void rejectsEmbeddedCredentials() {
        assertThatThrownBy(() -> RedirectUrlValidator.validate("https://user:pass@demo.example.com/callback"))
                .isInstanceOf(InvalidRedirectUrlException.class);
    }
}

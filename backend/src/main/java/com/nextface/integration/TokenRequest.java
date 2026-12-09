package com.nextface.integration;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TokenRequest(
        @NotBlank @Size(max = 64) String clientId,
        @NotBlank @Size(max = 128) String clientSecret,
        @NotBlank @Size(max = 256) String code
) {
}

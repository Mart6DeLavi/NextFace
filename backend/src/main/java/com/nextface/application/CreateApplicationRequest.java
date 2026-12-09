package com.nextface.application;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateApplicationRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Size(max = 2048) String redirectUrl
) {
}

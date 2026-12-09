package com.nextface.integration;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.nextface.auth.AuthenticatedUser;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/integration")
public class IntegrationController {

    private final IntegrationService integrationService;

    public IntegrationController(IntegrationService integrationService) {
        this.integrationService = integrationService;
    }

    @GetMapping("/authorize")
    public AuthorizeResponse authorize(@AuthenticationPrincipal AuthenticatedUser user,
                                       @RequestParam("client_id") String clientId,
                                       @RequestParam("redirect_uri") String redirectUri,
                                       @RequestParam(required = false) String state) {
        return integrationService.authorize(user.id(), clientId, redirectUri, state);
    }

    @PostMapping("/token")
    public TokenResponse token(@Valid @RequestBody TokenRequest request) {
        return integrationService.exchange(request);
    }

    @GetMapping("/userinfo")
    public UserInfoResponse userInfo(@AuthenticationPrincipal AuthenticatedUser user) {
        return integrationService.userInfo(user.id());
    }
}

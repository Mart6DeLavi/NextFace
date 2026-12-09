package com.nextface.integration;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.nextface.auth.AuthenticatedUser;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/integration")
public class IntegrationController {

    private final IntegrationService integrationService;
    private final TokenRateLimiter tokenRateLimiter;

    public IntegrationController(IntegrationService integrationService,
                                 TokenRateLimiter tokenRateLimiter) {
        this.integrationService = integrationService;
        this.tokenRateLimiter = tokenRateLimiter;
    }

    @GetMapping("/authorize")
    public AuthorizeResponse authorize(@AuthenticationPrincipal AuthenticatedUser user,
                                       @RequestParam("client_id") String clientId,
                                       @RequestParam("redirect_uri") String redirectUri,
                                       @RequestParam(required = false) String state,
                                       @RequestParam(defaultValue = "false") boolean deny) {
        return integrationService.authorize(user.id(), clientId, redirectUri, state, deny);
    }

    @GetMapping("/authorize/context")
    public AuthorizationContextResponse context(@RequestParam("client_id") String clientId,
                                                @RequestParam("redirect_uri") String redirectUri) {
        return integrationService.context(clientId, redirectUri);
    }

    @PostMapping("/token")
    public TokenResponse token(@Valid @RequestBody TokenRequest request,
                               HttpServletRequest servletRequest) {
        tokenRateLimiter.check(request.clientId(), clientAddress(servletRequest));
        return integrationService.exchange(request);
    }

    @GetMapping("/userinfo")
    public UserInfoResponse userInfo(@AuthenticationPrincipal AuthenticatedUser user) {
        return integrationService.userInfo(user.id());
    }

    private static String clientAddress(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}

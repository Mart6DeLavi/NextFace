package com.nextface.application;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.nextface.auth.AuthenticatedUser;

import jakarta.validation.Valid;

/**
 * Developer Portal API: applications owned by the authenticated user.
 */
@RestController
@RequestMapping("/api/applications")
public class ApplicationController {

    private final ApplicationService applicationService;

    public ApplicationController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    public List<ApplicationResponse> list(@AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.list(user.id());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApplicationCreatedResponse create(@AuthenticationPrincipal AuthenticatedUser user,
                                             @Valid @RequestBody CreateApplicationRequest request) {
        return applicationService.create(user.id(), request);
    }

    @GetMapping("/public/{clientId}")
    public ApplicationPublicResponse publicInfo(@PathVariable String clientId) {
        return applicationService.publicInfo(clientId);
    }

    @GetMapping("/{applicationId}")
    public ApplicationResponse get(@AuthenticationPrincipal AuthenticatedUser user,
                                   @PathVariable UUID applicationId) {
        return applicationService.get(user.id(), applicationId);
    }

    @PostMapping("/{applicationId}/secret")
    public ClientSecretResponse rotateSecret(@AuthenticationPrincipal AuthenticatedUser user,
                                             @PathVariable UUID applicationId) {
        return applicationService.rotateSecret(user.id(), applicationId);
    }

    @DeleteMapping("/{applicationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser user,
                       @PathVariable UUID applicationId) {
        applicationService.delete(user.id(), applicationId);
    }
}

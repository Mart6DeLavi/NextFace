package com.nextface.application;

import java.util.List;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.nextface.audit.AuditEventType;
import com.nextface.audit.AuditService;
import com.nextface.auth.InvalidCredentialsException;
import com.nextface.common.SecureTokens;
import com.nextface.integration.AuthorizationCodeRepository;
import com.nextface.user.User;
import com.nextface.user.UserRepository;

@Service
public class ApplicationService {

    private static final int CLIENT_ID_BYTES = 18;
    private static final int CLIENT_SECRET_BYTES = 32;

    private final ApplicationRepository applicationRepository;
    private final UserRepository userRepository;
    private final AuthorizationCodeRepository authorizationCodeRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public ApplicationService(ApplicationRepository applicationRepository,
                              UserRepository userRepository,
                              AuthorizationCodeRepository authorizationCodeRepository,
                              PasswordEncoder passwordEncoder,
                              AuditService auditService) {
        this.applicationRepository = applicationRepository;
        this.userRepository = userRepository;
        this.authorizationCodeRepository = authorizationCodeRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Transactional
    public ApplicationCreatedResponse create(UUID ownerId, CreateApplicationRequest request) {
        RedirectUrlValidator.validate(request.redirectUrl());

        User owner = userRepository.findById(ownerId)
                .orElseThrow(() -> new InvalidCredentialsException());

        String clientId = "nf_" + SecureTokens.randomToken(CLIENT_ID_BYTES);
        String clientSecret = SecureTokens.randomToken(CLIENT_SECRET_BYTES);

        Application application = new Application(
                owner,
                request.name().trim(),
                clientId,
                passwordEncoder.encode(clientSecret),
                request.redirectUrl().trim());

        Application saved = applicationRepository.save(application);
        auditService.recordForApplication(
                ownerId, saved.getId(), AuditEventType.APPLICATION_CREATED, true);
        return ApplicationCreatedResponse.from(saved, clientSecret);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> list(UUID ownerId) {
        return applicationRepository.findByOwnerId(ownerId).stream()
                .map(ApplicationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ApplicationResponse get(UUID ownerId, UUID applicationId) {
        return ApplicationResponse.from(requireOwned(ownerId, applicationId));
    }

    @Transactional
    public ClientSecretResponse rotateSecret(UUID ownerId, UUID applicationId) {
        Application application = requireOwned(ownerId, applicationId);
        String clientSecret = SecureTokens.randomToken(CLIENT_SECRET_BYTES);
        application.rotateSecret(passwordEncoder.encode(clientSecret));
        applicationRepository.save(application);
        auditService.recordForApplication(
                ownerId, applicationId, AuditEventType.APPLICATION_SECRET_ROTATED, true);
        return new ClientSecretResponse(clientSecret);
    }

    @Transactional
    public void delete(UUID ownerId, UUID applicationId) {
        Application application = requireOwned(ownerId, applicationId);
        authorizationCodeRepository.deleteByApplicationId(applicationId);
        applicationRepository.delete(application);
        auditService.recordForApplication(
                ownerId, applicationId, AuditEventType.APPLICATION_DELETED, true);
    }

    @Transactional(readOnly = true)
    public ApplicationPublicResponse publicInfo(String clientId) {
        Application application = applicationRepository.findByClientId(clientId)
                .filter(Application::isEnabled)
                .orElseThrow(() -> new ApplicationNotFoundException("Application not found."));
        return new ApplicationPublicResponse(application.getName());
    }

    private Application requireOwned(UUID ownerId, UUID applicationId) {
        return applicationRepository.findByIdAndOwnerId(applicationId, ownerId)
                .orElseThrow(() -> new ApplicationNotFoundException("Application not found."));
    }
}

package com.nextface.integration;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;

import com.nextface.application.Application;
import com.nextface.application.ApplicationRepository;
import com.nextface.application.InvalidRedirectUrlException;
import com.nextface.auth.InvalidCredentialsException;
import com.nextface.auth.JwtService;
import com.nextface.common.SecureTokens;
import com.nextface.user.User;
import com.nextface.user.UserRepository;

/**
 * Authorization-code flow for third-party applications.
 */
@Service
public class IntegrationService {

    private static final int AUTHORIZATION_CODE_BYTES = 32;

    private final ApplicationRepository applicationRepository;
    private final AuthorizationCodeRepository authorizationCodeRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final Duration codeTtl;

    public IntegrationService(ApplicationRepository applicationRepository,
                              AuthorizationCodeRepository authorizationCodeRepository,
                              UserRepository userRepository,
                              PasswordEncoder passwordEncoder,
                              JwtService jwtService,
                              @Value("${nextface.integration.code-ttl}") Duration codeTtl) {
        this.applicationRepository = applicationRepository;
        this.authorizationCodeRepository = authorizationCodeRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.codeTtl = codeTtl;
    }

    /**
     * Creates a one-time authorization code for an already authenticated user
     * and builds the redirect back to the application.
     */
    @Transactional
    public AuthorizeResponse authorize(UUID userId, String clientId, String redirectUri, String state) {
        Application application = applicationRepository.findByClientId(clientId)
                .filter(Application::isEnabled)
                .orElseThrow(() -> new InvalidClientException("Unknown or disabled client."));

        if (!application.getRedirectUrl().equals(redirectUri)) {
            throw new InvalidRedirectUrlException(
                    "redirect_uri does not match the URL registered for this application.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(InvalidCredentialsException::new);

        String code = SecureTokens.randomToken(AUTHORIZATION_CODE_BYTES);
        Instant expiresAt = Instant.now().plus(codeTtl);
        authorizationCodeRepository.save(
                new AuthorizationCode(user, application, SecureTokens.sha256Hex(code), expiresAt));

        String redirectUrl = UriComponentsBuilder.fromUriString(application.getRedirectUrl())
                .queryParam("code", code)
                .queryParamIfPresent("state", Optional.ofNullable(state).filter(value -> !value.isBlank()))
                .build()
                .encode()
                .toUriString();

        return new AuthorizeResponse(redirectUrl, expiresAt);
    }

    /**
     * Exchanges a one-time code for user identity data. The client secret is
     * only ever presented by the third-party backend.
     */
    @Transactional
    public TokenResponse exchange(TokenRequest request) {
        Application application = applicationRepository.findByClientId(request.clientId())
                .filter(Application::isEnabled)
                .orElseThrow(() -> new InvalidClientException("Invalid client credentials."));

        if (!passwordEncoder.matches(request.clientSecret(), application.getClientSecretHash())) {
            throw new InvalidClientException("Invalid client credentials.");
        }

        AuthorizationCode authorizationCode = authorizationCodeRepository
                .findByCodeHash(SecureTokens.sha256Hex(request.code()))
                .orElseThrow(() -> new InvalidGrantException("Authorization code is invalid."));

        if (!Objects.equals(authorizationCode.getApplication().getId(), application.getId())) {
            throw new InvalidGrantException("Authorization code is invalid.");
        }
        if (authorizationCode.isUsed()) {
            throw new InvalidGrantException("Authorization code has already been used.");
        }
        if (authorizationCode.getExpiresAt().isBefore(Instant.now())) {
            throw new InvalidGrantException("Authorization code has expired.");
        }

        User user = authorizationCode.getUser();
        UUID userId = user.getId();
        String email = user.getEmail();
        if (authorizationCodeRepository.markUsed(authorizationCode.getId()) == 0) {
            throw new InvalidGrantException("Authorization code has already been used.");
        }

        String accessToken = jwtService.generateToken(userId, email);
        return TokenResponse.bearer(
                accessToken,
                jwtService.expirationSeconds(),
                new UserInfoResponse(userId, email));
    }

    @Transactional(readOnly = true)
    public UserInfoResponse userInfo(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(InvalidCredentialsException::new);
        return new UserInfoResponse(user.getId(), user.getEmail());
    }
}

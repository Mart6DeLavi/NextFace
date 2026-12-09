package com.nextface.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.util.UriComponentsBuilder;

import com.nextface.application.Application;
import com.nextface.audit.AuditService;
import com.nextface.application.ApplicationRepository;
import com.nextface.application.InvalidRedirectUrlException;
import com.nextface.auth.AuthenticatedUser;
import com.nextface.auth.JwtService;
import com.nextface.common.SecureTokens;
import com.nextface.user.User;
import com.nextface.user.UserRepository;

@ExtendWith(MockitoExtension.class)
class IntegrationServiceTest {

    private static final String REDIRECT_URL = "https://demo.example.com/callback";
    private static final String CLIENT_ID = "nf_test-client";
    private static final String CLIENT_SECRET = "client-secret-value";

    @Mock
    private ApplicationRepository applicationRepository;

    @Mock
    private AuthorizationCodeRepository authorizationCodeRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuditService auditService;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final JwtService jwtService =
            new JwtService("integration-test-secret-key-at-least-32-bytes", Duration.ofHours(1));

    private IntegrationService service;
    private User user;
    private Application application;
    private UUID applicationId;

    @BeforeEach
    void setUp() {
        service = new IntegrationService(
                applicationRepository,
                authorizationCodeRepository,
                userRepository,
                passwordEncoder,
                jwtService,
                Duration.ofMinutes(2),
                auditService);

        user = new User("user@example.com", "password-hash");
        UUID userId = UUID.randomUUID();
        ReflectionTestUtils.setField(user, "id", userId);

        application = new Application(
                user, "Demo", CLIENT_ID, passwordEncoder.encode(CLIENT_SECRET), REDIRECT_URL);
        applicationId = UUID.randomUUID();
        ReflectionTestUtils.setField(application, "id", applicationId);
    }

    @Test
    void authorizeCreatesCodeAndBuildsRedirect() {
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));
        when(userRepository.findById(any())).thenReturn(Optional.of(user));
        when(authorizationCodeRepository.save(any(AuthorizationCode.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        AuthorizeResponse response = service.authorize(
                user.getId(), CLIENT_ID, REDIRECT_URL, "state-1", false);

        String code = UriComponentsBuilder.fromUriString(response.redirectUrl())
                .build()
                .getQueryParams()
                .getFirst("code");
        assertThat(code).isNotBlank();
        assertThat(response.redirectUrl()).contains("state=state-1");
        assertThat(response.expiresAt()).isAfter(Instant.now());

        ArgumentCaptor<AuthorizationCode> captor = ArgumentCaptor.forClass(AuthorizationCode.class);
        verify(authorizationCodeRepository).save(captor.capture());
        assertThat(captor.getValue().getApplication().getId()).isEqualTo(applicationId);
        assertThat(captor.getValue().getExpiresAt()).isAfter(Instant.now());
    }

    @Test
    void authorizeRejectsMismatchedRedirect() {
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));

        assertThatThrownBy(() -> service.authorize(
                user.getId(), CLIENT_ID, "https://evil.example.com/callback", null, false))
                .isInstanceOf(InvalidRedirectUrlException.class);

        verify(authorizationCodeRepository, never()).save(any());
    }

    @Test
    void authorizeRejectsUnknownClient() {
        when(applicationRepository.findByClientId("nf_unknown")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.authorize(user.getId(), "nf_unknown", REDIRECT_URL, null, false))
                .isInstanceOf(InvalidClientException.class);
    }

    @Test
    void authorizeDenyRedirectsWithAccessDenied() {
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));

        AuthorizeResponse response = service.authorize(
                user.getId(), CLIENT_ID, REDIRECT_URL, "state-2", true);

        assertThat(response.redirectUrl())
                .contains("error=access_denied")
                .contains("state=state-2")
                .doesNotContain("code=");
        verify(authorizationCodeRepository, never()).save(any());
    }

    @Test
    void contextReturnsApplicationDetails() {
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));

        AuthorizationContextResponse response = service.context(CLIENT_ID, REDIRECT_URL);

        assertThat(response.applicationName()).isEqualTo("Demo");
        assertThat(response.clientId()).isEqualTo(CLIENT_ID);
        assertThat(response.redirectUri()).isEqualTo(REDIRECT_URL);
    }

    @Test
    void contextRejectsMismatchedRedirect() {
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));

        assertThatThrownBy(() -> service.context(CLIENT_ID, "https://evil.example.com/callback"))
                .isInstanceOf(InvalidRedirectUrlException.class);
    }

    @Test
    void exchangeReturnsUserIdentityAndConsumesCode() {
        String code = "one-time-code";
        AuthorizationCode authorizationCode = new AuthorizationCode(
                user, application, SecureTokens.sha256Hex(code), Instant.now().plusSeconds(90));
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));
        when(authorizationCodeRepository.findByCodeHash(SecureTokens.sha256Hex(code)))
                .thenReturn(Optional.of(authorizationCode));
        when(authorizationCodeRepository.markUsed(any())).thenReturn(1);

        TokenResponse response = service.exchange(new TokenRequest(CLIENT_ID, CLIENT_SECRET, code));

        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.user().email()).isEqualTo("user@example.com");
        AuthenticatedUser authenticated = jwtService.parseToken(response.accessToken());
        assertThat(authenticated.id()).isEqualTo(user.getId());
        verify(authorizationCodeRepository).markUsed(any());
    }

    @Test
    void exchangeRejectsWrongClientSecret() {
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));

        assertThatThrownBy(() -> service.exchange(new TokenRequest(CLIENT_ID, "wrong", "code")))
                .isInstanceOf(InvalidClientException.class);
    }

    @Test
    void exchangeRejectsExpiredCode() {
        String code = "expired-code";
        AuthorizationCode authorizationCode = new AuthorizationCode(
                user, application, SecureTokens.sha256Hex(code), Instant.now().minusSeconds(5));
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));
        when(authorizationCodeRepository.findByCodeHash(SecureTokens.sha256Hex(code)))
                .thenReturn(Optional.of(authorizationCode));

        assertThatThrownBy(() -> service.exchange(new TokenRequest(CLIENT_ID, CLIENT_SECRET, code)))
                .isInstanceOf(InvalidGrantException.class);

        verify(authorizationCodeRepository, never()).markUsed(any());
    }

    @Test
    void exchangeRejectsAlreadyConsumedCode() {
        String code = "used-code";
        AuthorizationCode authorizationCode = new AuthorizationCode(
                user, application, SecureTokens.sha256Hex(code), Instant.now().plusSeconds(90));
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));
        when(authorizationCodeRepository.findByCodeHash(SecureTokens.sha256Hex(code)))
                .thenReturn(Optional.of(authorizationCode));
        when(authorizationCodeRepository.markUsed(any())).thenReturn(0);

        assertThatThrownBy(() -> service.exchange(new TokenRequest(CLIENT_ID, CLIENT_SECRET, code)))
                .isInstanceOf(InvalidGrantException.class)
                .hasMessageContaining("already been used");
    }

    @Test
    void exchangeRejectsCodeIssuedForAnotherApplication() {
        Application other = new Application(
                user, "Other", "nf_other", passwordEncoder.encode(CLIENT_SECRET), REDIRECT_URL);
        ReflectionTestUtils.setField(other, "id", UUID.randomUUID());

        String code = "foreign-code";
        AuthorizationCode authorizationCode = new AuthorizationCode(
                user, other, SecureTokens.sha256Hex(code), Instant.now().plusSeconds(90));
        when(applicationRepository.findByClientId(CLIENT_ID)).thenReturn(Optional.of(application));
        when(authorizationCodeRepository.findByCodeHash(SecureTokens.sha256Hex(code)))
                .thenReturn(Optional.of(authorizationCode));

        assertThatThrownBy(() -> service.exchange(new TokenRequest(CLIENT_ID, CLIENT_SECRET, code)))
                .isInstanceOf(InvalidGrantException.class);

        verify(authorizationCodeRepository, never()).markUsed(any());
    }
}

package com.nextface.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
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

import com.nextface.audit.AuditService;
import com.nextface.user.User;
import com.nextface.user.UserRepository;

@ExtendWith(MockitoExtension.class)
class ApplicationServiceTest {

    @Mock
    private ApplicationRepository applicationRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private com.nextface.integration.AuthorizationCodeRepository authorizationCodeRepository;

    @Mock
    private AuditService auditService;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private ApplicationService service;

    @BeforeEach
    void setUp() {
        service = new ApplicationService(
                applicationRepository, userRepository, authorizationCodeRepository, passwordEncoder, auditService);
    }

    @Test
    void createGeneratesClientCredentialsAndStoresSecretHash() {
        UUID ownerId = UUID.randomUUID();
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(new User("owner@example.com", "hash")));
        when(applicationRepository.save(any(Application.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        ApplicationCreatedResponse response = service.create(
                ownerId, new CreateApplicationRequest("Demo", "https://demo.example.com/callback"));

        assertThat(response.clientId()).startsWith("nf_");
        assertThat(response.clientSecret()).isNotBlank();

        ArgumentCaptor<Application> captor = ArgumentCaptor.forClass(Application.class);
        verify(applicationRepository).save(captor.capture());
        assertThat(passwordEncoder.matches(response.clientSecret(), captor.getValue().getClientSecretHash()))
                .isTrue();
    }

    @Test
    void createRejectsInvalidRedirectUrl() {
        assertThatThrownBy(() -> service.create(
                UUID.randomUUID(), new CreateApplicationRequest("Demo", "http://demo.example.com/callback")))
                .isInstanceOf(InvalidRedirectUrlException.class);

        verify(applicationRepository, never()).save(any());
    }

    @Test
    void listReturnsOnlyOwnedApplications() {
        Application application = new Application(
                new User("owner@example.com", "hash"), "Demo", "nf_client", "hash", "https://demo.example.com/cb");
        when(applicationRepository.findByOwnerId(any())).thenReturn(List.of(application));

        List<ApplicationResponse> applications = service.list(UUID.randomUUID());

        assertThat(applications).hasSize(1);
        assertThat(applications.get(0).clientId()).isEqualTo("nf_client");
    }

    @Test
    void getRejectsForeignApplication() {
        when(applicationRepository.findByIdAndOwnerId(any(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(UUID.randomUUID(), UUID.randomUUID()))
                .isInstanceOf(ApplicationNotFoundException.class);
    }

    @Test
    void rotateSecretReplacesHash() {
        UUID ownerId = UUID.randomUUID();
        Application application = new Application(
                new User("owner@example.com", "hash"), "Demo", "nf_client",
                passwordEncoder.encode("old-secret"), "https://demo.example.com/cb");
        when(applicationRepository.findByIdAndOwnerId(any(), any())).thenReturn(Optional.of(application));

        ClientSecretResponse response = service.rotateSecret(ownerId, UUID.randomUUID());

        assertThat(response.clientSecret()).isNotEqualTo("old-secret");
        assertThat(passwordEncoder.matches(response.clientSecret(), application.getClientSecretHash())).isTrue();
        verify(applicationRepository).save(application);
    }

    @Test
    void deleteRemovesAuthorizationCodesBeforeApplication() {
        UUID ownerId = UUID.randomUUID();
        UUID applicationId = UUID.randomUUID();
        Application application = new Application(
                new User("owner@example.com", "hash"), "Demo", "nf_client", "hash",
                "https://demo.example.com/cb");
        when(applicationRepository.findByIdAndOwnerId(applicationId, ownerId))
                .thenReturn(Optional.of(application));

        service.delete(ownerId, applicationId);

        verify(authorizationCodeRepository).deleteByApplicationId(applicationId);
        verify(applicationRepository).delete(application);
    }
}

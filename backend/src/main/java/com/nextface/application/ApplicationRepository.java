package com.nextface.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    List<Application> findByOwnerId(UUID ownerId);

    Optional<Application> findByIdAndOwnerId(UUID id, UUID ownerId);

    Optional<Application> findByClientId(String clientId);
}

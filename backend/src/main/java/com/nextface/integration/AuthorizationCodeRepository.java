package com.nextface.integration;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthorizationCodeRepository extends JpaRepository<AuthorizationCode, UUID> {

    Optional<AuthorizationCode> findByCodeHash(String codeHash);

    void deleteByApplicationId(UUID applicationId);

    /**
     * Atomically marks the code as used. Returns 0 when another request has
     * already consumed it, which enforces one-time use under concurrency.
     */
    @Modifying(clearAutomatically = true)
    @Query("update AuthorizationCode c set c.used = true where c.id = :id and c.used = false")
    int markUsed(@Param("id") UUID id);
}

package com.nextface.audit;

/**
 * Types of audited events.
 */
public enum AuditEventType {
    FACE_LOGIN,
    APPLICATION_CREATED,
    APPLICATION_SECRET_ROTATED,
    APPLICATION_DELETED,
    AUTHORIZATION_CODE_ISSUED,
    TOKEN_EXCHANGED
}

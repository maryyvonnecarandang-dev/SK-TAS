package com.skrrt.sktas.dto;

import com.skrrt.sktas.model.AuditAction;

import java.time.LocalDateTime;

public record AuditLogResponse(

        Long auditId,
        Long actorId,
        AuditAction action,
        Long targetId,
        String details,
        LocalDateTime createdAt

) {
}

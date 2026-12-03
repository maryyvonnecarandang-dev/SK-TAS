package com.skrrt.sktas.service;

import com.skrrt.sktas.model.AuditLog;
import com.skrrt.sktas.model.AuditAction;
import com.skrrt.sktas.dto.AuditLogResponse;
import com.skrrt.sktas.repository.AuditLogRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(
            AuditLogRepository auditLogRepository) {

        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void recordAction(
            Long actorId,
            AuditAction action,
            Long targetId,
            String details) {

        AuditLog auditLog = new AuditLog(
                actorId,
                action,
                targetId,
                details
        );

        auditLogRepository.save(auditLog);
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> getAuditLogs(int page) {

        if (page < 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Page number must not be negative"
            );
        }

        return auditLogRepository
                .findAllByOrderByAuditIdDesc(
                        PageRequest.of(page, 50)
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private AuditLogResponse toResponse(
            AuditLog auditLog) {

        return new AuditLogResponse(
                auditLog.getAuditId(),
                auditLog.getActorId(),
                auditLog.getAction(),
                auditLog.getTargetId(),
                auditLog.getDetails(),
                auditLog.getCreatedAt()
        );
    }
}

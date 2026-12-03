package com.skrrt.sktas.repository;

import com.skrrt.sktas.model.AuditLog;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface AuditLogRepository
        extends JpaRepository<AuditLog, Long> {

    List<AuditLog> findAllByOrderByAuditIdDesc(
            Pageable pageable
    );
}

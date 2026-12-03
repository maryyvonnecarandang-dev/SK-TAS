package com.skrrt.sktas.controller;

import com.skrrt.sktas.dto.AuditLogResponse;
import com.skrrt.sktas.service.AuditService;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/audit")
public class AuditController {

    private final AuditService auditService;

    public AuditController(AuditService auditService) {

        this.auditService = auditService;
    }

    @GetMapping
    public List<AuditLogResponse> getAuditLogs(
            @RequestParam(defaultValue = "0") int page) {

        return auditService.getAuditLogs(page);
    }
}

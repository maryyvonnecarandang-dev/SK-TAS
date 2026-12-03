package com.skrrt.sktas.dto;

import java.util.List;

public record BudgetAnomalyResponse(

        Long projectId,
        String projectName,
        AnomalyType type,
        Severity severity,
        String message,
        List<Long> expenseIds

) {

    public enum AnomalyType {

        HIGH_BUDGET_UTILIZATION,
        CRITICAL_BUDGET_UTILIZATION,
        LARGE_EXPENSE,
        POSSIBLE_DUPLICATE_EXPENSE,
        MISSING_RECEIPT,
        PREMATURE_SPENDING
    }

    public enum Severity {

        WARNING,
        HIGH
    }
}

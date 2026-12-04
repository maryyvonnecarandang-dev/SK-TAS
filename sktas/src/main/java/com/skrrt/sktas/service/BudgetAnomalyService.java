
package com.skrrt.sktas.service;

import com.skrrt.sktas.model.Project;
import com.skrrt.sktas.model.Expense;

import com.skrrt.sktas.repository.ProjectRepository;
import com.skrrt.sktas.repository.ExpenseRepository;
import com.skrrt.sktas.repository.ReceiptRepository;

import com.skrrt.sktas.dto.BudgetAnomalyResponse;
import com.skrrt.sktas.dto.BudgetAnomalyResponse.AnomalyType;
import com.skrrt.sktas.dto.BudgetAnomalyResponse.Severity;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class BudgetAnomalyService {

    private static final BigDecimal HIGH_UTILIZATION =
            new BigDecimal("80");

    private static final BigDecimal CRITICAL_UTILIZATION =
            new BigDecimal("95");

    private static final BigDecimal LARGE_EXPENSE_THRESHOLD =
            new BigDecimal("0.50");

    private final ProjectRepository projectRepository;
    private final ExpenseRepository expenseRepository;
    private final ReceiptRepository receiptRepository;

    public BudgetAnomalyService(
            ProjectRepository projectRepository,
            ExpenseRepository expenseRepository,
            ReceiptRepository receiptRepository) {

        this.projectRepository = projectRepository;
        this.expenseRepository = expenseRepository;
        this.receiptRepository = receiptRepository;
    }

    @Transactional(
            readOnly = true,
            isolation = Isolation.REPEATABLE_READ
    )
    public List<BudgetAnomalyResponse> detectAnomalies() {

        List<Project> projects =
                projectRepository.findAll()
                        .stream()
                        .sorted(Comparator.comparing(
                                Project::getProjectId))
                        .toList();

        List<Expense> expenses =
                expenseRepository.findAll();

        Set<Long> expensesWithReceipts =
                new HashSet<>(
                        receiptRepository
                                .findExpenseIdsWithReceipts()
                );

        Map<Long, List<Expense>> expensesByProject =
                expenses.stream()
                        .collect(Collectors.groupingBy(
                                expense -> expense.getProject()
                                        .getProjectId()
                        ));

        List<BudgetAnomalyResponse> anomalies =
                new ArrayList<>();

        for (Project project : projects) {

            List<Expense> projectExpenses =
                    expensesByProject.getOrDefault(
                            project.getProjectId(),
                            List.of()
                    );

            detectBudgetUtilization(
                    project,
                    projectExpenses,
                    anomalies
            );

            detectLargeExpenses(
                    project,
                    projectExpenses,
                    anomalies
            );

            detectDuplicateExpenses(
                    project,
                    projectExpenses,
                    anomalies
            );

            detectMissingReceipts(
                    project,
                    projectExpenses,
                    expensesWithReceipts,
                    anomalies
            );

            detectPrematureSpending(
                    project,
                    projectExpenses,
                    anomalies
            );
        }

        // Display high-severity anomalies first
        anomalies.sort(
                Comparator.comparingInt(
                        anomaly -> anomaly.severity()
                                == Severity.HIGH ? 0 : 1
                )
        );

        return List.copyOf(anomalies);
    }

    // Detect high or critical budget utilization
    private void detectBudgetUtilization(
            Project project,
            List<Expense> expenses,
            List<BudgetAnomalyResponse> anomalies) {

        BigDecimal allocatedBudget =
                project.getAllocatedBudget();

        BigDecimal totalExpenses =
                expenses.stream()
                        .map(Expense::getAmount)
                        .reduce(
                                BigDecimal.ZERO,
                                BigDecimal::add
                        );

        if (allocatedBudget.signum() == 0) {

            if (totalExpenses.signum() > 0) {

                addAnomaly(
                        project,
                        AnomalyType.CRITICAL_BUDGET_UTILIZATION,
                        Severity.HIGH,
                        "Expenses exist despite having no allocated budget.",
                        expenseIds(expenses),
                        anomalies
                );
            }

            return;
        }

        BigDecimal utilization =
                totalExpenses
                        .multiply(new BigDecimal("100"))
                        .divide(
                                allocatedBudget,
                                2,
                                RoundingMode.HALF_UP
                        );

        if (totalExpenses.multiply(new BigDecimal("100"))
                .compareTo(
                        allocatedBudget.multiply(
                                CRITICAL_UTILIZATION
                        )
                ) >= 0) {

            addAnomaly(
                    project,
                    AnomalyType.CRITICAL_BUDGET_UTILIZATION,
                    Severity.HIGH,
                    "Budget utilization has reached "
                            + utilization.toPlainString()
                            + "%.",
                    expenseIds(expenses),
                    anomalies
            );

        } else if (
                totalExpenses.multiply(new BigDecimal("100"))
                        .compareTo(
                                allocatedBudget.multiply(
                                        HIGH_UTILIZATION
                                )
                        ) >= 0) {

            addAnomaly(
                    project,
                    AnomalyType.HIGH_BUDGET_UTILIZATION,
                    Severity.WARNING,
                    "Budget utilization has reached "
                            + utilization.toPlainString()
                            + "%.",
                    expenseIds(expenses),
                    anomalies
            );
        }
    }

    // Detect large individual expenses
    private void detectLargeExpenses(
            Project project,
            List<Expense> expenses,
            List<BudgetAnomalyResponse> anomalies) {

        BigDecimal allocatedBudget =
                project.getAllocatedBudget();

        if (allocatedBudget.signum() <= 0) {

            return;
        }

        BigDecimal threshold =
                allocatedBudget.multiply(
                        LARGE_EXPENSE_THRESHOLD
                );

        for (Expense expense : expenses) {

            if (expense.getAmount()
                    .compareTo(threshold) >= 0) {

                addAnomaly(
                        project,
                        AnomalyType.LARGE_EXPENSE,
                        Severity.WARNING,
                        "Expense consumes at least 50% "
                                + "of the allocated project budget. "
                                + "Amount: "
                                + expense.getAmount()
                                        .toPlainString(),
                        List.of(expense.getExpenseId()),
                        anomalies
                );
            }
        }
    }

    // Detect possible duplicate expenses
    private void detectDuplicateExpenses(
            Project project,
            List<Expense> expenses,
            List<BudgetAnomalyResponse> anomalies) {

        Map<DuplicateKey, List<Expense>> groups =
                new LinkedHashMap<>();

        for (Expense expense : expenses) {

            String normalizedName =
                    expense.getExpenseName()
                            .strip()
                            .replaceAll("\\s+", " ")
                            .toLowerCase(Locale.ROOT);

            DuplicateKey key = new DuplicateKey(
                    normalizedName,
                    expense.getAmount()
                            .stripTrailingZeros(),
                    expense.getExpenseDate()
            );

            groups.computeIfAbsent(
                    key,
                    ignored -> new ArrayList<>()
            ).add(expense);
        }

        for (List<Expense> matchingExpenses
                : groups.values()) {

            if (matchingExpenses.size() > 1) {

                addAnomaly(
                        project,
                        AnomalyType.POSSIBLE_DUPLICATE_EXPENSE,
                        Severity.HIGH,
                        "Multiple expenses share the same "
                                + "name, amount and expense date.",
                        expenseIds(matchingExpenses),
                        anomalies
                );
            }
        }
    }

    // Detect expenses without supporting receipts
    private void detectMissingReceipts(
            Project project,
            List<Expense> expenses,
            Set<Long> expensesWithReceipts,
            List<BudgetAnomalyResponse> anomalies) {

        for (Expense expense : expenses) {

            if (!expensesWithReceipts.contains(
                    expense.getExpenseId())) {

                addAnomaly(
                        project,
                        AnomalyType.MISSING_RECEIPT,
                        Severity.WARNING,
                        "Expense has no supporting receipt.",
                        List.of(expense.getExpenseId()),
                        anomalies
                );
            }
        }
    }

    // Detect spending on upcoming projects
    private void detectPrematureSpending(
            Project project,
            List<Expense> expenses,
            List<BudgetAnomalyResponse> anomalies) {

        if ("Upcoming".equals(project.getStatus())
                && !expenses.isEmpty()) {

            addAnomaly(
                    project,
                    AnomalyType.PREMATURE_SPENDING,
                    Severity.WARNING,
                    "Expenses are recorded for a project "
                            + "that is still marked as Upcoming.",
                    expenseIds(expenses),
                    anomalies
            );
        }
    }

    private List<Long> expenseIds(
            List<Expense> expenses) {

        return expenses.stream()
                .map(Expense::getExpenseId)
                .sorted()
                .toList();
    }

    private void addAnomaly(
            Project project,
            AnomalyType type,
            Severity severity,
            String message,
            List<Long> expenseIds,
            List<BudgetAnomalyResponse> anomalies) {

        anomalies.add(
                new BudgetAnomalyResponse(
                        project.getProjectId(),
                        project.getProjectName(),
                        type,
                        severity,
                        message,
                        expenseIds
                )
        );
    }

    private record DuplicateKey(
            String expenseName,
            BigDecimal amount,
            LocalDate expenseDate
    ) {
    }
}

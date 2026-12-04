
package com.skrrt.sktas.controller;

import com.skrrt.sktas.model.Expense;
import com.skrrt.sktas.model.Project;
import com.skrrt.sktas.model.AuditAction;

import com.skrrt.sktas.repository.ExpenseRepository;
import com.skrrt.sktas.repository.ProjectRepository;
import com.skrrt.sktas.repository.ReceiptRepository;

import com.skrrt.sktas.dto.ExpenseRequest;
import com.skrrt.sktas.dto.ExpenseResponse;

import com.skrrt.sktas.service.AuditService;
import com.skrrt.sktas.security.SktasUserDetails;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

    private final ExpenseRepository expenseRepository;
    private final ProjectRepository projectRepository;
    private final ReceiptRepository receiptRepository;
    private final AuditService auditService;

    // Constructor
    public ExpenseController(
            ExpenseRepository expenseRepository,
            ProjectRepository projectRepository,
            ReceiptRepository receiptRepository,
            AuditService auditService) {

        this.expenseRepository = expenseRepository;
        this.projectRepository = projectRepository;
        this.receiptRepository = receiptRepository;
        this.auditService = auditService;
    }

    // READ - Retrieve all expenses
    @GetMapping
    public List<ExpenseResponse> getAllExpenses() {

        return expenseRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // READ - Retrieve an individual expense
    @GetMapping("/{id}")
    public ExpenseResponse getExpenseById(
            @PathVariable Long id) {

        return toResponse(findExpense(id));
    }

    // READ - Retrieve expenses by project
    @GetMapping("/project/{projectId}")
    public List<ExpenseResponse> getExpensesByProject(
            @PathVariable Long projectId) {

        findProject(projectId);

        return expenseRepository
                .findByProject_ProjectId(projectId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // CREATE - Add an expense
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ExpenseResponse createExpense(
            @RequestBody ExpenseRequest request,
            @AuthenticationPrincipal
                    SktasUserDetails principal) {

        validateExpense(request);

        Project project = findProjectForUpdate(
                request.projectId());

        validateBudget(project, request.amount(), null);

        Expense expense = new Expense(
                project,
                request.expenseName(),
                request.description(),
                request.amount(),
                request.expenseDate()
        );

        Expense savedExpense =
                expenseRepository.save(expense);

        // Record expense creation
        auditService.recordAction(
                principal.getUserId(),
                AuditAction.EXPENSE_CREATED,
                savedExpense.getExpenseId(),
                "Expense recorded. Project ID: "
                        + project.getProjectId()
                        + "; Amount: "
                        + savedExpense.getAmount()
                        + "; Expense date: "
                        + savedExpense.getExpenseDate()
        );

        return toResponse(savedExpense);
    }

    // UPDATE - Modify an expense
    @PutMapping("/{id}")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ExpenseResponse updateExpense(
            @PathVariable Long id,
            @RequestBody ExpenseRequest request,
            @AuthenticationPrincipal
                    SktasUserDetails principal) {

        validateExpense(request);

        Expense expense = findExpenseForUpdate(id);

        // Protect expenses with supporting receipts
        if (receiptRepository.existsByExpenseId(id)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot modify an expense with attached receipts"
            );
        }

        Long sourceProjectId =
                expense.getProject().getProjectId();

        Long destinationProjectId =
                request.projectId();

        Project project;

        // Lock projects in ascending ID order
        if (sourceProjectId.compareTo(
                destinationProjectId) < 0) {

            findProjectForUpdate(sourceProjectId);

            project = findProjectForUpdate(
                    destinationProjectId);

        } else {

            project = findProjectForUpdate(
                    destinationProjectId);

            if (!sourceProjectId.equals(
                    destinationProjectId)) {

                findProjectForUpdate(sourceProjectId);
            }
        }

        validateBudget(project, request.amount(), expense);

        // Capture previous financial information
        BigDecimal previousAmount =
                expense.getAmount();

        String previousExpenseDate =
                expense.getExpenseDate().toString();

        expense.setProject(project);
        expense.setExpenseName(request.expenseName());
        expense.setDescription(request.description());
        expense.setAmount(request.amount());
        expense.setExpenseDate(request.expenseDate());

        Expense savedExpense =
                expenseRepository.save(expense);

        // Record expense modification
        auditService.recordAction(
                principal.getUserId(),
                AuditAction.EXPENSE_UPDATED,
                id,
                "Project ID: " + sourceProjectId
                        + " -> " + destinationProjectId
                        + "; Amount: " + previousAmount
                        + " -> " + savedExpense.getAmount()
                        + "; Expense date: "
                        + previousExpenseDate
                        + " -> " + savedExpense.getExpenseDate()
        );

        return toResponse(savedExpense);
    }

    // DELETE - Remove an expense
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteExpense(
            @PathVariable Long id,
            @AuthenticationPrincipal
                    SktasUserDetails principal) {

        Expense expense = findExpenseForUpdate(id);

        // Preserve expenses with supporting receipts
        if (receiptRepository.existsByExpenseId(id)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete an expense with attached receipts"
            );
        }

        findProjectForUpdate(
                expense.getProject().getProjectId());

        // Capture information before deletion
        String details =
                "Expense deleted. Project ID: "
                        + expense.getProject().getProjectId()
                        + "; Amount: "
                        + expense.getAmount()
                        + "; Expense date: "
                        + expense.getExpenseDate();

        expenseRepository.delete(expense);

        // Record expense deletion
        auditService.recordAction(
                principal.getUserId(),
                AuditAction.EXPENSE_DELETED,
                id,
                details
        );
    }

    // Helper - Find an expense
    private Expense findExpense(Long id) {

        return expenseRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Expense not found"));
    }

    // Helper - Find a project
    private Project findProject(Long id) {

        return projectRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Project not found"));
    }

    // Helper - Find and lock a project
    private Project findProjectForUpdate(Long id) {

        return projectRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Project not found"));
    }

    // Helper - Find and lock an expense
    private Expense findExpenseForUpdate(Long id) {

        return expenseRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Expense not found"));
    }

    // Validate expense information
    private void validateExpense(ExpenseRequest request) {

        if (request.projectId() == null
                || request.projectId() <= 0
                || request.expenseName() == null
                || request.expenseName().isBlank()
                || request.expenseName().length() > 150
                || request.amount() == null
                || request.amount().signum() <= 0
                || request.amount().stripTrailingZeros().scale() > 2
                || request.amount().compareTo(
                    new BigDecimal("9999999999.99")) > 0
                || request.expenseDate() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid expense information");
        }
    }

    // Validate available project budget
    private void validateBudget(
            Project project,
            BigDecimal requestedAmount,
            Expense existingExpense) {

        BigDecimal totalExpenses =
                expenseRepository.getTotalExpensesByProjectId(
                        project.getProjectId());

        // Prevent double-counting during updates
        if (existingExpense != null &&
                existingExpense.getProject().getProjectId()
                        .equals(project.getProjectId())) {

            totalExpenses = totalExpenses.subtract(
                    existingExpense.getAmount());
        }

        BigDecimal projectedExpenses =
                totalExpenses.add(requestedAmount);

        if (projectedExpenses.compareTo(
                project.getAllocatedBudget()) > 0) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Expense exceeds the approved project budget");
        }
    }

    // Convert entity into response DTO
    private ExpenseResponse toResponse(Expense expense) {

        return new ExpenseResponse(
                expense.getExpenseId(),
                expense.getProject().getProjectId(),
                expense.getExpenseName(),
                expense.getDescription(),
                expense.getAmount(),
                expense.getExpenseDate(),
                expense.getCreatedAt()
        );
    }
}

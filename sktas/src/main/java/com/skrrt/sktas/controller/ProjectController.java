
package com.skrrt.sktas.controller;

import com.skrrt.sktas.model.Project;
import com.skrrt.sktas.model.AuditAction;

import com.skrrt.sktas.repository.ProjectRepository;
import com.skrrt.sktas.repository.ExpenseRepository;
import com.skrrt.sktas.repository.FeedbackRepository;

import com.skrrt.sktas.service.AuditService;
import com.skrrt.sktas.security.SktasUserDetails;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;

import java.util.List;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectRepository projectRepository;
    private final ExpenseRepository expenseRepository;
    private final FeedbackRepository feedbackRepository;
    private final AuditService auditService;

    // Constructor
    public ProjectController(
            ProjectRepository projectRepository,
            ExpenseRepository expenseRepository,
            FeedbackRepository feedbackRepository,
            AuditService auditService) {

        this.projectRepository = projectRepository;
        this.expenseRepository = expenseRepository;
        this.feedbackRepository = feedbackRepository;
        this.auditService = auditService;
    }

    // READ - Retrieve all projects
    @GetMapping
    public List<Project> getAllProjects() {

        return projectRepository.findAll();
    }

    // CREATE - Add a project
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Project createProject(
            @RequestBody Project project,
            @AuthenticationPrincipal
                    SktasUserDetails principal) {

        validateProject(project);

        if (project.getProjectId() != null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Project ID must not be supplied during creation");
        }

        Project savedProject =
                projectRepository.save(project);

        auditService.recordAction(
                principal.getUserId(),
                AuditAction.PROJECT_CREATED,
                savedProject.getProjectId(),
                "Project created. Allocated budget: "
                        + savedProject.getAllocatedBudget()
                        + "; Status: "
                        + savedProject.getStatus()
        );

        return savedProject;
    }

    // READ - Retrieve a specific project
    @GetMapping("/{id}")
    public Project getProjectById(
            @PathVariable Long id) {

        return projectRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Project not found"));
    }

    // UPDATE - Update an existing project
    @PutMapping("/{id}")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Project updateProject(
            @PathVariable Long id,
            @RequestBody Project updatedProject,
            @AuthenticationPrincipal
                    SktasUserDetails principal) {

        validateProject(updatedProject);

        Project project = findProjectForUpdate(id);

        BigDecimal totalExpenses =
                expenseRepository.getTotalExpensesByProjectId(id);

        // Prevent budget reductions below recorded expenses
        if (updatedProject.getAllocatedBudget()
                .compareTo(totalExpenses) < 0) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Allocated budget cannot be lower than recorded expenses");
        }

        BigDecimal previousBudget =
                project.getAllocatedBudget();

        String previousStatus =
                project.getStatus();

        project.setProjectName(
                updatedProject.getProjectName());

        project.setDescription(
                updatedProject.getDescription());

        project.setAllocatedBudget(
                updatedProject.getAllocatedBudget());

        project.setStatus(
                updatedProject.getStatus());

        Project savedProject =
                projectRepository.save(project);

        auditService.recordAction(
                principal.getUserId(),
                AuditAction.PROJECT_UPDATED,
                id,
                "Budget: " + previousBudget
                        + " -> " + savedProject.getAllocatedBudget()
                        + "; Status: " + previousStatus
                        + " -> " + savedProject.getStatus()
        );

        return savedProject;
    }

    // DELETE - Remove a project
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteProject(
            @PathVariable Long id,
            @AuthenticationPrincipal
                    SktasUserDetails principal) {

        Project project = findProjectForUpdate(id);

        // Prevent deletion of projects with expenses
        if (!expenseRepository
                .findByProject_ProjectId(id).isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete a project with recorded expenses");
        }

        // Prevent deletion of projects with resident feedback
        if (feedbackRepository.existsByProjectId(id)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete a project with resident feedback");
        }

        String details =
                "Project deleted. Allocated budget: "
                        + project.getAllocatedBudget()
                        + "; Status: "
                        + project.getStatus();

        projectRepository.delete(project);

        auditService.recordAction(
                principal.getUserId(),
                AuditAction.PROJECT_DELETED,
                id,
                details
        );
    }

    // Helper - Find and lock a project
    private Project findProjectForUpdate(Long id) {

        return projectRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Project not found"));
    }

    // Validate project information
    private void validateProject(Project project) {

        if (project.getProjectName() == null ||
                project.getProjectName().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Project name is required");
        }

        if (project.getProjectName().length() > 150) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Project name must not exceed 150 characters");
        }

        if (project.getAllocatedBudget() == null ||
                project.getAllocatedBudget().signum() < 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Allocated budget must not be negative or empty");
        }

        if (project.getAllocatedBudget()
                .stripTrailingZeros().scale() > 2) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Budget must not exceed two decimal places");
        }

        if (project.getAllocatedBudget().compareTo(
                new BigDecimal("9999999999.99")) > 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Allocated budget exceeds the maximum allowed amount");
        }

        String status = project.getStatus();

        if (status == null ||
                !(status.equals("Upcoming") ||
                        status.equals("Ongoing") ||
                        status.equals("Completed"))) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid project status");
        }
    }
}

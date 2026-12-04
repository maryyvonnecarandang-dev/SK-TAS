package com.skrrt.sktas.service;

import com.skrrt.sktas.model.Feedback;
import com.skrrt.sktas.model.AuditAction;

import com.skrrt.sktas.dto.FeedbackRequest;
import com.skrrt.sktas.dto.FeedbackResponse;
import com.skrrt.sktas.dto.FeedbackSummary;

import com.skrrt.sktas.repository.FeedbackRepository;
import com.skrrt.sktas.repository.ProjectRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final ProjectRepository projectRepository;
    private final AuditService auditService;

    public FeedbackService(
            FeedbackRepository feedbackRepository,
            ProjectRepository projectRepository,
            AuditService auditService) {

        this.feedbackRepository = feedbackRepository;
        this.projectRepository = projectRepository;
        this.auditService = auditService;
    }

    // Submit project feedback
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public FeedbackResponse submitFeedback(
            Long projectId,
            Long residentId,
            FeedbackRequest request) {

        if (request == null ||
                request.rating() == null ||
                request.rating() < 1 ||
                request.rating() > 5) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rating must be between 1 and 5"
            );
        }

        String comment = null;

        if (request.comment() != null &&
                !request.comment().isBlank()) {

            comment = request.comment().strip();

            if (comment.length() > 1000) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Comment must not exceed 1000 characters"
                );
            }
        }

        projectRepository.findByIdForUpdate(projectId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Project not found"
                        )
                );

        // Prevent duplicate feedback
        if (feedbackRepository
                .existsByProjectIdAndResidentId(
                        projectId,
                        residentId)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already submitted feedback"
            );
        }

        Feedback feedback = new Feedback(
                projectId,
                residentId,
                request.rating(),
                comment
        );

        Feedback savedFeedback =
                feedbackRepository.saveAndFlush(feedback);

        // Record submission without exposing private comments
        auditService.recordAction(
                residentId,
                AuditAction.FEEDBACK_SUBMITTED,
                savedFeedback.getFeedbackId(),
                "Project feedback submitted. Project ID: "
                        + projectId
        );

        return toResponse(savedFeedback);
    }

    // Retrieve public rating statistics
    @Transactional(readOnly = true)
    public FeedbackSummary getSummary(Long projectId) {

        validateProject(projectId);

        return feedbackRepository.getSummary(projectId)
                .orElseGet(() ->
                        new FeedbackSummary(
                                projectId,
                                0L,
                                null
                        )
                );
    }

    // Retrieve personal feedback
    @Transactional(readOnly = true)
    public FeedbackResponse getMyFeedback(
            Long projectId,
            Long residentId) {

        validateProject(projectId);

        Feedback feedback = feedbackRepository
                .findByProjectIdAndResidentId(
                        projectId,
                        residentId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Feedback not found"
                        )
                );

        return toResponse(feedback);
    }

    // Retrieve feedback for authorized officers
    @Transactional(readOnly = true)
    public List<FeedbackResponse> getProjectFeedback(
            Long projectId) {

        validateProject(projectId);

        return feedbackRepository
                .findByProjectIdOrderByFeedbackIdDesc(
                        projectId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Verify project existence
    private void validateProject(Long projectId) {

        if (!projectRepository.existsById(projectId)) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Project not found"
            );
        }
    }

    // Convert entity into response DTO
    private FeedbackResponse toResponse(
            Feedback feedback) {

        return new FeedbackResponse(
                feedback.getFeedbackId(),
                feedback.getProjectId(),
                feedback.getRating(),
                feedback.getComment(),
                feedback.getCreatedAt()
        );
    }
}

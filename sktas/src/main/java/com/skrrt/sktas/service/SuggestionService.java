package com.skrrt.sktas.service;

import com.skrrt.sktas.model.Suggestion;
import com.skrrt.sktas.model.SuggestionStatus;
import com.skrrt.sktas.model.AuditAction;

import com.skrrt.sktas.dto.CreateSuggestionRequest;
import com.skrrt.sktas.dto.ReviewSuggestionRequest;
import com.skrrt.sktas.dto.SuggestionResponse;

import com.skrrt.sktas.repository.SuggestionRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class SuggestionService {

    private final SuggestionRepository suggestionRepository;
    private final AuditService auditService;

    public SuggestionService(
            SuggestionRepository suggestionRepository,
            AuditService auditService) {

        this.suggestionRepository = suggestionRepository;
        this.auditService = auditService;
    }

    // Submit a community suggestion
    @Transactional
    public SuggestionResponse createSuggestion(
            Long residentId,
            CreateSuggestionRequest request) {

        if (request == null ||
                request.title() == null ||
                request.title().isBlank() ||
                request.title().strip().length() > 150 ||
                request.description() == null ||
                request.description().isBlank() ||
                request.description().strip().length() > 2000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid suggestion information"
            );
        }

        Suggestion suggestion = new Suggestion(
                residentId,
                request.title().strip(),
                request.description().strip()
        );

        Suggestion savedSuggestion =
                suggestionRepository.save(suggestion);

        // Record suggestion submission
        auditService.recordAction(
                residentId,
                AuditAction.SUGGESTION_CREATED,
                savedSuggestion.getSuggestionId(),
                "Community suggestion submitted. Status: PENDING"
        );

        return toResponse(savedSuggestion);
    }

    // Retrieve approved suggestions
    @Transactional(readOnly = true)
    public List<SuggestionResponse> getApprovedSuggestions() {

        return suggestionRepository
                .findByStatusOrderBySuggestionIdDesc(
                        SuggestionStatus.APPROVED)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Retrieve a resident's own suggestions
    @Transactional(readOnly = true)
    public List<SuggestionResponse> getMySuggestions(
            Long residentId) {

        return suggestionRepository
                .findByResidentIdOrderBySuggestionIdDesc(
                        residentId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Retrieve all suggestions for officer review
    @Transactional(readOnly = true)
    public List<SuggestionResponse> getAllSuggestions() {

        return suggestionRepository
                .findAllByOrderBySuggestionIdDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Approve or reject a suggestion
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public SuggestionResponse reviewSuggestion(
            Long suggestionId,
            Long reviewerId,
            ReviewSuggestionRequest request) {

        if (request == null ||
                request.status() == null ||
                request.status() == SuggestionStatus.PENDING) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid review status"
            );
        }

        String rejectionReason = null;

        if (request.status() == SuggestionStatus.REJECTED) {

            if (request.rejectionReason() == null ||
                    request.rejectionReason().isBlank() ||
                    request.rejectionReason().strip().length() > 500) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "A valid rejection reason is required"
                );
            }

            rejectionReason =
                    request.rejectionReason().strip();
        }

        Suggestion suggestion = suggestionRepository
                .findByIdForUpdate(suggestionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Suggestion not found"
                        )
                );

        // Prevent repeated reviews
        if (suggestion.getStatus()
                != SuggestionStatus.PENDING) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Suggestion has already been reviewed"
            );
        }

        suggestion.review(
                request.status(),
                reviewerId,
                rejectionReason
        );

        Suggestion savedSuggestion =
                suggestionRepository.save(suggestion);

        AuditAction action =
                request.status() == SuggestionStatus.APPROVED
                        ? AuditAction.SUGGESTION_APPROVED
                        : AuditAction.SUGGESTION_REJECTED;

        // Record suggestion review
        auditService.recordAction(
                reviewerId,
                action,
                suggestionId,
                "Suggestion status: PENDING -> "
                        + savedSuggestion.getStatus()
        );

        return toResponse(savedSuggestion);
    }

    // Convert entity into response DTO
    private SuggestionResponse toResponse(
            Suggestion suggestion) {

        return new SuggestionResponse(
                suggestion.getSuggestionId(),
                suggestion.getTitle(),
                suggestion.getDescription(),
                suggestion.getStatus(),
                suggestion.getRejectionReason(),
                suggestion.getCreatedAt(),
                suggestion.getReviewedAt()
        );
    }
}

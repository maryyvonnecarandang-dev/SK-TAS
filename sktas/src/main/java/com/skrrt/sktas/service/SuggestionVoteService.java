
package com.skrrt.sktas.service;

import com.skrrt.sktas.model.Suggestion;
import com.skrrt.sktas.model.SuggestionStatus;
import com.skrrt.sktas.model.SuggestionVote;
import com.skrrt.sktas.model.AuditAction;

import com.skrrt.sktas.dto.SuggestionVoteResponse;

import com.skrrt.sktas.repository.SuggestionRepository;
import com.skrrt.sktas.repository.SuggestionVoteRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SuggestionVoteService {

    private final SuggestionRepository suggestionRepository;
    private final SuggestionVoteRepository voteRepository;
    private final AuditService auditService;

    public SuggestionVoteService(
            SuggestionRepository suggestionRepository,
            SuggestionVoteRepository voteRepository,
            AuditService auditService) {

        this.suggestionRepository = suggestionRepository;
        this.voteRepository = voteRepository;
        this.auditService = auditService;
    }

    // Cast a vote for an approved suggestion
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public SuggestionVoteResponse castVote(
            Long suggestionId,
            Long residentId) {

        Suggestion suggestion = suggestionRepository
                .findByIdForUpdate(suggestionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Suggestion not found"
                        )
                );

        validateApproved(suggestion);

        // Prevent duplicate voting
        if (voteRepository
                .existsBySuggestionIdAndResidentId(
                        suggestionId,
                        residentId)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already voted on this suggestion"
            );
        }

        SuggestionVote vote = new SuggestionVote(
                suggestionId,
                residentId
        );

        SuggestionVote savedVote =
                voteRepository.saveAndFlush(vote);

        long voteCount =
                voteRepository.countBySuggestionId(
                        suggestionId);

        // Record successful voting activity
        auditService.recordAction(
                residentId,
                AuditAction.VOTE_CAST,
                savedVote.getVoteId(),
                "Vote recorded. Suggestion ID: "
                        + suggestionId
                        + "; Total votes: "
                        + voteCount
        );

        return new SuggestionVoteResponse(
                suggestionId,
                voteCount,
                true
        );
    }

    // Retrieve public vote count
    @Transactional(readOnly = true)
    public long getVoteCount(Long suggestionId) {

        findApprovedSuggestion(suggestionId);

        return voteRepository.countBySuggestionId(
                suggestionId);
    }

    // Retrieve personal voting status
    @Transactional(readOnly = true)
    public SuggestionVoteResponse getMyVote(
            Long suggestionId,
            Long residentId) {

        findApprovedSuggestion(suggestionId);

        boolean voted = voteRepository
                .existsBySuggestionIdAndResidentId(
                        suggestionId,
                        residentId);

        long voteCount =
                voteRepository.countBySuggestionId(
                        suggestionId);

        return new SuggestionVoteResponse(
                suggestionId,
                voteCount,
                voted
        );
    }

    // Find an approved suggestion
    private Suggestion findApprovedSuggestion(
            Long suggestionId) {

        Suggestion suggestion = suggestionRepository
                .findById(suggestionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Suggestion not found"
                        )
                );

        validateApproved(suggestion);

        return suggestion;
    }

    // Prevent voting on unapproved suggestions
    private void validateApproved(Suggestion suggestion) {

        if (suggestion.getStatus()
                != SuggestionStatus.APPROVED) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Approved suggestion not found"
            );
        }
    }
}

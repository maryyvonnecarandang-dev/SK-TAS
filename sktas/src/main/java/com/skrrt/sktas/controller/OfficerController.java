
package com.skrrt.sktas.controller;

import com.skrrt.sktas.dto.CreateOfficerRequest;
import com.skrrt.sktas.dto.UserResponse;
import com.skrrt.sktas.dto.UpdateOfficerStatusRequest;
import com.skrrt.sktas.model.User;
import com.skrrt.sktas.service.UserService;
import com.skrrt.sktas.security.SktasUserDetails;
import com.skrrt.sktas.exception.DuplicateEmailException;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/officers")
public class OfficerController {

    private final UserService userService;

    public OfficerController(UserService userService) {
        this.userService = userService;
    }

    // Retrieve all officer accounts
    @GetMapping
    public ResponseEntity<List<UserResponse>> getAllOfficers() {

        List<UserResponse> officers = userService
                .getAllOfficers()
                .stream()
                .map(officer -> new UserResponse(
                        officer.getUserId(),
                        officer.getFullName(),
                        officer.getEmail(),
                        officer.getRole(),
                        officer.isEnabled()))
                .toList();

        return ResponseEntity.ok(officers);
    }

    // Retrieve individual officer details
    @GetMapping("/{id}")
    public ResponseEntity<UserResponse> getOfficerById(
            @PathVariable Long id) {

        return ResponseEntity.of(
                userService.getOfficerById(id)
                        .map(officer -> new UserResponse(
                                officer.getUserId(),
                                officer.getFullName(),
                                officer.getEmail(),
                                officer.getRole(),
                                officer.isEnabled())));
    }

    // Update officer account status
    @PatchMapping("/{id}/status")
    public ResponseEntity<UserResponse> updateOfficerStatus(
            @PathVariable Long id,
            @RequestBody UpdateOfficerStatusRequest request,
            @AuthenticationPrincipal SktasUserDetails principal) {

        return ResponseEntity.of(
                userService.updateOfficerStatus(
                        id,
                        request.enabled(),
                        principal.getUserId()
                ).map(officer -> new UserResponse(
                        officer.getUserId(),
                        officer.getFullName(),
                        officer.getEmail(),
                        officer.getRole(),
                        officer.isEnabled()
                ))
        );
    }

    // Create an officer account
    @PostMapping
    public ResponseEntity<UserResponse> createOfficer(
            @RequestBody CreateOfficerRequest request,
            @AuthenticationPrincipal SktasUserDetails principal) {

        User officer = userService.createOfficer(
                request.fullName(),
                request.email(),
                request.password(),
                request.role(),
                principal.getUserId());

        UserResponse response = new UserResponse(
                officer.getUserId(),
                officer.getFullName(),
                officer.getEmail(),
                officer.getRole(),
                officer.isEnabled());

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // Handle invalid input
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleInvalidInput(
            IllegalArgumentException exception) {

        return ResponseEntity.badRequest()
                .body(Map.of("message", exception.getMessage()));
    }

    // Handle duplicate email
    @ExceptionHandler(DuplicateEmailException.class)
    public ResponseEntity<Map<String, String>> handleDuplicateEmail(
            DuplicateEmailException exception) {

        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", exception.getMessage()));
    }

    // Handle database conflicts
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleDatabaseConflict(
            DataIntegrityViolationException exception) {

        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of(
                        "message",
                        "Officer creation conflicts with existing data"));
    }
}

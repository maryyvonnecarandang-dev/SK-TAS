
package com.skrrt.sktas.service;

import com.skrrt.sktas.model.User;
import com.skrrt.sktas.model.Role;
import com.skrrt.sktas.model.AuditAction;
import com.skrrt.sktas.repository.UserRepository;
import com.skrrt.sktas.exception.DuplicateEmailException;
import com.skrrt.sktas.event.OfficerDisabledEvent;

import org.springframework.stereotype.Service;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;
import java.util.Optional;
import java.util.Locale;
import java.nio.charset.StandardCharsets;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ApplicationEventPublisher eventPublisher;
    private final AuditService auditService;

    // Constructor dependency injection
    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            ApplicationEventPublisher eventPublisher,
            AuditService auditService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.eventPublisher = eventPublisher;
        this.auditService = auditService;
    }

    // Register a resident account
    @Transactional
    public User registerResident(
            String fullName,
            String email,
            String rawPassword) {

        validateRegistration(fullName, email, rawPassword);

        String normalizedEmail =
                email.trim().toLowerCase(Locale.ROOT);

        // Check for duplicate email
        if (userRepository.existsByEmail(normalizedEmail)) {

            throw new DuplicateEmailException(
                    "Email is already registered");
        }

        // Hash the password before storing it
        String passwordHash =
                passwordEncoder.encode(rawPassword);

        // Public registration always creates a resident
        User user = new User(
                fullName.trim(),
                normalizedEmail,
                passwordHash,
                Role.RESIDENT
        );

        return userRepository.save(user);
    }

    // Create an officer account
    @Transactional
    public User createOfficer(
            String fullName,
            String email,
            String rawPassword,
            Role role,
            Long actorId) {

        // Allow only valid officer roles
        if (role != Role.TREASURER &&
                role != Role.SECRETARY &&
                role != Role.KAGAWAD) {

            throw new IllegalArgumentException(
                    "Invalid officer role");
        }

        // Reuse existing account validation
        validateRegistration(fullName, email, rawPassword);

        String normalizedEmail =
                email.trim().toLowerCase(Locale.ROOT);

        // Prevent duplicate accounts
        if (userRepository.existsByEmail(normalizedEmail)) {

            throw new DuplicateEmailException(
                    "Email is already registered");
        }

        // Hash the officer's password
        String passwordHash =
                passwordEncoder.encode(rawPassword);

        // Create the officer account
        User officer = new User(
                fullName.trim(),
                normalizedEmail,
                passwordHash,
                role
        );

        User savedOfficer =
                userRepository.save(officer);

        // Record officer creation
        auditService.recordAction(
                actorId,
                AuditAction.OFFICER_CREATED,
                savedOfficer.getUserId(),
                "Officer account created. Role: "
                        + savedOfficer.getRole()
        );

        return savedOfficer;
    }

    // Retrieve all officer accounts
    @Transactional(readOnly = true)
    public List<User> getAllOfficers() {

        List<Role> officerRoles = List.of(
                Role.TREASURER,
                Role.SECRETARY,
                Role.KAGAWAD
        );

        return userRepository
                .findByRoleInOrderByUserIdAsc(officerRoles);
    }

    // Retrieve a specific officer
    @Transactional(readOnly = true)
    public Optional<User> getOfficerById(Long userId) {

        List<Role> officerRoles = List.of(
                Role.TREASURER,
                Role.SECRETARY,
                Role.KAGAWAD
        );

        return userRepository.findByUserIdAndRoleIn(
                userId,
                officerRoles
        );
    }

    // Update officer account status
    @Transactional
    public Optional<User> updateOfficerStatus(
            Long userId,
            Boolean enabled,
            Long actorId) {

        if (enabled == null) {

            throw new IllegalArgumentException(
                    "Account status is required");
        }

        List<Role> officerRoles = List.of(
                Role.TREASURER,
                Role.SECRETARY,
                Role.KAGAWAD
        );

        return userRepository
                .findForUpdateByUserIdAndRoleIn(
                        userId,
                        officerRoles)
                .map(officer -> {

                    boolean previousEnabled =
                            officer.isEnabled();

                    // Change the version when disabling an active account
                    if (!enabled && previousEnabled) {

                        officer.incrementSessionVersion();
                    }

                    officer.setEnabled(enabled);

                    User updatedOfficer =
                            userRepository.save(officer);

                    // Record actual status changes
                    if (previousEnabled != enabled) {

                        auditService.recordAction(
                                actorId,
                                enabled
                                        ? AuditAction.OFFICER_ENABLED
                                        : AuditAction.OFFICER_DISABLED,
                                updatedOfficer.getUserId(),
                                "Officer status: "
                                        + previousEnabled
                                        + " -> " + enabled
                                        + "; Role: "
                                        + updatedOfficer.getRole()
                        );
                    }

                    // Revoke sessions of disabled officers
                    if (!enabled) {

                        eventPublisher.publishEvent(
                                new OfficerDisabledEvent(
                                        updatedOfficer.getEmail()
                                )
                        );
                    }

                    return updatedOfficer;
                });
    }

    // Initialize the first Chairperson account
    @Transactional
    public void initializeChairperson(
            String fullName,
            String email,
            String rawPassword) {

        // Only allow initialization on an empty users table
        if (userRepository.count() != 0) {

            throw new IllegalStateException(
                    "Initial account setup has already been completed");
        }

        validateRegistration(fullName, email, rawPassword);

        String normalizedEmail =
                email.trim().toLowerCase(Locale.ROOT);

        String passwordHash =
                passwordEncoder.encode(rawPassword);

        User chairperson = new User(
                fullName.trim(),
                normalizedEmail,
                passwordHash,
                Role.CHAIRPERSON
        );

        userRepository.save(chairperson);
    }

    // Validate registration information
    private void validateRegistration(
            String fullName,
            String email,
            String rawPassword) {

        if (fullName == null ||
                fullName.isBlank() ||
                fullName.trim().length() > 150) {

            throw new IllegalArgumentException(
                    "Invalid full name");
        }

        if (email == null ||
                email.isBlank() ||
                email.trim().length() > 254 ||
                !email.trim().matches(
                        "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {

            throw new IllegalArgumentException(
                    "Invalid email address");
        }

        if (rawPassword == null ||
                rawPassword.codePointCount(
                        0, rawPassword.length()) < 15) {

            throw new IllegalArgumentException(
                    "Password must contain at least 15 characters");
        }

        if (rawPassword.getBytes(
                StandardCharsets.UTF_8).length > 72) {

            throw new IllegalArgumentException(
                    "Password must not exceed 72 bytes");
        }
    }
}

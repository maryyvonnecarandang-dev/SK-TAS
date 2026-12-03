package com.skrrt.sktas.dto;

import com.skrrt.sktas.model.Role;

public record CreateOfficerRequest(
        String fullName,
        String email,
        String password,
        Role role
) {
}

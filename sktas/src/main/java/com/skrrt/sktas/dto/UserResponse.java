package com.skrrt.sktas.dto;

import com.skrrt.sktas.model.Role;

public record UserResponse(
        Long userId,
        String fullName,
        String email,
        Role role,
        boolean enabled
) {
}

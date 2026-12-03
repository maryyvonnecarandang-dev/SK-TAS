package com.skrrt.sktas.dto;

public record RegisterRequest(
        String fullName,
        String email,
        String password
) {
}
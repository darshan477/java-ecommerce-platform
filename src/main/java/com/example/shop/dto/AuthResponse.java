package com.example.shop.dto;

public record AuthResponse(
        String token,
        String tokenType,
        String email,
        String fullName,
        String role
) {
    public static AuthResponse bearer(String token, String email, String fullName, String role) {
        return new AuthResponse(token, "Bearer", email, fullName, role);
    }
}

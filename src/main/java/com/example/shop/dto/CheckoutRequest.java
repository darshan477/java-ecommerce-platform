package com.example.shop.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CheckoutRequest(
        @NotEmpty(message = "Cart is empty")
        @Valid
        List<CartItemRequest> items,

        @NotBlank(message = "Full name is required")
        @Size(max = 120, message = "Full name is too long")
        String fullName,

        @NotBlank(message = "Address is required")
        @Size(max = 250, message = "Address is too long")
        String address,

        @NotBlank(message = "City is required")
        @Size(max = 100, message = "City is too long")
        String city,

        @NotBlank(message = "Postal code is required")
        @Size(max = 20, message = "Postal code is too long")
        String postalCode,

        @NotBlank(message = "Phone is required")
        @Size(max = 30, message = "Phone is too long")
        String phone
) {
}

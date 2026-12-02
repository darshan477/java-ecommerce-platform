package com.example.shop.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProductRequest(
        @NotBlank(message = "Product name is required")
        @Size(max = 160, message = "Product name is too long")
        String name,

        @NotBlank(message = "Description is required")
        @Size(max = 4000, message = "Description is too long")
        String description,

        @NotBlank(message = "Category is required")
        @Size(max = 80, message = "Category is too long")
        String category,

        @NotBlank(message = "Image URL is required")
        @Size(max = 600, message = "Image URL is too long")
        String imageUrl,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.01", message = "Price must be greater than zero")
        @Digits(integer = 8, fraction = 2, message = "Price supports up to 2 decimals")
        BigDecimal price,

        @NotNull(message = "Stock is required")
        @Min(value = 0, message = "Stock cannot be negative")
        Integer stock
) {
}

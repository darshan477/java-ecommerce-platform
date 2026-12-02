package com.example.shop;

import com.example.shop.dto.AuthResponse;
import com.example.shop.dto.LoginRequest;
import com.example.shop.dto.ProductRequest;
import com.example.shop.dto.ProductResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AdminApiTest {

    @Autowired
    private TestRestTemplate rest;

    @Test
    void adminCanCreateAndDeleteProduct() {
        String adminToken = login("admin@example.com", "admin123");

        ProductRequest request = new ProductRequest(
                "Test Widget " + System.nanoTime(),
                "A widget created by the automated admin test.",
                "Test",
                "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
                new BigDecimal("12.34"),
                7
        );

        ResponseEntity<ProductResponse> created = exchange("/api/admin/products", HttpMethod.POST, request,
                adminToken, ProductResponse.class);

        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody()).isNotNull();
        Long id = created.getBody().id();
        assertThat(id).isNotNull();

        ResponseEntity<Void> deleted = exchange("/api/admin/products/" + id, HttpMethod.DELETE, null,
                adminToken, Void.class);
        assertThat(deleted.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);

        ResponseEntity<String> gone = rest.getForEntity("/api/products/" + id, String.class);
        assertThat(gone.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void regularShopperCannotManageCatalogue() {
        String userToken = login("user@example.com", "password123");

        ProductRequest request = new ProductRequest(
                "Unauthorised Widget",
                "Should never be created.",
                "Test",
                "https://example.com/image.jpg",
                new BigDecimal("1.00"),
                1
        );

        ResponseEntity<String> response = exchange("/api/admin/products", HttpMethod.POST, request,
                userToken, String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void anonymousCannotManageCatalogue() {
        ProductRequest request = new ProductRequest(
                "Anonymous Widget",
                "Should never be created.",
                "Test",
                "https://example.com/image.jpg",
                new BigDecimal("1.00"),
                1
        );

        ResponseEntity<String> response = rest.postForEntity("/api/admin/products", request, String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    private String login(String email, String password) {
        AuthResponse auth = rest.postForObject("/api/auth/login", new LoginRequest(email, password), AuthResponse.class);
        assertThat(auth).isNotNull();
        return auth.token();
    }

    private <T> ResponseEntity<T> exchange(String path, HttpMethod method, Object body, String token, Class<T> type) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(token);
        return rest.exchange(path, method, new HttpEntity<>(body, headers), type);
    }
}

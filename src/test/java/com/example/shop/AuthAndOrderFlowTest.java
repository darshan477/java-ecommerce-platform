package com.example.shop;

import com.example.shop.dto.AuthResponse;
import com.example.shop.dto.CartItemRequest;
import com.example.shop.dto.CheckoutRequest;
import com.example.shop.dto.OrderResponse;
import com.example.shop.dto.ProductResponse;
import com.example.shop.dto.RegisterRequest;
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
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AuthAndOrderFlowTest {

    @Autowired
    private TestRestTemplate rest;

    @Test
    void registerLoginAndPlaceOrder() {
        String email = "shopper-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";

        AuthResponse registered = rest.postForObject("/api/auth/register",
                new RegisterRequest(email, "super-secret-123", "Test Shopper"), AuthResponse.class);
        assertThat(registered).isNotNull();
        assertThat(registered.token()).isNotBlank();
        assertThat(registered.role()).isEqualTo("USER");

        AuthResponse loggedIn = rest.postForObject("/api/auth/login",
                new com.example.shop.dto.LoginRequest(email, "super-secret-123"), AuthResponse.class);
        assertThat(loggedIn).isNotNull();
        assertThat(loggedIn.token()).isNotBlank();

        ProductResponse product = rest.getForObject("/api/products/1", ProductResponse.class);
        int stockBefore = product.stock();

        CheckoutRequest checkout = new CheckoutRequest(
                List.of(new CartItemRequest(1L, 2)),
                "Test Shopper",
                "12 Market Street",
                "Springfield",
                "12345",
                "+1 555 0100"
        );

        ResponseEntity<OrderResponse> orderResponse = exchange("/api/orders", HttpMethod.POST, checkout,
                loggedIn.token(), OrderResponse.class);

        assertThat(orderResponse.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        OrderResponse order = orderResponse.getBody();
        assertThat(order).isNotNull();
        assertThat(order.orderNumber()).startsWith("ORD-");
        assertThat(order.items()).hasSize(1);
        assertThat(order.items().get(0).quantity()).isEqualTo(2);
        assertThat(order.total()).isEqualByComparingTo(product.price().multiply(BigDecimal.valueOf(2)));

        ProductResponse afterOrder = rest.getForObject("/api/products/1", ProductResponse.class);
        assertThat(afterOrder.stock()).isEqualTo(stockBefore - 2);

        ResponseEntity<OrderResponse[]> history = exchange("/api/orders", HttpMethod.GET, null,
                loggedIn.token(), OrderResponse[].class);
        assertThat(history.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(history.getBody()).isNotEmpty();
        assertThat(history.getBody()[0].orderNumber()).isEqualTo(order.orderNumber());
    }

    @Test
    void rejectsCheckoutBeyondAvailableStock() {
        AuthResponse auth = rest.postForObject("/api/auth/login",
                new com.example.shop.dto.LoginRequest("user@example.com", "password123"), AuthResponse.class);

        ProductResponse product = rest.getForObject("/api/products/2", ProductResponse.class);
        int requested = Math.min(99, product.stock() + 1);

        CheckoutRequest checkout = new CheckoutRequest(
                List.of(new CartItemRequest(2L, requested)),
                "Demo Shopper",
                "1 Demo Lane",
                "Demo City",
                "00000",
                "+1 555 0000"
        );

        ResponseEntity<String> response = exchange("/api/orders", HttpMethod.POST, checkout,
                auth.token(), String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody()).contains("stock");
    }

    @Test
    void rejectsDuplicateRegistration() {
        ResponseEntity<String> response = rest.postForEntity("/api/auth/register",
                new RegisterRequest("user@example.com", "password123", "Duplicate"), String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void protectsOrderHistory() {
        ResponseEntity<String> response = rest.getForEntity("/api/orders", String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void rejectsBadCredentials() {
        ResponseEntity<String> response = rest.postForEntity("/api/auth/login",
                new com.example.shop.dto.LoginRequest("user@example.com", "wrong-password"), String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    private <T> ResponseEntity<T> exchange(String path, HttpMethod method, Object body, String token, Class<T> type) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(token);
        return rest.exchange(path, method, new HttpEntity<>(body, headers), type);
    }
}

package com.example.shop;

import com.example.shop.dto.AuthResponse;
import com.example.shop.dto.LoginRequest;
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

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies the API returns proper 4xx responses instead of a generic 500 for
 * routing and payload mistakes.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ErrorHandlingTest {

    @Autowired
    private TestRestTemplate rest;

    @Test
    void returns405ForUnsupportedMethod() {
        ResponseEntity<String> response = rest.getForEntity("/api/auth/login", String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.METHOD_NOT_ALLOWED);
        assertThat(response.getBody()).contains("not supported");
    }

    @Test
    void returns400ForMalformedJson() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        ResponseEntity<String> response = rest.postForEntity("/api/auth/login",
                new HttpEntity<>("{not-json", headers), String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).contains("Malformed JSON");
    }

    @Test
    void returns404ForUnknownApiPath() {
        AuthResponse auth = rest.postForObject("/api/auth/login",
                new LoginRequest("user@example.com", "password123"), AuthResponse.class);

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(auth.token());

        ResponseEntity<String> response = rest.exchange("/api/definitely-not-here", HttpMethod.GET,
                new HttpEntity<>(headers), String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}

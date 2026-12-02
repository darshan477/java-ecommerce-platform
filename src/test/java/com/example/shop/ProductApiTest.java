package com.example.shop;

import com.example.shop.dto.ProductResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Arrays;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ProductApiTest {

    @Autowired
    private TestRestTemplate rest;

    @Test
    void listsSeededCatalogue() {
        ResponseEntity<ProductResponse[]> response = rest.getForEntity("/api/products", ProductResponse[].class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().length).isGreaterThanOrEqualTo(8);
        assertThat(Arrays.stream(response.getBody()).map(ProductResponse::name))
                .contains("Aurora Wireless Headphones");
        assertThat(Arrays.stream(response.getBody()).allMatch(p -> p.price().signum() > 0 && p.imageUrl().startsWith("http")))
                .isTrue();
    }

    @Test
    void filtersByCategoryAndSearchTerm() {
        ProductResponse[] audio = rest.getForObject("/api/products?category=Audio", ProductResponse[].class);
        assertThat(audio).isNotEmpty();
        assertThat(Arrays.stream(audio).allMatch(p -> p.category().equals("Audio"))).isTrue();

        ProductResponse[] search = rest.getForObject("/api/products?search=keyboard", ProductResponse[].class);
        assertThat(search).hasSize(1);
        assertThat(search[0].name()).contains("Keyboard");
    }

    @Test
    void exposesCategories() {
        String[] categories = rest.getForObject("/api/products/categories", String[].class);
        assertThat(categories).contains("Audio", "Home", "Fitness");
    }

    @Test
    void healthEndpointIsPublic() {
        ResponseEntity<Map> response = rest.getForEntity("/api/health", Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).containsEntry("status", "UP");
    }

    @Test
    void unknownProductReturns404() {
        ResponseEntity<Map> response = rest.getForEntity("/api/products/999999", Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}

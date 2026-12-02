package com.example.shop.service;

import com.example.shop.dto.ProductRequest;
import com.example.shop.dto.ProductResponse;
import com.example.shop.exception.NotFoundException;
import com.example.shop.model.Product;
import com.example.shop.repository.OrderItemRepository;
import com.example.shop.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final OrderItemRepository orderItemRepository;

    public ProductService(ProductRepository productRepository, OrderItemRepository orderItemRepository) {
        this.productRepository = productRepository;
        this.orderItemRepository = orderItemRepository;
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> findAll(String search, String category) {
        String query = search == null ? "" : search.trim();
        String normalizedCategory = (category == null || category.isBlank() || "all".equalsIgnoreCase(category))
                ? null
                : category.trim();

        return productRepository.search(query, normalizedCategory).stream()
                .map(ProductResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse findById(Long id) {
        return ProductResponse.from(requireProduct(id));
    }

    @Transactional(readOnly = true)
    public List<String> findCategories() {
        return productRepository.findCategories();
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        Product product = new Product(
                request.name().trim(),
                request.description().trim(),
                request.category().trim(),
                request.imageUrl().trim(),
                request.price().setScale(2, RoundingMode.HALF_UP),
                request.stock()
        );
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public void delete(Long id) {
        Product product = requireProduct(id);
        // Keep order history intact: detach the product reference before removing it.
        orderItemRepository.clearProductReference(id);
        productRepository.delete(product);
    }

    public Product requireProduct(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Product " + id + " was not found"));
    }
}

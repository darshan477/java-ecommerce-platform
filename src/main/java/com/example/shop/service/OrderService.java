package com.example.shop.service;

import com.example.shop.dto.CartItemRequest;
import com.example.shop.dto.CheckoutRequest;
import com.example.shop.dto.OrderResponse;
import com.example.shop.exception.ApiException;
import com.example.shop.exception.InsufficientStockException;
import com.example.shop.exception.NotFoundException;
import com.example.shop.model.Order;
import com.example.shop.model.OrderItem;
import com.example.shop.model.OrderStatus;

import com.example.shop.model.Product;
import com.example.shop.model.User;
import com.example.shop.repository.OrderRepository;
import com.example.shop.repository.ProductRepository;
import com.example.shop.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class OrderService {

    private static final DateTimeFormatter ORDER_DATE = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    public OrderService(OrderRepository orderRepository,
                        ProductRepository productRepository,
                        UserRepository userRepository) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
    }

    /**
     * Validates stock, recalculates prices server-side (never trusting the client),
     * deducts inventory and persists the order atomically.
     */
    @Transactional
    public OrderResponse checkout(String userEmail, CheckoutRequest request) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please sign in to place an order"));

        Map<Long, Integer> quantities = mergeDuplicateItems(request.items());

        Order order = new Order();
        order.setOrderNumber(nextOrderNumber());
        order.setUser(user);
        order.setStatus(OrderStatus.CONFIRMED);
        order.setShippingName(request.fullName().trim());
        order.setShippingAddress(request.address().trim());
        order.setShippingCity(request.city().trim());
        order.setShippingPostalCode(request.postalCode().trim());
        order.setShippingPhone(request.phone().trim());

        BigDecimal total = BigDecimal.ZERO;

        for (Map.Entry<Long, Integer> entry : quantities.entrySet()) {
            Long productId = entry.getKey();
            int quantity = entry.getValue();

            Product product = productRepository.findByIdForUpdate(productId)
                    .orElseThrow(() -> new NotFoundException("Product " + productId + " is no longer available"));

            if (product.getStock() < quantity) {
                throw new InsufficientStockException(String.format(
                        "Only %d unit(s) of '%s' left in stock", product.getStock(), product.getName()));
            }

            product.setStock(product.getStock() - quantity);

            BigDecimal unitPrice = product.getPrice().setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(quantity)).setScale(2, RoundingMode.HALF_UP);

            order.addItem(new OrderItem(product, product.getName(), unitPrice, quantity, lineTotal));
            total = total.add(lineTotal);
        }

        order.setTotal(total.setScale(2, RoundingMode.HALF_UP));
        Order saved = orderRepository.save(order);
        return OrderResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> findOrdersFor(String userEmail) {
        return orderRepository.findByUserEmailOrderByCreatedAtDesc(userEmail).stream()
                .map(OrderResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse findOrder(String userEmail, String orderNumber) {
        return orderRepository.findByOrderNumberAndUserEmail(orderNumber, userEmail)
                .map(OrderResponse::from)
                .orElseThrow(() -> new NotFoundException("Order " + orderNumber + " was not found"));
    }

    private Map<Long, Integer> mergeDuplicateItems(List<CartItemRequest> items) {
        Map<Long, Integer> quantities = new LinkedHashMap<>();
        for (CartItemRequest item : items) {
            if (item.productId() == null || item.quantity() == null || item.quantity() < 1) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Each cart item needs a product and a positive quantity");
            }
            quantities.merge(item.productId(), item.quantity(), Integer::sum);
        }
        return quantities;
    }

    private String nextOrderNumber() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "ORD-" + LocalDate.now().format(ORDER_DATE) + "-" + suffix;
    }
}

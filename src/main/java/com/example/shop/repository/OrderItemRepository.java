package com.example.shop.repository;

import com.example.shop.model.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update OrderItem i set i.product = null where i.product.id = :productId")
    int clearProductReference(@Param("productId") Long productId);
}

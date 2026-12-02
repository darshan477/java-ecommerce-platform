package com.example.shop.repository;

import com.example.shop.model.Product;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @Query("""
            select p from Product p
            where (:category is null or lower(p.category) = lower(:category))
              and (lower(p.name) like lower(concat('%', :q, '%'))
                   or lower(p.description) like lower(concat('%', :q, '%')))
            order by p.id asc
            """)
    List<Product> search(@Param("q") String q, @Param("category") String category);

    @Query("select distinct p.category from Product p order by p.category asc")
    List<String> findCategories();

    @Query("select count(p) from Product p where lower(p.category) = lower(:category)")
    long countByCategory(@Param("category") String category);

    /**
     * Row-level lock used during checkout so two concurrent buyers cannot both
     * pass the stock check for the last unit of a product.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);
}

package com.example.shop.config;

import com.example.shop.model.Product;
import com.example.shop.model.Role;
import com.example.shop.model.User;
import com.example.shop.repository.ProductRepository;
import com.example.shop.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

/**
 * Seeds a realistic demo catalogue and the demo accounts on first startup.
 * The seeder is idempotent: restarting an existing database never duplicates data.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(ProductRepository productRepository,
                      UserRepository userRepository,
                      PasswordEncoder passwordEncoder) {
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedUsers();
        seedProducts();
    }

    private void seedUsers() {
        if (!userRepository.existsByEmail("user@example.com")) {
            userRepository.save(new User(
                    "user@example.com",
                    "Demo Shopper",
                    passwordEncoder.encode("password123"),
                    Role.USER
            ));
            log.info("Seeded demo shopper account user@example.com");
        }

        if (!userRepository.existsByEmail("admin@example.com")) {
            userRepository.save(new User(
                    "admin@example.com",
                    "Store Admin",
                    passwordEncoder.encode("admin123"),
                    Role.ADMIN
            ));
            log.info("Seeded admin account admin@example.com");
        }
    }

    private void seedProducts() {
        if (productRepository.count() > 0) {
            return;
        }

        List<Product> products = List.of(
                new Product(
                        "Aurora Wireless Headphones",
                        "Immersive over-ear headphones with adaptive noise cancellation, 40-hour battery life and a feather-light memory-foam headband. Pairs instantly with two devices at once.",
                        "Audio",
                        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("199.99"), 24),
                new Product(
                        "Nimbus Smart Watch",
                        "A 1.8-inch AMOLED fitness companion with GPS, heart-rate and sleep tracking, 5 ATM water resistance and a 10-day battery. Swap between 40+ watch faces.",
                        "Wearables",
                        "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("149.50"), 18),
                new Product(
                        "Velocity Running Sneakers",
                        "Responsive foam midsole with a breathable knit upper and a carbon-rubber outsole. Built for daily mileage and long weekend runs alike.",
                        "Footwear",
                        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("89.99"), 32),
                new Product(
                        "Lumen 4K Action Camera",
                        "Pocket-sized 4K60 action camera with electronic stabilisation, a 155-degree lens and a waterproof housing rated to 40 metres. Includes two batteries.",
                        "Photography",
                        "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("329.00"), 9),
                new Product(
                        "Atlas Everyday Backpack",
                        "A 22-litre commuter backpack in weather-resistant recycled canvas, with a padded 16-inch laptop sleeve, magnetic quick-access pocket and luggage pass-through.",
                        "Accessories",
                        "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("74.95"), 40),
                new Product(
                        "Solstice Polarized Sunglasses",
                        "Hand-finished acetate frames with polarized, UV400 lenses and spring hinges. Lightweight at 24 grams, with a hard case and microfibre pouch included.",
                        "Accessories",
                        "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("59.00"), 27),
                new Product(
                        "Pulse Portable Speaker",
                        "A palm-sized Bluetooth speaker with 360-degree sound, IP67 dust and water protection and 18 hours of playback. Pair two units for true stereo.",
                        "Audio",
                        "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("119.00"), 15),
                new Product(
                        "Mechanic Pro Keyboard",
                        "A hot-swappable 75% mechanical keyboard with gasket mounting, PBT keycaps, per-key RGB and a CNC aluminium case. Wired USB-C and 2.4 GHz wireless.",
                        "Electronics",
                        "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("139.99"), 21),
                new Product(
                        "BrewMaster Pour-Over Kit",
                        "A complete pour-over set: borosilicate glass dripper, 600 ml server, reusable stainless filter and a gooseneck kettle. Brews two cups in under four minutes.",
                        "Home",
                        "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("44.50"), 35),
                new Product(
                        "Halo Desk Lamp",
                        "An adjustable LED desk lamp with five colour temperatures, stepless dimming, a USB-C charging port and a memory function. Flicker-free and eye-care certified.",
                        "Home",
                        "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("64.00"), 12),
                new Product(
                        "ZenFlow Yoga Mat",
                        "A 6 mm natural-rubber mat with a moisture-wicking top layer and alignment guides. Non-slip on hardwood and carpet, with a carry strap included.",
                        "Fitness",
                        "https://images.unsplash.com/photo-1592432678016-e910b452f9a2?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("39.99"), 50),
                new Product(
                        "HydroPeak Insulated Bottle",
                        "A 750 ml double-walled stainless bottle that keeps drinks cold for 24 hours or hot for 12. Leak-proof lid, powder-coated grip and a lifetime warranty.",
                        "Fitness",
                        "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=80",
                        new BigDecimal("29.95"), 60)
        );

        productRepository.saveAll(products);
        log.info("Seeded {} demo products", products.size());
    }
}

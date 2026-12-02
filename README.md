# ShopVerse — Java E-commerce Platform

A complete, production-style e-commerce monolith: **Spring Boot 3** REST API with **JWT authentication**,
**Spring Data JPA**, an **H2** demo database (zero setup) and a **PostgreSQL** production profile, plus a
responsive **vanilla JavaScript** storefront served straight from `src/main/resources/static`.

Frontend and backend ship as a single deployable JAR / Docker image.

[![CI](https://github.com/darshan477/java-ecommerce-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/darshan477/java-ecommerce-platform/actions/workflows/ci.yml)
![Java](https://img.shields.io/badge/Java-21-0b1120)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5-6db33f)
![License](https://img.shields.io/badge/use-educational%20demo-4f46e5)

> **Live demo:** _added after deployment_ (Render free tier sleeps after inactivity — the first request may take ~30s).

---

## 1. What is included

| Area | Details |
| --- | --- |
| **Product catalogue** | 12 seeded products, grid with images, category badges, prices and live stock counts |
| **Search & filtering** | Server-side search across name/description, category filter, client-side sorting |
| **Product details** | Modal with full description, stock state, quantity picker and add-to-cart |
| **Cart** | Slide-out drawer, quantity controls, remove, live totals, persisted in `localStorage` and reconciled with server stock |
| **Authentication** | Register + login with BCrypt passwords and stateless JWT (24h); demo account seeded |
| **Checkout** | Shipping form, server-side price recalculation, stock validation with row locks, inventory deduction |
| **Orders** | Order confirmation screen and per-user order history |
| **Admin** | `ROLE_ADMIN`-only add/delete product endpoints + in-app admin panel |
| **Ops** | Dockerfile, Render blueprint, Railway/Fly configs, GitHub Actions CI, health endpoint |

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Shopper | `user@example.com` | `password123` |
| Admin | `admin@example.com` | `admin123` |

The shopper account has no orders until you place one. The admin account can open **Admin** in the header.

---

## 2. Tech stack

- **Java 21** (source/target 21; requires JDK 21+ to build and run)
- **Spring Boot 3.5.16** — Spring Web, Spring Data JPA, Spring Security, Bean Validation
- **JJWT 0.12.6** — HS256 JSON Web Tokens
- **H2** in-memory for zero-config local runs; **PostgreSQL** driver + `prod` profile included
- **Maven** build, Spring Boot layered JAR
- **HTML5 + Tailwind CSS (CDN) + vanilla JS** — no bundler, no `node_modules`
- **Docker** multi-stage image (Temurin 21 JRE Alpine, non-root, healthcheck)

---

## 3. Project structure

```
java-ecommerce-platform/
├── pom.xml
├── mvnw / mvnw.cmd        # Maven Wrapper — no local Maven install needed
├── .mvn/wrapper/          # wrapper config (downloads Maven 3.9.16)
├── Dockerfile
├── .dockerignore
├── render.yaml            # Render Blueprint (Docker web service)
├── railway.json           # Railway config
├── fly.toml               # Fly.io config (optional)
├── .github/workflows/ci.yml
└── src
    ├── main
    │   ├── java/com/example/shop
    │   │   ├── ShopVerseApplication.java
    │   │   ├── config/          # Security, JWT filter, data seeder
    │   │   ├── controller/      # Auth, Products, Orders, Admin, Health
    │   │   ├── dto/             # Request/response records + API error
    │   │   ├── exception/       # ApiException + global handler
    │   │   ├── model/           # Product, User, Order, OrderItem, enums
    │   │   ├── repository/      # Spring Data JPA repositories
    │   │   └── service/         # Auth, JWT, Product, Order, UserDetails
    │   └── resources
    │       ├── application.yml       # H2 default profile
    │       ├── application-prod.yml  # PostgreSQL profile
    │       └── static/               # index.html, css/, js/
    └── test/java/com/example/shop    # API + flow integration tests
```

---

## 4. Run locally (H2, no database setup)

**Prerequisites:** JDK 21+ and Git. Maven is optional — the repo ships the **Maven Wrapper**, which
downloads Maven 3.9.16 on first use.

```bash
git clone https://github.com/darshan477/java-ecommerce-platform.git
cd java-ecommerce-platform

# macOS / Linux
./mvnw spring-boot:run

# Windows (PowerShell or CMD)
mvnw.cmd spring-boot:run
```

Open **http://localhost:8080**. On first start `DataSeeder` inserts the 12 products and both demo accounts.
If you already have Maven 3.9+, plain `mvn spring-boot:run` works too.

```bash
# run the integration tests (17)
./mvnw test              # Windows: mvnw.cmd test

# build the executable jar
./mvnw package           # Windows: mvnw.cmd package
java -jar target/ecommerce-platform-1.0.0.jar
```

> **Windows note:** the wrapper downloads Maven, not Java. Make sure `JAVA_HOME` points at a JDK 21+
> install (e.g. `C:\Program Files\Java\jdk-21`) or that `java` is on `PATH`.

### Option B — run the prebuilt JAR (no Maven, no clone)

Download `ecommerce-platform-1.0.0.jar` from the
[latest release](https://github.com/darshan477/java-ecommerce-platform/releases/latest), then:

```bash
java -jar ecommerce-platform-1.0.0.jar
```

Java 21+ is the only requirement.

### Option C — GitHub Codespaces (nothing installed locally)

1. On the repository, click **Code → Codespaces → Create codespace on main**.
2. Wait for the container to build (it pre-builds the JAR).
3. Run `java -jar target/ecommerce-platform-1.0.0.jar` — or `./mvnw spring-boot:run`.
4. Port **8080** is forwarded automatically; open the preview URL.

The dev container is defined in `.devcontainer/devcontainer.json` (Java 21 + Maven).

### Run with Docker instead

```bash
docker build -t shopverse .
docker run --rm -p 8080:8080 shopverse
```

Useful local endpoints:

- Storefront — <http://localhost:8080>
- Health — <http://localhost:8080/api/health>
- H2 console — <http://localhost:8080/h2-console> (`jdbc:h2:mem:shopverse`, user `sa`, empty password)

---

## 5. API reference

Base URL: `http://localhost:8080`. All responses are JSON. Protected routes expect `Authorization: Bearer <token>`.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | public | Create an account, returns JWT |
| `POST` | `/api/auth/login` | public | Authenticate, returns JWT |
| `GET` | `/api/auth/me` | user | Current account from the token |
| `GET` | `/api/products` | public | List products (`?search=`, `?category=`) |
| `GET` | `/api/products/categories` | public | Distinct categories |
| `GET` | `/api/products/{id}` | public | Single product |
| `POST` | `/api/orders` | user | Checkout: validates stock, deducts inventory, creates order |
| `GET` | `/api/orders` | user | Order history (newest first) |
| `GET` | `/api/orders/{orderNumber}` | user | Single order |
| `POST` | `/api/admin/products` | **admin** | Create a product |
| `DELETE` | `/api/admin/products/{id}` | **admin** | Delete a product |
| `GET` | `/api/health` | public | Liveness probe used by Docker/Render |

### Example flow

```bash
# 1. Sign in
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}' | jq -r .token)

# 2. Browse
curl -s "http://localhost:8080/api/products?category=Audio"

# 3. Checkout
curl -s -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
  -d '{
        "items":[{"productId":1,"quantity":2}],
        "fullName":"Demo Shopper",
        "address":"221B Baker Street",
        "city":"London",
        "postalCode":"NW1 6XE",
        "phone":"+44 20 7946 0958"
      }'

# 4. Admin: create a product
ADMIN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}' | jq -r .token)

curl -s -X POST http://localhost:8080/api/admin/products \
  -H "Content-Type: application/json" -H "Authorization: Bearer $ADMIN" \
  -d '{
        "name":"Studio Monitor Speakers",
        "description":"Two-way near-field monitors with a silk-dome tweeter.",
        "category":"Audio",
        "imageUrl":"https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=900&q=80",
        "price":249.00,
        "stock":10
      }'
```

**Error format** (all failures):

```json
{
  "timestamp": "2026-01-01T12:00:00Z",
  "status": 409,
  "error": "Conflict",
  "message": "Only 3 unit(s) of 'Nimbus Smart Watch' left in stock",
  "path": "/api/orders"
}
```

| Status | When |
| --- | --- |
| `400` | Validation failure (blank field, bad price, quantity < 1) |
| `401` | Missing/expired token, bad credentials |
| `403` | Authenticated but not an admin |
| `404` | Unknown product or order |
| `409` | Duplicate email, insufficient stock |

---

## 6. Configuration

`src/main/resources/application.yml` (default, H2):

| Env var | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP port (PaaS platforms set this) |
| `JWT_SECRET` | dev-only value | Base64 or 32+ char secret for HS256 — **must be overridden in production** |
| `JWT_EXPIRATION_MS` | `86400000` | Token lifetime (24h) |

`src/main/resources/application-prod.yml` (PostgreSQL), activate with `SPRING_PROFILES_ACTIVE=prod`:

| Env var | Example |
| --- | --- |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://host:5432/shopverse` |
| `SPRING_DATASOURCE_USERNAME` | `shopverse` |
| `SPRING_DATASOURCE_PASSWORD` | `••••••` |
| `DDL_AUTO` | `update` (default) or `validate` |

Generate a production secret with:

```bash
openssl rand -base64 48
```

---

## 7. Docker

```bash
docker build -t shopverse .
docker run --rm -p 8080:8080 \
  -e JWT_SECRET="$(openssl rand -base64 48)" \
  shopverse
```

Then open <http://localhost:8080>. The image runs as a non-root user and exposes a `/api/health` healthcheck.

---

## 8. Deploy

### Option A — Render (Blueprint, recommended)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/darshan477/java-ecommerce-platform)

1. Click the button above (or in Render: **New → Blueprint**) and sign in with GitHub.
2. Pick `darshan477/java-ecommerce-platform`. `render.yaml` is detected automatically — keep the
   defaults: Docker runtime, free plan, `/api/health` health check and a generated `JWT_SECRET`.
3. Click **Apply** / **Create**. The first build takes a few minutes.
4. Your URL: `https://<service-name>.onrender.com`. Free instances sleep after ~15 minutes idle,
   so the first request afterwards can take up to a minute.

The default profile uses in-memory H2, so the catalogue and orders reset when the free instance restarts.
For durable data, add a Render PostgreSQL instance and set:

```
SPRING_PROFILES_ACTIVE=prod
SPRING_DATASOURCE_URL=jdbc:postgresql://<internal-host>/<database>
SPRING_DATASOURCE_USERNAME=<user>
SPRING_DATASOURCE_PASSWORD=<password>
```

### Option B — Railway

```bash
npm i -g @railway/cli        # or: brew install railway
railway login
railway init
railway up                   # uses railway.json + Dockerfile
railway domain               # prints the public URL
railway variables --set JWT_SECRET="$(openssl rand -base64 48)"
```

Add the Railway PostgreSQL plugin and set `SPRING_PROFILES_ACTIVE=prod` plus the datasource variables for persistence.

### Option C — Fly.io

```bash
fly launch --no-deploy       # edit `app` in fly.toml to a unique name
fly secrets set JWT_SECRET="$(openssl rand -base64 48)"
fly deploy
fly open
```

### Option D — any Docker host

```bash
docker build -t shopverse .
docker run -d -p 80:8080 -e JWT_SECRET="<secret>" --name shopverse shopverse
```

---

## 9. Tests

`mvn clean test` boots the application against H2 and exercises the real HTTP layer:

- `ShopVerseApplicationTests` — context loads
- `ProductApiTest` — seeded catalogue, search, category filter, 404 handling, public health
- `AuthAndOrderFlowTest` — register → login → checkout → stock deduction → order history, plus insufficient stock, duplicate email, bad credentials and unauthenticated access
- `AdminApiTest` — admin create/delete, shopper gets `403`, anonymous gets `401`

---

## 10. Design and security decisions

- **Server is the source of truth for money and stock.** The checkout request only sends product IDs and
  quantities; prices and totals are recalculated from the database.
- **Pessimistic row locks** (`SELECT … FOR UPDATE`) around stock checks prevent overselling during concurrent checkouts.
- **Order history survives product deletion** — line items keep a name/price snapshot, and the product FK is nulled.
- **Stateless security** — no server session, CSRF disabled intentionally for a token API, CORS restricted to `/api/**`.
- **Passwords** are BCrypt-hashed; validation caps them at 72 characters (BCrypt limit).
- **XSS** — the frontend escapes every interpolated value (`esc()`), including admin-supplied product fields.
- **Cart** lives in `localStorage` for instant UX, then is reconciled against live stock on load and at checkout.
- **Shipping is free** in this demo, so the client total always matches the persisted order total.

### Known limitations (deliberate, demo scope)

- No payment provider integration (checkout records an order without charging).
- H2 data is in-memory; use the `prod` profile with PostgreSQL for durable data.
- Admin product management is create/delete only, matching the requested scope.
- Product images are hot-linked from Unsplash; the UI falls back to Picsum if an image fails.

---

## 11. License

Released for educational and portfolio use. Product names, copy and images belong to their respective owners;
replace them before any commercial use.

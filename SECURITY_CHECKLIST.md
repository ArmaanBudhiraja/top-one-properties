# Security Checklist — Top One Properties

> **Security Principle:** Layered defense-in-depth reduces risk, though no online system can be claimed to be 100% immune to all attacks.

## Authentication & Session Security (Implemented & Tested in Phase 2)
- [x] Passwords hashed with **Argon2id** (`argon2`, `memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`)
- [x] Single `OWNER_ADMIN` account provisioned via secure seed only; no public admin registration route; PostgreSQL partial unique index `User_single_owner_admin_idx` enforces single owner role
- [x] Global `JwtAuthGuard` + `RolesGuard` enforce authentication and RBAC on every endpoint unless explicitly `@Public()`
- [x] Website sessions stored strictly in `httpOnly`, `Secure` (production / `COOKIE_SECURE=true`), `SameSite=Lax` cookies — **never** in `localStorage`
- [x] Rotating refresh tokens stored as HMAC-SHA256 hashes in `Session` and `SessionToken`; reuse of any previously rotated token immediately revokes the entire session
- [x] Double-submit CSRF protection (`topone_csrf` + `x-csrf-token`) + `Origin` validation via `CsrfGuard` on cookie-based state-changing requests
- [x] Cryptographically random 6-digit OTPs (`crypto.randomInt`), stored HMAC-hashed with purpose/identifier binding, 10-minute expiry, 5-attempt lock, 60-second resend cooldown, 5/15m cap, and atomic single-use consumption
- [x] Generic non-enumerating response on `POST /auth/forgot-password`; timing-equalized dummy Argon2id check on unknown login identifiers
- [x] Rate limiting via `@nestjs/throttler` (`ThrottlerGuard`) on auth & public routes

## Input, Data & File Security
- [x] Strict global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) rejecting unexpected fields such as `role`
- [x] Parameterized queries via Prisma ORM (SQL injection mitigation)
- [x] Helmet security headers & safe centralized `AllExceptionsFilter`
- [x] Ownership checks on session revocation (`DELETE /users/me/sessions/:id` IDOR mitigation)
- [x] Sensitive-field redaction in `StructuredLoggerService` (passwords, OTPs, cookies, tokens, secrets)
- [x] Magic-byte MIME validation (`JPEG`, `PNG`, `WEBP`), 5 MB file size cap, UUID storage keys, path-traversal blocking, owner-only uploads, and unpublished-media access restriction (`MediaModule`, Phase 4)
- [x] Server-side privacy enforcement on public property endpoints (`showPrice`, `showExactLocation`, `PUBLISHED`-only visibility, hidden-price range filter protection, Phase 4)
- [x] Private `internalNotes` on enquiries stripped from all customer-facing APIs (`EnquiriesService`, Phase 5)
- [x] Strict ownership & IDOR protection on enquiries, site visits, Socket.IO `/messaging` rooms, messages, and notifications (Phase 5)
- [x] Server-derived `senderId` on REST & WebSocket messaging (anti-impersonation) + rate limiting + JSX escaped rendering (Phase 5)
- [x] Customer dashboard data isolation, saved/history privacy, OTP challenge user-binding prior to consumption (`expectedUserId`), and password-confirmed soft account deletion preserving audit/enquiry trails (Phase 6)
- [x] Owner-only `/admin/*` backend RBAC & frontend role guard, post-login role-safe redirect blocking `CUSTOMER` navigation to `/admin/*`, secret-omitted customer directory, immutable read-only `AuditLog` viewer with key redaction, published-only CMS output, and forbidden secret-key blocking in CMS settings (Phase 7)

## Infrastructure, Secrets & Data Safety
- [x] `.env` and secret files excluded from Git via `.gitignore`
- [x] Non-destructive backup script (`scripts/backup-db.sh`) verified before migrations
- [x] Immutable `AuditLog` and `LoginHistory` populated on registration, login attempts, refresh reuse detection, logout, password reset/change, and profile updates
- [ ] Production HTTPS / HSTS enforcement & external SMS/Email OTP provider wiring before launch (Phase 8)

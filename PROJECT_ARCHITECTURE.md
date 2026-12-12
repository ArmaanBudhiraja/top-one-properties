# Project Architecture — Top One Properties

## 1. Architectural Style: API-First Modular Monorepo

Top One Properties follows an **API-first monorepo architecture** managed with `pnpm` workspaces:

- **`apps/web` (Next.js App Router + React + TypeScript + Tailwind CSS + shadcn/ui):**
  Handles public SEO-friendly pages, customer self-service dashboard, and the owner-admin dashboard. Never accesses PostgreSQL directly; communicates exclusively with `apps/api` over HTTPS/JSON and Socket.IO.
- **`apps/api` (NestJS + TypeScript + Prisma ORM + PostgreSQL):**
  Single source of truth for business logic, authentication, authorization, validation, file uploads, real-time messaging, and audit logging.
- **`packages/shared` (`@top-one/shared`):**
  Shared constants, enums, Indian measurement unit conversions, INR price formatters, and status definitions shared across frontend and backend.
- **Future Mobile App (Deferred):**
  No React Native / Expo app is initialized during website development. All API routes (`/api/v1/*`) and authentication flows are designed to remain mobile-compatible so an Expo client can be added cleanly after the website is deployed.

---

## 2. Infrastructure Strategy (Incremental & Lean)

- **Phase 1 Infrastructure:** Local PostgreSQL 14 + essential Node/NestJS/Next.js packages only.
- **Deferred Until Required:** Redis, S3/R2 object storage, SMS OTP gateway (DLT-registered), transactional email provider, and Google Maps API keys will be integrated only in the phases that require them.

---

## 3. Core Domain Decisions

### 3.1 Owner Admin vs. Customer Accounts
- Exactly **one** `OWNER_ADMIN` account exists initially, provisioned via a secure server-side seed script (`apps/api/prisma/seed.ts`) and protected at the database level by a partial unique index.
- Public registration is strictly limited to `CUSTOMER` accounts. There is no public admin signup endpoint or employee role.
- Admin permissions are enforced exclusively on the backend via NestJS guards (`JwtAuthGuard` + `RolesGuard`).

### 3.2 Authentication & Session Design (Web + Future Mobile)
- **Passwords:** Hashed with **Argon2id**.
- **Web Sessions:** Persistent sessions use **`httpOnly`**, `Secure`, `SameSite=Lax` cookies holding short-lived access tokens and **hashed, rotating refresh tokens** backed by the PostgreSQL `Session` table. **Authentication tokens are never stored in browser `localStorage`.**
- **CSRF Protection:** State-changing cookie-authenticated web requests enforce origin verification and CSRF token validation.
- **Session Revocation:** Customers and the owner can revoke individual sessions or log out from all devices (`revokedAt` timestamp in `Session`).
- **Mobile Compatibility:** The backend auth layer is structured to support secure token transport (`Authorization: Bearer` + secure device storage via Expo `SecureStore`) when the mobile app is built later.

### 3.3 Indian Property Measurements
Every property stores `areaValue` and `areaUnit` using Haryana/Ambala-standard units:
- `SQ_FT` — Square Feet
- `SQ_YD` — Square Yards (Gaj)
- `MARLA` — Marla
- `KANAL` — Kanal
- `ACRE` — Acre
- `HECTARE` — Hectare

### 3.4 Separated Property Statuses
`publicationStatus` and `availabilityStatus` are strictly independent columns:
- **Publication Status:** `DRAFT` | `PUBLISHED` | `ARCHIVED`
- **Availability Status:** `AVAILABLE` | `UNDER_OFFER` | `SOLD` | `RENTED` | `LEASED`

This allows a property to be `PUBLISHED` + `SOLD` (showcasing completed deals) or `DRAFT` + `AVAILABLE` (while preparing listing photos).

### 3.5 Consistent Enquiry Status System
`EnquiryStatus` uses one shared enum across PostgreSQL, `@top-one/shared`, the customer dashboard, and the owner admin dashboard:
1. `NEW` — Received by Top One Properties
2. `IN_REVIEW` — Consultant reviewing requirements
3. `SITE_VISIT_SCHEDULED` — Site visit scheduled
4. `RESPONDED` — Consultant replied with details
5. `CLOSED` — Enquiry completed/closed

---

## 4. Development Phases

1. **Phase 1 (Current):** Monorepo foundation, PostgreSQL connection, initial Prisma schema & migration, owner seed, brand asset preservation, and documentation.
2. **Phase 2:** NestJS Auth & Security module (Argon2id, OTP verification, HttpOnly cookie sessions, refresh token rotation, CSRF, rate limiting, login history).
3. **Phase 3:** Design system (`shadcn/ui` + brand tokens) & Public Website (Homepage, About Us, Contact, Login/Register/Reset).
4. **Phase 4:** Property System & Dynamic Fields (CRUD, media upload, search/filter/sort/pagination, Google Maps, CSV import/export).
5. **Phase 5:** Enquiries, Site Visit Requests, Socket.IO Real-Time Messaging & Notifications.
6. **Phase 6:** Customer Dashboard (profile, saved, recently viewed, enquiries, chat, sessions, export, deletion).
7. **Phase 7:** Owner Admin Dashboard (analytics, listings, dynamic field builder, customers, inbox with internal notes, CMS, audit logs).
8. **Phase 8:** Security Hardening, Performance, SEO & Deployment Readiness.


# Top One Properties

**Tagline:** Better Homes. Brighter Lives.  
**Owner / Principal Consultant:** Deepak Budhiraja — Real Estate Consultant  
**Phone:** 9812039136  
**Office:** Manav Chowk, Ambala City, Haryana, India  
**Primary Market:** Ambala and surrounding areas

---

## Overview

Top One Properties is a production-grade, API-first real estate platform built with Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, NestJS, PostgreSQL, Prisma ORM, and Socket.IO. The backend is designed from day one to serve both the web application and a future React Native + Expo mobile application (which will be created after the website is completed and deployed).

---

## Monorepo Structure

```text
top-one-properties/
├── apps/
│   ├── api/          # NestJS API-first backend + Prisma ORM + PostgreSQL
│   └── web/          # Next.js (App Router) + Tailwind CSS + shadcn/ui
├── packages/
│   └── shared/       # Shared TypeScript enums, business constants, Indian area units & helpers
├── public/brand/     # Original preserved brand assets
├── scripts/          # Database backup utility (pg_dump)
├── README.md
├── PROJECT_ARCHITECTURE.md
├── DATABASE_SCHEMA.md
├── API_DOCUMENTATION.md
├── DEVELOPMENT_PROGRESS.md
└── SECURITY_CHECKLIST.md
```

---

## Brand Palette & Assets

- **Black:** `#101010`
- **Charcoal:** `#252525`
- **Gold:** `#C99A4A`
- **Champagne:** `#E8C477`
- **White:** `#FFFFFF`

The supplied brand assets (`top-one-properties-logo.webp` and `visiting-card.webp`) are preserved in `public/brand/` and copied into `apps/web/public/brand/` for Next.js serving without modification or distortion.

---

## Local Setup (Phase 1)

1. Ensure PostgreSQL 14+ is running on `127.0.0.1:5432` and database `top_one_properties` exists.
2. Copy environment templates if needed:
   - `apps/api/.env.example` -> `apps/api/.env`
   - `apps/web/.env.example` -> `apps/web/.env.local`
3. Install dependencies:
   ```bash
   pnpm install
   ```
4. Build shared types, generate Prisma client, run migrations, and seed the initial owner account and categories:
   ```bash
   pnpm build:shared
   pnpm prisma:generate
   pnpm prisma:migrate
   pnpm prisma:seed
   ```
5. Start the API and Web servers in separate terminals:
   ```bash
   pnpm dev:api
   pnpm dev:web
   ```
   - API Base URL: `http://localhost:4000/api/v1`
   - Swagger Docs: `http://localhost:4000/api/docs`
   - Web App: `http://localhost:3000`
6. Run all backend E2E suites (Auth + Properties + Communications + Customer Dashboard + Admin Dashboard):
   ```bash
   pnpm --filter @top-one/api test:e2e
   ```
7. Take a safe database backup anytime:
   ```bash
   pnpm db:backup
   ```

---

## Documentation Index

- [Quick Start Guide](./docs/QUICK_START_GUIDE.md)
- [Owner / Admin Operations Manual](./docs/OWNER_ADMIN_MANUAL.md)
- [Customer & User Manual](./docs/CUSTOMER_USER_MANUAL.md)
- [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [DEVELOPMENT_PROGRESS.md](./DEVELOPMENT_PROGRESS.md)
- [SECURITY_CHECKLIST.md](./SECURITY_CHECKLIST.md)


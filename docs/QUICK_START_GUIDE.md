# Top One Properties — Quick Start Guide

**Business:** Top One Properties — *Better Homes. Brighter Lives.*  
**Owner:** Deepak Budhiraja (Real Estate Consultant)  
**Phone / WhatsApp:** +91 9812039136  
**Office:** Manav Chowk, Ambala City, Haryana, India  

> **Visual Note:** No browser screenshots are attached because Chrome remote debugging was unavailable on this machine. All URLs and instructions below are verified directly against the running codebase.

---

## Important URLs & Verified Admin Account

| Purpose | Local Development URL | Production Placeholder |
| :--- | :--- | :--- |
| **Public Homepage** | `http://localhost:3000/` | `https://<your-domain>/` |
| **Browse Properties** | `http://localhost:3000/properties` | `https://<your-domain>/properties` |
| **Customer Registration** | `http://localhost:3000/register` | `https://<your-domain>/register` |
| **Customer & Owner Login** | `http://localhost:3000/login` | `https://<your-domain>/login` |
| **Password Reset (OTP)** | `http://localhost:3000/forgot-password` | `https://<your-domain>/forgot-password` |
| **Customer Dashboard** | `http://localhost:3000/dashboard` | `https://<your-domain>/dashboard` |
| **Owner Admin Console** | `http://localhost:3000/admin` | `https://<your-domain>/admin` |
| **API Swagger Docs** | `http://localhost:4000/api/docs` | `https://<your-api-domain>/api/docs` |

### Owner Admin Credentials Summary
- **Verified Admin Email (`OWNER_ADMIN` exists in PostgreSQL):** `deepak@toponeproperties.in`
- **Verified Admin Phone:** `+919812039136`
- **Password:** Set securely by the owner — not stored in documentation.
- **Resetting / Updating Owner Password:**
  1. Go to **`/forgot-password`**, enter **`deepak@toponeproperties.in`**, choose **Email OTP**, and click **Send Reset Code**.
  2. In local development (`OTP_DELIVERY_MODE=local`), read the 6-digit OTP from **`apps/api/.dev-otp-sink.log`**. (In production, check your email/SMS once providers are configured in Phase 8.)
  3. Enter the OTP and set a strong new password (8+ chars with uppercase, lowercase, number, and special symbol).
  4. Sign in at **`/login`** using two-step verification (Password + Login OTP).

---

## Daily Admin Tasks Checklist

1. **Sign In:** Open `/login` -> enter `deepak@toponeproperties.in` + password + 6-digit OTP -> lands on `/admin`.
2. **Check Leads:** Open **Enquiries** (`/admin/enquiries`) -> click **Manage & Reply** -> update status + write **Customer-Facing Response** -> save confidential notes in **Private Internal Notes**.
3. **Confirm Viewings:** Open **Site Visits** (`/admin/site-visits`) -> click **Confirm Slot** or **Manage Appointment** (times in IST; backend blocks ±30 min clashes).
4. **Manage Listings:** Open **Properties** (`/admin/properties`) or **Add Property** (`/admin/properties/new`) -> upload images on the Edit page, pick **Primary**, set price/location privacy toggles, and click **Publish**.
5. **Reply Live:** Open **Messaging Inbox** (`/admin/messages`) to chat with customers in real time.
6. **Update Website & Settings:** Edit homepage/about/testimonials in **Website Content** (`/admin/content`) and phone/WhatsApp/address in **Business Settings** (`/admin/settings`).
7. **Sign Out:** Click **Sign Out** in the sidebar when stepping away.

---

## Local Development Startup Commands

Run these from the repository root (`/Users/armaanbudhiraja/top-one-properties`):

```bash
# 1. Ensure PostgreSQL is running, then install dependencies & build shared types
pnpm install
pnpm build:shared

# 2. Apply migrations and ensure seed data (safe if OWNER_ADMIN already exists)
pnpm prisma:generate
pnpm prisma:migrate
pnpm prisma:seed

# 3. Start API (port 4000) and Web (port 3000) in two terminals
pnpm dev:api
pnpm dev:web

# 4. Run full backend E2E verification suite (Auth, Properties, Communications, Customer & Admin)
pnpm --filter @top-one/api test:e2e

# 5. Create a compressed PostgreSQL backup anytime
pnpm db:backup
```

---

## Full Manuals

- [Owner / Admin Operations Manual](./OWNER_ADMIN_MANUAL.md)
- [Customer & User Manual](./CUSTOMER_USER_MANUAL.md)


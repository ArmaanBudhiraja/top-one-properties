# API Documentation — Top One Properties

**Base URL (Local):** `http://localhost:4000/api/v1`  
**Swagger / OpenAPI UI:** `http://localhost:4000/api/docs` (Spec JSON: `http://localhost:4000/api/docs-json`)  
**Design Principle:** API-first REST contract shared by the Next.js web application (HttpOnly cookies + CSRF) and future React Native + Expo mobile clients (`x-client-type: mobile` + `Authorization: Bearer`).

---

## Standard Response Envelope

**Success:**
```json
{
  "success": true,
  "data": {},
  "timestamp": "2026-12-12T18:27:00.000Z"
}
```

**Error:**
```json
{
  "success": false,
  "statusCode": 400,
  "error": "BadRequestException",
  "message": "...",
  "path": "/api/v1/...",
  "timestamp": "2026-12-12T18:27:00.000Z"
}
```

---

## Implemented Endpoints (Phases 1–4)

### System & Media
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Verifies API health and live PostgreSQL connectivity (`SELECT 1`). |
| `GET` | `/api/v1/media/files/:filename` | Public / Owner | Serves uploaded property media; blocks unpublished/archived property media (`403`) unless caller is `OWNER_ADMIN`. |

### Authentication & Users (`/api/v1/auth/*`, `/api/v1/users/*`)
- `GET /api/v1/auth/csrf`, `POST /auth/register`, `POST /auth/verify-registration`, `POST /auth/resend-otp`
- `POST /auth/login`, `POST /auth/verify-login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`
- `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/change-password`
- `GET /api/v1/users/me`, `PATCH /api/v1/users/me`, `GET /api/v1/users/me/sessions`, `DELETE /api/v1/users/me/sessions/:id`

### Public Properties (`/api/v1/properties/*`, `/api/v1/property-categories`)
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/property-categories` | Public | Lists active categories with published listing counts. |
| `GET` | `/api/v1/properties/featured` | Public | Lists published featured listings (respects `showPrice` & `showExactLocation`). |
| `GET` | `/api/v1/properties` | Public | Database-backed search, filtering (`q`, `city`, `locality`, `category`, `listingType`, `availabilityStatus`, `featured`, `minPrice`, `maxPrice`, `minArea`, `maxArea`, `areaUnit`), sorting (`newest`, `price-asc`, `price-desc`, `area-desc`), and pagination (`page`, `limit`). |
| `GET` | `/api/v1/properties/:slug` | Public | Returns published property details, media, and active public dynamic attributes (`404` for drafts/archived). |

### Owner Admin Property, Media & Dynamic Fields (`/api/v1/admin/*`)
All `/api/v1/admin/*` endpoints strictly require `OWNER_ADMIN` (`RolesGuard`) and CSRF verification on cookie-based mutations.

- **Security:** `GET /api/v1/admin/security/overview`
- **Properties:**
  - `POST /api/v1/admin/properties`
  - `GET /api/v1/admin/properties`
  - `GET /api/v1/admin/properties/:id`
  - `PATCH /api/v1/admin/properties/:id`
  - `POST /api/v1/admin/properties/:id/publish`
  - `POST /api/v1/admin/properties/:id/archive`
  - `PATCH /api/v1/admin/properties/:id/availability`
  - `DELETE /api/v1/admin/properties/:id` (soft-delete/archive)
- **Media:**
  - `POST /api/v1/admin/properties/:propertyId/media` (`multipart/form-data`, magic-byte verified)
  - `PATCH /api/v1/admin/properties/:propertyId/media/:mediaId/primary`
  - `DELETE /api/v1/admin/properties/:propertyId/media/:mediaId`
- **Dynamic Fields:**
  - `GET /api/v1/admin/dynamic-fields`
  - `POST /api/v1/admin/dynamic-fields`
  - `PATCH /api/v1/admin/dynamic-fields/:id`
  - `POST /api/v1/admin/dynamic-fields/:id/deactivate`
  - `PUT /api/v1/admin/properties/:propertyId/fields`

---

### Customer Enquiries (`/api/v1/enquiries/*`) & Owner Enquiries (`/api/v1/admin/enquiries/*`)
- `POST /api/v1/enquiries` (Auth + CSRF + Throttle): Create property or general enquiry (`SUBMITTED`). Duplicate identical enquiries within 2 min return `409`.
- `GET /api/v1/enquiries`, `GET /api/v1/enquiries/:id`, `POST /api/v1/enquiries/:id/cancel` (Customer-owned only; `internalNotes` strictly stripped).
- `GET /api/v1/admin/enquiries`, `GET /api/v1/admin/enquiries/:id` (includes `internalNotes` & `AuditLog` history), `PATCH /api/v1/admin/enquiries/:id/status`, `PATCH /api/v1/admin/enquiries/:id/notes` (`OWNER_ADMIN` only).

### Site Visits (`/api/v1/site-visits/*`, `/api/v1/admin/site-visits/*`)
- `POST /api/v1/site-visits` (Auth + CSRF + Throttle): Request visit for published property (future UTC date required, starts as `REQUESTED`).
- `GET /api/v1/site-visits`, `GET /api/v1/site-visits/:id`, `POST /api/v1/site-visits/:id/cancel`, `POST /api/v1/site-visits/:id/reschedule-request` (Customer-owned only).
- `GET /api/v1/admin/site-visits`, `PATCH /api/v1/admin/site-visits/:id` (`OWNER_ADMIN` only; prevents overlapping `CONFIRMED` visits within ±30 min with `409`).

### Real-Time Messaging (`/api/v1/conversations/*` & Socket.IO `/messaging`)
- `POST /api/v1/conversations` (Auth + CSRF): Create or retrieve customer-owner conversation (optionally linked to `propertyId`/`enquiryId`).
- `GET /api/v1/conversations` (sorted by `lastMessageAt DESC`), `GET /api/v1/conversations/:id/messages` (paginated), `POST /api/v1/conversations/:id/messages` (Auth + CSRF + Throttle), `POST /api/v1/conversations/:id/read`.
- **Socket.IO Namespace `/messaging`:** Authenticates via HttpOnly `topone_access` cookie or `auth.token` / `Bearer`. Events: `conversation:join`, `message:send`, `message:read`, `typing:update`; Server pushes `message:new`, `conversation:read`, `typing:update`, `notification:new`, `notification:unread-count`.

### Notifications (`/api/v1/notifications/*`)
- `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`.

### Customer Dashboard & Account Management (`/api/v1/users/me/*`, Phase 6)
- `GET /api/v1/users/me/dashboard` (Auth): Aggregated customer counts (`activeEnquiries`, `totalEnquiries`, `upcomingSiteVisits`, `unreadMessages`, `unreadNotifications`, `savedProperties`, `recentlyViewed`), recent enquiries (without `internalNotes`), upcoming visits, and latest recently viewed entries.
- `GET /api/v1/users/me/saved-properties`, `GET /api/v1/users/me/saved-properties/ids`, `POST /api/v1/users/me/saved-properties/:propertyId` (Auth + CSRF), `DELETE /api/v1/users/me/saved-properties/:propertyId` (Auth + CSRF).
- `GET /api/v1/users/me/recently-viewed`, `POST /api/v1/users/me/recently-viewed/:propertyId` (Auth + CSRF, 60s dedupe, capped at 20), `DELETE /api/v1/users/me/recently-viewed`, `DELETE /api/v1/users/me/recently-viewed/:propertyId` (Auth + CSRF).
- `POST /api/v1/users/me/sessions/revoke-others` (Auth + CSRF): Revokes all sessions except the current session.
- `POST /api/v1/users/me/contact-change/initiate` & `POST /api/v1/users/me/contact-change/verify` (Auth + CSRF + Throttle): Password + OTP (`VERIFY_CONTACT`) verified email or Indian phone update.
- `POST /api/v1/users/me/delete-account` (Auth + CSRF): Password + `'DELETE'` confirmation required; soft-deletes `User` (`AccountStatus.DELETED`), revokes sessions, cancels open visits, retains enquiries/audit logs; blocks `OWNER_ADMIN`.

### Owner Admin Business Management, CMS & Public Content (Phase 7)
- `GET /api/v1/admin/overview` (`OWNER_ADMIN`): Real-time portfolio, enquiry, site-visit, message, and customer counts plus 14-day enquiry series, availability/enquiry distributions, and sanitized recent `AuditLog` activity.
- `GET /api/v1/admin/customers` & `GET /api/v1/admin/customers/:id` (`OWNER_ADMIN`): Search/filter registered customers and inspect profile/enquiries/visits/conversations/saved listings (strictly omits password hashes, sessions, OTPs, and refresh tokens).
- `GET /api/v1/admin/audit-logs` (`OWNER_ADMIN`): Immutable read-only audit log viewer with action, entityType, date range, and search filters (sanitizes sensitive keys; zero edit/delete endpoints).
- `POST /api/v1/admin/properties/:id/unpublish` (`OWNER_ADMIN` + CSRF): Transitions property back to `DRAFT`.
- `PATCH /api/v1/admin/properties/:propertyId/media/reorder` & `PATCH /api/v1/admin/properties/:propertyId/media/:mediaId` (`OWNER_ADMIN` + CSRF): Reorder gallery images and update alt text/sort order.
- `GET /api/v1/admin/content`, `PUT /api/v1/admin/content/:sectionKey`, `GET/POST/PATCH/DELETE /api/v1/admin/testimonials` (`OWNER_ADMIN` + CSRF on writes): CMS sections (`home_hero`, `about_company`, `site_contact`, `footer_info`, `seo_metadata`) and testimonials; rejects secret-like keys (`jwtSecret`, `password`, `apiKey`, etc.).
- `GET /api/v1/content/public` (`@Public()`): Serves only `isPublished: true` CMS sections and `isPublished: true` testimonials.

---

## Next Phase
- **Phase 8:** Final security hardening, production HTTPS/HSTS, external OTP/SMTP wiring, and deployment readiness.

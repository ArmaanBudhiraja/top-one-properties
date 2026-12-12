# Top One Properties — Owner / Admin Operations Manual

**Business:** Top One Properties — *Better Homes. Brighter Lives.*  
**Owner & Principal Consultant:** Deepak Budhiraja  
**Office:** Manav Chowk, Ambala City, Haryana, India  
**Direct Phone / WhatsApp:** +91 9812039136  

> **Visual Note:** Browser screenshots could not be captured automatically on this setup because Chrome remote debugging (`DevToolsActivePort`) was unavailable during verification. Clear, step-by-step navigation instructions using exact screen names, routes, and button labels are provided throughout this manual instead.

---

## Table of Contents

- [My Admin Login Details](#my-admin-login-details)
- [A. Admin Account and Login](#a-admin-account-and-login)
  - [1. Checking or Provisioning the Single Owner Account](#1-checking-or-provisioning-the-single-owner-account)
  - [2. Signing In (Two-Step Password + OTP Flow)](#2-signing-in-two-step-password--otp-flow)
  - [3. Retrieving OTP Codes (Local Development vs. Production)](#3-retrieving-otp-codes-local-development-vs-production)
  - [4. Logging Out and Managing Active Sessions](#4-logging-out-and-managing-active-sessions)
  - [5. Changing or Resetting Your Password](#5-changing-or-resetting-your-password)
- [B. Admin Dashboard Walkthrough](#b-admin-dashboard-walkthrough)
  - [1. Admin Overview & Statistics (`/admin`)](#1-admin-overview--statistics-admin)
  - [2. Property Management List (`/admin/properties`)](#2-property-management-list-adminproperties)
  - [3. Creating a New Property (`/admin/properties/new`)](#3-creating-a-new-property-adminpropertiesnew)
  - [4. Editing an Existing Property (`/admin/properties/[id]/edit`)](#4-editing-an-existing-property-adminpropertiesidedit)
  - [5. Uploading Property Photos](#5-uploading-property-photos)
  - [6. Selecting the Primary Cover Image](#6-selecting-the-primary-cover-image)
  - [7. Reordering and Deleting Images](#7-reordering-and-deleting-images)
  - [8. Adding Image Alt Text](#8-adding-image-alt-text)
  - [9. Saving Properties as Drafts](#9-saving-properties-as-drafts)
  - [10. Publishing and Unpublishing Listings](#10-publishing-and-unpublishing-listings)
  - [11. Archiving, Availability Statuses & Safe Deletion](#11-archiving-availability-statuses--safe-deletion)
  - [12. Setting Property Price Visibility](#12-setting-property-price-visibility)
  - [13. Controlling Exact vs. Approximate Location Visibility](#13-controlling-exact-vs-approximate-location-visibility)
  - [14. Managing Dynamic Property Fields](#14-managing-dynamic-property-fields)
  - [15. Managing Customer Enquiries (`/admin/enquiries`)](#15-managing-customer-enquiries-adminenquiries)
  - [16. Responding to Customers (Public Responses)](#16-responding-to-customers-public-responses)
  - [17. Writing Private Internal Notes](#17-writing-private-internal-notes)
  - [18. Managing Site Visit Requests (`/admin/site-visits`)](#18-managing-site-visit-requests-adminsite-visits)
  - [19. Managing Customers (`/admin/customers`)](#19-managing-customers-admincustomers)
  - [20. Reading and Responding to Messages (`/admin/messages`)](#20-reading-and-responding-to-messages-adminmessages)
  - [21. Managing Website Content & Testimonials (`/admin/content`)](#21-managing-website-content--testimonials-admincontent)
  - [22. Editing Business Settings (`/admin/settings`)](#22-editing-business-settings-adminsettings)
  - [23. Viewing Audit Logs (`/admin/audit-logs`)](#23-viewing-audit-logs-adminaudit-logs)
- [C. Daily Business Workflow](#c-daily-business-workflow)
- [D. Admin Troubleshooting](#d-admin-troubleshooting)
- [Related Guides](#related-guides)

---

## My Admin Login Details

| Item | Current Verified Value |
| :--- | :--- |
| **Account Role** | `OWNER_ADMIN` (only administrator account; already provisioned in PostgreSQL) |
| **Owner Name** | Deepak Budhiraja |
| **Verified Admin Email** | `deepak@toponeproperties.in` |
| **Verified Admin Phone** | `+919812039136` |
| **Password** | Set securely by the owner — not stored in this document. |
| **Local Login URL** | `http://localhost:3000/login` |
| **Local Admin Console URL** | `http://localhost:3000/admin` |
| **Production Login URL** | `https://<your-production-domain>/login` |
| **Production Admin Console URL** | `https://<your-production-domain>/admin` |
| **OTP Delivery (Current Dev Mode)** | `LocalDevOtpDeliveryAdapter` (`OTP_DELIVERY_MODE=local`): writes 6-digit OTPs to `apps/api/.dev-otp-sink.log` (never printed in browser responses or public logs). |
| **OTP Delivery (Production)** | Requires external Email (SMTP) and SMS provider setup (Phase 8) before `NODE_ENV=production` is enabled. |
| **Password Reset Procedure** | Open `/forgot-password`, enter `deepak@toponeproperties.in`, retrieve the 6-digit reset OTP, and set a new password (or change password inside `/dashboard/security` while signed in). |

> **Security Rule:** There is only **one** `OWNER_ADMIN` account enforced at the database level (`User_single_owner_admin_idx`). There is no public admin sign-up page, and customer accounts can never promote themselves to administrator.

---

## A. Admin Account and Login

### 1. Checking or Provisioning the Single Owner Account

Your `OWNER_ADMIN` account (`deepak@toponeproperties.in`) is **already created and active** in PostgreSQL (`status: ACTIVE`, email and phone verified). You should **not** recreate it.

If you ever set up a brand-new empty database on another server:
1. Open `apps/api/.env` (never commit this file to Git).
2. Set `OWNER_SEED_NAME`, `OWNER_SEED_EMAIL`, `OWNER_SEED_PHONE`, and a strong `OWNER_SEED_PASSWORD`.
3. Run migrations and the one-time seed script:
   ```bash
   pnpm prisma:migrate
   pnpm prisma:seed
   ```
4. If an `OWNER_ADMIN` already exists in the database, `prisma:seed` safely prints `"Owner admin already exists. Skipping owner creation."` and never overwrites your password.

### 2. Signing In (Two-Step Password + OTP Flow)

Top One Properties uses two-step authentication (`Password` + `6-Digit OTP`). Your browser session is stored in secure `HttpOnly` cookies (never in browser `localStorage`).

1. Open **`http://localhost:3000/login`** (or **`/login`** on your live site).
2. In **Email or Mobile Number**, enter **`deepak@toponeproperties.in`** (or **`9812039136`**).
3. In **Password**, enter your owner password.
4. Under **OTP Delivery Channel**, choose **Email OTP** (recommended in local dev) or **SMS OTP**.
5. Click **Continue to OTP Verification**.
6. Wait for the **Two-Step Verification** screen showing your masked email or phone.
7. Enter the 6-digit OTP code (see Section 3 below for how to read it locally) and click **Verify & Sign In**.
8. Once verified, you are automatically redirected to **`/admin`** (the **Owner Admin Console**). You can also switch to it anytime from the top navigation bar user menu -> **Owner Admin Console**.

### 3. Retrieving OTP Codes (Local Development vs. Production)

- **In Local Development (`NODE_ENV=development`, `EMAIL_PROVIDER=local` / `OTP_DELIVERY_MODE=local`):**
  - Unless you configure Resend in `apps/api/.env`, the API appends generated OTPs to a protected local file inside the API workspace:
    **`apps/api/.dev-otp-sink.log`**
  - Open that file (or run `tail -n 5 apps/api/.dev-otp-sink.log` in your terminal) to read the newest `OTP=XXXXXX` line matching your email/phone and `LOGIN` or `RESET_PASSWORD`.
  - To send **real OTP emails** in local development or production, configure `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, and `APP_URL` in `apps/api/.env`.
  - Each OTP is valid for **10 minutes** (`600` seconds), can only be used **once**, allows up to **5 wrong attempts** before invalidation, and has a **60-second resend cooldown**.
- **In Production (`NODE_ENV=production`):**
  - Local OTP mode is intentionally blocked (`503 Service Unavailable — Email verification service is not configured for this environment`) so real users never depend on a local log file.
  - Configure `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, a Resend-verified `EMAIL_FROM` address, and `APP_URL` so 6-digit OTPs arrive directly in your email inbox.

### 4. Logging Out and Managing Active Sessions

- **Sign out on the current device:** Click **Sign Out** at the bottom of the left sidebar inside **`/admin`** (or in the top navigation user menu).
- **Manage all active browser/device sessions & sign out other devices:**
  1. From the top navigation user menu, open **Customer Dashboard** -> **Account & Security** (**`/dashboard/security`**).
  2. Under **Active Sessions**, inspect each listed browser/IP and its last active timestamp (`Asia/Kolkata IST`).
  3. Click **Revoke** next to any unfamiliar or old session, click **Sign Out Other Sessions** to stay signed in here while signing out everywhere else, or click **Logout All Devices** to revoke every session immediately.

### 5. Changing or Resetting Your Password

> **Important Note About Passwords:** Because passwords are stored using one-way **Argon2id** cryptographic hashing, nobody (including developers) can look up your existing password. If you forget it, use the OTP reset flow below.

- **If you know your current password (Change Password):**
  1. Sign in and visit **`/dashboard/security`**.
  2. Under **Change Password**, enter **Current Password**, **New Password** (8+ characters with uppercase, lowercase, number, and symbol), and **Confirm New Password**.
  3. Click **Update Password**. All other active sessions are signed out automatically.
- **If you forgot your password (OTP Reset):**
  1. Go to **`/forgot-password`** (or click **Forgot password?** on **`/login`**).
  2. Enter **`deepak@toponeproperties.in`** (or **`9812039136`**), select **Email OTP** or **SMS OTP**, and click **Send Reset Code**.
  3. Retrieve the 6-digit `RESET_PASSWORD` OTP (from your inbox/SMS in production, or `apps/api/.dev-otp-sink.log` in local dev).
  4. Enter the **6-Digit Reset OTP**, your **New Password**, and **Confirm New Password**, then submit. All previous sessions are revoked automatically, and you can sign in on `/login`.

---

## B. Admin Dashboard Walkthrough

> **Permissions Warning:** Only `OWNER_ADMIN` can access `/admin/*` pages and `/api/v1/admin/*` APIs. All changes to properties, enquiries, site visits, content, and settings are recorded permanently in **Audit Logs**.

### 1. Admin Overview & Statistics (`/admin`)

- **What it does:** Displays live portfolio counts, lead activity, 14-day enquiry trends, availability and status breakdowns, and recent business activity from PostgreSQL.
- **Where to find it:** **`/admin`** (or click **Overview** in the left sidebar).
- **Steps to use:**
  1. Review the 6 summary cards: **Total Properties**, **Available vs Closed**, **Registered Customers**, **New Enquiries**, **Upcoming Site Visits**, and **Unread Messages**.
  2. Click any card to jump directly to its management page (for example, clicking **New Enquiries** opens `/admin/enquiries`).
  3. Review the **Enquiries (Last 14 Days)** bar chart, **Property Availability** bars, **Enquiry Status Breakdown**, and **Recent Business Activity**.
  4. Use quick buttons **Add New Property** or **Review Enquiries** in the dark header banner.
- **Customer visibility:** Internal overview statistics are private to the owner; customers never see them.

### 2. Property Management List (`/admin/properties`)

- **What it does:** Lists all properties (Published, Drafts, and Archived) with search, filters, sorting, pagination, and quick status controls.
- **Where to find it:** Click **Properties** in the sidebar (**`/admin/properties`**).
- **Steps to use:**
  1. Filter using **Search title, code, sector...**, **Filter locality...**, **All Categories**, **Transaction Type** (`Sale`, `Rent`, `Lease`), **Publication Status** (`Published`, `Draft`, `Archived`), **Availability**, and **Sort** (`Newest First`, `Price: Low to High`, `Price: High to Low`, `Largest Area`).
  2. Click **Reset Filters** to clear all active filters.
  3. Use the quick actions on each row:
     - **Availability dropdown:** Instantly switch between `AVAILABLE`, `RESERVED`, `UNDER_OFFER`, `SOLD`, `RENTED`, or `LEASED`.
     - **External link icon** (visible on published listings): Opens `/properties/[slug]` in a new tab so you can preview what customers see.
     - **Edit:** Opens `/admin/properties/[id]/edit`.
     - **Publish / Unpublish:** Moves a listing live (`PUBLISHED`) or back to `DRAFT`.
     - **Archive icon:** Marks the property `ARCHIVED`.
     - **Trash icon:** Opens the **Archive & Delete Property?** confirmation dialog.

### 3. Creating a New Property (`/admin/properties/new`)

- **What it does:** Creates a new Residential, Commercial, Plot, Agricultural, or Other listing with Indian measurement units and privacy controls.
- **Where to find it:** Click **Add Property** on `/admin/properties` (or **Add New Property** on `/admin`), which opens **`/admin/properties/new`**.
- **Steps to use:**
  1. Fill in **Listing Fundamentals**: **Property Title** (min 4 characters), **Property Category**, **Transaction Type** (`For Sale`, `For Rent`, `For Lease`), **Availability Status**, **Detailed Description** (min 10 characters), **Area Size** + **Measurement Unit** (`Square Feet`, `Square Yards (Gaj)`, `Marla`, `Kanal`, `Acre`, `Hectare`), **Publication Status**, optional **Asking Price / Monthly Rent (INR)**, and comma-separated **Amenities & Highlights**.
  2. Tick **Display price publicly**, **Price negotiable**, or **Feature on Homepage** as appropriate.
  3. Fill in **Location & Privacy Controls** (**Locality / Sector**, **City**, **State**, **Approximate Public Area Label**, **Exact Address Line**, optional **Latitude/Longitude**).
  4. Fill in any **Category Specifications & Custom Fields** shown for the selected category.
  5. Optionally fill **Listing Contact & SEO Metadata** (**Custom SEO Title**, **Custom SEO Description**, listing contact overrides).
  6. Optionally select images under **Property Photographs (Optional at Creation)**.
  7. Click **Create Property Listing**. You are redirected to the property's Edit page where you can upload, reorder, and refine photos.
- **Customer visibility:** Nothing is visible publicly until **Publication Status** is set to **Published**.

### 4. Editing an Existing Property (`/admin/properties/[id]/edit`)

- **What it does:** Updates any field, dynamic specification, SEO metadata, or media gallery on an existing property.
- **Where to find it:** Click **Edit** on any row in `/admin/properties`.
- **Steps to use:**
  1. Modify any desired fields, pricing, visibility checkboxes, or custom specifications.
  2. Click **Save Changes**.
  3. Use **Preview Live Page** (shown when published) to inspect the live public listing immediately.
- **Customer visibility:** Changes on `PUBLISHED` listings appear live immediately upon refresh.

### 5. Uploading Property Photos

- **What it does:** Validates image file signatures (magic bytes — JPEG, PNG, or WEBP up to 5 MB each) and stores them safely for the listing gallery.
- **Where to find it:** Scroll to **Property Media Manager** at the bottom of **`/admin/properties/[id]/edit`**.
- **Steps to use:**
  1. Click the gold **Upload Images** button.
  2. Choose one or multiple JPEG, PNG, or WEBP photos from your device (up to 5 MB per photo).
  3. Watch the status message as each photo uploads sequentially.
  4. *Note:* Only image uploads are supported in the current build; video file uploads are not enabled yet.

### 6. Selecting the Primary Cover Image

- **What it does:** Sets which photo appears first on property cards and the homepage.
- **Where to find it:** Inside **Property Media Manager** on `/admin/properties/[id]/edit`.
- **Steps to use:**
  1. Find the photo you want as the main cover.
  2. Click **Primary** on that photo's card.
  3. Its badge changes to **Primary Cover**.

### 7. Reordering and Deleting Images

- **What it does:** Controls gallery photo sequence and removes unwanted images safely from storage.
- **Where to find it:** Inside **Property Media Manager** on `/admin/properties/[id]/edit`.
- **Steps to use:**
  - **Reorder:** Click the **Left (`<-`)** or **Right (`->`)** arrow buttons on a photo card to change its display position.
  - **Delete:** Click the red **Trash** icon on a photo card to delete it immediately (if the deleted photo was the primary cover, the next photo automatically becomes primary).
  - **Warning:** Deleting an image removes that file permanently from storage.

### 8. Adding Image Alt Text

- **What it does:** Sets descriptive text for accessibility and search engines (SEO).
- **Where to find it:** Inside each photo card in **Property Media Manager** on `/admin/properties/[id]/edit`.
- **Steps to use:**
  1. Type a clear description in the photo's text box (for example, `"South-facing front elevation of Sector 7 Kothi"`).
  2. Click **Save** next to that input box.

### 9. Saving Properties as Drafts

- **What it does:** Saves incomplete or upcoming listings privately so you can prepare descriptions and photos before going live.
- **Where to find it:** **Publication Status** dropdown on `/admin/properties/new` or `/admin/properties/[id]/edit`.
- **Steps to use:**
  1. Set **Publication Status** to **Draft (Private)** and click **Create Property Listing** or **Save Changes**.
  2. Even unpublished media files for `DRAFT` listings are access-controlled (`403 Forbidden` to non-owners).

### 10. Publishing and Unpublishing Listings

- **What it does:** Controls whether a property appears on `/`, `/properties`, `/properties/[slug]`, and `sitemap.xml`.
- **Where to find it:** Quick **Publish / Unpublish** button on `/admin/properties` OR **Publication Status** dropdown on `/admin/properties/[id]/edit`.
- **Steps to use:**
  - Click **Publish** to make a `DRAFT` or `ARCHIVED` property publicly searchable.
  - Click **Unpublish** to return a live listing to `DRAFT` without losing photos, enquiries, or specifications.
- **Customer visibility:** Customers who saved or viewed an unpublished property will see an `"Unavailable"` placeholder in their dashboard instead of its private details.

### 11. Archiving, Availability Statuses & Safe Deletion

- **Publication vs. Availability (Important):** Publication status (`DRAFT`, `PUBLISHED`, `ARCHIVED`) is completely separate from Availability status (`AVAILABLE`, `RESERVED`, `UNDER_OFFER`, `SOLD`, `RENTED`, `LEASED`). For example, you can keep a **Sold** or **Rented** property **Published** as portfolio proof so visitors see `"Sold"` / `"Rented"` without needing to unpublish it!
- **Archiving:** Click the **Archive** icon on `/admin/properties` (or choose `Archived` in the edit form). Archived properties are hidden from public search.
- **Safe Deletion:** Clicking the **Trash** icon on `/admin/properties` and clicking **Confirm Delete** performs a **soft delete + archive** (`deletedAt` timestamp), removing the listing from active tables while preserving linked customer enquiries, site visit records, and audit history.

### 12. Setting Property Price Visibility

- **What it does:** Hides exact asking price from public visitors and range filters when a seller requests price confidentiality.
- **Where to find it:** **Display price publicly** checkbox on `/admin/properties/new` or `/admin/properties/[id]/edit`.
- **Steps to use:**
  1. Uncheck **Display price publicly** and save.
- **Customer visibility:** Public cards and detail pages show **"Price on Request"**, and the backend omits the numeric price from public API responses and excludes the listing from public min/max price filter queries so hidden prices cannot be guessed.

### 13. Controlling Exact vs. Approximate Location Visibility

- **What it does:** Protects exact house numbers, street addresses, and exact map coordinates until a serious buyer contacts you.
- **Where to find it:** **Location & Privacy Controls** card on `/admin/properties/new` or `/admin/properties/[id]/edit`.
- **Steps to use:**
  1. Enter **Approximate Public Area Label** (for example, `"Near Model Town Park, Ambala City"`).
  2. Uncheck **Expose exact street address & map pin publicly** and save.
- **Customer visibility:** Public visitors see only your **Approximate Public Area Label**, and `addressLine`, `latitude`, and `longitude` are stripped server-side. A notice on `/properties/[slug]` informs visitors that exact address details are shared upon enquiry.

### 14. Managing Dynamic Property Fields

- **What it does:** Lets you define custom property attributes (like Bedrooms, Frontage, Plot Facing, Corner Plot, Power Backup, Carpet Area) without touching database tables.
- **Where to find it:** **Category Specifications & Custom Fields** card inside `/admin/properties/new` or `/admin/properties/[id]/edit`.
- **Steps to use:**
  1. Select the property's **Property Category** first so category-specific fields appear automatically.
  2. Enter values in the displayed inputs (numbers, checkboxes, dropdowns, dates, or text).
  3. To add a brand-new field for that category, click **Add Custom Field**, enter **Field Label**, pick **Field Type** (`TEXT`, `NUMBER`, `DECIMAL`, `BOOLEAN`, `SELECT`, `DROPDOWN`, `MULTI_SELECT`, `DATE`), optional **Unit** and comma-separated **Dropdown Options**, and click **Create Field**.
  4. Click **Save Changes** (or **Create Property Listing**) to store the values on the property.
- **Important Note:** Creating and assigning custom fields works directly in the Admin UI. Deactivating or editing existing field definitions is currently supported via backend API (`/api/v1/admin/dynamic-fields/:id`) and preserves all historical property data automatically.

### 15. Managing Customer Enquiries (`/admin/enquiries`)

- **What it does:** Centralizes every property and general contact enquiry submitted by customers.
- **Where to find it:** Click **Enquiries** in the sidebar (**`/admin/enquiries`**).
- **Steps to use:**
  1. Filter by search term (code, customer name, phone, subject), **Status** (`Submitted`, `Under Review`, `Contacted`, `Site Visit Scheduled`, `In Discussion`, `Closed`, `Cancelled`), or **Property**.
  2. Review customer contact details, preferred contact method (`PHONE`, `WHATSAPP`, `EMAIL`), and linked listing.
  3. Click **Manage & Reply** to open the enquiry detail modal, or **Open Chat** if a messaging thread is linked.

### 16. Responding to Customers (Public Responses)

- **What it does:** Updates the enquiry status progression and sends a visible reply plus notification to the customer.
- **Where to find it:** Inside **Manage & Reply** -> **Public Status & Customer Response (Visible to Customer)** on `/admin/enquiries`.
- **Steps to use:**
  1. Choose the new **Enquiry Status** (for example, `Under Review` or `Contacted`).
  2. Type a helpful message in **Customer-Facing Response**.
  3. Click **Update Status & Notify Customer**.
- **Customer visibility:** The customer receives an in-app real-time notification and immediately sees your new status and **Consultant Response** inside `/dashboard/enquiries`.

### 17. Writing Private Internal Notes

- **What it does:** Stores confidential owner-only negotiation margins, seller phone reminders, or deal notes.
- **Where to find it:** Inside **Manage & Reply** -> **Private Internal Notes (Owner Only — Never Exposed)** on `/admin/enquiries`.
- **Steps to use:**
  1. Enter your private notes in **Internal Notes**.
  2. Click **Save Private Notes**.
- **Privacy Guarantee:** Backend APIs strictly strip `internalNotes` from every customer-facing endpoint (`/enquiries`, `/users/me/dashboard`). Customers can **never** view your internal notes.

### 18. Managing Site Visit Requests (`/admin/site-visits`)

- **What it does:** Manages customer viewing requests, prevents double-booked overlapping visits, and keeps times in `Asia/Kolkata (IST)`.
- **Where to find it:** Click **Site Visits** in the sidebar (**`/admin/site-visits`**).
- **Steps to use:**
  1. Filter by status pills (`All Appointments`, `REQUESTED`, `CONFIRMED`, `RESCHEDULE REQUESTED`, `COMPLETED`, `CANCELLED`).
  2. Click **Confirm Slot** (for pending requests) or **Manage Appointment**.
  3. Set **Appointment Status**, pick **Confirmed / Proposed Date & Time (IST)**, optionally add a **Note for Customer** (e.g., meeting point), and click **Save & Notify Customer**.
- **Conflict Prevention Warning:** When setting a visit to `CONFIRMED`, the backend checks for any other `CONFIRMED` visit within **±30 minutes**. If a clash exists, it rejects the confirmation (`409 Conflict`) and displays an alert so you never double-book.
- **Customer visibility:** The customer receives a notification (`SITE_VISIT_CONFIRMED`, `SITE_VISIT_RESCHEDULED`, or `SITE_VISIT_CANCELLED`) and sees the confirmed IST date/time and your note in `/dashboard/site-visits`.

### 19. Managing Customers (`/admin/customers`)

- **What it does:** Provides a read-only directory of registered customers and their activity history without exposing authentication secrets.
- **Where to find it:** Click **Customers** in the sidebar (**`/admin/customers`**).
- **Steps to use:**
  1. Search by **name, phone, or email** or filter by **Account Status** (`ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`, `DELETED`).
  2. Click **View Profile** on any customer row to inspect their contact verification status, **Enquiries**, **Site Visits**, and **Saved Properties**.
- **Security Note:** Passwords, password hashes, OTPs, and refresh tokens are never returned to the admin interface, and destructive customer account changes are intentionally restricted.

### 20. Reading and Responding to Messages (`/admin/messages`)

- **What it does:** Opens the unified real-time Socket.IO messaging inbox across all customer conversations.
- **Where to find it:** Click **Messaging Inbox** in the sidebar (**`/admin/messages`**).
- **Steps to use:**
  1. Use **Search customer or listing...** at the top of the conversation list to find a thread.
  2. Unread counts appear as gold badges next to each conversation.
  3. Click a conversation to view history and mark incoming customer messages as read automatically.
  4. Type your reply and press **Send** (messages appear instantly with read receipts and trigger a `NEW_MESSAGE` notification for the customer).

### 21. Managing Website Content & Testimonials (`/admin/content`)

- **What it does:** Lets you edit public website copy and genuine client testimonials without developer help.
- **Where to find it:** Click **Website Content** in the sidebar (**`/admin/content`**).
- **Steps to use:**
  1. Edit **Homepage Hero Section** (**Main Headline**, **Location Eyebrow Badge**, **Hero Description**) and click **Save Hero Content**.
  2. Edit **About Top One Properties**, **Footer Information**, and **SEO Metadata** sections and save each.
  3. Use each section's **Published** checkbox to control whether that section is returned publicly on `/api/v1/content/public`.
  4. Under **Client Testimonials**, click **Add Testimonial**, enter **Client Name**, **Locality / Area**, **Rating (1–5)**, and **Client Feedback**, tick **Publish immediately on public website** if verified, and click **Save Testimonial**. You can toggle **Publish / Unpublish** or delete any testimonial anytime.
- **Customer visibility:** Only `Published` sections and `Published` testimonials appear on `/`, `/about`, and `/contact`. If zero testimonials are published, the homepage falls back to clearly labeled sample placeholders.

### 22. Editing Business Settings (`/admin/settings`)

- **What it does:** Updates public business identity, phone/WhatsApp contact numbers, office address, social URLs, and contact channel preferences (`site_contact`).
- **Where to find it:** Click **Business Settings** in the sidebar (**`/admin/settings`**).
- **Steps to use:**
  1. Update **Business Display Name**, **Business Tagline**, **Principal Consultant Name**, **Designation**, **Contact Phone**, **WhatsApp Number**, **Public Business Email**, **Primary Market**, **Office Address**, and **Business Description**.
  2. Add optional **Facebook**, **Instagram**, or **YouTube** URLs and toggle **Enable WhatsApp click-to-chat** / **Enable direct phone call buttons**.
  3. Click **Save Business Settings**.
- **Security Protection:** The backend rejects any attempt to store secret/security keys (passwords, JWT secrets, API keys) inside CMS settings (`400 Bad Request`).

### 23. Viewing Audit Logs (`/admin/audit-logs`)

- **What it does:** Provides a tamper-resistant, read-only history of important property, enquiry, visit, content, customer, and login/security actions.
- **Where to find it:** Click **Audit Logs** in the sidebar (**`/admin/audit-logs`**).
- **Steps to use:**
  1. Filter by **Search actor, entity, ID...**, **Action** dropdown (for example, `PROPERTY_CREATED`, `PROPERTY_PUBLISHED`, `ENQUIRY_STATUS_CHANGED`, `SITE_VISIT_CONFIRMED`), and **From date** / **To date**.
  2. Review the action badge, entity type/ID, actor name/role, IP address, IST timestamp, and sanitized change payload.
- **Immutability Warning:** Audit logs cannot be edited or deleted from the dashboard or API, and sensitive fields (passwords, OTPs, tokens) are automatically redacted.

---

## C. Daily Business Workflow

A practical daily routine for operating Top One Properties:

1. **Log in:** Open `/login`, enter `deepak@toponeproperties.in` and your password, verify the 6-digit OTP, and land on `/admin`.
2. **Review new enquiries:** Click **Enquiries** (`/admin/enquiries`), filter by **Submitted**, and inspect customer messages and property links.
3. **Respond to customers:** Click **Manage & Reply**, write a clear **Customer-Facing Response**, move status to **Under Review** or **Contacted**, click **Update Status & Notify Customer**, and jot any pricing notes in **Private Internal Notes**.
4. **Review site visit requests:** Click **Site Visits** (`/admin/site-visits`) and filter by **REQUESTED** or **RESCHEDULE_REQUESTED**.
5. **Confirm or reschedule visits:** Click **Confirm Slot**, select the exact IST date/time (ensuring no ±30 min conflict), add gate/landmark instructions, and click **Save & Notify Customer**.
6. **Add a new property:** Click **Properties** -> **Add Property** (`/admin/properties/new`), enter property title, category, sale/rent/lease, Indian area unit (`Sq. Yd. / Gaj`, `Marla`, `Kanal`, `Acre`, `Sq. Ft.`), price/location privacy toggles, custom specs, and click **Create Property Listing**.
7. **Upload and arrange photos:** On the Edit screen, click **Upload Images**, select clean JPEG/PNG/WEBP photos, click **Primary** on the best exterior shot, order rooms with the arrows, and add descriptive alt text.
8. **Preview and publish:** Change **Publication Status** to **Published (Live)**, click **Save Changes**, and click **Preview Live Page** to verify how visitors see the listing.
9. **Respond to messages:** Check **Messaging Inbox** (`/admin/messages`) for any unread customer badges and reply live.
10. **Review dashboard statistics:** Return to **Overview** (`/admin`) to check total published listings, awaiting enquiries, upcoming visits, and **Recent Business Activity**.
11. **Log out securely:** When finished on a shared or office computer, click **Sign Out** in the sidebar.

---

## D. Admin Troubleshooting

| Issue | Local Development Cause & Fix | Production Cause & Fix |
| :--- | :--- | :--- |
| **Cannot log in** | Check that both API (`http://localhost:4000/api/v1/health`) and PostgreSQL are running. Ensure you are entering `deepak@toponeproperties.in` or `+919812039136`. | Check internet connectivity and server health; wait 15 minutes if rate-limited after repeated failed logins or OTP requests. |
| **Incorrect password** | Passwords are case-sensitive. Use `/forgot-password` with `deepak@toponeproperties.in` and read the `RESET_PASSWORD` OTP in `apps/api/.dev-otp-sink.log`. | Use `/forgot-password` to verify an OTP via your configured email/SMS provider and set a new strong password. |
| **OTP not received** | In local dev, OTPs are **not** emailed/SMSed — open `apps/api/.dev-otp-sink.log` to read the newest code. Wait 60s before clicking **Resend OTP**. | Check spam/junk folder, verify your SMS signal, wait 60s for resend cooldown, and verify the production Email/SMS provider credentials in `.env`. |
| **OTP expired / max attempts** | OTPs expire after **10 minutes** or **5 wrong attempts**. Click **Back to Credentials** or **Resend Code** to generate a fresh OTP (max 5 OTPs per 15 minutes per channel). | Same: request a fresh login OTP challenge; if blocked with `429 Too Many Requests`, wait 15 minutes for the security window to reset. |
| **Session expired** | Idle or revoked sessions clear automatically. Sign in again at `/login`. | Re-authenticate at `/login` (access tokens expire in 15 min and auto-rotate up to 30 days unless revoked). |
| **Property not appearing publicly** | Check `/admin/properties`: ensure **Publication Status** is **`PUBLISHED`** (not `DRAFT` or `ARCHIVED`), and click **Publish**. If using price filters publicly, check that **Display price publicly** is enabled. | Same: verify `Publication Status` is `PUBLISHED` and hard-refresh `/properties`. |
| **Image upload failing** | Only **JPEG, PNG, or WEBP** images up to **5 MB** with valid image headers (not renamed PDFs/HEICs) are accepted. Ensure the API server has write access to its local `uploads/` folder. | Convert iPhone `.heic` photos to `.jpg` or `.webp` and compress below 5 MB before uploading. |
| **Customer not receiving a response** | Ensure you wrote in **Customer-Facing Response** and clicked **Update Status & Notify Customer** (writing in **Private Internal Notes** is hidden from customers!). Check API WebSocket/notification logs. | Confirm you saved **Customer-Facing Response** rather than **Private Internal Notes**, or send a direct message in `/admin/messages`. |
| **Site visit not appearing / conflict error** | Check status filter pills on `/admin/site-visits`. If confirming returns a conflict error, another `CONFIRMED` visit already exists within ±30 minutes — pick a slot at least 31 minutes apart. | Same: check existing `CONFIRMED` appointments in IST and choose an open slot. |
| **Admin page shows 403 Access Restricted** | You are signed in as a `CUSTOMER` account instead of `deepak@toponeproperties.in`. Click **Sign Out** and sign in with the `OWNER_ADMIN` email. | Sign out of any customer test account and log in strictly with `deepak@toponeproperties.in`. |
| **Website or API unavailable** | Ensure both `pnpm dev:api` (or `pnpm --filter @top-one/api start:prod`) and `pnpm dev:web` are running and PostgreSQL 14+ is active on `127.0.0.1:5432`. | Check reverse proxy/hosting process logs and `/api/v1/health` status endpoint. |

---

## Related Guides

- [Quick Start Guide](./QUICK_START_GUIDE.md)
- [Customer User Manual](./CUSTOMER_USER_MANUAL.md)
- [API Documentation](../API_DOCUMENTATION.md)
- [Security Checklist](../SECURITY_CHECKLIST.md)


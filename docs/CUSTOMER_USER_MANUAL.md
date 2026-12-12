# Top One Properties — Customer & User Manual

**Welcome to Top One Properties — *Better Homes. Brighter Lives.***  
**Real Estate Consultant:** Deepak Budhiraja  
**Office Address:** Manav Chowk, Ambala City, Haryana, India  
**Direct Phone / WhatsApp:** +91 9812039136  

> **Visual Note:** Browser screenshots are not included in this manual because automated screenshot capture was unavailable on this environment. All steps reference exact page URLs, headings, and button labels from the live website.

---

## Table of Contents

- [A. Getting Started](#a-getting-started)
- [B. Creating a Customer Account](#b-creating-a-customer-account)
- [C. Logging In & Password Recovery](#c-logging-in--password-recovery)
- [D. Exploring Properties](#d-exploring-properties)
- [E. Interacting With Top One Properties](#e-interacting-with-top-one-properties)
- [F. Customer Dashboard Walkthrough (`/dashboard`)](#f-customer-dashboard-walkthrough-dashboard)
- [G. Account, Privacy & Deletion](#g-account-privacy--deletion)
- [H. Customer Troubleshooting & FAQs](#h-customer-troubleshooting--faqs)
- [Related Guides](#related-guides)

---

## A. Getting Started

### 1. Opening the Website
- **Local Development URL:** `http://localhost:3000/`
- **Production Website URL:** `https://<your-production-domain>/`

### 2. Browsing Without an Account
You do **not** need an account to browse Top One Properties. Anyone can open:
- **Home (`/`)** — Featured properties, recently added listings, property categories, company overview, and office contact details.
- **Properties (`/properties`)** — Full searchable catalog with filters and sorting.
- **Property Details (`/properties/[slug]`)** — Full specifications, photo gallery, amenities, and direct WhatsApp/call contact buttons.
- **About Us (`/about`)** and **Contact (`/contact`)** — Company background and office details.

An account is only required when you want to **save favourite properties**, **submit enquiries**, **schedule a site visit**, **chat live with Deepak Budhiraja**, or **view your personal dashboard**.

### 3. Understanding Property Cards & Privacy Labels
Each property card displays:
- **Badges:** Transaction type (`For Sale`, `For Rent`, `For Lease`), optional `Featured` label, and current availability (`Available`, `Reserved`, `Under Offer`, `Sold`, `Rented`, `Leased`).
- **Location:** Shows exact locality/city when enabled, or an approximate neighbourhood area label (for example, `"Sector 7 Residential Belt, Ambala City"`) when a seller asks to keep the exact street address private until enquiry.
- **Price:** Displays formatted Indian Rupees (`₹`) when public, or **`Price on Request`** when undisclosed by the seller.
- **Measured Area:** Shown in the listing's native Indian measurement unit (for example, `Sq. Yd. (Gaj)`, `Marla`, `Kanal`, `Acre`, `Hectare`, or `Sq. Ft.`).

---

## B. Creating a Customer Account

1. Open **`/register`** (or click **Register** in the top navigation bar).
2. Enter your details:
   - **Full Name** (minimum 2 characters)
   - **Email Address**
   - **Indian Mobile Number** (10-digit Indian mobile starting with 6–9, with or without `+91`)
   - **Password** (8+ characters including uppercase, lowercase, number, and special symbol)
   - **Confirm Password**
3. Under **Verify Account Via**, choose **Email OTP** or **SMS OTP**.
4. Click **Register & Send OTP**.
5. On the verification screen, enter the **6-digit verification code** sent to your selected channel and click **Verify & Activate Account**.
   - *Resending OTP:* If you need another code, wait for the **60-second cooldown** timer and click **Resend Verification Code**.
   - *Local Testing Note:* When testing on a local development machine (`OTP_DELIVERY_MODE=local`), OTPs are written to `apps/api/.dev-otp-sink.log` instead of sending real SMS/emails.
6. After OTP verification succeeds, you are signed in immediately and returned to the page you were viewing (or the homepage).
7. **If registration fails:**
   - Check that your email/phone is not already registered (use **Sign In** or **Forgot password?** if you already have an account).
   - Ensure your mobile number is a valid 10-digit Indian mobile number and your password includes uppercase, lowercase, number, and special character.

> **Account Scope:** Public registration always creates a **`CUSTOMER`** account. Customers cannot register as administrators or access `/admin` tools.

---

## C. Logging In & Password Recovery

### 1. Two-Step Sign In (`/login`)
Every login uses **Password + 6-Digit OTP** verification for your security:
1. Open **`/login`** (or click **Sign In** in the top bar).
2. Enter your **Email or Mobile Number** and **Password**.
3. Pick **Email OTP** or **SMS OTP** under **OTP Delivery Channel**.
4. Click **Continue to OTP Verification**.
5. Enter the **6-digit OTP** shown on the **Two-Step Verification** step and click **Verify & Sign In**.

> **Security Note:** Your account is never logged in before Step 2 OTP succeeds, and sessions are stored strictly in secure `HttpOnly` cookies (never in `localStorage`).

### 2. Forgot & Reset Password (`/forgot-password`)
1. Open **`/forgot-password`** (or click **Forgot password?** on `/login`).
2. Enter your **Email or Mobile Number**, choose **Email OTP** or **SMS OTP**, and click **Send Reset Code**.
   - *Privacy Note:* For security, the form displays a generic confirmation message without confirming whether an email or phone exists.
3. On the next step, enter the **6-Digit Reset OTP**, your **New Password**, and **Confirm New Password**, then submit.
4. Once reset, all previous active sessions are signed out automatically and you are returned to `/login` to sign in.

### 3. Logging Out & Session Expiry
- Click **Sign Out** in the top navigation user dropdown menu (or inside `/dashboard` sidebar / `/dashboard/security`).
- Sessions renew automatically while active (up to 30 days) and end immediately if revoked or after password reset.

---

## D. Exploring Properties

1. Open **`/properties`** (click **Properties** in the top menu, or search directly from the homepage hero search bar).
2. Filter or sort listings using the left sidebar (or tap **Filters** on mobile):
   - **Keyword or Location:** Search by title, sector, locality, city, or property code (e.g., `Sector 7`, `Showroom`, `TOP-AMB-`).
   - **Category:** `Residential Properties`, `Commercial Properties`, `Residential Plots`, `Commercial Plots`, `Agricultural Land`, or `Other`.
   - **Transaction Type:** `All (Sale, Rent & Lease)`, `For Sale`, `For Rent`, `For Lease`.
   - **Availability:** `All Statuses`, `Available`, `Reserved`, `Under Offer`, `Sold`, `Rented`.
   - **Price Range (INR):** Enter `Min ₹` and/or `Max ₹` (*Note: listings with `Price on Request` are excluded from price-range filtering to protect seller confidentiality*).
   - **Area & Unit:** Pick any unit and enter `Min area` / `Max area`. The backend converts measurements cleanly behind the scenes so you can compare across units!
   - **Sort Properties:** `Newest First`, `Price: Low to High`, `Price: High to Low`, or `Largest Area`.
3. Use pagination buttons (**Previous**, page numbers, **Next**) at the bottom to browse pages, or click **Reset All Filters** to start fresh.
4. Click any listing card (or **View**) to open **`/properties/[slug]`**:
   - Browse the **Property Image Gallery** using thumbnail clicks or gallery arrows.
   - Review **Property Attributes** (Measured Area, Availability, and category-specific attributes such as Bedrooms, Bathrooms, Furnishing, Frontage, Road Width, etc.) and **Highlights**.

### Understanding Indian Area Units Supported
- **Square Feet (`Sq. Ft.`)** — `1 Sq. Ft.`
- **Square Yards / Gaj (`Sq. Yd. (Gaj)`)** — `9 Sq. Ft.`
- **Marla** — `272.25 Sq. Ft.`
- **Kanal** — `5,445 Sq. Ft.` (`20 Marla`)
- **Acre** — `43,560 Sq. Ft.` (`8 Kanal`)
- **Hectare** — `107,639.10 Sq. Ft.`

---

## E. Interacting With Top One Properties

### 1. Saving & Removing Favourite Properties
- **Save:** Click the **Heart** icon on any property card (or click **Save Property** on `/properties/[slug]`).
  - If you are not signed in, a prompt opens allowing you to **Sign In** or **Create Customer Account** and brings you right back.
  - When saved, the heart turns gold / the button reads **Saved Property**.
- **Remove:** Click the filled gold **Heart** icon again, click **Saved Property** on the detail page, or click **Remove** inside `/dashboard/saved-properties`.

### 2. Submitting an Enquiry
1. On any published property page (`/properties/[slug]`), click **Enquire About Property** (or visit `/contact` for a general enquiry).
2. Sign in if prompted.
3. Confirm the **Subject**, pick your **Preferred Contact Method** (`PHONE`, `WHATSAPP`, or `EMAIL`), write your **Message** (minimum 10 characters), and submit.
4. You receive an enquiry reference code (e.g., `ENQ-XXXXXX`), and you can click **Open Live Chat** immediately or track it in `/dashboard/enquiries`.

### 3. Requesting a Site Visit
1. On `/properties/[slug]`, click **Schedule a Site Visit** (sign in if prompted).
2. Choose a **future date and time** (`Asia/Kolkata IST`), pick a **Preferred Time Slot** (`10:00 AM - 11:30 AM`, `11:30 AM - 01:00 PM`, `02:30 PM - 04:00 PM`, or `04:00 PM - 05:30 PM`), and add optional notes.
3. Submit to receive a visit reference code (`VIS-XXXXXX`). Your request starts as **`REQUESTED`** until Deepak Budhiraja confirms the slot.

### 4. Direct Messaging, WhatsApp & Phone Calls
- **Message Consultant Live:** Click **Message Consultant Live** on a property page, click the chat icon in the top navbar, or open **`/dashboard/messages`** for private real-time Socket.IO messaging with read receipts (`✓✓`) and typing indicators.
- **WhatsApp:** Click **WhatsApp** on any property page, `/contact`, or the footer to open a pre-filled WhatsApp chat with Deepak Budhiraja (`+91 9812039136`).
- **Phone Call:** Click **Call 9812039136** on any property page or navbar to dial directly on mobile/desktop.

### 5. Notifications & Status Meanings
Click the **Bell** icon in the top navbar anytime to see unread updates (live badge count) and click an item to open its dashboard section.

**Enquiry Status Progression:**
1. **`Submitted`** — Your enquiry was received.
2. **`Under Review`** — Deepak Budhiraja is reviewing your requirements.
3. **`Contacted`** — Our consultant has replied or contacted you.
4. **`Site Visit Scheduled`** — A property walkthrough is arranged.
5. **`In Discussion`** — Terms or pricing discussions are underway.
6. **`Closed`** / **`Cancelled`** — Completed or cancelled by you.

**Site Visit Statuses:**
- **`Requested`** -> awaiting confirmation (`SiteVisitStatus.REQUESTED`).
- **`Confirmed`** -> time slot locked in IST (`CONFIRMED`).
- **`Reschedule Requested`** -> new time proposed (`RESCHEDULE_REQUESTED`).
- **`Completed`** / **`Cancelled`** -> finished or cancelled.

---

## F. Customer Dashboard Walkthrough (`/dashboard`)

After signing in, open your dashboard from the top-right user menu -> **Customer Dashboard** (or visit **`/dashboard`**). Unauthenticated visitors are automatically redirected to `/login?next=/dashboard`.

1. **Overview (`/dashboard`):**
   - Displays your personalized greeting, live counts for **Active Enquiries**, **Upcoming Site Visits**, **Unread Messages**, and **Unread Notifications**, plus **Recent Enquiry Activity**, **Upcoming Site Visits**, and your **Recently Viewed Properties**.
2. **My Enquiries (`/dashboard/enquiries`):**
   - Filter enquiries by status pills, click **View Details** to inspect status progression and your submitted details, read any **Consultant Update / Consultant Response**, click **Message** to open a direct chat thread for that enquiry, or click **Cancel** on open enquiries.
3. **Site Visits (`/dashboard/site-visits`):**
   - View every requested and confirmed property visit with times shown in **Asia/Kolkata (IST)** and any consultant instructions. Click **Request Reschedule** to propose a new future IST date/time, or **Cancel Visit** on open visits.
4. **Messages (`/dashboard/messages`):**
   - Use the unified real-time chat inbox to view conversation history, search threads, start a new chat via **Start General Chat**, and send messages with read receipts.
5. **Saved Properties (`/dashboard/saved-properties`):**
   - View all shortlisted properties using full property cards, check when each was saved (`IST`), or click **Remove** (including safely removing listings that the owner has later archived or unpublished).
6. **Recently Viewed (`/dashboard/recently-viewed`):**
   - Automatically remembers up to your **20 most recently viewed** published properties while signed in (avoiding duplicate entries if refreshed within 60 seconds). Click **Remove** on individual items or **Clear History** to wipe your viewing history.
7. **Notifications (`/dashboard/notifications`):**
   - View all alerts in real time, filter by **Unread Only**, click **Mark Read** or **Mark All Read**, and click **Open** to jump straight to the matching enquiry, visit, message, or security screen.
8. **My Profile (`/dashboard/profile`):**
   - View your verified Email and Indian Mobile badges, edit your **Full Name** and **Interface Theme Preference** (`Match System`, `Light`, `Dark`), click **Save Profile Changes**, or initiate an **OTP-verified** Email or Indian Mobile number change.
9. **Account & Security (`/dashboard/security`):**
   - Change your password, view all **Active Sessions**, revoke individual devices, click **Sign Out Other Sessions**, click **Logout All Devices**, or submit an **Account Deletion** request.

---

## G. Account, Privacy & Deletion

### 1. Updating Verified Email or Phone Number
1. Go to **`/dashboard/profile`** -> **Update Verified Email or Phone**.
2. Choose **Email Address** or **Indian Mobile**, enter the new email/number, and enter your **Current Password** to confirm ownership.
3. Click **Send Verification OTP**.
4. Enter the **6-digit verification code** sent to your **new** email/phone and click **Verify & Save Contact**.

### 2. Changing Password & Revoking Sessions
1. Open **`/dashboard/security`**.
2. Under **Change Password**, enter **Current Password**, **New Password**, and **Confirm New Password**, then click **Update Password**. Your current browser stays signed in while all other sessions are signed out.
3. Under **Active Sessions**, revoke any unrecognized device (`Revoke`), sign out all other sessions (`Sign Out Other Sessions`), or sign out everywhere (`Logout All Devices`).

### 3. Requesting Account Deletion (Soft Deletion & Data Retention)
> **Warning — Destructive Action:** Closing your account immediately blocks future sign-in and revokes all active sessions.

1. Open **`/dashboard/security`** -> **Account Closure & Deletion** -> click **Request Account Deletion**.
2. In the confirmation dialog, enter your **Current Password**, type **`DELETE`** exactly in the confirmation box, optionally add a reason, and click **Permanently Close Account**.
3. **What happens behind the scenes:**
   - Your account is safely **soft-deleted** (`status = DELETED`, `deletedAt` recorded) and all sessions are immediately revoked.
   - Any open future site visits (`REQUESTED`, `CONFIRMED`, `RESCHEDULE_REQUESTED`) are automatically cancelled.
   - Completed enquiry histories, visit logs, conversation records, and security audit logs are **retained** as required for legitimate business, legal, and audit compliance rather than erased.
4. *Feature Availability Note:* Self-service downloadable data export (JSON/CSV) is not currently available in the customer dashboard UI.

---

## H. Customer Troubleshooting & FAQs

- **OTP not received:** Wait **60 seconds** for the resend button, check email spam/SMS signal, or—if testing locally (`OTP_DELIVERY_MODE=local`)—have the developer/admin read the latest code in `apps/api/.dev-otp-sink.log`.
- **Cannot register:** Make sure your email and 10-digit Indian phone number (starting 6–9) aren't already registered, and your password is 8+ characters containing uppercase, lowercase, a digit, and a symbol.
- **Cannot log in:** Ensure you finished Step 2 (entering the 6-digit OTP). You cannot access protected pages after Step 1 alone. If locked out after 5 wrong OTPs or too many requests (`429`), wait 15 minutes and request a fresh login code.
- **Forgot password:** Use **`/forgot-password`** with your registered email or mobile number and verify the 6-digit reset OTP.
- **Property shows "Unavailable" in Saved / History:** The owner unpublished or archived that property. You can click **Remove** to clean up your shortlist.
- **Cannot save a property:** Make sure you are signed in (not just on `/login`), and note that draft/archived properties cannot be saved.
- **Enquiry not appearing:** Verify you clicked submit and saw the confirmation `ENQ-XXXXXX` code, and check filter pills (`All Enquiries`) on `/dashboard/enquiries`. (Submitting the exact same subject + message for the same property twice within 2 minutes is blocked as an accidental duplicate.)
- **Site visit status still shows "Requested":** Visits are not auto-confirmed. Deepak Budhiraja reviews scheduling availability first and confirms or proposes an alternate IST slot.
- **Message not sending:** Refresh the page if your internet connection dropped (Socket.IO reconnects automatically), keep messages concise within character limits, and avoid sending bursts faster than rate limits allow.
- **Notification not appearing:** Click the **Bell** icon to refresh or open `/dashboard/notifications`; duplicate identical notifications within 10 seconds are deduplicated automatically.
- **Contact details cannot be changed:** Email and phone updates require your **Current Password** plus OTP verification of the new destination, and cannot reuse an email/phone already owned by another account.

---

## Related Guides

- [Quick Start Guide](./QUICK_START_GUIDE.md)
- [Owner / Admin Operations Manual](./OWNER_ADMIN_MANUAL.md)


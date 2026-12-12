# Database Schema — Top One Properties

**Engine:** PostgreSQL 14+  
**ORM:** Prisma ORM (`apps/api/prisma/schema.prisma`)  
**Safety Policy:** All schema changes use versioned Prisma migrations. Existing databases and records are never reset or deleted without explicit owner approval. Backups are taken via `pnpm db:backup` (`scripts/backup-db.sh`).

---

## 1. Enums

- `UserRole`: `CUSTOMER`, `OWNER_ADMIN`
- `AccountStatus`: `ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`, `DELETED`
- `ThemePreference`: `LIGHT`, `DARK`, `SYSTEM`
- `OtpChannel`: `EMAIL`, `SMS`
- `OtpPurpose`: `REGISTER`, `LOGIN`, `RESET_PASSWORD`, `VERIFY_CONTACT`
- `ListingType`: `SALE`, `RENT`, `LEASE`
- `PublicationStatus`: `DRAFT`, `PUBLISHED`, `ARCHIVED`
- `AvailabilityStatus`: `AVAILABLE`, `RESERVED`, `UNDER_OFFER`, `SOLD`, `RENTED`, `LEASED`
- `AreaUnit`: `SQ_FT`, `SQ_YD`, `MARLA`, `KANAL`, `ACRE`, `HECTARE`
- `DynamicFieldType`: `TEXT`, `NUMBER`, `DECIMAL`, `BOOLEAN`, `SELECT`, `DROPDOWN`, `MULTI_SELECT`, `DATE`
- `MediaType`: `IMAGE`, `VIDEO`
- `EnquiryType`: `PROPERTY_ENQUIRY`, `SITE_VISIT`, `GENERAL`
- `PreferredContactMethod`: `PHONE`, `WHATSAPP`, `EMAIL`
- `EnquiryStatus`: `SUBMITTED`, `UNDER_REVIEW`, `CONTACTED`, `SITE_VISIT_SCHEDULED`, `NEGOTIATION`, `CLOSED`, `CANCELLED`
- `SiteVisitStatus`: `REQUESTED`, `CONFIRMED`, `RESCHEDULE_REQUESTED`, `COMPLETED`, `CANCELLED`
- `ConversationStatus`: `OPEN`, `CLOSED`
- `MessageType`: `TEXT`, `SYSTEM`
- `NotificationType`: `ENQUIRY_RECEIVED`, `ENQUIRY_STATUS_CHANGED`, `NEW_MESSAGE`, `SITE_VISIT_REQUESTED`, `SITE_VISIT_CONFIRMED`, `SITE_VISIT_RESCHEDULED`, `SITE_VISIT_CANCELLED`, `SECURITY_ALERT`, `SYSTEM`

---

## 2. Tables & Relationships

### Users & Authentication
- **`User`**: Core account table (`email` and `phone` unique nullable, `passwordHash`, verification timestamps, `themePreference`, `deletedAt` soft-delete, optional `deletionReason`).
  - *Constraint:* A PostgreSQL partial unique index (`User_single_owner_admin_idx`) enforces that at most one row can hold `role = 'OWNER_ADMIN'`.
- **`Session`**: Persistent device sessions (`userId` FK -> `User`, `refreshTokenHash` unique, `deviceName`, `userAgent`, `ipAddress`, `expiresAt`, `lastActiveAt`, `revokedAt`, `revokedReason`).
- **`SessionToken`**: Rotating refresh-token ledger (`sessionId` FK -> `Session` onDelete Cascade, `tokenHash` unique, `expiresAt`, `usedAt`, `createdAt`) enabling reuse detection across every rotation in a session.
- **`OtpVerification`**: Hashed short-lived OTP codes (`codeHash`, `challengeHash` unique, `identifier`, `channel`, `purpose`, `attempts`, `maxAttempts`, `expiresAt`, `consumedAt`).
- **`LoginHistory`**: Audit trail of successful and failed logins (`userId` FK -> `User` onDelete SetNull, `identifier`, `ipAddress`, `userAgent`, `success`, `failureReason`).

### Properties, Categories, Media & Dynamic Fields
- **`PropertyCategory`**: Configurable listing categories (`name`, `slug`, `sortOrder`, `isActive`).
- **`Property`**: Core listing entity (`propertyCode`, `slug`, `title`, `description`, `categoryId` FK -> `PropertyCategory`, `listingType`, `price`, `currency`, `priceNegotiable`, `showPrice`, `city`, `state`, `country`, `locality`, `approximateAreaLabel`, `addressLine`, `latitude`, `longitude`, `showExactLocation`, `areaValue` & `areaUnit` preserving original input, indexed `areaSqFt` for comparable SQL filtering, `features`, `availabilityStatus`, `publicationStatus`, `isFeatured`, `seoTitle`, `seoDescription`, `contactPhone`, `contactEmail`, `viewCount`, `createdById` FK -> `User`, `publishedAt`, `archivedAt`, `deletedAt`).
- **`PropertyMedia`**: Ordered images and videos (`propertyId` FK -> `Property`, `type`, `storageKey`, `url`, `altText`, `mimeType`, `sizeBytes`, `sortOrder`, `isPrimary`).
- **`PropertyFieldDefinition`**: Owner-defined custom fields (`name`, `key`, `label`, `description`, `fieldType`, `options` JSON, `unit`, `isRequired`, `isFilterable`, `showOnPublic`, `sortOrder`, `isActive`, optional `categoryId` + `PropertyFieldCategory` multi-category mapping).
  - *Constraint:* A PostgreSQL partial unique index (`PropertyFieldDefinition_active_key_idx`) prevents duplicate active keys while allowing historical deactivated definitions to remain intact.
- **`PropertyFieldCategory`**: Join table `(fieldDefinitionId, categoryId)` supporting common (0 rows) and category-specific dynamic fields.
- **`PropertyFieldValue`**: Per-property custom field values (`propertyId` FK -> `Property` onDelete Cascade, `fieldDefinitionId` FK -> `PropertyFieldDefinition` onDelete Restrict). Typed value columns (`valueText`, `valueNumber`, `valueDecimal`, `valueBoolean`, `valueDate`, `valueJson`) enable filtering and sorting while preserving all historical data when a field definition is deactivated (`isActive = false`).

### Customer Interactions, Enquiries, Site Visits, Messaging & Notifications
- **`SavedProperty`**: Composite PK `(userId, propertyId)` + index `(userId, createdAt)` for customer favourites.
- **`RecentlyViewedProperty`**: Composite PK `(userId, propertyId)` with `viewedAt`.
- **`Enquiry`**: Property enquiries and general consultation messages (`enquiryCode`, `customerId` FK -> `User`, `propertyId` optional FK -> `Property`, `type`, `status`, `subject`, `message`, `preferredContactMethod`, `contactPhone`, `contactEmail`, `ownerResponse` visible to customer, `internalNotes` visible only to owner).
- **`SiteVisitRequest`**: Scheduled property visit workflow (`visitCode`, `customerId` FK -> `User`, `propertyId` FK -> `Property`, `enquiryId` optional FK -> `Enquiry`, `preferredDate`, `preferredTimeSlot`, `customerMessage`, `status`, `ownerResponse`, `scheduledAt`).
- **`Conversation`** & **`Message`**: 1-to-1 or property/enquiry-linked real-time chat threads (`propertyId` optional FK -> `Property`, `unreadByCustomer`, `unreadByAdmin`, `status`, `messageType`, `attachments`, `readAt`).
- **`Notification`**: In-app alerts (`relatedEntityId`, `isRead`, `readAt`, `emailSentAt`).

### Content Management & Audit
- **`CmsContent`**: Structured JSON content blocks (`site_contact`, `home_hero`, `about_company`, `footer_info`, `seo_metadata`) with `isPublished` flag controlling public visibility.
- **`Testimonial`**: Genuine customer testimonials (`customerName`, `location`, `quote`, `rating`, `isPublished`, `sortOrder`).
- **`AuditLog`**: Tracks admin activity, account changes, and property modification history (`actorId`, `action`, `entityType`, `entityId`, `beforeData`, `afterData`, `ipAddress`, `userAgent`).


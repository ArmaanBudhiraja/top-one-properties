export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  OWNER_ADMIN = 'OWNER_ADMIN',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  SUSPENDED = 'SUSPENDED',
  DELETED = 'DELETED',
}

export enum ThemePreference {
  LIGHT = 'LIGHT',
  DARK = 'DARK',
  SYSTEM = 'SYSTEM',
}

export enum ListingType {
  SALE = 'SALE',
  RENT = 'RENT',
  LEASE = 'LEASE',
}

/**
 * Publication status is strictly separate from availability status.
 * Example: a property can be PUBLISHED + SOLD, or DRAFT + AVAILABLE.
 */
export enum PublicationStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export enum AvailabilityStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  UNDER_OFFER = 'UNDER_OFFER',
  SOLD = 'SOLD',
  RENTED = 'RENTED',
  LEASED = 'LEASED',
}

export enum AreaUnit {
  SQ_FT = 'SQ_FT',
  SQ_YD = 'SQ_YD',
  MARLA = 'MARLA',
  KANAL = 'KANAL',
  ACRE = 'ACRE',
  HECTARE = 'HECTARE',
}

export enum DynamicFieldType {
  TEXT = 'TEXT',
  NUMBER = 'NUMBER',
  DECIMAL = 'DECIMAL',
  BOOLEAN = 'BOOLEAN',
  SELECT = 'SELECT',
  DROPDOWN = 'DROPDOWN',
  MULTI_SELECT = 'MULTI_SELECT',
  DATE = 'DATE',
}

export enum MediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
}

export enum EnquiryType {
  PROPERTY_ENQUIRY = 'PROPERTY_ENQUIRY',
  SITE_VISIT = 'SITE_VISIT',
  GENERAL = 'GENERAL',
}

export enum PreferredContactMethod {
  PHONE = 'PHONE',
  WHATSAPP = 'WHATSAPP',
  EMAIL = 'EMAIL',
}

/**
 * Consistent enquiry status system shared across database,
 * customer dashboard, and owner admin dashboard.
 */
export enum EnquiryStatus {
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  CONTACTED = 'CONTACTED',
  SITE_VISIT_SCHEDULED = 'SITE_VISIT_SCHEDULED',
  NEGOTIATION = 'NEGOTIATION',
  CLOSED = 'CLOSED',
  CANCELLED = 'CANCELLED',
}

export const ENQUIRY_STATUS_DETAILS: Record<
  EnquiryStatus,
  { label: string; customerMessage: string; stepOrder: number }
> = {
  [EnquiryStatus.SUBMITTED]: {
    label: 'Submitted',
    customerMessage: 'Your enquiry has been received by Top One Properties.',
    stepOrder: 1,
  },
  [EnquiryStatus.UNDER_REVIEW]: {
    label: 'Under Review',
    customerMessage: 'Our consultant is reviewing your property requirements.',
    stepOrder: 2,
  },
  [EnquiryStatus.CONTACTED]: {
    label: 'Contacted',
    customerMessage: 'Our consultant has reached out with property details.',
    stepOrder: 3,
  },
  [EnquiryStatus.SITE_VISIT_SCHEDULED]: {
    label: 'Site Visit Scheduled',
    customerMessage: 'A property viewing has been arranged with you.',
    stepOrder: 4,
  },
  [EnquiryStatus.NEGOTIATION]: {
    label: 'In Discussion',
    customerMessage: 'Commercial terms and next steps are under discussion.',
    stepOrder: 5,
  },
  [EnquiryStatus.CLOSED]: {
    label: 'Closed',
    customerMessage: 'This enquiry has been completed and closed.',
    stepOrder: 6,
  },
  [EnquiryStatus.CANCELLED]: {
    label: 'Cancelled',
    customerMessage: 'This enquiry was cancelled.',
    stepOrder: 7,
  },
};

export enum SiteVisitStatus {
  REQUESTED = 'REQUESTED',
  CONFIRMED = 'CONFIRMED',
  RESCHEDULE_REQUESTED = 'RESCHEDULE_REQUESTED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum ConversationStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

export enum MessageType {
  TEXT = 'TEXT',
  SYSTEM = 'SYSTEM',
}

export enum OtpChannel {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
}

export enum OtpPurpose {
  REGISTER = 'REGISTER',
  LOGIN = 'LOGIN',
  RESET_PASSWORD = 'RESET_PASSWORD',
  VERIFY_CONTACT = 'VERIFY_CONTACT',
}

export enum NotificationType {
  ENQUIRY_RECEIVED = 'ENQUIRY_RECEIVED',
  ENQUIRY_STATUS_CHANGED = 'ENQUIRY_STATUS_CHANGED',
  NEW_MESSAGE = 'NEW_MESSAGE',
  SITE_VISIT_REQUESTED = 'SITE_VISIT_REQUESTED',
  SITE_VISIT_CONFIRMED = 'SITE_VISIT_CONFIRMED',
  SITE_VISIT_RESCHEDULED = 'SITE_VISIT_RESCHEDULED',
  SITE_VISIT_CANCELLED = 'SITE_VISIT_CANCELLED',
  SECURITY_ALERT = 'SECURITY_ALERT',
  SYSTEM = 'SYSTEM',
}


export interface SampleTestimonial {
  id: string;
  name: string;
  location: string;
  propertyType: string;
  quote: string;
}

/**
 * SAMPLE PLACEHOLDER TESTIMONIALS
 * Clearly labeled as illustrative sample quotes until genuine client reviews
 * are published via the Phase 7 CMS module.
 * All property listings now load from the live PostgreSQL backend.
 */
export const SAMPLE_TESTIMONIALS: SampleTestimonial[] = [
  {
    id: 'sample-t1',
    name: 'Sample Client — Family Home Buyer',
    location: 'Sector 7, Ambala City',
    propertyType: 'Independent Kothi Purchase',
    quote:
      'Every title check, sector clearance, and registry milestone was explained upfront. We felt guided by a true advisor rather than pushed into a hurried decision.',
  },
  {
    id: 'sample-t2',
    name: 'Sample Client — Commercial Investor',
    location: 'Manav Chowk, Ambala City',
    propertyType: 'Commercial Showroom Lease',
    quote:
      'Deepak Ji’s local knowledge of Manav Chowk and Sector markets helped us secure the right frontage and transparent lease terms without surprises.',
  },
  {
    id: 'sample-t3',
    name: 'Sample Client — Land Buyer',
    location: 'Ambala–Chandigarh Belt',
    propertyType: 'Residential Plot Acquisition',
    quote:
      'From initial site comparison to final documentation, the communication was honest, calm, and thoroughly professional.',
  },
];

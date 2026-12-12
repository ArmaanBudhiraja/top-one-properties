import 'dotenv/config';
import * as argon2 from 'argon2';
import {
  AccountStatus,
  AreaUnit,
  AvailabilityStatus,
  DynamicFieldType,
  ListingType,
  MediaType,
  PrismaClient,
  PublicationStatus,
  UserRole,
} from '@prisma/client';
import { toSquareFeet } from '@top-one/shared';

const prisma = new PrismaClient();

async function seedOwnerAdmin(): Promise<void> {
  const existingOwner = await prisma.user.findFirst({
    where: { role: UserRole.OWNER_ADMIN },
  });

  if (existingOwner) {
    console.log('Owner admin already exists. Skipping owner creation.');
    return;
  }

  const name = process.env.OWNER_SEED_NAME?.trim() || 'Deepak Budhiraja';
  const email = process.env.OWNER_SEED_EMAIL?.trim().toLowerCase();
  const phone = process.env.OWNER_SEED_PHONE?.trim();
  const rawPassword = process.env.OWNER_SEED_PASSWORD;

  if (!email || !rawPassword) {
    throw new Error(
      'OWNER_SEED_EMAIL and OWNER_SEED_PASSWORD must be set in apps/api/.env before seeding.',
    );
  }

  const passwordHash = await argon2.hash(rawPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  const now = new Date();
  await prisma.user.create({
    data: {
      role: UserRole.OWNER_ADMIN,
      status: AccountStatus.ACTIVE,
      name,
      email,
      phone: phone || null,
      passwordHash,
      emailVerifiedAt: now,
      phoneVerifiedAt: phone ? now : null,
    },
  });

  console.log('Seeded single OWNER_ADMIN account safely.');
}

async function seedDefaultCategories(): Promise<void> {
  const categories = [
    {
      name: 'Residential Properties',
      slug: 'residential-properties',
      description: 'Independent houses, kothis, builder floors, and apartments.',
      sortOrder: 1,
    },
    {
      name: 'Commercial Properties',
      slug: 'commercial-properties',
      description: 'Showrooms, shops, SCOs, offices, and commercial buildings.',
      sortOrder: 2,
    },
    {
      name: 'Residential Plots',
      slug: 'residential-plots',
      description: 'Approved residential plots across Ambala and surrounding sectors.',
      sortOrder: 3,
    },
    {
      name: 'Commercial Plots',
      slug: 'commercial-plots',
      description: 'Prime commercial land and corner plots for business development.',
      sortOrder: 4,
    },
    {
      name: 'Agricultural Land',
      slug: 'agricultural-land',
      description: 'Fertile farmland and highway-adjacent acreage around Ambala.',
      sortOrder: 5,
    },
    {
      name: 'Other',
      slug: 'other',
      description: 'Warehousing, institutional land, and bespoke multi-use assets.',
      sortOrder: 6,
    },
  ];

  for (const cat of categories) {
    await prisma.propertyCategory.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  console.log(`Ensured ${categories.length} default property categories.`);
}

async function seedInitialDynamicFields(): Promise<void> {
  const existingCount = await prisma.propertyFieldDefinition.count();
  if (existingCount > 0) {
    console.log('Dynamic field definitions already present. Skipping.');
    return;
  }

  const categories = await prisma.propertyCategory.findMany();
  const bySlug = new Map(categories.map((c) => [c.slug, c.id]));

  const definitions = [
    {
      name: 'Bedrooms',
      key: 'bedrooms',
      label: 'Bedrooms',
      description: 'Number of bedrooms in residential property',
      fieldType: DynamicFieldType.NUMBER,
      categorySlugs: ['residential-properties'],
      sortOrder: 1,
    },
    {
      name: 'Bathrooms',
      key: 'bathrooms',
      label: 'Bathrooms',
      description: 'Number of bathrooms',
      fieldType: DynamicFieldType.NUMBER,
      categorySlugs: ['residential-properties'],
      sortOrder: 2,
    },
    {
      name: 'Furnishing Status',
      key: 'furnishing_status',
      label: 'Furnishing Status',
      description: 'Current furnishing condition',
      fieldType: DynamicFieldType.SELECT,
      options: ['Unfurnished', 'Semi-Furnished', 'Fully Furnished'],
      categorySlugs: ['residential-properties'],
      sortOrder: 3,
    },
    {
      name: 'Frontage (ft)',
      key: 'frontage_ft',
      label: 'Frontage',
      unit: 'ft',
      description: 'Commercial road frontage width in feet',
      fieldType: DynamicFieldType.NUMBER,
      categorySlugs: ['commercial-properties', 'commercial-plots'],
      sortOrder: 4,
    },
    {
      name: 'Corner Plot',
      key: 'corner_plot',
      label: 'Corner Plot',
      description: 'Whether the plot is two-side open corner',
      fieldType: DynamicFieldType.BOOLEAN,
      categorySlugs: ['residential-plots', 'commercial-plots'],
      sortOrder: 5,
    },
    {
      name: 'Facing',
      key: 'facing',
      label: 'Facing',
      description: 'Primary compass orientation',
      fieldType: DynamicFieldType.SELECT,
      options: ['North', 'East', 'North-East', 'South', 'West', 'North-West'],
      categorySlugs: ['residential-properties', 'residential-plots', 'commercial-plots'],
      sortOrder: 6,
    },
  ];

  for (const def of definitions) {
    const created = await prisma.propertyFieldDefinition.create({
      data: {
        name: def.name,
        key: def.key,
        label: def.label,
        description: def.description,
        fieldType: def.fieldType,
        options: def.options ?? undefined,
        unit: def.unit ?? null,
        isFilterable: true,
        showOnPublic: true,
        sortOrder: def.sortOrder,
        isActive: true,
      },
    });

    for (const slug of def.categorySlugs) {
      const catId = bySlug.get(slug);
      if (catId) {
        await prisma.propertyFieldCategory.create({
          data: {
            fieldDefinitionId: created.id,
            categoryId: catId,
          },
        });
      }
    }
  }

  console.log(`Seeded ${definitions.length} initial dynamic field definitions.`);
}

async function seedInitialProperties(): Promise<void> {
  const existingCount = await prisma.property.count();
  if (existingCount > 0) {
    console.log('Properties already present. Skipping initial listings seed.');
    return;
  }

  const owner = await prisma.user.findFirst({
    where: { role: UserRole.OWNER_ADMIN },
  });
  const categories = await prisma.propertyCategory.findMany();
  const fields = await prisma.propertyFieldDefinition.findMany({
    where: { isActive: true },
  });

  const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const fieldByKey = new Map(fields.map((f) => [f.key, f.id]));
  const now = new Date();

  const listings = [
    {
      propertyCode: 'TOP-AMB-101',
      slug: 'corner-kothi-sector-7-ambala-city',
      title: 'Architectural Corner Kothi in Sector 7',
      description:
        'An expansive north-east facing independent residence crafted with Italian travertine elevation, double-height drawing room, modular kitchen, and private landscaped setback in one of Ambala City’s most sought-after residential pockets.',
      categorySlug: 'residential-properties',
      listingType: ListingType.SALE,
      price: 24500000,
      priceNegotiable: true,
      showPrice: true,
      city: 'Ambala City',
      locality: 'Sector 7',
      approximateAreaLabel: 'Sector 7 Residential Enclave, Ambala City',
      addressLine: 'Plot 14, Lane 2, Sector 7 HUDA, Ambala City, Haryana',
      latitude: 30.3782,
      longitude: 76.7767,
      showExactLocation: true,
      areaValue: 300,
      areaUnit: AreaUnit.SQ_YD,
      features: [
        '4 En-suite Bedrooms',
        'Servant Quarter',
        '3-Car Covered Parking',
        'Solar Water Heating',
        '12m Wide Sector Road',
        'Freehold Registry Ready',
      ],
      availabilityStatus: AvailabilityStatus.AVAILABLE,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: true,
      images: ['/images/prop-residence-1.jpg', '/images/prop-residence-2.jpg'],
      dynamicValues: [
        { key: 'bedrooms', valueNumber: 4 },
        { key: 'bathrooms', valueNumber: 4 },
        { key: 'furnishing_status', valueText: 'Semi-Furnished' },
        { key: 'facing', valueText: 'North-East' },
      ],
    },
    {
      propertyCode: 'TOP-AMB-102',
      slug: 'luxury-builder-floor-model-town-ambala',
      title: 'Sunlit 3 BHK Builder Floor near Model Town Park',
      description:
        'Newly constructed first-floor residence featuring floor-to-ceiling fenestration, natural oak wardrobes, dedicated stilt parking, and quiet park-facing balconies within walking distance of Manav Chowk.',
      categorySlug: 'residential-properties',
      listingType: ListingType.SALE,
      price: 9200000,
      priceNegotiable: false,
      showPrice: true,
      city: 'Ambala City',
      locality: 'Model Town',
      approximateAreaLabel: 'Model Town Central Belt, Ambala City',
      addressLine: 'House 88, Model Town, Ambala City, Haryana',
      latitude: 30.3812,
      longitude: 76.7834,
      showExactLocation: true,
      areaValue: 1850,
      areaUnit: AreaUnit.SQ_FT,
      features: [
        'Stilt Car Parking',
        'Lift Access',
        'Modular Kitchen',
        'Wide Front Balcony',
        'Video Door Security',
      ],
      availabilityStatus: AvailabilityStatus.AVAILABLE,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: true,
      images: ['/images/prop-residence-2.jpg', '/images/prop-residence-1.jpg'],
      dynamicValues: [
        { key: 'bedrooms', valueNumber: 3 },
        { key: 'bathrooms', valueNumber: 3 },
        { key: 'furnishing_status', valueText: 'Semi-Furnished' },
      ],
    },
    {
      propertyCode: 'TOP-AMB-103',
      slug: 'high-street-showroom-manav-chowk-ambala',
      title: 'Prime Ground + First Showroom near Manav Chowk',
      description:
        'High-visibility commercial frontage ideal for flagship retail, private banking, medical diagnostics, or corporate office setup. Positioned along a high-footfall arterial corridor with dedicated front visitor parking.',
      categorySlug: 'commercial-properties',
      listingType: ListingType.LEASE,
      price: 135000,
      priceNegotiable: true,
      showPrice: true,
      city: 'Ambala City',
      locality: 'Manav Chowk',
      approximateAreaLabel: 'Manav Chowk Commercial Corridor, Ambala City',
      addressLine: 'SCO 22, Manav Chowk Main Road, Ambala City, Haryana',
      latitude: 30.3868,
      longitude: 76.7812,
      showExactLocation: true,
      areaValue: 2400,
      areaUnit: AreaUnit.SQ_FT,
      features: [
        '40 ft Glass Frontage',
        '3-Phase Commercial Load',
        'Dedicated Washrooms',
        'Customer Parking Bay',
      ],
      availabilityStatus: AvailabilityStatus.AVAILABLE,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: true,
      images: ['/images/prop-commercial.jpg', '/images/hero-villa.jpg'],
      dynamicValues: [{ key: 'frontage_ft', valueNumber: 40 }],
    },
    {
      propertyCode: 'TOP-AMB-104',
      slug: 'freehold-residential-plot-sector-9-ambala',
      title: 'Clear-Title Residential Plot in Sector 9',
      description:
        'Level rectangular residential plot situated in a peaceful, fully developed sector lane with underground utilities, neighborhood parks, and quick access to NH-44.',
      categorySlug: 'residential-plots',
      listingType: ListingType.SALE,
      price: 14800000,
      priceNegotiable: true,
      showPrice: true,
      city: 'Ambala City',
      locality: 'Sector 9',
      approximateAreaLabel: 'Sector 9 Residential Belt, Ambala City',
      addressLine: 'Plot 412, Sector 9, Ambala City, Haryana',
      showExactLocation: false,
      areaValue: 10,
      areaUnit: AreaUnit.MARLA,
      features: [
        'HUDA Approved Sector',
        'Park Facing Avenue',
        'Immediate Construction Permitted',
        'Single Owner Clear Title',
      ],
      availabilityStatus: AvailabilityStatus.AVAILABLE,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: true,
      images: ['/images/prop-plot.jpg'],
      dynamicValues: [
        { key: 'corner_plot', valueBoolean: false },
        { key: 'facing', valueText: 'East' },
      ],
    },
    {
      propertyCode: 'TOP-AMB-105',
      slug: 'commercial-sco-plot-ambala-chandigarh-highway',
      title: 'Highway-Facing Commercial Plot on Ambala–Chandigarh Road',
      description:
        'Strategic commercial parcel positioned along the high-growth Ambala–Chandigarh corridor, suitable for an automobile showroom, corporate plaza, or hospitality venture.',
      categorySlug: 'commercial-plots',
      listingType: ListingType.SALE,
      price: 42000000,
      priceNegotiable: true,
      showPrice: false,
      city: 'Ambala',
      locality: 'Ambala–Chandigarh Highway',
      approximateAreaLabel: 'NH-152 Corridor, Ambala',
      addressLine: 'Khasra 114, NH-152 Belt, Ambala',
      showExactLocation: false,
      areaValue: 1.5,
      areaUnit: AreaUnit.KANAL,
      features: ['Direct Highway Frontage', 'CLU Eligible Zone', 'High Traffic Visibility'],
      availabilityStatus: AvailabilityStatus.RESERVED,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: false,
      images: ['/images/prop-commercial.jpg', '/images/prop-plot.jpg'],
      dynamicValues: [
        { key: 'frontage_ft', valueNumber: 65 },
        { key: 'corner_plot', valueBoolean: true },
      ],
    },
    {
      propertyCode: 'TOP-AMB-106',
      slug: 'fertile-agricultural-estate-saha-road-ambala',
      title: 'Irrigated Agricultural Land near Saha Link Road',
      description:
        'Consolidated single-parcel agricultural holding with two functional borewells, paved village-link approach road, and strong long-term appreciation potential near Ambala’s expanding logistics belt.',
      categorySlug: 'agricultural-land',
      listingType: ListingType.SALE,
      price: 36000000,
      priceNegotiable: true,
      showPrice: true,
      city: 'Ambala',
      locality: 'Saha Road Belt',
      approximateAreaLabel: 'Saha Agricultural Zone, Ambala District',
      addressLine: 'Village Saha Link Belt, Ambala',
      showExactLocation: false,
      areaValue: 4,
      areaUnit: AreaUnit.ACRE,
      features: [
        'Consolidated Single Holding',
        '2 Electric Tubewells',
        'Blacktop Road Approach',
        'Clear Jamabandi Record',
      ],
      availabilityStatus: AvailabilityStatus.AVAILABLE,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: false,
      images: ['/images/prop-agricultural.jpg'],
      dynamicValues: [],
    },
    {
      propertyCode: 'TOP-AMB-107',
      slug: 'furnished-executive-residence-baldev-nagar-ambala',
      title: 'Executive Semi-Furnished Residence for Rent',
      description:
        'Well-maintained independent ground-floor residence ideal for corporate executives and families seeking peaceful living near Baldev Nagar and GT Road connectivity.',
      categorySlug: 'residential-properties',
      listingType: ListingType.RENT,
      price: 32000,
      priceNegotiable: false,
      showPrice: true,
      city: 'Ambala City',
      locality: 'Baldev Nagar',
      approximateAreaLabel: 'Baldev Nagar, Ambala City',
      addressLine: 'Street 4, Baldev Nagar, Ambala City, Haryana',
      showExactLocation: true,
      areaValue: 220,
      areaUnit: AreaUnit.SQ_YD,
      features: ['3 Bedrooms + Modular Kitchen', 'Split AC Fittings', 'Covered Car Porch'],
      availabilityStatus: AvailabilityStatus.AVAILABLE,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: false,
      images: ['/images/prop-residence-2.jpg', '/images/prop-residence-1.jpg'],
      dynamicValues: [
        { key: 'bedrooms', valueNumber: 3 },
        { key: 'furnishing_status', valueText: 'Semi-Furnished' },
      ],
    },
    {
      propertyCode: 'TOP-AMB-108',
      slug: 'logistics-warehouse-land-nh44-ambala',
      title: 'Logistics & Warehousing Land Parcel near NH-44',
      description:
        'Clean rectangular multi-purpose industrial/warehousing parcel positioned within rapid reach of the Ambala Cantonment and NH-44 freight corridor.',
      categorySlug: 'other',
      listingType: ListingType.SALE,
      price: 54000000,
      priceNegotiable: true,
      showPrice: true,
      city: 'Ambala',
      locality: 'NH-44 Corridor',
      approximateAreaLabel: 'NH-44 Logistics Belt, Ambala',
      addressLine: 'NH-44 Freight Access, Ambala',
      showExactLocation: false,
      areaValue: 1.2,
      areaUnit: AreaUnit.HECTARE,
      features: ['Heavy Vehicle Access', 'Boundary Demarcated', 'Completed Transaction Showcase'],
      availabilityStatus: AvailabilityStatus.SOLD,
      publicationStatus: PublicationStatus.PUBLISHED,
      isFeatured: false,
      images: ['/images/hero-villa.jpg', '/images/prop-agricultural.jpg'],
      dynamicValues: [],
    },
  ];

  for (const item of listings) {
    const categoryId = catBySlug.get(item.categorySlug);
    if (!categoryId) continue;

    const areaSqFt = toSquareFeet(item.areaValue, item.areaUnit as unknown as Parameters<typeof toSquareFeet>[1]);

    const prop = await prisma.property.create({
      data: {
        propertyCode: item.propertyCode,
        slug: item.slug,
        title: item.title,
        description: item.description,
        categoryId,
        listingType: item.listingType,
        price: item.price,
        currency: 'INR',
        priceNegotiable: item.priceNegotiable,
        showPrice: item.showPrice,
        city: item.city,
        state: 'Haryana',
        country: 'India',
        locality: item.locality,
        approximateAreaLabel: item.approximateAreaLabel,
        addressLine: item.addressLine,
        latitude: item.latitude ?? null,
        longitude: item.longitude ?? null,
        showExactLocation: item.showExactLocation,
        areaValue: item.areaValue,
        areaUnit: item.areaUnit,
        areaSqFt,
        features: item.features,
        availabilityStatus: item.availabilityStatus,
        publicationStatus: item.publicationStatus,
        isFeatured: item.isFeatured,
        createdById: owner?.id ?? null,
        publishedAt: item.publicationStatus === PublicationStatus.PUBLISHED ? now : null,
      },
    });

    for (let i = 0; i < item.images.length; i += 1) {
      await prisma.propertyMedia.create({
        data: {
          propertyId: prop.id,
          type: MediaType.IMAGE,
          storageKey: `seed/${item.slug}-${i + 1}`,
          url: item.images[i],
          altText: `${item.title} — photo ${i + 1}`,
          mimeType: 'image/jpeg',
          sizeBytes: 0,
          sortOrder: i,
          isPrimary: i === 0,
        },
      });
    }

    for (const dv of item.dynamicValues) {
      const defId = fieldByKey.get(dv.key);
      if (!defId) continue;
      await prisma.propertyFieldValue.create({
        data: {
          propertyId: prop.id,
          fieldDefinitionId: defId,
          valueText: dv.valueText ?? null,
          valueNumber: dv.valueNumber ?? null,
          valueBoolean: dv.valueBoolean ?? null,
        },
      });
    }
  }

  console.log(`Seeded ${listings.length} initial Ambala property listings.`);
}

async function seedDefaultCmsContent(): Promise<void> {
  const sections = [
    {
      sectionKey: 'site_contact',
      title: 'Contact Details',
      content: {
        businessName: 'Top One Properties',
        tagline: 'Better Homes. Brighter Lives.',
        consultantName: 'Deepak Budhiraja',
        designation: 'Real Estate Consultant',
        phone: '9812039136',
        officeAddress: 'Manav Chowk, Ambala City, Haryana, India',
        marketFocus: 'Ambala and surrounding areas',
      },
    },
    {
      sectionKey: 'home_hero',
      title: 'Hero Section',
      content: {
        headline: 'Better Homes. Brighter Lives.',
        subheadline:
          'Trusted residential, commercial, and land advisory in Ambala City and surrounding regions.',
      },
    },
    {
      sectionKey: 'about_company',
      title: 'About Top One Properties',
      content: {
        summary:
          'Led by Deepak Budhiraja at Manav Chowk, Ambala City, Top One Properties delivers transparent, high-trust property consulting for buyers, investors, and families.',
      },
    },
  ];

  for (const section of sections) {
    await prisma.cmsContent.upsert({
      where: { sectionKey: section.sectionKey },
      update: {},
      create: section,
    });
  }

  console.log(`Ensured ${sections.length} default CMS sections.`);
}

async function main(): Promise<void> {
  await seedOwnerAdmin();
  await seedDefaultCategories();
  await seedDefaultCmsContent();
  await seedInitialDynamicFields();
  await seedInitialProperties();
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


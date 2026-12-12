import type { Metadata } from 'next';
import { Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { BUSINESS_INFO } from '@top-one/shared';
import { ContactForm } from '@/components/contact/ContactForm';
import { Button } from '@/components/ui/button';
import { fetchPublicCmsContent } from '@/lib/api/admin';
import { buildPhoneHref, buildWhatsAppUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: `Reach ${BUSINESS_INFO.name} (${BUSINESS_INFO.ownerName}) at ${BUSINESS_INFO.officeAddress} or call ${BUSINESS_INFO.phone}.`,
};

export default async function ContactPage() {
  const cms = await fetchPublicCmsContent().catch(() => null);
  const contact = cms?.sections?.site_contact?.content;
  const displayOwner = String(contact?.consultantName || BUSINESS_INFO.ownerName);
  const displayDesignation = String(
    contact?.designation || BUSINESS_INFO.designation,
  );
  const displayAddress = String(
    contact?.officeAddress || BUSINESS_INFO.officeAddress,
  );
  const displayPhone = String(contact?.phone || BUSINESS_INFO.phone);
  const displayMarket = String(
    contact?.marketFocus || BUSINESS_INFO.primaryMarket,
  );

  const whatsappUrl = buildWhatsAppUrl(
    `Hello ${displayOwner}, I would like to schedule a consultation with Top One Properties.`,
  );

  return (
    <div>
      <section className="bg-brand-black py-16 text-brand-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-champagne">
            Get in Touch
          </p>
          <h1 className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">
            Speak Directly With Our Consultant
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-300 sm:text-base">
            Visit our office at {displayAddress}, call directly, or send an
            authenticated enquiry online.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.15fr]">
          <div className="space-y-6">
            <div className="rounded-lg border border-neutral-200 bg-[#FAF9F6] p-6">
              <h2 className="font-serif text-2xl font-semibold text-brand-black">
                {displayOwner}
              </h2>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold">
                {displayDesignation}
              </p>

              <dl className="mt-6 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-gold" />
                  <div>
                    <dt className="font-semibold text-brand-black">
                      Office Address
                    </dt>
                    <dd className="text-neutral-600">{displayAddress}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-brand-gold" />
                  <div>
                    <dt className="font-semibold text-brand-black">
                      Phone Consultation
                    </dt>
                    <dd>
                      <a
                        href={`tel:${displayPhone.replace(/\s+/g, '')}`}
                        className="tabular-nums text-neutral-700 hover:text-brand-gold hover:underline"
                      >
                        +91 {displayPhone}
                      </a>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-brand-gold" />
                  <div>
                    <dt className="font-semibold text-brand-black">
                      Primary Market
                    </dt>
                    <dd className="text-neutral-600">{displayMarket}</dd>
                  </div>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="gold" asChild>
                  <a href={buildPhoneHref()}>
                    <Phone className="h-4 w-4" />
                    Call Now
                  </a>
                </Button>
                <Button variant="outline" asChild>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-700" />
                    WhatsApp
                  </a>
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="font-serif text-2xl font-semibold text-brand-black">
              Send an Enquiry
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              Share your property requirement and preferred locality.
            </p>
            <div className="mt-6">
              <ContactForm />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}


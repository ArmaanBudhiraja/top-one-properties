'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { BUSINESS_INFO } from '@top-one/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/state-views';
import { Textarea } from '@/components/ui/textarea';
import {
  listAdminCmsSections,
  updateAdminCmsSection,
} from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';

export default function AdminSettingsPage() {
  const [businessName, setBusinessName] = useState<string>(BUSINESS_INFO.name);
  const [tagline, setTagline] = useState<string>(BUSINESS_INFO.tagline);
  const [consultantName, setConsultantName] = useState<string>(
    BUSINESS_INFO.ownerName,
  );
  const [designation, setDesignation] = useState<string>(
    BUSINESS_INFO.designation,
  );
  const [phone, setPhone] = useState<string>(BUSINESS_INFO.phone);
  const [whatsappNumber, setWhatsappNumber] = useState<string>(
    BUSINESS_INFO.phone,
  );
  const [email, setEmail] = useState('contact@toponeproperties.in');
  const [officeAddress, setOfficeAddress] = useState<string>(
    BUSINESS_INFO.officeAddress,
  );
  const [marketFocus, setMarketFocus] = useState<string>(
    BUSINESS_INFO.primaryMarket,
  );
  const [businessDescription, setBusinessDescription] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [preferWhatsApp, setPreferWhatsApp] = useState(true);
  const [preferPhoneCalls, setPreferPhoneCalls] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sections = await listAdminCmsSections();
      const contact = sections.find((s) => s.sectionKey === 'site_contact');
      if (contact?.content) {
        const c = contact.content;
        if (c.businessName) setBusinessName(String(c.businessName));
        if (c.tagline) setTagline(String(c.tagline));
        if (c.consultantName) setConsultantName(String(c.consultantName));
        if (c.designation) setDesignation(String(c.designation));
        if (c.phone) setPhone(String(c.phone));
        if (c.whatsappNumber) setWhatsappNumber(String(c.whatsappNumber));
        if (c.email) setEmail(String(c.email));
        if (c.officeAddress) setOfficeAddress(String(c.officeAddress));
        if (c.marketFocus) setMarketFocus(String(c.marketFocus));
        if (c.businessDescription)
          setBusinessDescription(String(c.businessDescription));
        if (c.facebookUrl) setFacebookUrl(String(c.facebookUrl));
        if (c.instagramUrl) setInstagramUrl(String(c.instagramUrl));
        if (c.youtubeUrl) setYoutubeUrl(String(c.youtubeUrl));
        if (typeof c.preferWhatsApp === 'boolean')
          setPreferWhatsApp(c.preferWhatsApp);
        if (typeof c.preferPhoneCalls === 'boolean')
          setPreferPhoneCalls(c.preferPhoneCalls);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load business settings.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await updateAdminCmsSection('site_contact', {
        title: 'Business & Contact Settings',
        isPublished: true,
        content: {
          businessName: businessName.trim(),
          tagline: tagline.trim(),
          consultantName: consultantName.trim(),
          designation: designation.trim(),
          phone: phone.trim(),
          whatsappNumber: whatsappNumber.trim(),
          email: email.trim(),
          officeAddress: officeAddress.trim(),
          marketFocus: marketFocus.trim(),
          businessDescription: businessDescription.trim(),
          facebookUrl: facebookUrl.trim(),
          instagramUrl: instagramUrl.trim(),
          youtubeUrl: youtubeUrl.trim(),
          preferWhatsApp,
          preferPhoneCalls,
        },
      });
      setSavedMsg('Business settings updated successfully.');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to save business settings.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-white" />
        <div className="h-80 animate-pulse rounded-lg border border-neutral-200 bg-white" />
      </div>
    );
  }

  if (error && !businessName) {
    return (
      <ErrorState
        title="Settings Unavailable"
        description={error}
        onRetry={loadSettings}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Public Business Configuration
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Business Settings
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Update public contact details, office address, social links, and
          preferred enquiry channels. Security credentials remain managed
          server-side.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {savedMsg ? (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        ) : null}
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        ) : null}

        <Card>
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Brand & Contact Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="set-biz-name" label="Business Display Name" required>
                <Input
                  id="set-biz-name"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="set-tagline" label="Business Tagline" required>
                <Input
                  id="set-tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="set-consultant" label="Principal Consultant Name">
                <Input
                  id="set-consultant"
                  value={consultantName}
                  onChange={(e) => setConsultantName(e.target.value)}
                />
              </FormField>
              <FormField id="set-designation" label="Designation">
                <Input
                  id="set-designation"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                />
              </FormField>
              <FormField id="set-phone" label="Contact Phone" required>
                <Input
                  id="set-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="set-whatsapp" label="WhatsApp Number">
                <Input
                  id="set-whatsapp"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                />
              </FormField>
              <FormField id="set-email" label="Public Business Email">
                <Input
                  id="set-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </FormField>
              <FormField id="set-market" label="Primary Market">
                <Input
                  id="set-market"
                  value={marketFocus}
                  onChange={(e) => setMarketFocus(e.target.value)}
                />
              </FormField>
            </div>

            <FormField id="set-address" label="Office Address" required>
              <Input
                id="set-address"
                value={officeAddress}
                onChange={(e) => setOfficeAddress(e.target.value)}
                required
              />
            </FormField>

            <FormField id="set-desc" label="Business Description">
              <Textarea
                id="set-desc"
                rows={3}
                value={businessDescription}
                onChange={(e) => setBusinessDescription(e.target.value)}
              />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Social Links & Contact Preferences
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="set-fb" label="Facebook URL">
                <Input
                  id="set-fb"
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://facebook.com/..."
                />
              </FormField>
              <FormField id="set-ig" label="Instagram URL">
                <Input
                  id="set-ig"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/..."
                />
              </FormField>
              <FormField id="set-yt" label="YouTube URL">
                <Input
                  id="set-yt"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://youtube.com/..."
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-6 pt-1 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={preferWhatsApp}
                  onChange={(e) => setPreferWhatsApp(e.target.checked)}
                  className="h-4 w-4 accent-brand-gold"
                />
                Enable WhatsApp click-to-chat across listings
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={preferPhoneCalls}
                  onChange={(e) => setPreferPhoneCalls(e.target.checked)}
                  className="h-4 w-4 accent-brand-gold"
                />
                Enable direct phone call buttons
              </label>
            </div>

            <div className="flex items-center gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs text-neutral-600">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand-gold" />
              <span>
                Authentication secrets, OTP providers, and server keys are
                protected environment configurations and cannot be modified here.
              </span>
            </div>

            <Button type="submit" variant="gold" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Business Settings
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}


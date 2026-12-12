'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Globe, Loader2, Plus, Star, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/state-views';
import { Textarea } from '@/components/ui/textarea';
import {
  CmsSectionRecord,
  createAdminTestimonial,
  deleteAdminTestimonial,
  listAdminCmsSections,
  listAdminTestimonials,
  TestimonialRecord,
  updateAdminCmsSection,
  updateAdminTestimonial,
} from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';

export default function AdminContentPage() {
  const [sections, setSections] = useState<CmsSectionRecord[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Editable CMS section states
  const [heroHeadline, setHeroHeadline] = useState('');
  const [heroSubheadline, setHeroSubheadline] = useState('');
  const [heroBadge, setHeroBadge] = useState('');
  const [heroPublished, setHeroPublished] = useState(true);

  const [aboutHeading, setAboutHeading] = useState('');
  const [aboutSummary, setAboutSummary] = useState('');
  const [aboutPublished, setAboutPublished] = useState(true);

  const [footerSummary, setFooterSummary] = useState('');
  const [footerCopyright, setFooterCopyright] = useState('');
  const [footerPublished, setFooterPublished] = useState(true);

  const [seoTitle, setSeoTitle] = useState('');
  const [seoDesc, setSeoDesc] = useState('');
  const [seoPublished, setSeoPublished] = useState(true);

  const [savingKey, setSavingKey] = useState<string | null>(null);

  // New Testimonial modal
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [tName, setTName] = useState('');
  const [tLocation, setTLocation] = useState('');
  const [tQuote, setTQuote] = useState('');
  const [tRating, setTRating] = useState('5');
  const [tPublished, setTPublished] = useState(true);
  const [creatingTestimonial, setCreatingTestimonial] = useState(false);

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cmsList, tList] = await Promise.all([
        listAdminCmsSections(),
        listAdminTestimonials(),
      ]);
      setSections(cmsList);
      setTestimonials(tList);

      const byKey = new Map(cmsList.map((s) => [s.sectionKey, s]));

      const hero = byKey.get('home_hero');
      setHeroHeadline(String(hero?.content?.headline || ''));
      setHeroSubheadline(String(hero?.content?.subheadline || ''));
      setHeroBadge(String(hero?.content?.badgeText || ''));
      setHeroPublished(hero?.isPublished ?? true);

      const about = byKey.get('about_company');
      setAboutHeading(String(about?.content?.heading || ''));
      setAboutSummary(String(about?.content?.summary || ''));
      setAboutPublished(about?.isPublished ?? true);

      const footer = byKey.get('footer_info');
      setFooterSummary(String(footer?.content?.summary || ''));
      setFooterCopyright(String(footer?.content?.copyrightNote || ''));
      setFooterPublished(footer?.isPublished ?? true);

      const seo = byKey.get('seo_metadata');
      setSeoTitle(String(seo?.content?.defaultTitle || ''));
      setSeoDesc(String(seo?.content?.defaultDescription || ''));
      setSeoPublished(seo?.isPublished ?? true);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load website content.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  async function saveSection(
    sectionKey: string,
    title: string,
    content: Record<string, unknown>,
    isPublished: boolean,
  ) {
    setSavingKey(sectionKey);
    setToast(null);
    try {
      await updateAdminCmsSection(sectionKey, {
        title,
        content,
        isPublished,
      });
      setToast(`${title} saved and published settings updated.`);
      await loadContent();
    } catch (err) {
      setToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update content section.',
      );
    } finally {
      setSavingKey(null);
    }
  }

  async function handleCreateTestimonial(e: React.FormEvent) {
    e.preventDefault();
    setCreatingTestimonial(true);
    setToast(null);
    try {
      const created = await createAdminTestimonial({
        customerName: tName.trim(),
        location: tLocation.trim() || undefined,
        quote: tQuote.trim(),
        rating: Number(tRating) || 5,
        isPublished: tPublished,
      });
      setTestimonials((prev) => [created, ...prev]);
      setTName('');
      setTLocation('');
      setTQuote('');
      setTRating('5');
      setTestModalOpen(false);
      setToast('Testimonial added.');
    } catch (err) {
      setToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to add testimonial.',
      );
    } finally {
      setCreatingTestimonial(false);
    }
  }

  async function handleToggleTestimonialPublish(item: TestimonialRecord) {
    try {
      const updated = await updateAdminTestimonial(item.id, {
        isPublished: !item.isPublished,
      });
      setTestimonials((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t)),
      );
    } catch (err) {
      setToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update testimonial.',
      );
    }
  }

  async function handleDeleteTestimonial(id: string) {
    try {
      await deleteAdminTestimonial(id);
      setTestimonials((prev) => prev.filter((t) => t.id !== id));
      setToast('Testimonial removed.');
    } catch (err) {
      setToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to delete testimonial.',
      );
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-white" />
        <div className="h-64 animate-pulse rounded-lg border border-neutral-200 bg-white" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Content Unavailable"
        description={error}
        onRetry={loadContent}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Website CMS ({sections.length} sections)
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            Website Content Management
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Edit homepage messaging, about section, footer copy, SEO metadata,
            and genuine customer testimonials. Only published items appear live.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/properties">Manage Featured Properties</Link>
          </Button>
          <Button variant="gold" size="sm" asChild>
            <Link href="/admin/settings">Business Contact Settings</Link>
          </Button>
        </div>
      </div>

      {toast ? (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      ) : null}

      {/* Hero Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
          <CardTitle className="flex items-center gap-2 font-serif text-2xl">
            <Globe className="h-5 w-5 text-brand-gold" />
            Homepage Hero Section
          </CardTitle>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={heroPublished}
              onChange={(e) => setHeroPublished(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            Published
          </label>
        </CardHeader>
        <CardContent className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="cms-hero-headline" label="Main Headline">
              <Input
                id="cms-hero-headline"
                value={heroHeadline}
                onChange={(e) => setHeroHeadline(e.target.value)}
              />
            </FormField>
            <FormField id="cms-hero-badge" label="Location Eyebrow Badge">
              <Input
                id="cms-hero-badge"
                value={heroBadge}
                onChange={(e) => setHeroBadge(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="cms-hero-sub" label="Hero Description">
            <Textarea
              id="cms-hero-sub"
              rows={2}
              value={heroSubheadline}
              onChange={(e) => setHeroSubheadline(e.target.value)}
            />
          </FormField>
          <Button
            type="button"
            variant="gold"
            size="sm"
            disabled={savingKey === 'home_hero'}
            onClick={() =>
              saveSection(
                'home_hero',
                'Hero Section',
                {
                  headline: heroHeadline,
                  subheadline: heroSubheadline,
                  badgeText: heroBadge,
                },
                heroPublished,
              )
            }
          >
            {savingKey === 'home_hero' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            Save Hero Content
          </Button>
        </CardContent>
      </Card>

      {/* About Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
          <CardTitle className="font-serif text-2xl">
            About Top One Properties
          </CardTitle>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={aboutPublished}
              onChange={(e) => setAboutPublished(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            Published
          </label>
        </CardHeader>
        <CardContent className="space-y-4 p-6">
          <FormField id="cms-about-heading" label="About Heading">
            <Input
              id="cms-about-heading"
              value={aboutHeading}
              onChange={(e) => setAboutHeading(e.target.value)}
            />
          </FormField>
          <FormField id="cms-about-summary" label="Company Summary">
            <Textarea
              id="cms-about-summary"
              rows={3}
              value={aboutSummary}
              onChange={(e) => setAboutSummary(e.target.value)}
            />
          </FormField>
          <Button
            type="button"
            variant="gold"
            size="sm"
            disabled={savingKey === 'about_company'}
            onClick={() =>
              saveSection(
                'about_company',
                'About Top One Properties',
                { heading: aboutHeading, summary: aboutSummary },
                aboutPublished,
              )
            }
          >
            Save About Section
          </Button>
        </CardContent>
      </Card>

      {/* Footer & SEO */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Footer Information
            </CardTitle>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={footerPublished}
                onChange={(e) => setFooterPublished(e.target.checked)}
                className="h-4 w-4 accent-brand-gold"
              />
              Published
            </label>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <FormField id="cms-footer-summary" label="Footer Advisory Summary">
              <Textarea
                id="cms-footer-summary"
                rows={3}
                value={footerSummary}
                onChange={(e) => setFooterSummary(e.target.value)}
              />
            </FormField>
            <FormField id="cms-footer-copy" label="Copyright Note">
              <Input
                id="cms-footer-copy"
                value={footerCopyright}
                onChange={(e) => setFooterCopyright(e.target.value)}
              />
            </FormField>
            <Button
              type="button"
              variant="gold"
              size="sm"
              disabled={savingKey === 'footer_info'}
              onClick={() =>
                saveSection(
                  'footer_info',
                  'Footer Information',
                  { summary: footerSummary, copyrightNote: footerCopyright },
                  footerPublished,
                )
              }
            >
              Save Footer Copy
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">SEO Metadata</CardTitle>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={seoPublished}
                onChange={(e) => setSeoPublished(e.target.checked)}
                className="h-4 w-4 accent-brand-gold"
              />
              Published
            </label>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <FormField id="cms-seo-title" label="Default Page Title">
              <Input
                id="cms-seo-title"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
              />
            </FormField>
            <FormField id="cms-seo-desc" label="Default Meta Description">
              <Textarea
                id="cms-seo-desc"
                rows={3}
                value={seoDesc}
                onChange={(e) => setSeoDesc(e.target.value)}
              />
            </FormField>
            <Button
              type="button"
              variant="gold"
              size="sm"
              disabled={savingKey === 'seo_metadata'}
              onClick={() =>
                saveSection(
                  'seo_metadata',
                  'Website SEO Metadata',
                  { defaultTitle: seoTitle, defaultDescription: seoDesc },
                  seoPublished,
                )
              }
            >
              Save SEO Metadata
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Testimonials */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
          <CardTitle className="font-serif text-2xl">
            Client Testimonials ({testimonials.length})
          </CardTitle>
          <Button
            type="button"
            variant="gold"
            size="sm"
            onClick={() => setTestModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Add Testimonial
          </Button>
        </CardHeader>
        <CardContent className="p-6">
          {testimonials.length === 0 ? (
            <p className="text-sm text-neutral-500">
              No verified client testimonials added yet. Public homepage shows
              sample placeholders with disclosure until verified testimonials
              are published here.
            </p>
          ) : (
            <div className="space-y-3">
              {testimonials.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between gap-4 rounded-md border border-neutral-200 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-brand-black">
                        {t.customerName}
                      </span>
                      {t.location ? (
                        <span className="text-xs text-neutral-500">
                          {t.location}
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-0.5 text-xs text-brand-gold">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {t.rating}/5
                      </span>
                      <Badge variant={t.isPublished ? 'available' : 'closed'}>
                        {t.isPublished ? 'Published' : 'Hidden'}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-sm text-neutral-700">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggleTestimonialPublish(t)}
                    >
                      {t.isPublished ? 'Unpublish' : 'Publish'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteTestimonial(t.id)}
                      className="border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Testimonial Modal */}
      <Dialog open={testModalOpen} onOpenChange={setTestModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Client Testimonial</DialogTitle>
            <DialogDescription>
              Only publish verified reviews from actual Top One Properties
              clients.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTestimonial} className="space-y-4">
            <FormField id="test-name" label="Client Name" required>
              <Input
                id="test-name"
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                required
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="test-location" label="Locality / Area">
                <Input
                  id="test-location"
                  value={tLocation}
                  onChange={(e) => setTLocation(e.target.value)}
                  placeholder="Sector 7, Ambala City"
                />
              </FormField>
              <FormField id="test-rating" label="Rating (1–5)">
                <Input
                  id="test-rating"
                  type="number"
                  min={1}
                  max={5}
                  value={tRating}
                  onChange={(e) => setTRating(e.target.value)}
                />
              </FormField>
            </div>
            <FormField id="test-quote" label="Client Feedback" required>
              <Textarea
                id="test-quote"
                rows={3}
                value={tQuote}
                onChange={(e) => setTQuote(e.target.value)}
                minLength={10}
                required
              />
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={tPublished}
                onChange={(e) => setTPublished(e.target.checked)}
                className="h-4 w-4 accent-brand-gold"
              />
              Publish immediately on public website
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTestModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gold" disabled={creatingTestimonial}>
                {creatingTestimonial ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Save Testimonial
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}


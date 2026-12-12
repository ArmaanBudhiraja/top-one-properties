'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  Clock,
  FileText,
  Heart,
  MessageSquare,
} from 'lucide-react';
import { ENQUIRY_STATUS_DETAILS, SiteVisitStatus } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';
import {
  CustomerDashboardOverview,
  getCustomerDashboardOverview,
} from '@/lib/api/dashboard';

const VISIT_STATUS_BADGE: Record<
  SiteVisitStatus,
  { label: string; variant: 'available' | 'underOffer' | 'closed' | 'gold' }
> = {
  [SiteVisitStatus.REQUESTED]: { label: 'Requested', variant: 'underOffer' },
  [SiteVisitStatus.CONFIRMED]: { label: 'Confirmed', variant: 'available' },
  [SiteVisitStatus.RESCHEDULE_REQUESTED]: {
    label: 'Reschedule Requested',
    variant: 'gold',
  },
  [SiteVisitStatus.COMPLETED]: { label: 'Completed', variant: 'closed' },
  [SiteVisitStatus.CANCELLED]: { label: 'Cancelled', variant: 'closed' },
};

export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<CustomerDashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await getCustomerDashboardOverview();
      setData(overview);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load your dashboard overview right now.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-lg border border-neutral-200 bg-white" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-lg border border-neutral-200 bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Dashboard Unavailable"
        description={error || 'Unable to load dashboard data.'}
        onRetry={loadOverview}
      />
    );
  }

  const statCards = [
    {
      label: 'Active Enquiries',
      value: data.counts.activeEnquiries,
      sub: `${data.counts.totalEnquiries} total submitted`,
      href: '/dashboard/enquiries',
      icon: FileText,
    },
    {
      label: 'Upcoming Site Visits',
      value: data.counts.upcomingSiteVisits,
      sub: 'Scheduled & pending viewings',
      href: '/dashboard/site-visits',
      icon: Calendar,
    },
    {
      label: 'Unread Messages',
      value: data.counts.unreadMessages,
      sub: 'Direct consultant chat',
      href: '/dashboard/messages',
      icon: MessageSquare,
    },
    {
      label: 'Unread Notifications',
      value: data.counts.unreadNotifications,
      sub: `${data.counts.savedProperties} saved listings`,
      href: '/dashboard/notifications',
      icon: Bell,
    },
  ];

  const availableRecentlyViewed = data.recentlyViewed.filter(
    (item) => item.isAvailable && item.property !== null,
  );

  return (
    <div className="space-y-8">
      {/* Greeting Banner */}
      <div className="rounded-lg border border-brand-gold/30 bg-brand-black px-6 py-6 text-brand-white">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-champagne">
          Welcome Back
        </p>
        <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              {user?.name}
            </h1>
            <p className="mt-1 text-sm text-neutral-300">
              Track your property enquiries, upcoming site visits, saved
              homes, and direct updates from Top One Properties.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="gold" size="sm" asChild>
              <Link href="/properties">Explore Properties</Link>
            </Button>
            <Button variant="outlineLight" size="sm" asChild>
              <Link href="/dashboard/saved-properties">
                <Heart className="h-3.5 w-3.5 text-brand-gold" />
                Saved ({data.counts.savedProperties})
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Key Counts */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} href={stat.href} className="group block">
              <Card className="h-full transition-colors group-hover:border-brand-gold">
                <CardContent className="flex items-start justify-between p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
                      {stat.label}
                    </p>
                    <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-brand-black">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">{stat.sub}</p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-brand-gold/30 bg-neutral-50 text-brand-gold transition-colors group-hover:bg-brand-gold group-hover:text-brand-black">
                    <Icon className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Enquiries & Visits */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Enquiry Activity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Recent Enquiry Activity
            </CardTitle>
            <Link
              href="/dashboard/enquiries"
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold hover:underline"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-5">
            {data.recentEnquiries.length === 0 ? (
              <EmptyState
                title="No enquiries yet"
                description="When you enquire about a property or reach out through our contact form, its status will appear here."
              />
            ) : (
              <div className="space-y-3">
                {data.recentEnquiries.map((enq) => {
                  const statusMeta = ENQUIRY_STATUS_DETAILS[enq.status];
                  return (
                    <div
                      key={enq.id}
                      className="rounded-md border border-neutral-200 bg-neutral-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-neutral-500">
                          {enq.enquiryCode}
                        </span>
                        <Badge variant="gold">{statusMeta.label}</Badge>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-brand-black">
                        {enq.subject}
                      </p>
                      {enq.property ? (
                        <Link
                          href={`/properties/${enq.property.slug}`}
                          className="mt-1 inline-block text-xs font-medium text-brand-gold hover:underline"
                        >
                          {enq.property.title}
                        </Link>
                      ) : null}
                      <p className="mt-2 text-xs text-neutral-500">
                        Submitted {formatIstTimestamp(enq.createdAt)} IST
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Appointments */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-2xl">
              Upcoming Site Visits
            </CardTitle>
            <Link
              href="/dashboard/site-visits"
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold hover:underline"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-5">
            {data.upcomingVisits.length === 0 ? (
              <EmptyState
                title="No upcoming visits"
                description="Schedule a private property walkthrough directly from any listing page."
              />
            ) : (
              <div className="space-y-3">
                {data.upcomingVisits.map((visit) => {
                  const badge = VISIT_STATUS_BADGE[visit.status];
                  const displayDate = visit.scheduledAt || visit.preferredDate;
                  return (
                    <div
                      key={visit.id}
                      className="rounded-md border border-neutral-200 bg-neutral-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-neutral-500">
                          {visit.visitCode}
                        </span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <Link
                        href={`/properties/${visit.property.slug}`}
                        className="mt-2 block text-sm font-semibold text-brand-black hover:text-brand-gold"
                      >
                        {visit.property.title}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-600">
                        {formatIstTimestamp(displayDate)} IST ·{' '}
                        {visit.preferredTimeSlot}
                      </p>
                      {visit.ownerResponse ? (
                        <p className="mt-2 rounded border border-brand-gold/25 bg-white px-3 py-2 text-xs text-neutral-700">
                          Consultant note: {visit.ownerResponse}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recently Viewed Preview */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-gold" />
            <CardTitle className="font-serif text-2xl">
              Recently Viewed Properties
            </CardTitle>
          </div>
          <Link
            href="/dashboard/recently-viewed"
            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold hover:underline"
          >
            Full History
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="p-5">
          {availableRecentlyViewed.length === 0 ? (
            <EmptyState
              title="No viewing history yet"
              description="Listings you open while signed in will appear here so you can revisit them effortlessly."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {availableRecentlyViewed.slice(0, 4).map((entry) =>
                entry.property ? (
                  <PropertyCard key={entry.propertyId} property={entry.property} />
                ) : null,
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


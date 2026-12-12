'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  Calendar,
  FileText,
  MessageSquare,
  Plus,
  Users,
} from 'lucide-react';
import {
  AvailabilityStatus,
  ENQUIRY_STATUS_DETAILS,
  EnquiryStatus,
} from '@top-one/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { AdminOverviewData, getAdminOverview } from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  [AvailabilityStatus.AVAILABLE]: 'Available',
  [AvailabilityStatus.RESERVED]: 'Reserved',
  [AvailabilityStatus.UNDER_OFFER]: 'Under Offer',
  [AvailabilityStatus.SOLD]: 'Sold',
  [AvailabilityStatus.RENTED]: 'Rented',
  [AvailabilityStatus.LEASED]: 'Leased',
};

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminOverview();
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load business overview.',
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
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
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
        title="Overview Unavailable"
        description={error || 'Unable to load live metrics.'}
        onRetry={loadOverview}
      />
    );
  }

  const metricCards = [
    {
      label: 'Total Properties',
      value: data.counts.totalProperties,
      sub: `${data.counts.publishedProperties} published · ${data.counts.draftProperties} drafts`,
      href: '/admin/properties',
      icon: Building2,
    },
    {
      label: 'Available vs Closed',
      value: data.counts.availableProperties,
      sub: `${data.counts.soldOrRentedProperties} sold / rented / leased`,
      href: '/admin/properties',
      icon: Building2,
    },
    {
      label: 'Registered Customers',
      value: data.counts.totalCustomers,
      sub: 'Verified customer accounts',
      href: '/admin/customers',
      icon: Users,
    },
    {
      label: 'New Enquiries',
      value: data.counts.newEnquiries,
      sub: `${data.counts.enquiriesAwaitingResponse} awaiting owner reply`,
      href: '/admin/enquiries',
      icon: FileText,
    },
    {
      label: 'Upcoming Site Visits',
      value: data.counts.upcomingSiteVisits,
      sub: 'Requested & confirmed viewings',
      href: '/admin/site-visits',
      icon: Calendar,
    },
    {
      label: 'Unread Messages',
      value: data.counts.unreadMessages,
      sub: 'Across customer conversations',
      href: '/admin/messages',
      icon: MessageSquare,
    },
  ];

  const maxDailyEnquiry = Math.max(
    1,
    ...data.charts.enquiriesOverTime.map((d) => d.count),
  );
  const totalAvailCount = Math.max(
    1,
    data.charts.propertyAvailabilityDistribution.reduce(
      (sum, item) => sum + item.count,
      0,
    ),
  );
  const totalEnqStatusCount = Math.max(
    1,
    data.charts.enquiryStatusDistribution.reduce(
      (sum, item) => sum + item.count,
      0,
    ),
  );

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="rounded-lg border border-brand-gold/30 bg-brand-black px-6 py-6 text-brand-white">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-champagne">
              Business Overview
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">
              Top One Properties Console
            </h1>
            <p className="mt-1 text-sm text-neutral-300">
              Live portfolio metrics, customer pipeline, site appointments, and
              security activity.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="gold" size="sm" asChild>
              <Link href="/admin/properties/new">
                <Plus className="h-4 w-4" />
                Add New Property
              </Link>
            </Button>
            <Button variant="outlineLight" size="sm" asChild>
              <Link href="/admin/enquiries">Review Enquiries</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Live Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="group block">
              <Card className="h-full transition-colors group-hover:border-brand-gold">
                <CardContent className="flex items-start justify-between p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
                      {card.label}
                    </p>
                    <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-brand-black">
                      {card.value}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">{card.sub}</p>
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

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Enquiries Over Time (14-Day Bar Chart) */}
        <Card className="lg:col-span-1">
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-xl">
              Enquiries (Last 14 Days)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <div className="flex h-44 items-end gap-1.5 pt-4">
              {data.charts.enquiriesOverTime.map((pt) => {
                const heightPct = Math.round((pt.count / maxDailyEnquiry) * 100);
                return (
                  <div
                    key={pt.date}
                    title={`${pt.date}: ${pt.count} enquiries`}
                    className="flex flex-1 flex-col items-center justify-end gap-1.5"
                  >
                    <span className="text-[10px] font-medium tabular-nums text-neutral-500">
                      {pt.count > 0 ? pt.count : ''}
                    </span>
                    <div
                      style={{ height: `${Math.max(pt.count > 0 ? 14 : 4, heightPct)}%` }}
                      className={`w-full rounded-t transition-all ${
                        pt.count > 0 ? 'bg-brand-gold' : 'bg-neutral-200'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-neutral-400">
              <span>{data.charts.enquiriesOverTime[0]?.date.slice(5)}</span>
              <span>
                {data.charts.enquiriesOverTime[
                  data.charts.enquiriesOverTime.length - 1
                ]?.date.slice(5)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Property Availability Distribution */}
        <Card className="lg:col-span-1">
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-xl">
              Property Availability
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-5">
            {data.charts.propertyAvailabilityDistribution.map((row) => {
              const pct = Math.round((row.count / totalAvailCount) * 100);
              return (
                <div key={row.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-700">
                      {AVAILABILITY_LABELS[row.status]}
                    </span>
                    <span className="font-semibold tabular-nums text-brand-black">
                      {row.count}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-brand-black"
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Enquiry Status Distribution */}
        <Card className="lg:col-span-1">
          <CardHeader className="border-b border-neutral-100 pb-4">
            <CardTitle className="font-serif text-xl">
              Enquiry Status Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-5">
            {data.charts.enquiryStatusDistribution.map((row) => {
              const pct = Math.round((row.count / totalEnqStatusCount) * 100);
              const meta = ENQUIRY_STATUS_DETAILS[row.status as EnquiryStatus];
              return (
                <div key={row.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-700">
                      {meta?.label || row.status}
                    </span>
                    <span className="font-semibold tabular-nums text-brand-black">
                      {row.count}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-brand-gold"
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Recent Business Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 pb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-gold" />
            <CardTitle className="font-serif text-2xl">
              Recent Business Activity
            </CardTitle>
          </div>
          <Link
            href="/admin/audit-logs"
            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold hover:underline"
          >
            All Audit Logs
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="p-5">
          {data.recentActivity.length === 0 ? (
            <EmptyState
              title="No activity recorded yet"
              description="Property edits, enquiry updates, and security actions appear here automatically."
            />
          ) : (
            <div className="divide-y divide-neutral-100">
              {data.recentActivity.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="gold">{log.action}</Badge>
                      <span className="text-xs font-medium text-neutral-700">
                        {log.entityType}
                      </span>
                      <span className="font-mono text-[11px] text-neutral-400">
                        {log.entityId.slice(0, 12)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-neutral-500">
                      Actor: {log.actor?.name || 'System'}
                    </p>
                  </div>
                  <span className="text-xs text-neutral-500">
                    {formatIstTimestamp(log.createdAt)} IST
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


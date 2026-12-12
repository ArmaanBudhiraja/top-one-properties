'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  ChevronRight,
  FileCheck2,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { UserRole } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const ADMIN_NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  {
    href: '/admin/properties',
    label: 'Properties',
    icon: Building2,
    exact: false,
  },
  {
    href: '/admin/enquiries',
    label: 'Enquiries',
    icon: FileText,
    exact: false,
  },
  {
    href: '/admin/site-visits',
    label: 'Site Visits',
    icon: Calendar,
    exact: false,
  },
  {
    href: '/admin/customers',
    label: 'Customers',
    icon: Users,
    exact: false,
  },
  {
    href: '/admin/messages',
    label: 'Messaging Inbox',
    icon: MessageSquare,
    exact: false,
  },
  {
    href: '/admin/content',
    label: 'Website Content',
    icon: Globe,
    exact: false,
  },
  {
    href: '/admin/audit-logs',
    label: 'Audit Logs',
    icon: FileCheck2,
    exact: false,
  },
  {
    href: '/admin/settings',
    label: 'Business Settings',
    icon: Settings,
    exact: false,
  },
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || '/admin')}`);
    }
  }, [isLoading, user, pathname, router]);

  if (isLoading || !user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[270px_1fr]">
          <div className="h-[520px] animate-pulse rounded-lg border border-neutral-200 bg-neutral-100" />
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-neutral-100" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-lg border border-neutral-200 bg-neutral-100"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Strictly block CUSTOMER accounts on the frontend while backend guards remain source of truth
  if (user.role !== UserRole.OWNER_ADMIN) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center px-4 py-16">
        <div className="w-full rounded-lg border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-700">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-red-700">
            403 Access Restricted
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-brand-black">
            Owner Administrator Only
          </h1>
          <p className="mt-2 text-sm text-neutral-600">
            The Top One Properties management console is strictly restricted to
            the business owner account. Your customer portal remains available
            below.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="gold" asChild>
              <Link href="/dashboard">Go to Customer Dashboard</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">Return Home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const activeNav = ADMIN_NAV_ITEMS.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href),
  );

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-neutral-50/80">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Mobile Header */}
        <div className="mb-5 flex items-center justify-between rounded-lg border border-brand-gold/30 bg-brand-black px-4 py-3 text-brand-white lg:hidden">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-champagne">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-gold" />
              Owner Console
            </p>
            <p className="truncate font-serif text-lg font-semibold">
              {user.name}
            </p>
          </div>
          <Button
            type="button"
            variant="outlineLight"
            size="sm"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <>
                <X className="h-4 w-4" />
                Close
              </>
            ) : (
              <>
                <Menu className="h-4 w-4" />
                Menu
              </>
            )}
          </Button>
        </div>

        {/* Mobile/Tablet Navigation */}
        <div className="mb-6 lg:hidden">
          {mobileMenuOpen ? (
            <nav
              aria-label="Admin mobile navigation"
              className="grid gap-1.5 rounded-lg border border-neutral-200 bg-white p-3 shadow-sm sm:grid-cols-2"
            >
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-brand-black text-brand-champagne'
                        : 'text-neutral-700 hover:bg-neutral-100',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-brand-gold" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => logout()}
                className="flex items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-medium text-red-700 hover:bg-red-50 sm:col-span-2"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </nav>
          ) : (
            <nav
              aria-label="Admin quick navigation"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors',
                      active
                        ? 'border-brand-black bg-brand-black text-brand-champagne'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-brand-gold/50',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 text-brand-gold" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="grid gap-8 lg:grid-cols-[270px_1fr] lg:items-start">
          {/* Desktop Sidebar */}
          <aside className="sticky top-28 hidden overflow-hidden rounded-lg border border-brand-gold/30 bg-brand-black text-brand-white shadow-sm lg:block">
            <div className="border-b border-white/10 px-5 py-5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-gold">
                <ShieldCheck className="h-3.5 w-3.5" />
                Owner Console
              </p>
              <p className="mt-1 truncate font-serif text-xl font-semibold text-brand-white">
                {user.name}
              </p>
              <p className="mt-0.5 truncate text-xs text-neutral-400">
                Principal Real Estate Consultant
              </p>
            </div>

            <nav aria-label="Admin sidebar navigation" className="space-y-1 p-3">
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'border border-brand-gold/35 bg-brand-charcoal text-brand-champagne'
                        : 'text-neutral-300 hover:bg-white/5 hover:text-brand-white',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        active ? 'text-brand-gold' : 'text-neutral-400',
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                onClick={() => logout()}
                className="flex w-full items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-red-950/50 hover:text-red-200"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Admin Area */}
          <section className="min-w-0 space-y-6">
            {/* Breadcrumb Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5">
                <Link href="/admin" className="font-medium hover:text-brand-gold">
                  Owner Admin
                </Link>
                {activeNav && activeNav.href !== '/admin' ? (
                  <>
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span className="font-semibold text-brand-black">
                      {activeNav.label}
                    </span>
                  </>
                ) : null}
              </nav>
              <Link
                href="/"
                className="font-medium text-brand-gold hover:underline"
              >
                View Public Website
              </Link>
            </div>

            {children}
          </section>
        </div>
      </div>
    </div>
  );
}


'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Clock,
  FileText,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const DASHBOARD_NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  {
    href: '/dashboard/enquiries',
    label: 'My Enquiries',
    icon: FileText,
    exact: false,
  },
  {
    href: '/dashboard/site-visits',
    label: 'Site Visits',
    icon: Calendar,
    exact: false,
  },
  {
    href: '/dashboard/messages',
    label: 'Messages',
    icon: MessageSquare,
    exact: false,
  },
  {
    href: '/dashboard/saved-properties',
    label: 'Saved Properties',
    icon: Heart,
    exact: false,
  },
  {
    href: '/dashboard/recently-viewed',
    label: 'Recently Viewed',
    icon: Clock,
    exact: false,
  },
  {
    href: '/dashboard/notifications',
    label: 'Notifications',
    icon: Bell,
    exact: false,
  },
  {
    href: '/dashboard/profile',
    label: 'My Profile',
    icon: User,
    exact: false,
  },
  {
    href: '/dashboard/security',
    label: 'Account & Security',
    icon: Shield,
    exact: false,
  },
] as const;

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || '/dashboard')}`);
    }
  }, [isLoading, user, pathname, router]);

  if (isLoading || !user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="h-96 animate-pulse rounded-lg border border-neutral-200 bg-neutral-100" />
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

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-neutral-50/70">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        {/* Mobile & Tablet Compact Header */}
        <div className="mb-5 flex items-center justify-between rounded-lg border border-brand-gold/25 bg-brand-black px-4 py-3 text-brand-white lg:hidden">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-champagne">
              Customer Portal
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

        {/* Mobile/Tablet Horizontal Pills + Optional Drawer */}
        <div className="mb-6 lg:hidden">
          {mobileMenuOpen ? (
            <nav
              aria-label="Dashboard mobile navigation"
              className="grid gap-1.5 rounded-lg border border-neutral-200 bg-white p-3 shadow-sm sm:grid-cols-2"
            >
              {DASHBOARD_NAV_ITEMS.map((item) => {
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
                className="flex items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-medium text-red-700 transition-colors hover:bg-red-50 sm:col-span-2"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </nav>
          ) : (
            <nav
              aria-label="Dashboard quick navigation"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              {DASHBOARD_NAV_ITEMS.map((item) => {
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

        <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:items-start">
          {/* Desktop Sidebar */}
          <aside className="sticky top-28 hidden overflow-hidden rounded-lg border border-brand-gold/25 bg-brand-black text-brand-white shadow-sm lg:block">
            <div className="border-b border-white/10 px-5 py-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-gold">
                Customer Account
              </p>
              <p className="mt-1 truncate font-serif text-xl font-semibold text-brand-white">
                {user.name}
              </p>
              <p className="mt-0.5 truncate text-xs text-neutral-400">
                {user.email || user.phone}
              </p>
            </div>

            <nav aria-label="Dashboard navigation" className="space-y-1 p-3">
              {DASHBOARD_NAV_ITEMS.map((item) => {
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

          {/* Main Dashboard Content */}
          <section className="min-w-0 space-y-6">{children}</section>
        </div>
      </div>
    </div>
  );
}


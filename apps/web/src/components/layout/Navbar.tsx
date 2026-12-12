'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { BUSINESS_INFO, UserRole } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { MessagingCenter } from '@/components/messaging/MessagingCenter';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { buildPhoneHref, cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/properties', label: 'Properties' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, isLoading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [messagesOpen, setMessagesOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-brand-gold/25 bg-brand-black/95 text-brand-white backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo size="md" showText lightText />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative py-1 text-sm font-medium tracking-wide transition-colors hover:text-brand-champagne',
                  isActive ? 'text-brand-champagne' : 'text-neutral-200',
                )}
              >
                {item.label}
                {isActive ? (
                  <span className="absolute inset-x-0 -bottom-1 h-[2px] bg-brand-gold" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <a
            href={buildPhoneHref()}
            className="hidden items-center gap-1.5 text-xs font-medium text-neutral-300 transition-colors hover:text-brand-champagne xl:inline-flex"
          >
            <Phone className="h-3.5 w-3.5 text-brand-gold" />
            <span>{BUSINESS_INFO.phone}</span>
          </a>

          {isLoading ? (
            <div className="h-9 w-28 animate-pulse rounded-md bg-brand-charcoal" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Open messages"
                onClick={() => setMessagesOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-brand-gold/30 text-neutral-200 transition-colors hover:border-brand-gold hover:text-brand-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
              >
                <MessageSquare className="h-4 w-4" />
              </button>
              <NotificationBell />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outlineLight" size="sm" className="gap-2">
                    {user.role === UserRole.OWNER_ADMIN ? (
                      <ShieldCheck className="h-4 w-4 text-brand-gold" />
                    ) : (
                      <User className="h-4 w-4 text-brand-gold" />
                    )}
                    <span className="max-w-[130px] truncate">{user.name}</span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <div className="px-3 py-2">
                    <p className="text-xs font-semibold text-brand-champagne">
                      {user.role === UserRole.OWNER_ADMIN
                        ? 'Owner Consultant'
                        : 'Verified Customer'}
                    </p>
                    <p className="truncate text-xs text-neutral-300">
                      {user.email || user.phone}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  {user.role === UserRole.OWNER_ADMIN ? (
                    <DropdownMenuItem asChild>
                      <Link href="/admin">
                        <ShieldCheck className="h-4 w-4 text-brand-gold" />
                        <span>Owner Admin Console</span>
                      </Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard">
                      <LayoutDashboard className="h-4 w-4 text-brand-gold" />
                      <span>Customer Dashboard</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/saved-properties">
                      <Heart className="h-4 w-4 text-brand-gold" />
                      <span>Saved Properties</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/enquiries">
                      <span>My Enquiries</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setMessagesOpen(true)}>
                    <MessageSquare className="h-4 w-4" />
                    <span>Messages</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/properties">Browse Listings</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => logout()}
                    className="text-red-300 focus:bg-red-950/60 focus:text-red-200"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <Button variant="ghostLight" size="sm" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
              <Button variant="gold" size="sm" asChild>
                <Link href="/register">Register</Link>
              </Button>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-brand-gold/30 text-brand-white transition-colors hover:border-brand-gold md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-white/10 bg-brand-charcoal px-4 pb-6 pt-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-2">
            {NAV_LINKS.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-gold/15 text-brand-champagne'
                      : 'text-neutral-200 hover:bg-white/5',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-white/10 pt-4">
            {user ? (
              <div className="space-y-3">
                <div className="px-1">
                  <p className="text-sm font-semibold text-brand-white">
                    {user.name}
                  </p>
                  <p className="text-xs text-brand-champagne">
                    {user.email || user.phone}
                  </p>
                </div>
                {user.role === UserRole.OWNER_ADMIN ? (
                  <Button variant="gold" className="w-full" asChild>
                    <Link href="/admin" onClick={() => setMobileOpen(false)}>
                      <ShieldCheck className="h-4 w-4" />
                      Owner Admin Console
                    </Link>
                  </Button>
                ) : null}
                <Button
                  variant={user.role === UserRole.OWNER_ADMIN ? 'outlineLight' : 'gold'}
                  className="w-full"
                  asChild
                >
                  <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                    <LayoutDashboard className="h-4 w-4" />
                    Customer Dashboard
                  </Link>
                </Button>
                <Button
                  variant="outlineLight"
                  className="w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    setMessagesOpen(true);
                  }}
                >
                  <MessageSquare className="h-4 w-4" />
                  Messages & Chat
                </Button>
                <Button
                  variant="outlineLight"
                  className="w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outlineLight" asChild>
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    Sign In
                  </Link>
                </Button>
                <Button variant="gold" asChild>
                  <Link href="/register" onClick={() => setMobileOpen(false)}>
                    Register
                  </Link>
                </Button>
              </div>
            )}

            <a
              href={buildPhoneHref()}
              className="mt-3 flex items-center justify-center gap-2 rounded-md border border-brand-gold/25 py-2.5 text-xs font-medium text-brand-champagne"
            >
              <Phone className="h-3.5 w-3.5" />
              Call {BUSINESS_INFO.ownerName}: {BUSINESS_INFO.phone}
            </a>
          </div>
        </div>
      ) : null}

      {user ? (
        <Dialog open={messagesOpen} onOpenChange={setMessagesOpen}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Direct Messages</DialogTitle>
              <DialogDescription>
                Private real-time messaging with {BUSINESS_INFO.ownerName} (
                {BUSINESS_INFO.name}).
              </DialogDescription>
            </DialogHeader>
            <MessagingCenter />
          </DialogContent>
        </Dialog>
      ) : null}
    </header>
  );
}


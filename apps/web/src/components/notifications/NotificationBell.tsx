'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { NotificationType, UserRole } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  formatIstTimestamp,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NotificationItem,
} from '@/lib/api/communications';
import { createMessagingSocket } from '@/lib/api/socket';
import { cn } from '@/lib/utils';

function resolveNotificationHref(
  item: NotificationItem,
  role?: UserRole,
): string {
  const isOwner = role === UserRole.OWNER_ADMIN;
  switch (item.type) {
    case NotificationType.ENQUIRY_RECEIVED:
    case NotificationType.ENQUIRY_STATUS_CHANGED:
      return isOwner ? '/admin/enquiries' : '/dashboard/enquiries';
    case NotificationType.SITE_VISIT_REQUESTED:
    case NotificationType.SITE_VISIT_CONFIRMED:
    case NotificationType.SITE_VISIT_RESCHEDULED:
    case NotificationType.SITE_VISIT_CANCELLED:
      return isOwner ? '/admin/site-visits' : '/dashboard/site-visits';
    case NotificationType.NEW_MESSAGE:
      return isOwner ? '/admin/messages' : '/dashboard/messages';
    case NotificationType.SECURITY_ALERT:
      return isOwner ? '/admin/audit-logs' : '/dashboard/security';
    default:
      return isOwner ? '/admin' : '/dashboard/notifications';
  }
}

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await listNotifications(15);
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      // Ignore transient load error
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      return;
    }

    loadNotifications();
    const socket = createMessagingSocket();

    socket.on(
      'notification:new',
      (payload: { notification: NotificationItem; unreadCount: number }) => {
        setUnreadCount(payload.unreadCount);
        setItems((prev) => {
          if (prev.some((n) => n.id === payload.notification.id)) return prev;
          return [payload.notification, ...prev].slice(0, 20);
        });
      },
    );

    socket.on(
      'notification:unread-count',
      (payload: { unreadCount: number }) => {
        setUnreadCount(payload.unreadCount);
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [user, loadNotifications]);

  if (!user) return null;

  async function handleMarkOne(id: string) {
    try {
      const res = await markNotificationRead(id);
      setUnreadCount(res.unreadCount);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
    } catch {
      // Ignore error
    }
  }

  async function handleMarkAll() {
    try {
      await markAllNotificationsRead();
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore error
    }
  }

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) loadNotifications();
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open notifications"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-brand-gold/30 text-neutral-200 transition-colors hover:border-brand-gold hover:text-brand-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-gold px-1 text-[10px] font-bold text-brand-black">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 border-brand-gold/30 bg-brand-charcoal p-0 text-brand-white sm:w-96"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-champagne">
            Notifications ({unreadCount})
          </span>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-gold hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          ) : null}
        </div>

        <div className="max-h-80 divide-y divide-white/10 overflow-y-auto">
          {loading && items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-neutral-400">
              Loading notifications...
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-neutral-400">
              You have no notifications yet.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={cn(
                  'flex items-start justify-between gap-3 px-4 py-3 text-left transition-colors',
                  !item.isRead ? 'bg-brand-gold/10' : 'hover:bg-white/5',
                )}
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={resolveNotificationHref(item, user?.role)}
                    onClick={() => {
                      if (!item.isRead) void handleMarkOne(item.id);
                      setOpen(false);
                    }}
                    className="block focus-visible:outline-none"
                  >
                    <p className="text-xs font-semibold text-brand-white hover:text-brand-champagne">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-neutral-300">
                      {item.body}
                    </p>
                    <p className="mt-1 text-[10px] text-neutral-400">
                      {formatIstTimestamp(item.createdAt)} IST
                    </p>
                  </Link>
                </div>
                {!item.isRead ? (
                  <button
                    type="button"
                    aria-label="Mark notification as read"
                    onClick={() => handleMarkOne(item.id)}
                    className="mt-0.5 shrink-0 rounded p-1 text-brand-gold hover:bg-white/10"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            ))
          )}
        </div>
        <div className="border-t border-white/10 px-4 py-2.5 text-center">
          <Link
            href="/dashboard/notifications"
            onClick={() => setOpen(false)}
            className="text-xs font-medium text-brand-champagne hover:underline"
          >
            View all notifications
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


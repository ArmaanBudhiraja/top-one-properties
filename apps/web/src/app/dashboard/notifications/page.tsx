'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Bell, Check, CheckCheck } from 'lucide-react';
import { NotificationType } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { ApiClientError } from '@/lib/api/client';
import {
  formatIstTimestamp,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NotificationItem,
} from '@/lib/api/communications';
import { createMessagingSocket } from '@/lib/api/socket';

function notificationTargetHref(item: NotificationItem): string {
  switch (item.type) {
    case NotificationType.ENQUIRY_RECEIVED:
    case NotificationType.ENQUIRY_STATUS_CHANGED:
      return '/dashboard/enquiries';
    case NotificationType.SITE_VISIT_REQUESTED:
    case NotificationType.SITE_VISIT_CONFIRMED:
    case NotificationType.SITE_VISIT_RESCHEDULED:
    case NotificationType.SITE_VISIT_CANCELLED:
      return '/dashboard/site-visits';
    case NotificationType.NEW_MESSAGE:
      return '/dashboard/messages';
    case NotificationType.SECURITY_ALERT:
      return '/dashboard/security';
    default:
      return '/dashboard';
  }
}

export default function CustomerNotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listNotifications(50);
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load notifications.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!user) return;
    const socket = createMessagingSocket();

    socket.on(
      'notification:new',
      (payload: { notification: NotificationItem; unreadCount: number }) => {
        setUnreadCount(payload.unreadCount);
        setItems((prev) => {
          if (prev.some((n) => n.id === payload.notification.id)) return prev;
          return [payload.notification, ...prev];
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
  }, [user]);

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

  const visibleItems = unreadOnly ? items.filter((n) => !n.isRead) : items;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Notification Centre
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            Notifications ({unreadCount} unread)
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Real-time updates for enquiry progress, site visit confirmations,
            and consultant replies.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={unreadOnly ? 'default' : 'outline'}
            size="sm"
            onClick={() => setUnreadOnly((prev) => !prev)}
          >
            {unreadOnly ? 'Show All' : 'Unread Only'}
          </Button>
          {unreadCount > 0 ? (
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={handleMarkAll}
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </Button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load notifications"
          description={error}
          onRetry={loadNotifications}
        />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title={
            unreadOnly ? 'No unread notifications' : 'No notifications yet'
          }
          description="You will be alerted here whenever there is an update on your enquiries, site visits, or messages."
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const href = notificationTargetHref(item);
            return (
              <Card
                key={item.id}
                className={
                  !item.isRead
                    ? 'border-brand-gold/50 bg-brand-gold/5'
                    : 'bg-white'
                }
              >
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-gold/30 bg-white text-brand-gold">
                      <Bell className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-brand-black">
                          {item.title}
                        </h2>
                        {!item.isRead ? (
                          <Badge variant="gold">Unread</Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-neutral-700">
                        {item.body}
                      </p>
                      <p className="mt-1.5 text-xs text-neutral-500">
                        {formatIstTimestamp(item.createdAt)} IST
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={href}
                        onClick={() => {
                          if (!item.isRead) void handleMarkOne(item.id);
                        }}
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    {!item.isRead ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMarkOne(item.id)}
                      >
                        <Check className="h-3.5 w-3.5 text-brand-gold" />
                        Mark Read
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}


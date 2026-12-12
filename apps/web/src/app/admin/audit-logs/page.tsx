'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { AdminAuditLogItem, listAdminAuditLogs } from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AdminAuditLogItem[]>([]);
  const [availableActions, setAvailableActions] = useState<string[]>([]);
  const [action, setAction] = useState('ALL');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAdminAuditLogs({
        action: action === 'ALL' ? undefined : action,
        search: search.trim() || undefined,
        from: fromDate ? new Date(fromDate).toISOString() : undefined,
        to: toDate
          ? new Date(`${toDate}T23:59:59.999Z`).toISOString()
          : undefined,
        page,
        limit: 25,
      });
      setLogs(res.items);
      setAvailableActions(res.availableActions);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load audit logs.',
      );
    } finally {
      setLoading(false);
    }
  }, [action, search, fromDate, toDate, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          <Lock className="h-3.5 w-3.5" />
          Immutable Security Ledger ({total})
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Audit Logs
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Read-only record of property changes, enquiry updates, site visits,
          content edits, and security actions.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search actor, entity, ID..."
              className="pl-9"
            />
          </div>

          <Select
            value={action}
            onValueChange={(v) => {
              setPage(1);
              setAction(v);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Actions</SelectItem>
              {availableActions.map((act) => (
                <SelectItem key={act} value={act}>
                  {act}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setPage(1);
              setFromDate(e.target.value);
            }}
          />

          <Input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setPage(1);
              setToDate(e.target.value);
            }}
          />
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-lg border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load audit logs"
          description={error}
          onRetry={loadLogs}
        />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No matching audit events"
          description="Try clearing the date range or action filter."
        />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <Card key={log.id}>
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="gold">{log.action}</Badge>
                    <span className="text-xs font-semibold text-brand-black">
                      {log.entityType}
                    </span>
                    <span className="font-mono text-xs text-neutral-500">
                      {log.entityId}
                    </span>
                  </div>
                  <span className="text-xs text-neutral-500">
                    {formatIstTimestamp(log.createdAt)} IST
                  </span>
                </div>

                <p className="mt-2 text-xs text-neutral-600">
                  Actor: {log.actor ? `${log.actor.name} (${log.actor.role})` : 'System'}
                  {log.ipAddress ? ` · IP: ${log.ipAddress}` : ''}
                </p>

                {log.afterData ? (
                  <pre className="mt-2 overflow-x-auto rounded bg-neutral-50 p-2.5 font-mono text-[11px] text-neutral-700">
                    {JSON.stringify(log.afterData)}
                  </pre>
                ) : null}
              </CardContent>
            </Card>
          ))}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-neutral-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}


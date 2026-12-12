'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { UserRole } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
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
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';
import {
  changePassword,
  deleteMyAccount,
  listMySessions,
  logoutAllDevices,
  revokeMySession,
  revokeOtherSessions,
  UserSessionItem,
} from '@/lib/api/dashboard';

export default function CustomerSecurityPage() {
  const router = useRouter();
  const { user, logout, setAuthenticatedUser } = useAuth();

  // Password Change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  // Active Sessions
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionMsg, setSessionMsg] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  // Account Deletion Confirmation Modal
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    setSessionsError(null);
    try {
      const list = await listMySessions();
      setSessions(list);
    } catch (err) {
      setSessionsError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load active sessions.',
      );
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwLoading(true);
    try {
      const res = await changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setPwSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await loadSessions();
    } catch (err) {
      setPwError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update password.',
      );
    } finally {
      setPwLoading(false);
    }
  }

  async function handleRevokeSession(session: UserSessionItem) {
    setRevokingId(session.id);
    setSessionMsg(null);
    try {
      await revokeMySession(session.id);
      if (session.isCurrent) {
        setAuthenticatedUser(null);
        router.replace('/login');
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      setSessionMsg('Selected session has been signed out.');
    } catch (err) {
      setSessionMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to revoke session.',
      );
    } finally {
      setRevokingId(null);
    }
  }

  async function handleRevokeOtherSessions() {
    setRevokingOthers(true);
    setSessionMsg(null);
    try {
      const res = await revokeOtherSessions();
      setSessionMsg(res.message);
      await loadSessions();
    } catch (err) {
      setSessionMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to sign out other sessions.',
      );
    } finally {
      setRevokingOthers(false);
    }
  }

  async function handleLogoutAllDevices() {
    setLoggingOutAll(true);
    try {
      await logoutAllDevices();
      setAuthenticatedUser(null);
      router.replace('/login');
    } catch (err) {
      setSessionMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to sign out from all devices.',
      );
      setLoggingOutAll(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleteError(null);

    if (deleteConfirmation.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE in all caps to confirm.');
      return;
    }

    setDeleting(true);
    try {
      await deleteMyAccount({
        currentPassword: deletePassword,
        confirmationText: deleteConfirmation.trim(),
        reason: deleteReason.trim() || undefined,
      });
      setDeleteDialogOpen(false);
      setAuthenticatedUser(null);
      router.replace('/');
    } catch (err) {
      setDeleteError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to complete account closure request.',
      );
      setDeleting(false);
    }
  }

  if (!user) return null;

  const isOwner = user.role === UserRole.OWNER_ADMIN;

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Session & Password Control
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Account & Security
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Update your password, inspect active device sessions, sign out across
          devices, or request safe account closure.
        </p>
      </div>

      {/* Change Password */}
      <Card>
        <CardHeader className="border-b border-neutral-100 pb-4">
          <CardTitle className="flex items-center gap-2 font-serif text-2xl">
            <KeyRound className="h-5 w-5 text-brand-gold" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleChangePassword} className="space-y-4">
            {pwSuccess ? (
              <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{pwSuccess}</span>
              </div>
            ) : null}
            {pwError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
              >
                {pwError}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="sec-current-password" label="Current Password" required>
                <Input
                  id="sec-current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="sec-new-password" label="New Password" required>
                <Input
                  id="sec-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </FormField>
              <FormField id="sec-confirm-password" label="Confirm New Password" required>
                <Input
                  id="sec-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </FormField>
            </div>

            <p className="text-xs text-neutral-500">
              Changing your password keeps this browser signed in and
              automatically revokes all other active sessions.
            </p>

            <Button type="submit" variant="gold" disabled={pwLoading}>
              {pwLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Active Sessions */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 border-b border-neutral-100 pb-4 sm:flex-row sm:items-center">
          <CardTitle className="flex items-center gap-2 font-serif text-2xl">
            <Laptop className="h-5 w-5 text-brand-gold" />
            Active Sessions ({sessions.length})
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            {sessions.some((s) => !s.isCurrent) ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={revokingOthers}
                onClick={handleRevokeOtherSessions}
              >
                {revokingOthers ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                Sign Out Other Sessions
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loggingOutAll}
              onClick={handleLogoutAllDevices}
              className="border-red-200 text-red-700 hover:bg-red-50"
            >
              {loggingOutAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Logout All Devices
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {sessionMsg ? (
            <div className="mb-4 rounded-md border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-xs text-brand-black">
              {sessionMsg}
            </div>
          ) : null}

          {loadingSessions ? (
            <div className="space-y-3">
              <div className="h-20 animate-pulse rounded-md bg-neutral-100" />
              <div className="h-20 animate-pulse rounded-md bg-neutral-100" />
            </div>
          ) : sessionsError ? (
            <ErrorState
              title="Could not load sessions"
              description={sessionsError}
              onRetry={loadSessions}
            />
          ) : (
            <div className="space-y-3">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-col justify-between gap-3 rounded-md border border-neutral-200 bg-neutral-50/70 p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-brand-black">
                        {session.deviceName || 'Web Browser'}
                      </p>
                      {session.isCurrent ? (
                        <Badge variant="available">Current Device</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate text-xs text-neutral-500">
                      {session.ipAddress ? `IP: ${session.ipAddress} · ` : ''}
                      Last active {formatIstTimestamp(session.lastActiveAt)} IST
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={revokingId === session.id}
                    onClick={() => handleRevokeSession(session)}
                  >
                    {revokingId === session.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    {session.isCurrent ? 'Sign Out Here' : 'Revoke'}
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex justify-end border-t border-neutral-100 pt-4">
            <Button type="button" variant="ghost" size="sm" onClick={logout}>
              <LogOut className="h-4 w-4" />
              Sign Out Current Session
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Account Deletion */}
      <Card className="border-red-200">
        <CardHeader className="border-b border-red-100 pb-4">
          <CardTitle className="flex items-center gap-2 font-serif text-2xl text-red-900">
            <ShieldAlert className="h-5 w-5 text-red-700" />
            Account Closure & Deletion
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <p className="text-sm leading-relaxed text-neutral-700">
            Closing your account immediately disables sign-in access, cancels
            open future site-visit appointments, and revokes all active
            sessions. Completed enquiry histories, visit logs, and security
            audit records are retained safely as required for business and legal
            compliance.
          </p>

          {isOwner ? (
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              The primary business owner account cannot be deleted via
              self-service.
            </p>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeletePassword('');
                setDeleteConfirmation('');
                setDeleteReason('');
                setDeleteError(null);
                setDeleteDialogOpen(true);
              }}
              className="mt-4 border-red-300 text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Request Account Deletion
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Destructive Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-900">
              <AlertTriangle className="h-5 w-5 text-red-700" />
              Confirm Account Deletion
            </DialogTitle>
            <DialogDescription>
              This action closes your customer account and signs you out of all
              devices immediately. Historical enquiry and audit logs remain
              preserved.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDeleteAccount} className="space-y-4">
            {deleteError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {deleteError}
              </div>
            ) : null}

            <FormField id="del-current-password" label="Current Password" required>
              <Input
                id="del-current-password"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                required
              />
            </FormField>

            <FormField
              id="del-confirmation-text"
              label="Type DELETE to confirm"
              hint="Must match DELETE exactly."
              required
            >
              <Input
                id="del-confirmation-text"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder="DELETE"
                required
              />
            </FormField>

            <FormField id="del-reason" label="Optional Reason">
              <Textarea
                id="del-reason"
                rows={2}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Share optional feedback..."
              />
            </FormField>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={deleting}
                className="bg-red-700 text-white hover:bg-red-800"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Permanently Close Account
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

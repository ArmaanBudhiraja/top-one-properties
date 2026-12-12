'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { ThemePreference, UserRole } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';
import {
  initiateContactChange,
  updateMyProfile,
  verifyContactChange,
} from '@/lib/api/dashboard';

export default function CustomerProfilePage() {
  const { user, setAuthenticatedUser, refreshUser } = useAuth();

  // Basic Profile
  const [name, setName] = useState(user?.name || '');
  const [themePreference, setThemePreference] = useState<ThemePreference>(
    user?.themePreference || ThemePreference.SYSTEM,
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // OTP Contact Change
  const [changeType, setChangeType] = useState<'EMAIL' | 'PHONE'>('EMAIL');
  const [newValue, setNewValue] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [maskedTarget, setMaskedTarget] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactMsg, setContactMsg] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setThemePreference(user.themePreference || ThemePreference.SYSTEM);
    }
  }, [user]);

  if (!user) return null;

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setProfileError(null);
    if (name.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await updateMyProfile({
        name: name.trim(),
        themePreference,
      });
      setAuthenticatedUser(updated);
      setProfileMsg('Profile preferences saved successfully.');
    } catch (err) {
      setProfileError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update profile.',
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleInitiateContactChange(e: React.FormEvent) {
    e.preventDefault();
    setContactError(null);
    setContactMsg(null);
    if (!newValue.trim() || !currentPassword) {
      setContactError(
        'Please enter your new contact value and current password.',
      );
      return;
    }

    setContactLoading(true);
    try {
      const res = await initiateContactChange({
        type: changeType,
        value: newValue.trim(),
        currentPassword,
      });
      setChallengeToken(res.challengeToken);
      setMaskedTarget(res.maskedDestination);
      setCurrentPassword('');
      setContactMsg(res.message);
    } catch (err) {
      setContactError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to start verification.',
      );
    } finally {
      setContactLoading(false);
    }
  }

  async function handleVerifyContactChange(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeToken) return;
    setContactError(null);
    setContactMsg(null);

    if (!/^\d{6}$/.test(otp.trim())) {
      setContactError('Please enter the 6-digit verification code.');
      return;
    }

    setContactLoading(true);
    try {
      const updated = await verifyContactChange({
        challengeToken,
        otp: otp.trim(),
      });
      setAuthenticatedUser(updated);
      await refreshUser();
      setChallengeToken(null);
      setMaskedTarget(null);
      setOtp('');
      setNewValue('');
      setContactMsg(
        `Verified and updated your ${changeType === 'EMAIL' ? 'email address' : 'phone number'}.`,
      );
    } catch (err) {
      setContactError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to verify OTP code.',
      );
    } finally {
      setContactLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Account Details
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          My Profile
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Review your verified identity, update your display name, or verify a
          new phone number or email address via OTP.
        </p>
      </div>

      {/* Account Summary */}
      <Card>
        <CardHeader className="border-b border-neutral-100 pb-4">
          <CardTitle className="flex items-center gap-2 font-serif text-2xl">
            <User className="h-5 w-5 text-brand-gold" />
            Verified Contact Status
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
          <div className="rounded-md border border-neutral-200 bg-neutral-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                <Mail className="h-3.5 w-3.5 text-brand-gold" />
                Email Address
              </span>
              {user.emailVerifiedAt ? (
                <Badge variant="available">Verified</Badge>
              ) : (
                <Badge variant="underOffer">Unverified</Badge>
              )}
            </div>
            <p className="mt-2 text-sm font-semibold text-brand-black">
              {user.email || 'Not linked'}
            </p>
            {user.emailVerifiedAt ? (
              <p className="mt-1 text-xs text-neutral-500">
                Verified {formatIstTimestamp(user.emailVerifiedAt)} IST
              </p>
            ) : null}
          </div>

          <div className="rounded-md border border-neutral-200 bg-neutral-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                <Phone className="h-3.5 w-3.5 text-brand-gold" />
                Mobile Number
              </span>
              {user.phoneVerifiedAt ? (
                <Badge variant="available">Verified</Badge>
              ) : (
                <Badge variant="underOffer">Unverified</Badge>
              )}
            </div>
            <p className="mt-2 text-sm font-semibold text-brand-black">
              {user.phone || 'Not linked'}
            </p>
            {user.phoneVerifiedAt ? (
              <p className="mt-1 text-xs text-neutral-500">
                Verified {formatIstTimestamp(user.phoneVerifiedAt)} IST
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between rounded-md border border-neutral-200 px-4 py-3 text-xs sm:col-span-2">
            <span className="inline-flex items-center gap-2 font-medium text-neutral-600">
              <ShieldCheck className="h-4 w-4 text-brand-gold" />
              Account Role & Status
            </span>
            <div className="flex items-center gap-2">
              <Badge variant="gold">
                {user.role === UserRole.OWNER_ADMIN
                  ? 'Owner Consultant'
                  : 'Customer'}
              </Badge>
              <Badge variant="available">{user.status}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit Name & Theme Preference */}
      <Card>
        <CardHeader className="border-b border-neutral-100 pb-4">
          <CardTitle className="font-serif text-2xl">
            Profile & Display Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            {profileMsg ? (
              <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{profileMsg}</span>
              </div>
            ) : null}
            {profileError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
              >
                {profileError}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="profile-full-name" label="Full Name" required>
                <Input
                  id="profile-full-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </FormField>

              <FormField id="profile-theme" label="Interface Theme Preference">
                <Select
                  value={themePreference}
                  onValueChange={(v) =>
                    setThemePreference(v as ThemePreference)
                  }
                >
                  <SelectTrigger id="profile-theme">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ThemePreference.SYSTEM}>
                      Match System
                    </SelectItem>
                    <SelectItem value={ThemePreference.LIGHT}>Light</SelectItem>
                    <SelectItem value={ThemePreference.DARK}>Dark</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <Button type="submit" variant="gold" disabled={savingProfile}>
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Save Profile Changes
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Update Email or Phone with OTP Verification */}
      <Card>
        <CardHeader className="border-b border-neutral-100 pb-4">
          <CardTitle className="font-serif text-2xl">
            Update Verified Email or Phone
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          {contactMsg ? (
            <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              {contactMsg}
            </div>
          ) : null}
          {contactError ? (
            <div
              role="alert"
              className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              {contactError}
            </div>
          ) : null}

          {!challengeToken ? (
            <form onSubmit={handleInitiateContactChange} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField id="contact-change-type" label="Contact Field" required>
                  <Select
                    value={changeType}
                    onValueChange={(v) => {
                      setChangeType(v as 'EMAIL' | 'PHONE');
                      setNewValue('');
                      setContactError(null);
                    }}
                  >
                    <SelectTrigger id="contact-change-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="EMAIL">Email Address</SelectItem>
                      <SelectItem value="PHONE">Indian Mobile</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  id="contact-change-value"
                  label={
                    changeType === 'EMAIL'
                      ? 'New Email Address'
                      : 'New 10-Digit Mobile Number'
                  }
                  required
                >
                  <Input
                    id="contact-change-value"
                    type={changeType === 'EMAIL' ? 'email' : 'tel'}
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    placeholder={
                      changeType === 'EMAIL'
                        ? 'name@example.com'
                        : '98XXXXXXXX'
                    }
                    required
                  />
                </FormField>

                <FormField id="contact-change-password" label="Current Password" required>
                  <Input
                    id="contact-change-password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Verify identity"
                    required
                  />
                </FormField>
              </div>

              <Button type="submit" variant="outline" disabled={contactLoading}>
                {contactLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Send Verification OTP
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyContactChange} className="space-y-4">
              <p className="text-sm text-neutral-700">
                Enter the 6-digit OTP sent to{' '}
                <span className="font-semibold text-brand-black">
                  {maskedTarget}
                </span>
                .
              </p>

              <div className="max-w-xs">
                <FormField id="contact-change-otp" label="6-Digit Verification Code" required>
                  <Input
                    id="contact-change-otp"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    maxLength={6}
                    inputMode="numeric"
                    required
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="gold" disabled={contactLoading}>
                  {contactLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  Verify & Save Contact
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setChallengeToken(null);
                    setOtp('');
                    setContactError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, KeyRound, Loader2 } from 'lucide-react';
import { OtpChannel } from '@top-one/shared';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { forgotPassword, resetPassword } from '@/lib/api/auth';
import { ApiClientError } from '@/lib/api/client';

export function ForgotPasswordForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [otpChannel, setOtpChannel] = useState<OtpChannel>(OtpChannel.EMAIL);
  const [stepTwo, setStepTwo] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setStatusMessage(null);
    setIsSubmitting(true);

    try {
      const res = await forgotPassword({
        identifier: identifier.trim(),
        otpChannel,
      });
      setStatusMessage(res.message);
      setStepTwo(true);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to send reset request.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword({
        identifier: identifier.trim(),
        otp: otp.trim(),
        newPassword,
        confirmPassword,
      });
      router.push('/login?reset=success');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Password reset failed. Please verify the OTP and password requirements.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
      {!stepTwo ? (
        <form onSubmit={handleRequestReset} className="space-y-5" noValidate>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-brand-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>

          <div>
            <h1 className="font-serif text-3xl font-semibold text-brand-black">
              Reset Password
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Enter your registered email address or mobile number to receive a
              reset verification code.
            </p>
          </div>

          <FormField id="fp-identifier" label="Email or Mobile Number" required>
            <Input
              id="fp-identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="name@example.com or 98XXXXXXXX"
              required
            />
          </FormField>

          <FormField id="fp-channel" label="Delivery Channel">
            <Select
              value={otpChannel}
              onValueChange={(val) => setOtpChannel(val as OtpChannel)}
            >
              <SelectTrigger id="fp-channel" aria-label="Delivery Channel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={OtpChannel.EMAIL}>Email OTP</SelectItem>
                <SelectItem value={OtpChannel.SMS}>SMS OTP</SelectItem>
              </SelectContent>
            </Select>
          </FormField>

          {error ? (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="gold"
            size="lg"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending Request...
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                Send Reset Code
              </>
            )}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleConfirmReset} className="space-y-4" noValidate>
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brand-black">
              Choose a New Password
            </h1>
            {statusMessage ? (
              <p
                role="status"
                className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
              >
                {statusMessage}
              </p>
            ) : null}
          </div>

          <FormField id="rp-otp" label="6-Digit Reset OTP" required>
            <Input
              id="rp-otp"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="text-center font-mono text-lg tracking-[0.35em]"
              required
            />
          </FormField>

          <FormField
            id="rp-new"
            label="New Password"
            hint="8+ chars with uppercase, lowercase, number, and special symbol"
            required
          >
            <Input
              id="rp-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </FormField>

          <FormField id="rp-confirm" label="Confirm New Password" required>
            <Input
              id="rp-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </FormField>

          {error ? (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="gold"
            size="lg"
            className="w-full"
            disabled={isSubmitting || otp.length !== 6}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Updating Password...
              </>
            ) : (
              'Reset Password'
            )}
          </Button>
        </form>
      )}
    </div>
  );
}


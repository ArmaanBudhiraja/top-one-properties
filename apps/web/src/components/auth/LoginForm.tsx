'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { OtpChannel, UserRole } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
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
import {
  loginStepOne,
  OtpChallengeResponse,
  resendOtp,
  verifyLoginOtp,
} from '@/lib/api/auth';
import { ApiClientError } from '@/lib/api/client';
import { sanitizeNextPath } from '@/lib/utils';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuthenticatedUser } = useAuth();
  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const resetSuccess = searchParams.get('reset') === 'success';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otpChannel, setOtpChannel] = useState<OtpChannel>(OtpChannel.EMAIL);
  const [challenge, setChallenge] = useState<OtpChallengeResponse | null>(null);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(
    resetSuccess
      ? 'Your password has been reset. Please sign in with your new password.'
      : null,
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleStepOne(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setInfoMessage(null);
    setIsSubmitting(true);

    try {
      const res = await loginStepOne({
        identifier: identifier.trim(),
        password,
        otpChannel,
      });
      setChallenge(res);
      setCooldown(60);
      setInfoMessage(
        `A 6-digit verification code has been sent to ${res.maskedDestination} via ${res.channel === OtpChannel.EMAIL ? 'email' : 'SMS'}.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to verify credentials. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await verifyLoginOtp({
        challengeToken: challenge.challengeToken,
        otp: otp.trim(),
      });
      // Only mark authenticated after Step 2 OTP succeeds
      setAuthenticatedUser(res.user);
      let destination = nextPath;
      if (res.user.role !== UserRole.OWNER_ADMIN && nextPath.startsWith('/admin')) {
        destination = '/dashboard';
      } else if (res.user.role === UserRole.OWNER_ADMIN && nextPath === '/') {
        destination = '/admin';
      }
      router.push(destination);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Verification failed. Please check the 6-digit code.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (!challenge || cooldown > 0 || isResending) return;
    setError(null);
    setInfoMessage(null);
    setIsResending(true);
    try {
      const updated = await resendOtp(challenge.challengeToken);
      setChallenge(updated);
      setCooldown(60);
      setInfoMessage(
        `A fresh verification code was sent to ${updated.maskedDestination}.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to resend verification code.',
      );
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
      {!challenge ? (
        <form onSubmit={handleStepOne} className="space-y-5" noValidate>
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brand-black">
              Welcome Back
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Sign in with your email or Indian phone number. A one-time
              verification code will be required in Step 2.
            </p>
          </div>

          {infoMessage ? (
            <p
              role="status"
              className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
            >
              {infoMessage}
            </p>
          ) : null}

          <FormField id="login-identifier" label="Email or Mobile Number" required>
            <Input
              id="login-identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="name@example.com or 98XXXXXXXX"
              autoComplete="username"
              required
            />
          </FormField>

          <FormField id="login-password" label="Password" required>
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </FormField>

          <FormField id="login-channel" label="OTP Delivery Channel">
            <Select
              value={otpChannel}
              onValueChange={(val) => setOtpChannel(val as OtpChannel)}
            >
              <SelectTrigger id="login-channel" aria-label="OTP Delivery Channel">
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
                Verifying Credentials...
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                Continue to OTP Verification
              </>
            )}
          </Button>

          <div className="flex items-center justify-between border-t border-neutral-100 pt-4 text-xs text-neutral-600">
            <Link
              href="/forgot-password"
              className="font-medium text-brand-black hover:text-brand-gold hover:underline"
            >
              Forgot password?
            </Link>
            <Link
              href={
                nextPath !== '/'
                  ? `/register?next=${encodeURIComponent(nextPath)}`
                  : '/register'
              }
              className="font-semibold text-brand-gold hover:underline"
            >
              Create Customer Account
            </Link>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5" noValidate>
          <button
            type="button"
            onClick={() => {
              setChallenge(null);
              setOtp('');
              setError(null);
              setInfoMessage(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-brand-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Credentials
          </button>

          <div>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-brand-gold/40 bg-brand-black text-brand-champagne">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="font-serif text-3xl font-semibold text-brand-black">
              Two-Step Verification
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Enter the 6-digit {challenge.channel} code sent to{' '}
              <strong className="text-brand-black">
                {challenge.maskedDestination}
              </strong>
              . You will be signed in once verified.
            </p>
          </div>

          {infoMessage ? (
            <p
              role="status"
              className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
            >
              {infoMessage}
            </p>
          ) : null}

          <FormField id="login-otp" label="6-Digit Verification Code" required>
            <Input
              id="login-otp"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="text-center font-mono text-lg tracking-[0.35em]"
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
                Completing Sign In...
              </>
            ) : (
              'Verify OTP & Sign In'
            )}
          </Button>

          <div className="text-center">
            <button
              type="button"
              disabled={cooldown > 0 || isResending}
              onClick={handleResend}
              className="text-xs font-semibold text-brand-gold hover:underline disabled:cursor-not-allowed disabled:text-neutral-400"
            >
              {isResending
                ? 'Sending verification code...'
                : cooldown > 0
                  ? `Resend code available in ${cooldown}s`
                  : 'Resend Verification Code'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}


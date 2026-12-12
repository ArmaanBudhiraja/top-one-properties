'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { OtpChannel } from '@top-one/shared';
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
  OtpChallengeResponse,
  registerCustomer,
  resendOtp,
  verifyRegistrationOtp,
} from '@/lib/api/auth';
import { ApiClientError } from '@/lib/api/client';
import { sanitizeNextPath } from '@/lib/utils';

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuthenticatedUser } = useAuth();
  const nextPath = sanitizeNextPath(searchParams.get('next'));

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpChannel, setOtpChannel] = useState<OtpChannel>(OtpChannel.EMAIL);
  const [challenge, setChallenge] = useState<OtpChallengeResponse | null>(null);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setInfoMessage(null);

    if (password !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerCustomer({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        confirmPassword,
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
          : 'Unable to create account. Please verify your details.',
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
      const res = await verifyRegistrationOtp({
        challengeToken: challenge.challengeToken,
        otp: otp.trim(),
      });
      setAuthenticatedUser(res.user);
      router.push(nextPath);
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
        <form onSubmit={handleRegister} className="space-y-4" noValidate>
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brand-black">
              Create Customer Account
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Save shortlisted Ambala properties, submit enquiries, and request
              guided site visits.
            </p>
          </div>

          <FormField id="reg-name" label="Full Name" required>
            <Input
              id="reg-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              autoComplete="name"
              required
            />
          </FormField>

          <FormField id="reg-email" label="Email Address" required>
            <Input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              autoComplete="email"
              required
            />
          </FormField>

          <FormField
            id="reg-phone"
            label="Indian Mobile Number"
            hint="10-digit mobile number (with or without +91)"
            required
          >
            <Input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              autoComplete="tel"
              required
            />
          </FormField>

          <FormField
            id="reg-password"
            label="Password"
            hint="8+ chars with uppercase, lowercase, number, and special symbol"
            required
          >
            <Input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </FormField>

          <FormField id="reg-confirm" label="Confirm Password" required>
            <Input
              id="reg-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </FormField>

          <FormField id="reg-channel" label="Verify Account Via">
            <Select
              value={otpChannel}
              onValueChange={(val) => setOtpChannel(val as OtpChannel)}
            >
              <SelectTrigger id="reg-channel" aria-label="Verify Account Via">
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
                Creating Account...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                Register & Send OTP
              </>
            )}
          </Button>

          <p className="border-t border-neutral-100 pt-4 text-center text-xs text-neutral-600">
            Already registered?{' '}
            <Link
              href={
                nextPath !== '/'
                  ? `/login?next=${encodeURIComponent(nextPath)}`
                  : '/login'
              }
              className="font-semibold text-brand-gold hover:underline"
            >
              Sign In
            </Link>
          </p>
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
            Edit Details
          </button>

          <div>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-brand-gold/40 bg-brand-black text-brand-champagne">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="font-serif text-3xl font-semibold text-brand-black">
              Verify Your Contact
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Enter the 6-digit {challenge.channel} OTP sent to{' '}
              <strong className="text-brand-black">
                {challenge.maskedDestination}
              </strong>{' '}
              to activate your account.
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

          <FormField id="reg-otp" label="6-Digit Verification Code" required>
            <Input
              id="reg-otp"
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
                Activating Account...
              </>
            ) : (
              'Verify & Activate Account'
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


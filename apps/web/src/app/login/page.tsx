import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BUSINESS_INFO } from '@top-one/shared';
import { LoginForm } from '@/components/auth/LoginForm';

export const metadata: Metadata = {
  title: 'Sign In',
  description: `Sign in to your ${BUSINESS_INFO.name} account with secure password and OTP verification.`,
};

export default function LoginPage() {
  return (
    <div className="bg-[#F8F7F4] px-4 py-12 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-md">
        <Suspense
          fallback={
            <div className="h-96 animate-pulse rounded-lg border border-neutral-200 bg-white" />
          }
        >
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}


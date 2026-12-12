import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BUSINESS_INFO } from '@top-one/shared';
import { RegisterForm } from '@/components/auth/RegisterForm';

export const metadata: Metadata = {
  title: 'Register',
  description: `Create a verified customer account with ${BUSINESS_INFO.name}.`,
};

export default function RegisterPage() {
  return (
    <div className="bg-[#F8F7F4] px-4 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-md">
        <Suspense
          fallback={
            <div className="h-[520px] animate-pulse rounded-lg border border-neutral-200 bg-white" />
          }
        >
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}


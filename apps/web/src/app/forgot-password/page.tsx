import type { Metadata } from 'next';
import { BUSINESS_INFO } from '@top-one/shared';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Reset Password',
  description: `Reset your ${BUSINESS_INFO.name} customer account password securely via OTP.`,
};

export default function ForgotPasswordPage() {
  return (
    <div className="bg-[#F8F7F4] px-4 py-12 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-md">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}


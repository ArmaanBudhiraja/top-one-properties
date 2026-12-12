'use client';

import Link from 'next/link';
import { Lock, ArrowRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface AuthGateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionLabel: string;
  redirectPath: string;
}

export function AuthGateModal({
  open,
  onOpenChange,
  actionLabel,
  redirectPath,
}: AuthGateModalProps) {
  const encodedNext = encodeURIComponent(redirectPath || '/');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-brand-gold/40 bg-brand-black text-brand-champagne">
            <Lock className="h-5 w-5" />
          </div>
          <DialogTitle>Sign in to continue</DialogTitle>
          <DialogDescription>
            To {actionLabel || 'continue with this action'}, please log in to your
            Top One Properties account or create a free customer account. After
            OTP verification, you will return directly to this page.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Button variant="gold" className="flex-1" asChild>
            <Link
              href={`/login?next=${encodedNext}`}
              onClick={() => onOpenChange(false)}
            >
              Sign In
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" className="flex-1" asChild>
            <Link
              href={`/register?next=${encodedNext}`}
              onClick={() => onOpenChange(false)}
            >
              Create Account
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}


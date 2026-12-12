import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-brand-black text-brand-white hover:bg-brand-charcoal',
        gold:
          'bg-brand-gold text-brand-black font-semibold hover:bg-brand-champagne',
        outline:
          'border border-brand-black/20 bg-transparent text-brand-black hover:border-brand-gold hover:bg-brand-gold/10',
        outlineLight:
          'border border-brand-gold/45 bg-transparent text-brand-white hover:border-brand-champagne hover:bg-brand-gold/15',
        ghost:
          'bg-transparent hover:bg-neutral-100 text-brand-black',
        ghostLight:
          'bg-transparent hover:bg-white/10 text-brand-white',
        destructive:
          'bg-red-700 text-white hover:bg-red-800',
        link:
          'text-brand-gold underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-9 px-3.5 text-xs',
        lg: 'h-12 px-7 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };


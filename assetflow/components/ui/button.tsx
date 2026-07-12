import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none',
          size === 'md' ? 'h-10 px-4 text-sm' : 'h-8 px-3 text-xs',
          variant === 'primary' && 'bg-brand text-white hover:bg-brand-dark',
          variant === 'secondary' && 'bg-white text-ink border border-border hover:bg-brand-light',
          variant === 'ghost' && 'text-ink-muted hover:bg-brand-light hover:text-ink',
          variant === 'danger' && 'bg-status-lost text-white hover:opacity-90',
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

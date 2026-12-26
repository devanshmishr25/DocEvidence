import React from 'react';
import { clsx } from 'clsx';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#2563EB] text-white hover:bg-[#1D4ED8] border border-transparent shadow-xs',
    secondary:
      'bg-[#EFF6FF] text-[#2563EB] hover:bg-blue-100/80 border border-blue-200/80',
    outline:
      'bg-white text-[#0F172A] hover:bg-slate-50 border border-[#E2E8F0] shadow-2xs',
    ghost:
      'bg-transparent text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] border border-transparent',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 border border-transparent shadow-xs',
    dark:
      'bg-[#0B0F19] text-white hover:bg-[#1E293B] border border-transparent shadow-xs',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs rounded-none',
    md: 'px-4 py-2 text-sm rounded-none',
    lg: 'px-5 py-2.5 text-sm rounded-none',
  };

  return (
    <button
      disabled={disabled || loading}
      className={clsx(
        'inline-flex cursor-pointer items-center justify-center gap-2 font-medium transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-55',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}

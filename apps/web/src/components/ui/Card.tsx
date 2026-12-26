import React from 'react';
import { clsx } from 'clsx';

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'rounded-none border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(11,15,25,0.03)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none bg-[#F1F5F9] text-[#2563EB]">
            {icon}
          </div>
        )}
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[#0B0F19]">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-[#64748B]">{description}</p>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

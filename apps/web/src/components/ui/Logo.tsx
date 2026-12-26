import { Link } from 'react-router-dom';

export function LogoMark({ className = 'h-7 w-auto' }: { className?: string }) {
  return (
    <img
      src="/images/brand-icon.png"
      alt="DocEvidence"
      className={`shrink-0 select-none object-contain ${className}`}
    />
  );
}

export function Logo({
  to = '/',
  size = 'md',
}: {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'light' | 'dark';
}) {
  const heightClass = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-9 sm:h-10' : 'h-8';
  return (
    <Link to={to} className="inline-flex shrink-0 items-center focus:outline-none">
      <img
        src="/images/brand-logo.png"
        alt="DocEvidence"
        className={`w-auto select-none object-contain ${heightClass}`}
      />
    </Link>
  );
}

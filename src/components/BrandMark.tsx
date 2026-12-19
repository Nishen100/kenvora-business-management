interface BrandMarkProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md';
  showTagline?: boolean;
}

export function BrandMark({
  variant = 'dark',
  size = 'md',
  showTagline = true,
}: BrandMarkProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#0B1F3A]';
  const taglineColor = variant === 'light' ? 'text-slate-300' : 'text-slate-500';
  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';
  const textSize = size === 'sm' ? 'text-xl' : 'text-2xl';
  const taglineSize = size === 'sm' ? 'text-[11px] mt-0.5' : 'text-xs mt-1';

  return (
    <span className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 select-none ${textColor}`}>
      <svg
        className={`${boxSize} shrink-0`}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="7"
          fill={variant === 'light' ? '#122E54' : '#0B1F3A'}
        />
        <path
          d="M9.5 8V24M9.5 16L18.5 8M13.5 12.5L21.5 24"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="9.5" r="2.2" fill="#0D9488" />
      </svg>
      <span className="flex flex-col items-start leading-none">
        <span className={`font-display font-bold tracking-tight leading-none ${textSize}`}>
          KENVORA
        </span>
        {showTagline && (
          <span className={`font-medium tracking-normal leading-tight ${taglineSize} ${taglineColor}`}>
            Your business. Your control.
          </span>
        )}
      </span>
    </span>
  );
}

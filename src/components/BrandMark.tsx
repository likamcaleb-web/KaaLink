import React from 'react';

interface BrandMarkProps {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 28,
  showWordmark = true,
  inverted = false,
}) => {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 rounded-lg"
      >
        <rect width="64" height="64" rx="14" fill="#101B2B" />
        <path
          d="M21 34V25.5L32 16L43 25.5V34"
          stroke="#35D6B0"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25.5" cy="39.5" r="8.5" stroke="#35D6B0" strokeWidth="3.8" />
        <circle cx="38.5" cy="39.5" r="8.5" stroke="#F4F6F8" strokeWidth="3.8" />
      </svg>
      {showWordmark && (
        <span
          className={`font-display text-lg font-bold tracking-tight ${
            inverted ? 'text-[#F4F6F8]' : 'text-[#101B2B] dark:text-[#F4F6F8]'
          }`}
        >
          KaaLink
        </span>
      )}
    </span>
  );
};

import React from 'react';

export function SmartBillLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="SmartBill AI logo"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id="sb-logo-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#172554" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="sb-logo-fold" x1="22" y1="9" x2="28" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#sb-logo-bg)" />
      {/* Stylized Invoice Sheet */}
      <path
        d="M12 10.5C12 9.67157 12.6716 9 13.5 9H22.2L28 14.8V29.5C28 30.3284 27.3284 31 26.5 31H13.5C12.6716 31 12 30.3284 12 29.5V10.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M22.2 9L28 14.8H23.7C22.8716 14.8 22.2 14.1284 22.2 13.3V9Z"
        fill="url(#sb-logo-fold)"
      />
      {/* Ledger Bars & Settled Check */}
      <rect x="15" y="17.5" width="9.5" height="2.2" rx="1.1" fill="#172554" />
      <rect x="15" y="21.5" width="6.5" height="2.2" rx="1.1" fill="#60A5FA" />
      <path
        d="M15.2 26.2L17.4 28.2L22.2 23.6"
        stroke="#16A34A"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Smart AI Node Accent */}
      <circle cx="30.5" cy="9.5" r="2.3" fill="#60A5FA" />
    </svg>
  );
}

import type { CSSProperties } from "react";

export default function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="postflow-mark-gradient" x1="7" y1="5" x2="39" y2="42" gradientUnits="userSpaceOnUse"><stop stopColor="#168BFF"/><stop offset="1" stopColor="#0752C7"/></linearGradient></defs>
      <path d="M9 40V8h17.2C36.2 8 42 13.1 42 21.1c0 8.2-6 13.2-15.8 13.2H19V40H9Zm10-14.2h7.1c3.9 0 6-1.6 6-4.7 0-3-2.1-4.6-6-4.6H19v9.3Z" fill="url(#postflow-mark-gradient)"/>
      <path d="M19 34.3c5.2-.2 9.5-1.5 13.2-4.2" stroke="#31B7F4" strokeWidth="2.8" strokeLinecap="round"/>
    </svg>
  );
}

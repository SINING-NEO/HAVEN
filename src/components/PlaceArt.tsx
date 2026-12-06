import type { ReactNode } from "react";

const scenes: Record<string, ReactNode> = {
  cafe: (
    <>
      <rect x="70" y="78" width="500" height="16" rx="4" fill="#C4784A" />
      <rect x="110" y="94" width="14" height="36" fill="#8A6232" />
      <rect x="516" y="94" width="14" height="36" fill="#8A6232" />
      <circle cx="190" cy="66" r="14" fill="#FFFCF7" stroke="#C4784A" />
      <circle cx="320" cy="62" r="16" fill="#FFFCF7" stroke="#8A6232" />
      <circle cx="450" cy="68" r="12" fill="#FFFCF7" stroke="#C4784A" />
    </>
  ),
  garden: (
    <>
      <rect x="80" y="96" width="480" height="10" rx="5" fill="#3F6B58" />
      <path d="M160 96 C160 60 210 52 210 96" fill="#3F6B58" />
      <path d="M300 96 C300 48 370 44 370 96" fill="#2E5344" />
      <path d="M450 96 C450 64 500 58 500 96" fill="#3F6B58" />
      <rect x="250" y="88" width="70" height="10" rx="3" fill="#8A6232" />
    </>
  ),
  lounge: (
    <>
      <rect x="120" y="78" width="400" height="36" rx="16" fill="#5C6B8A" />
      <rect x="150" y="70" width="90" height="22" rx="10" fill="#FFFCF7" />
      <rect x="400" y="70" width="90" height="22" rx="10" fill="#FFFCF7" />
      <rect x="160" y="114" width="16" height="22" fill="#8A6232" />
      <rect x="464" y="114" width="16" height="22" fill="#8A6232" />
    </>
  ),
  study: (
    <>
      <rect x="90" y="84" width="460" height="14" rx="3" fill="#3E5C57" />
      <rect x="120" y="98" width="12" height="30" fill="#8A6232" />
      <rect x="508" y="98" width="12" height="30" fill="#8A6232" />
      <rect x="180" y="62" width="70" height="22" rx="2" fill="#FFFCF7" stroke="#3E5C57" />
      <rect x="290" y="58" width="80" height="26" rx="2" fill="#FFFCF7" stroke="#3E5C57" />
      <rect x="400" y="64" width="60" height="20" rx="2" fill="#FFFCF7" stroke="#3E5C57" />
    </>
  ),
  campfire: (
    <>
      <ellipse cx="320" cy="108" rx="90" ry="12" fill="#8A6232" />
      <path d="M320 100 C300 78 308 58 320 48 C332 58 340 78 320 100" fill="#B85C38" />
      <path d="M320 96 C312 80 316 68 320 60 C324 68 328 80 320 96" fill="#C4784A" />
      <rect x="250" y="104" width="28" height="8" rx="2" fill="#5C534C" transform="rotate(-20 250 104)" />
      <rect x="360" y="100" width="28" height="8" rx="2" fill="#5C534C" transform="rotate(18 360 100)" />
    </>
  ),
};

export function PlaceArt({ slug }: { slug: string }) {
  return (
    <svg viewBox="0 0 640 150" className="h-24 w-full" aria-hidden="true">
      <rect width="640" height="150" fill="#F3E4D4" />
      {scenes[slug] ?? scenes.cafe}
    </svg>
  );
}

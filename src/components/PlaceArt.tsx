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

// Draw at the size of a lobby thumbnail: shrinking or cropping the panoramic
// room art loses the ends of the sofa, bench, and desk on a phone.
const stamps: Record<string, [string, ReactNode]> = {
  cafe: ["#f3e2cf", <>
    <path d="M37 24h4a6 6 0 0 1 0 12h-4" fill="none" stroke="#925937" strokeWidth="3" />
    <path d="M15 22h23v10a11.5 11.5 0 0 1-23 0Z" fill="#b87953" />
    <path d="M12 46h36M23 18q-3-3 0-7m7 7q-3-3 0-7" fill="none" stroke="#925937" strokeWidth="2" />
  </>],
  garden: ["#e2ecdc", <>
    <circle cx="42" cy="21" r="10" fill="#8dab8a" /><path d="M42 25v15" stroke="#49705b" strokeWidth="2" />
    <rect x="11" y="28" width="31" height="6" rx="2" fill="#64866b" /><rect x="9" y="36" width="35" height="4" rx="2" fill="#446955" />
    <path d="M14 39v7m25-7v7" stroke="#685345" strokeWidth="3" />
  </>],
  lounge: ["#e6e6ee", <>
    <rect x="12" y="22" width="36" height="17" rx="6" fill="#818ca7" />
    <path d="M9 29q4-3 7 0l2 5h24l2-5q3-3 7 0v12H9Z" fill="#536483" />
    <path d="M14 41v4m32-4v4" stroke="#715741" strokeWidth="3" />
    <rect x="17" y="25" width="8" height="7" rx="2" fill="#f3e3d0" transform="rotate(-8 21 29)" />
  </>],
  study: ["#dde9e3", <>
    <path d="M9 34h42v5H9Z" fill="#59766c" /><path d="M14 39v8m32-8v8" stroke="#79593e" strokeWidth="3" />
    <path d="M14 21q9-2 15 3 6-5 15-3v11q-9-1-15 3-6-4-15-3Z" fill="#fff9e9" stroke="#658275" strokeWidth="1.6" />
    <path d="M29 24v10" stroke="#658275" strokeWidth="1.4" />
  </>],
  campfire: ["#f5e3d5", <>
    <path d="M23 18q7-14 14 0" fill="none" stroke="#6e5346" strokeWidth="2.5" />
    <path d="M20 18h20l-3 5H23ZM20 44h20v5H20Z" fill="#6e5346" />
    <rect x="22" y="23" width="16" height="21" rx="5" fill="#e8a33d" stroke="#6e5346" strokeWidth="2" />
    <path d="M30 28q7 9 0 12-7-3 0-12Z" fill="#fff0b8" />
  </>],
};

// Wall and floor details behind each signature object.
const rooms: Record<string, ReactNode> = {
  cafe: <path d="M-14 12h22M52 12h22M-10 12V7h6v5M56 12V6h5v6M-8 52V34h12v18" fill="none" stroke="#a97f60" strokeWidth="2" />,
  garden: <path d="M-10 52V30m80 22V26M-10 36q-10-12 0-18 10 6 0 18M70 32q-11-13 0-20 11 7 0 20" fill="#8dab8a" stroke="#49705b" strokeWidth="2" />,
  lounge: <path d="M-8 52V20m-7 4 3-10h8l3 10ZM56 10h18v14H56Z" fill="#f3e3d0" stroke="#536483" strokeWidth="2" />,
  study: <path d="M-16 22h24M-12 22V10m5 12V13m5 9V9M54 8h20v20H54Zm10 0v20" fill="none" stroke="#59766c" strokeWidth="2" />,
  campfire: <path d="m-12 52 10-26 10 26ZM52 46h24v6H52ZM60 10h1m10 8h1M-8 12h1" fill="#a9785c" stroke="#6e5346" strokeWidth="2" />,
};

export function PlaceStamp({ slug }: { slug: string }) {
  const [paper, motif] = stamps[slug] ?? stamps.cafe;
  return (
    <svg aria-hidden="true" viewBox="-20 0 100 60" preserveAspectRatio="xMidYMax meet" className="block h-full w-full" style={{ background: paper }} strokeLinecap="round" strokeLinejoin="round">
      <path d="M-60 50h180v30H-60Z" fill="#d6b797" />
      {rooms[slug] ?? rooms.cafe}
      {motif}
    </svg>
  );
}

export function Barista() {
  return (
    <svg aria-hidden="true" viewBox="0 0 60 60" className="block h-full w-full">
      <rect width="60" height="60" fill="#f3e2cf" />
      <path d="M10 60q2-23 20-23t20 23Z" fill="#3e5c57" />
      <path d="M22 44h16l3 16H19Z" fill="#c4784a" />
      <circle cx="30" cy="25" r="13" fill="#c99572" />
      <path d="M16 25q0-18 15-17t13 17q-10-1-16-9-4 7-12 9Z" fill="#3b2a22" />
      <path d="M25 27h1m8 0h1M26 32q4 3 8 0" fill="none" stroke="#1f1a17" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

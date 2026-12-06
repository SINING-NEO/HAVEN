export const avatarTones: Record<string, string> = {
  harbor: "#5C6B8A",
  kettle: "#C4784A",
  moss: "#3F6B58",
  lantern: "#B85C38",
  paper: "#8A6232",
  pebble: "#3E5C57",
  fern: "#2F6B4F",
  cup: "#1E3A5F",
};

export function Avatar({ name, label }: { name: string; label?: string }) {
  const tone = avatarTones[name] ?? "#5C534C";
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-11 w-11 shrink-0 rounded-full"
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="32" cy="32" r="32" fill={tone} />
      <circle cx="32" cy="26" r="10" fill="#FFFCF7" />
      <path d="M14 54c4-10 12-14 18-14s14 4 18 14" fill="#FFFCF7" />
    </svg>
  );
}

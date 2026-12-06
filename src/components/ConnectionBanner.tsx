import { useEffect, useState } from "react";

export function ConnectionBanner({ context }: { context: string }) {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const markOnline = () => setOnline(true);
    const markOffline = () => setOnline(false);
    window.addEventListener("online", markOnline);
    window.addEventListener("offline", markOffline);
    return () => {
      window.removeEventListener("online", markOnline);
      window.removeEventListener("offline", markOffline);
    };
  }, []);

  if (online) return null;

  return (
    <p className="mt-4 rounded-xl bg-warn/10 px-3 py-3" role="status">
      You’re offline. {context}
    </p>
  );
}

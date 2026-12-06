import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { isConfigured, supabase } from "./supabase";
import type { Profile } from "./types";

type SessionState = {
  configured: boolean;
  ready: boolean;
  profileReady: boolean;
  session: Session | null;
  profile: Profile | null;
  isStaff: boolean;
  setProfile: (profile: Profile | null) => void;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isConfigured);
  const [loadedUserId, setLoadedUserId] = useState<string | "none" | null>(
    isConfigured ? null : "none",
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isStaff, setIsStaff] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    if (!session) {
      setProfile(null);
      setIsStaff(false);
      setLoadedUserId("none");
      return;
    }
    const userId = session.user.id;
    const client = supabase;
    if (!client) return;
    let active = true;
    setLoadedUserId((current) => (current === userId ? current : null));
    setProfile((current) => (current?.id === userId ? current : null));
    const load = async (attempt: number) => {
      const [profileResult, staffResult] = await Promise.all([
        client
          .from("profiles")
          .select("id, pseudonym, avatar_key, age_band, status, cafe_opened_at")
          .eq("id", userId)
          .maybeSingle(),
        client.rpc("is_staff"),
      ]);
      if (!active) return;
      const failed = Boolean(profileResult.error || staffResult.error);
      if ((failed || !profileResult.data) && attempt < 3) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        if (!active) return;
        return load(attempt + 1);
      }
      if (failed) return;
      setProfile((profileResult.data as Profile | null) ?? null);
      setIsStaff(staffResult.data === true);
      setLoadedUserId(userId);
    };
    void load(0);
    return () => {
      active = false;
    };
  }, [session]);

  const profileReady = session
    ? loadedUserId === session.user.id
    : loadedUserId === "none";

  const value = useMemo<SessionState>(
    () => ({
      configured: isConfigured,
      ready,
      profileReady,
      session,
      profile,
      isStaff,
      setProfile,
      signOut: async () => {
        setLoadedUserId(null);
        setProfile(null);
        await supabase?.auth.signOut();
      },
    }),
    [ready, profileReady, session, profile, isStaff],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider missing");
  return value;
}

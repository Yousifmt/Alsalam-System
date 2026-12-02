"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { getAuth, onAuthStateChanged, signOut, User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { app, db } from "@/lib/firebase";

type Role = "admin" | "student" | null;

// ---- shape for user profile pulled from Firestore
type UserProfile = {
  name?: string;
  email?: string;
  courseTag?: string;
  /** the student's batch (for Live Arena games opened for that batch) */
  classId?: string;
} | null;

interface AuthContextType {
  user: User | null;
  role: Role;
  loading: boolean;
  logout: () => void;
  // expose profile so pages can read DB fields (like `name`)
  profile: UserProfile;
}

const auth = getAuth(app);

/** Message shown on the login page after a disabled account is signed out. */
export const AUTH_NOTICE_KEY = "auth:notice";
export const DISABLED_MESSAGE =
  "Your account has been disabled. Please contact Al-Salam Training Center if you think this is a mistake.";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role>(null);
  const [profile, setProfile] = useState<UserProfile>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let stopProfile: (() => void) | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let current: User | null = null;
    let attempts = 0;
    let loaded = false; // the profile was read from the server at least once for this user

    const stopWatching = () => {
      stopProfile?.();
      stopProfile = null;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
    };

    /**
     * Live profile: if an admin disables this account (alone or with its batch)
     * while the student is using the site, they are signed out at once.
     *
     * A tab left open for hours (computer asleep, login token expired) can make this
     * live connection fail. A failed Firestore listener never restarts by itself, so we
     * keep the last known name and role, refresh the login token and listen again —
     * instead of dropping the user to a nameless "student" until the page is reloaded.
     */
    const watchProfile = (u: User) => {
      stopProfile?.();
      stopProfile = onSnapshot(
        doc(db, "users", u.uid),
        (snap) => {
          if (current?.uid !== u.uid) return;
          // offline / just woken up: an empty answer from the local cache is not the truth — wait for the server
          if (!snap.exists() && snap.metadata.fromCache) return;
          attempts = 0;
          const data = snap.exists()
            ? (snap.data() as { role?: string; name?: string; email?: string; courseTag?: string; classId?: string; disabled?: boolean })
            : null;
          if (data?.disabled === true) {
            stopWatching();
            try {
              sessionStorage.setItem(AUTH_NOTICE_KEY, DISABLED_MESSAGE);
              window.dispatchEvent(new Event(AUTH_NOTICE_KEY)); // login form shows it
            } catch {
              /* ignore */
            }
            signOut(auth).finally(() => router.replace("/"));
            return;
          }
          if (data) {
            setRole((data.role as Role) ?? "student");
            setProfile({
              name: data.name ?? undefined,
              email: data.email ?? undefined,
              courseTag: data.courseTag ?? undefined,
              classId: data.classId ?? undefined,
            });
          } else {
            // no profile document for this account
            setRole("student");
            setProfile(null);
          }
          loaded = true;
          setLoading(false);
        },
        (error) => {
          console.warn("Profile connection lost, reconnecting:", error?.code ?? error);
          stopProfile = null;
          if (current?.uid !== u.uid) return;
          attempts += 1;
          // first load that keeps failing: fall back so the page doesn't spin forever
          if (!loaded && attempts >= 4) {
            setRole((r) => r ?? "student");
            setLoading(false);
          }
          const wait = Math.min(30_000, 1_500 * 2 ** (attempts - 1));
          retryTimer = setTimeout(async () => {
            if (current?.uid !== u.uid) return;
            try {
              await u.getIdToken(true); // a fresh token, in case the old one expired
            } catch {
              /* offline: the next try will refresh it */
            }
            watchProfile(u);
          }, wait);
        }
      );
    };

    // back on the tab after a long time: make sure the profile is being watched
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !current || stopProfile) return;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      attempts = 0;
      watchProfile(current);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      stopWatching();
      attempts = 0;
      const sameUser = !!u && current?.uid === u.uid;
      current = u;

      if (!u) {
        loaded = false;
        setUser(null);
        setRole(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(u);
      if (!sameUser) {
        // a different account: forget the previous one's profile
        loaded = false;
        setLoading(true);
        setRole(null);
        setProfile(null);
      }
      watchProfile(u);
    });

    return () => {
      stopWatching();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      unsubscribe();
    };
  }, [router]);

  const logout = () => {
    signOut(auth).then(() => {
      router.push("/");
    });
  };

  return (
    <AuthContext.Provider value={{ user, role, loading, logout, profile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

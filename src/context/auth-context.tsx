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

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      stopProfile?.();
      stopProfile = null;

      if (!u) {
        setUser(null);
        setRole(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setUser(u);

      // Live profile: if an admin disables this account (alone or with its
      // batch) while the student is using the site, they are signed out at once.
      stopProfile = onSnapshot(
        doc(db, "users", u.uid),
        (snap) => {
          const data = snap.exists() ? (snap.data() as any) : null;
          if (data?.disabled === true) {
            stopProfile?.();
            stopProfile = null;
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
            });
          } else {
            // brand-new account: the profile is written right after sign-up
            setRole("student");
            setProfile(null);
          }
          setLoading(false);
        },
        (error) => {
          console.error("Error fetching user role/profile:", error);
          setRole("student");
          setProfile(null);
          setLoading(false);
        }
      );
    });

    return () => {
      stopProfile?.();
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

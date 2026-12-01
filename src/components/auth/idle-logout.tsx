"use client";

import { useEffect, useRef, useState } from "react";
import { getAuth, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";

import { app } from "@/lib/firebase";
import { AUTH_NOTICE_KEY, useAuth } from "@/context/auth-context";
import { IDLE_MESSAGE, IDLE_MINUTES, IDLE_MS, IDLE_WARN_MS, clearActivity, markActivity, readLastActivity } from "@/lib/session";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** what counts as "the user is here" */
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
/** write the activity time at most this often (it is shared through localStorage) */
const WRITE_EVERY_MS = 10_000;

/**
 * Signs the user out after IDLE_MINUTES without any activity in any tab,
 * with an "Are you still there?" warning one minute before.
 */
export function IdleLogout() {
  const { user } = useAuth();
  const router = useRouter();
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const signingOut = useRef(false);

  useEffect(() => {
    if (!user) {
      setSecondsLeft(null);
      signingOut.current = false;
      return;
    }

    // signed in from an older version of the site (no time saved yet): start counting now
    if (!readLastActivity()) markActivity();

    let lastWrite = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastWrite < WRITE_EVERY_MS) return;
      lastWrite = now;
      markActivity(now);
    };

    const signOutIdle = () => {
      if (signingOut.current) return;
      signingOut.current = true;
      setSecondsLeft(null);
      try {
        sessionStorage.setItem(AUTH_NOTICE_KEY, IDLE_MESSAGE); // the login page explains why
      } catch {
        /* ignore */
      }
      clearActivity();
      signOut(getAuth(app)).finally(() => router.replace("/"));
    };

    const check = () => {
      const idle = Date.now() - readLastActivity();
      if (idle >= IDLE_MS) return signOutIdle();
      setSecondsLeft(idle >= IDLE_MS - IDLE_WARN_MS ? Math.ceil((IDLE_MS - idle) / 1000) : null);
    };

    check(); // e.g. the browser was reopened the next day
    const timer = setInterval(check, 1000);
    const onVisible = () => document.visibilityState === "visible" && check(); // e.g. the computer woke up
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity, { capture: true }));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, router]);

  if (secondsLeft === null) return null;
  const mm = Math.floor(secondsLeft / 60);
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-accent" /> Are you still there?
          </AlertDialogTitle>
          <AlertDialogDescription>
            For your security you will be signed out after {IDLE_MINUTES} minutes without activity. Signing out in{" "}
            <b className="font-mono text-foreground">
              {mm}:{ss}
            </b>
            .
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={() => {
              signingOut.current = true;
              clearActivity();
              signOut(getAuth(app)).finally(() => router.replace("/"));
            }}
          >
            Sign out now
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              markActivity();
              setSecondsLeft(null);
            }}
          >
            Stay signed in
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

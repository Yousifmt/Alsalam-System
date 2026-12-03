"use client";

import { useEffect } from "react";
import { kickFirestore } from "@/services/live-service";

/**
 * Keeps the live connection awake: when the page comes back to the screen after a while
 * (laptop opened, tab switched back, browser un-froze the tab) or the internet comes back,
 * the Firestore connection restarts straight away instead of waiting — no refresh needed.
 * It only listens to a few browser events, so it costs nothing while the page is open.
 */
export function useLiveWake() {
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 10000) void kickFirestore();
    };
    const wake = () => void kickFirestore();
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("resume", wake); // the browser un-froze a background tab
    window.addEventListener("online", wake);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("resume", wake);
      window.removeEventListener("online", wake);
    };
  }, []);
}

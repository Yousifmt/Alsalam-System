/**
 * Sign-out after inactivity (security: shared computers at the center).
 * The time of the last activity is kept in localStorage, so every open tab shares it:
 * working in one tab keeps the others signed in, and a browser reopened the next day
 * signs out straight away.
 */

/** minutes without any activity before signing out */
export const IDLE_MINUTES = 60;
export const IDLE_MS = IDLE_MINUTES * 60 * 1000;
/** the "Are you still there?" warning shows this long before */
export const IDLE_WARN_MS = 60 * 1000;

export const LAST_ACTIVITY_KEY = "auth:lastActivity";
export const IDLE_MESSAGE = `You were signed out after ${IDLE_MINUTES} minutes without activity. Please log in again.`;

export function readLastActivity(): number {
  try {
    return Number(localStorage.getItem(LAST_ACTIVITY_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** remember "the user is active now" (called on activity, and right before logging in) */
export function markActivity(at = Date.now()) {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(at));
  } catch {
    /* private mode: the idle check then only runs in this tab's memory */
  }
}

export function clearActivity() {
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    /* ignore */
  }
}

"use client";

import { getAuth } from "firebase/auth";
import { app } from "@/lib/firebase";

/** Current user's Firebase ID token (sent to protected server routes). */
export async function getIdToken(): Promise<string> {
  const u = getAuth(app).currentUser;
  if (!u) throw new Error("You are signed out. Please log in again.");
  return u.getIdToken();
}

/** fetch() that adds "Authorization: Bearer <ID token>". */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await getIdToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Loader2, Mail, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import { authFetch } from "@/lib/client-auth";

/** Admin only: the student's login. Students can't change these themselves. */
export function StudentAccountCard({ uid, name, email, onEmailChanged }: { uid: string; name: string; email: string; onEmailChanged: (email: string) => void }) {
  const { toast } = useToast();
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailError, setEmailError] = useState("");

  const call = async (body: object) => {
    const res = await authFetch(`/api/admin/students/${uid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error ?? "Something went wrong.");
    return data as { password?: string; email?: string };
  };

  const resetPassword = async () => {
    setBusy(true);
    try {
      const { password } = await call({ action: "reset-password" });
      setConfirmReset(false);
      setNewPassword(password ?? null);
    } catch (e) {
      setConfirmReset(false);
      toast({ variant: "destructive", title: "Could not reset the password", description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const changeEmail = async () => {
    setEmailError("");
    setBusy(true);
    try {
      const r = await call({ action: "change-email", email: emailInput });
      onEmailChanged(r.email ?? emailInput.trim().toLowerCase());
      setEmailOpen(false);
      toast({ title: "Email changed", description: `${name} now logs in with the new email.` });
    } catch (e) {
      setEmailError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copyLogin = async () => {
    try {
      await navigator.clipboard.writeText(`${email}\t${newPassword}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <>
      <div className="flex h-full flex-col rounded-xl border bg-card p-6 text-card-foreground shadow-sm">
        <h3 className="flex items-center gap-2 text-2xl font-semibold leading-none tracking-tight">
          <KeyRound className="text-accent" /> Login
        </h3>
        <p className="mt-1.5 text-sm text-muted-foreground">Only you can change these.</p>
        <div className="mt-4 break-all rounded-lg bg-muted/60 px-3 py-2 text-sm" dir="ltr">
          {email}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="mr-1.5 h-4 w-4" /> Reset password
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => {
              setEmailInput(email);
              setEmailError("");
              setEmailOpen(true);
            }}
          >
            <Mail className="mr-1.5 h-4 w-4" /> Change email
          </Button>
        </div>
      </div>

      {/* confirm reset */}
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset {name}&apos;s password?</AlertDialogTitle>
            <AlertDialogDescription>A new password is created and the old one stops working at once. You will see the new one next.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                resetPassword();
              }}
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* the new password */}
      <Dialog open={newPassword !== null} onOpenChange={(o) => !o && setNewPassword(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New password for {name}</DialogTitle>
            <DialogDescription>Give it to the student now. It is not shown again.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-xl bg-muted/60 p-4 text-sm" dir="ltr">
            <div>
              <span className="text-muted-foreground">Email: </span>
              {email}
            </div>
            <div>
              <span className="text-muted-foreground">Password: </span>
              <span className="rounded-md bg-background px-2 py-0.5 font-mono text-base font-semibold">{newPassword}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={copyLogin}>
              {copied ? <Check className="mr-2 h-4 w-4 text-emerald-600" /> : <Copy className="mr-2 h-4 w-4" />}
              Copy
            </Button>
            <Button onClick={() => setNewPassword(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* change email */}
      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change login email</DialogTitle>
            <DialogDescription>
              {name} will log in with the new email from now on. The password and all their results stay the same.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="new-email">New email</Label>
            <Input id="new-email" type="email" dir="ltr" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} autoComplete="off" />
            {emailError && <p className="text-sm text-destructive">{emailError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={changeEmail} disabled={busy || !emailInput.trim() || emailInput.trim().toLowerCase() === email.toLowerCase()}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

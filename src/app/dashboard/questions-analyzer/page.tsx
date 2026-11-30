"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { db } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrainCircuit, Cpu, ExternalLink, Loader2, Shield } from "lucide-react";
import { IconTile } from "@/components/dashboard/page-header";

/* ────────────────────────────────────────────────────────────────────────────
   Course + password setup (same codes used elsewhere)
──────────────────────────────────────────────────────────────────────────── */
type StudentCourseTag = "security+" | "a+";
const COURSE_PASSWORDS: Record<StudentCourseTag, string> = {
  "security+": "sy0-701",
  "a+": "202-1201",
};

const ANALYSERS: {
  id: StudentCourseTag;
  name: string;
  href: string;
  icon: typeof Shield;
}[] = [
  {
    id: "security+",
    name: "Security+",
    href: "https://al-salam-questions-analyzer.vercel.app/",
    icon: Shield,
  },
  {
    id: "a+",
    name: "A+",
    href: "https://al-salam-questions-analyzer-a.vercel.app/",
    icon: Cpu,
  },
];

export default function QuestionsAnalyzerPage() {
  const { role, user } = useAuth();

  const [courseTag, setCourseTag] = useState<StudentCourseTag | null>(null);
  const [loading, setLoading] = useState(true);

  // first-time chooser
  const [showChooser, setShowChooser] = useState(false);
  const [pwDialogOpen, setPwDialogOpen] = useState(false);
  const [pendingCourse, setPendingCourse] = useState<StudentCourseTag | null>(null);
  const [pwInput, setPwInput] = useState("");
  const [pwSubmitting, setPwSubmitting] = useState(false);

  // Load student's saved course tag (Security+ or A+). If none → show chooser.
  useEffect(() => {
    const run = async () => {
      try {
        if (role === "student" && user) {
          const snap = await getDoc(doc(db, "users", user.uid));
          const data: { courseTag?: string } = snap.exists() ? (snap.data() as { courseTag?: string }) : {};
          const tag = data?.courseTag;
          if (tag === "security+" || tag === "a+") {
            setCourseTag(tag);
            setShowChooser(false);
          } else {
            setCourseTag(null);
            setShowChooser(true); // ← show chooser if not chosen yet
          }
        }
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [role, user]);

  async function submitPassword() {
    if (!pendingCourse || !user) return;
    setPwSubmitting(true);
    try {
      const expected = COURSE_PASSWORDS[pendingCourse].toLowerCase().trim();
      const given = pwInput.toLowerCase().trim();
      if (expected !== given) {
        setPwSubmitting(false);
        return alert("Incorrect code. Please try again.");
      }
      await updateDoc(doc(db, "users", user.uid), { courseTag: pendingCourse });
      setCourseTag(pendingCourse);
      setShowChooser(false);
      setPwDialogOpen(false);
    } catch (e) {
      console.error(e);
      alert("Failed to save your course. Please try again.");
    } finally {
      setPwSubmitting(false);
    }
  }

  const isSecurityStudent = role === "student" && courseTag === "security+";
  const isAPlusStudent = role === "student" && courseTag === "a+";
  const visible = ANALYSERS.filter((a) => role === "admin" || (a.id === "security+" && isSecurityStudent) || (a.id === "a+" && isAPlusStudent));

  return (
    <div className="flex min-h-[calc(100vh-10rem)] flex-col items-center justify-center py-8">
      <div className="w-full max-w-3xl text-center">
        {/* title */}
        <div className="mx-auto mb-10 flex max-w-xl flex-col items-center">
          <IconTile icon={BrainCircuit} className="h-16 w-16 rounded-[1.25rem] [&>svg]:h-8 [&>svg]:w-8" />
          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">Al-Salam</p>
          <h1 className="mt-1 font-headline text-3xl font-bold tracking-tight md:text-4xl">Questions Analyser</h1>
          <div className="mx-auto mt-4 h-px w-16 bg-gradient-to-r from-transparent via-accent to-transparent" />
          <p className="mt-4 text-muted-foreground">Open the analyser for your course. It opens in a new tab.</p>
        </div>

        {role === "student" && loading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-accent" />
          </div>
        ) : role === "student" && showChooser ? (
          /* the student has not chosen a course yet */
          <div className="mx-auto w-full max-w-xl rounded-3xl border border-border/70 bg-card p-8 shadow-xl shadow-[hsl(230_50%_25%/0.08)]">
            <h2 className="font-headline text-lg font-bold">Choose Your Course</h2>
            <p className="mt-1 text-sm text-muted-foreground">Select your course and enter the access code once. It will be saved to your profile.</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {ANALYSERS.map((a) => (
                <Button
                  key={a.id}
                  className="h-12 flex-1 rounded-xl"
                  onClick={() => {
                    setPendingCourse(a.id);
                    setPwInput("");
                    setPwDialogOpen(true);
                  }}
                >
                  <a.icon className="mr-2 h-4 w-4" />
                  {a.name}
                </Button>
              ))}
            </div>

            {/* access code dialog */}
            <Dialog open={pwDialogOpen} onOpenChange={setPwDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Enter Access Code ({pendingCourse === "a+" ? "A+" : "Security+"})</DialogTitle>
                </DialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="course-code">Code (case-insensitive)</Label>
                  <Input
                    id="course-code"
                    placeholder={pendingCourse === "a+" ? "202-1201" : "sy0-701"}
                    value={pwInput}
                    onChange={(e) => setPwInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submitPassword()}
                    autoFocus
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setPwDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={submitPassword} disabled={pwSubmitting}>
                    {pwSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Unlock
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        ) : visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">No analyser is available for your account yet.</p>
        ) : (
          /* the analyser(s) this user can open */
          <div className={`mx-auto grid w-full gap-6 ${visible.length > 1 ? "sm:grid-cols-2" : "max-w-sm"}`}>
            {visible.map((a) => (
              <a
                key={a.id}
                href={a.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex flex-col items-center overflow-hidden rounded-3xl border border-border/70 bg-card px-8 pb-8 pt-10 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-2xl hover:shadow-[hsl(230_50%_25%/0.12)]"
              >
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[hsl(230_50%_28%)] via-accent to-[hsl(230_50%_28%)] opacity-70 transition-opacity group-hover:opacity-100"
                />
                <IconTile icon={a.icon} className="h-14 w-14 [&>svg]:h-7 [&>svg]:w-7" />
                <span className="mt-5 font-headline text-xl font-bold tracking-tight">{a.name}</span>
                <span className="mt-1 text-sm text-muted-foreground">Questions Analyser</span>
                <span className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-md transition-colors group-hover:bg-accent group-hover:text-accent-foreground">
                  Open analyser
                  <ExternalLink className="h-4 w-4" />
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

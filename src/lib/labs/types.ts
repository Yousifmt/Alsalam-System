/* =========================================================
 * Labs — shared types
 * ========================================================= */

/** One line printed in the lab terminal. */
export type TermLine = {
  kind: "cmd" | "out" | "err" | "ok" | "info";
  text: string;
};

/** Things a command did — used to auto-check tasks and drive the diagrams. */
export type LabEvent =
  | { type: "cat"; file: string }
  | { type: "write"; file: string }
  | { type: "diff"; a: string; b: string; differs: boolean }
  | { type: "hash"; alg: string; input: string; output: string; file?: string }
  | {
      type: "enc";
      decrypt: boolean;
      ok: boolean;
      pass: string;
      inFile?: string;
      outFile?: string;
      /** plaintext (encrypt input / successful decrypt output) */
      plaintext?: string;
    }
  | { type: "genpkey"; out?: string }
  | { type: "pubout"; keyFile: string; out?: string }
  | {
      type: "pkeyutl";
      decrypt: boolean;
      ok: boolean;
      keyFile: string;
      /** true when the key given was a PUBLIC key */
      publicKey: boolean;
      inFile?: string;
      outFile?: string;
      plaintext?: string;
      /** encrypt only: the input was too big for the RSA key */
      tooLarge?: boolean;
      size?: number;
    }
  | { type: "sign"; file: string; keyFile: string; out?: string }
  | { type: "verify"; file: string; sigFile: string; keyFile: string; ok: boolean }
  | { type: "x509"; file: string; fingerprint?: string }
  | {
      type: "john";
      file: string;
      format: string;
      cracked: { user: string; password: string }[];
      total: number;
      guesses: number;
      ms: number;
    }
  | { type: "submit"; value: string }
  | { type: "rand"; bytes: number }
  | { type: "csr"; keyFile: string; subject: string; out?: string }
  | { type: "csr-view"; file: string; subject: string }
  | { type: "grep"; pattern: string; file?: string; found: boolean; lines: string[] }
  | { type: "strings"; file: string; found: string[] }
  | { type: "soc"; kind: string; ok: boolean; info?: SocInfo }
  /** Lesson 8 application / web-application vulnerability lab */
  | { type: "web"; kind: string; ok: boolean; info?: SocInfo }
  /** Lesson 13 attack lab (malware, network, physical, wireless, password, crypto, application attacks) */
  | { type: "atk"; kind: string; ok: boolean; info?: SocInfo }
  /** Lessons 14–16 governance, risk & compliance (GRC) lab */
  | { type: "gov"; kind: string; ok: boolean; info?: SocInfo }
  | {
      type: "net";
      kind: NetKind;
      ok: boolean;
      src?: string;
      dst?: string;
      port?: number;
      /** node ids the packet travels through (for the network animation) */
      path?: string[];
      /** node id where the traffic was stopped */
      blockedAt?: string;
      info?: Record<string, string | number | boolean | string[]>;
    };

/** Generic event for interactive SOC labs (Lessons 11–12). */
export type SocInfo = Record<string, string | number | boolean | string[]>;

export type NetKind =
  | "ipcalc" | "ping" | "traceroute" | "nmap" | "rule" | "packet" | "conntrack"
  | "plug" | "dot1x" | "http" | "sensor" | "lb" | "tcpdump" | "ipsec" | "keygen" | "ssh" | "assign";

/* ---------------- Shell command plumbing ---------------- */

export interface CmdIO {
  args: string[];
  stdin: Uint8Array | null;
  env: ShellEnv;
}
export interface CmdOut {
  stdout?: Uint8Array;
  tone?: "ok" | "err";
  msgs?: TermLine[];
  events?: LabEvent[];
  clear?: boolean;
}
export type ShellCommand = (io: CmdIO) => Promise<CmdOut>;

/** Virtual machine state for one challenge. */
export interface ShellEnv {
  files: Record<string, Uint8Array>;
  /** hidden facts the engine/diagrams need */
  meta: Record<string, string>;
  /** Lab-specific commands (e.g. a simulated network). They override built-ins. */
  commands?: Record<string, ShellCommand>;
  /** Lab-specific `help` text and `man` pages */
  help?: string;
  manPages?: Record<string, string>;
  /** Live simulator state, read by interactive workspaces */
  state?: unknown;
}

export interface TaskContext {
  /** markers like "cat:file", "wrote:file", "hashed:sha256:file", "x509:file" */
  mem: Set<string>;
  env: ShellEnv;
}

export interface LabTask {
  id: string;
  text: string;
  /** Directive guidance shown under the task (what to do / what to change) */
  guide?: string;
  /** Commands for this step, in order. <placeholders> are what the student fills in. */
  cmds?: { cmd: string; note?: string }[];
  /** Interactive labs: what to click / drag for this step */
  action?: string;
  /**
   * Interactive labs: actions (as simulator commands) that belong to this step.
   * Anything else is not run while this step is the current one.
   */
  allow?: RegExp[];
  /**
   * Final mission: the step only states the goal. If the student is stuck,
   * this clear, direct guidance (and the exact command) can be revealed.
   */
  hint?: { text: string; cmd?: string };
  check: (e: LabEvent, ctx: TaskContext) => boolean;
}

export interface LabQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LabChallenge {
  id: string;
  title: string;
  /** short name for the part tabs when the title is long (abbreviations spelled out) */
  navTitle?: string;
  /** Lesson concepts covered, shown as chips */
  concepts: string[];
  /** The theory in 2–3 sentences */
  concept: string;
  /** The scenario / problem to solve */
  story: string;
  tasks: LabTask[];
  hints: string[];
  /** Tools useful here — clicking one runs `man <tool>` */
  tools: string[];
  /**
   * Starter commands. They are deliberately incomplete or slightly wrong:
   * the student must fill <placeholders> or fix an option before they work.
   */
  starters: { cmd: string; note?: string }[];
  /** End-of-part question. A part without one (the final mission) completes when its steps are done. */
  question?: LabQuestion;
  setup: () => Promise<ShellEnv>;
  /** Interactive labs: id of the workspace component for this part */
  workspace?: string;
  /**
   * Final mission: every command the student may need, in general form
   * (with <placeholders>), NOT tied to a step — so nobody has to memorise them.
   */
  toolbox?: { cmd: string; note: string }[];
}

export interface LabDefinition {
  id: string;
  /** "terminal" (default) = shell; "interactive" = clickable workspace per part */
  mode?: "terminal" | "interactive";
  /** Bump when challenges change — older saved progress is then ignored. */
  version: number;
  title: string;
  description: string;
  lesson: string;
  durationMin: number;
  challenges: LabChallenge[];
}

/* ---------------- Progress (stored in Firestore) ---------------- */

export interface ChallengeProgress {
  tasksDone: string[];
  hintsUsed: number;
  answerAttempts: number;
  answeredCorrectly: boolean;
  completedAt?: number;
  /** final mission: steps whose "how to do it" guidance was opened */
  stepHints?: string[];
}

/** Stored at users/{uid}/labs/{labId} */
export interface LabProgress {
  labId: string;
  version?: number;
  userId: string;
  userName?: string | null;
  challenges: Record<string, ChallengeProgress>;
  score: number;
  maxScore: number;
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
}

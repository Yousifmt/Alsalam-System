/* =========================================================
 * Chapter activities: an online version of the paper
 * activities done in class after each lesson. Auto-marked.
 * ========================================================= */

/** an option the student can pick; `why` explains why it is wrong */
export type Choice = { id: string; text: string; why?: string };

/** an entry in a shared list (matching definitions, word bank, stamps) */
export type PoolItem = {
  id: string;
  text: string;
  /** what this entry really means — shown when it is picked by mistake */
  means?: string;
  /** a picture for lineup cards */
  icon?: "lock" | "cpu" | "ghost" | "radio" | "bug" | "bomb" | "keyboard" | "crown" | "briefcase" | "server" | "user" | "shield";
};

type Base = {
  id: string;
  /** shown after marking: why the correct answer is correct */
  explain: string;
  /** marks for this question (default 1; an "order" question is worth one per step) */
  marks?: number;
};

/** circle one option */
export type McqQ = Base & { kind: "mcq"; prompt: string; options: Choice[]; answer: string };
/** choose T or F */
export type TfQ = Base & { kind: "tf"; statement: string; answer: boolean };
/** choose the letter of the matching definition (section.pool) */
export type MatchQ = Base & { kind: "match"; term: string; answer: string };
/** drag the missing word from the word bank (section.pool) */
export type BlankQ = Base & { kind: "blank"; before: string; after: string; answer: string };

/** what the student looks at in a "stamp" question */
export type Evidence =
  | { type: "scene"; icon: "usb"; title: string; lines: string[] }
  | { type: "sms"; from: string; text: string }
  | { type: "email"; from: string; subject: string; text: string }
  | { type: "doc"; title: string; lines: string[] };
/** drag the right stamp (section.pool) onto a piece of evidence */
export type StampQ = Base & { kind: "stamp"; prompt: string; evidence: Evidence; answer: string };

/** drag a card into the right bin (section.bins) */
export type SortQ = Base & { kind: "sort"; text: string; answer: string };

/** Alice & Bob's key ring: pick the key a step uses */
export type KeyId = "alice-public" | "alice-private" | "bob-public" | "bob-private";
export type KeyQ = Base & { kind: "key"; prompt: string; answer: KeyId; why?: Partial<Record<KeyId, string>> };

/** cross out the one that doesn't belong */
export type OddQ = Base & { kind: "odd"; prompt: string; options: Choice[]; answer: string };

/** put the steps in order — `steps` are listed in the CORRECT order; one mark per step in place */
export type OrderQ = Base & {
  kind: "order";
  prompt: string;
  steps: { id: string; text: string }[];
  /** labels for the top and bottom of the list, e.g. ["Most volatile", "Least volatile"] */
  ends?: [string, string];
};

/** click the line that gives it away */
export type SpotLine = { id: string; label: string; value: string; why?: string };
export type SpotQ = Base & {
  kind: "spot";
  prompt: string;
  frame: "certificate" | "table";
  title: string;
  /** table headings (frame "table") */
  columns?: [string, string];
  lines: SpotLine[];
  /** any of these lines is right */
  answer: string[];
};

/** drag a name (section.pool) onto a box of the diagram; `link` labels the arrow coming into it */
export type LabelQ = Base & {
  kind: "label";
  caption: string;
  icon?: "root" | "intermediate" | "leaf" | "laptop" | "switch" | "server" | "eye" | "brain" | "route";
  link?: string;
  answer: string;
};

/** click the ONE wrong word in a sentence; `parts` are plain text or candidate words */
export type WrongWordQ = Base & {
  kind: "wrongword";
  parts: (string | { id: string; word: string; why?: string })[];
  /** id of the wrong word */
  answer: string;
  /** the correction, shown after marking */
  fix: string;
};

/** drag a device (section.pool) into the box between two parts of a network */
export type FlowQ = Base & { kind: "flow"; from: string[]; to: string[]; caption: string; answer: string };

/** draw a line from a term to its description (section.pool) */
export type ConnectQ = Base & { kind: "connect"; term: string; answer: string };

/** a card that flips to one of two sides (section.choices) */
export type FlipQ = Base & { kind: "flip"; text: string; answer: string; why?: Record<string, string> };

/** a card in a deck, swiped left or right (section.choices[0] / [1]) */
export type SwipeQ = Base & { kind: "swipe"; text: string; answer: string; why?: Record<string, string> };

/** pick a point on a scale (section.choices, left to right) */
export type ScaleQ = Base & { kind: "scale"; text: string; answer: string; why?: Record<string, string> };

/** click a zone of a gauge (section.choices, left to right) */
export type GaugeQ = Base & { kind: "gauge"; text: string; answer: string };

/** drag a control (section.pool) onto a numbered spot of the site map (x / y in % of the map) */
export type PinQ = Base & { kind: "pin"; x: number; y: number; caption: string; answer: string };

/** set a switch ON or OFF on a device settings panel (section.device names the panel) */
export type ToggleQ = Base & { kind: "toggle"; text: string; answer: "on" | "off"; why?: string };

/** replace an insecure protocol with its secure version (section.choices) */
export type UpgradeQ = Base & { kind: "upgrade"; text: string; answer: string; why?: Record<string, string> };

/** one box of a lifecycle wheel — drag a phase (section.pool) into it; boxes go clockwise from the top */
export type CycleQ = Base & { kind: "cycle"; answer: string };

/** one cell of a matrix (section.matrix) — drag a label (section.pool) into it */
export type CellQ = Base & { kind: "cell"; row: number; col: number; answer: string };

/** a case file: read the clues, drag the culprit from the lineup (section.pool) onto it */
export type CaseQ = Base & { kind: "case"; title: string; clues: string[]; answer: string };

/** one chevron of an attack chain — drag a stage (section.pool) into it; chevrons go left to right */
export type ChainQ = Base & { kind: "chain"; answer: string };

/** read a code / log snippet and pick the attack (section.choices) */
export type CodeQ = Base & { kind: "code"; code: string; answer: string; why?: Record<string, string> };

/** place a risk on the heat map (section.heat) — answer "row,col" (row 0 = top) */
export type HeatQ = Base & { kind: "heat"; text: string; answer: string };

/** click every policy violation in a drawn scene — one mark per spot judged right (flagged or left alone) */
export type HuntQ = Base & {
  kind: "hunt";
  scene: "desk";
  prompt: string;
  spots: { id: string; x: number; y: number; label: string; bad: boolean; why: string }[];
};

/** tick one column of a table row (section.columns) */
export type GridQ = Base & { kind: "grid"; text: string; answer: string };

/** give a ruling on a card (section.choices), e.g. KEEP / CHANGE */
export type VerdictQ = Base & { kind: "verdict"; text: string; answer: string; why?: Record<string, string> };

/** drag a slider toward one end */
export type DialQ = Base & {
  kind: "dial";
  prompt: string;
  left: string;
  right: string;
  answer: "left" | "right";
  why?: Partial<Record<"left" | "right", string>>;
  /** icon on the knob (default: a left-right arrow) */
  knob?: "fingerprint";
};

/** tap each part of a code until it shows its meaning — one mark per part */
export type DecodeQ = Base & {
  kind: "decode";
  prompt: string;
  parts: { text: string; answer: string }[];
  choices: { id: string; label: string }[];
};

/** tick exactly `answers.length` options — one mark per right tick */
export type MultiQ = Base & { kind: "multi"; prompt: string; options: Choice[]; answers: string[] };

/** clues are revealed one by one; fewer clues = more marks (one mark per clue left unseen + 1) */
export type MysteryQ = Base & { kind: "mystery"; clues: string[]; options: Choice[]; answer: string };

/**
 * one drop-down (or pick box) of an exam-style performance-based question (PBQ). The picture
 * around it is drawn by the section's `scene`; the options come from `section.lists[list]`.
 */
export type DropdownQ = Base & {
  kind: "dd";
  /** the option list in section.lists */
  list: string;
  /** what this box is, e.g. "Row 2 · Attack" (shown when marking and in the PDF) */
  label: string;
  answer: string;
  /** why a wrong option is wrong (falls back to the option's `means`) */
  why?: Record<string, string>;
  /**
   * boxes with the same group may hold their answers in any order (e.g. two power supplies):
   * a pick is right if the group still needs that answer
   */
  group?: string;
  /** a checkbox ("select all that apply"): an empty box counts as "not ticked", a valid answer */
  check?: boolean;
};

export type Question =
  | DropdownQ
  | McqQ
  | TfQ
  | MatchQ
  | BlankQ
  | StampQ
  | SortQ
  | KeyQ
  | OddQ
  | OrderQ
  | SpotQ
  | LabelQ
  | GridQ
  | VerdictQ
  | DialQ
  | DecodeQ
  | MultiQ
  | MysteryQ
  | WrongWordQ
  | FlowQ
  | ConnectQ
  | FlipQ
  | SwipeQ
  | ScaleQ
  | GaugeQ
  | PinQ
  | ToggleQ
  | UpgradeQ
  | CycleQ
  | CellQ
  | CaseQ
  | ChainQ
  | CodeQ
  | HeatQ
  | HuntQ;

/** a bin for "sort" questions, or a column for "grid" questions */
export type Bin = { id: string; label: string; means: string };

/** a ruling / side / stop / zone for verdict, flip, swipe, scale and gauge questions */
export type Ruling = {
  id: string;
  label: string;
  tone: "green" | "red" | "blue" | "violet" | "amber" | "orange" | "slate" | "teal";
  /** what it means — shown when it is picked by mistake */
  means?: string;
};

export type Section = {
  id: string;
  title: string;
  /** small hint next to the title, e.g. "(circle one)" */
  hint?: string;
  /** definitions (matching), word bank (blanks), stamps or diagram labels */
  pool?: PoolItem[];
  /** bins for "sort" questions */
  bins?: Bin[];
  /** columns for "grid" questions (+ the heading of the first column) */
  columns?: Bin[];
  rowHeading?: string;
  /** rulings for "verdict" questions */
  choices?: Ruling[];
  /** a reference table shown above the questions (e.g. firewall rules) */
  table?: { head: string[]; rows: string[][] };
  /** the drawing behind "pin" questions */
  map?: "site" | "bia";
  /** the heat map for "heat" questions: rows = likelihood (top = highest), cols = impact (left = lowest) */
  heat?: { rows: string[]; cols: string[] };
  /** the name on the settings panel of "toggle" questions */
  device?: string;
  /** row and column headings for "cell" questions */
  matrix?: { rows: string[]; cols: string[] };
  /** the label in the middle of a "cycle" wheel */
  hub?: string;
  /** which A4 sheet the section is printed on (default 1) — every sheet must fit one A4 page */
  page?: number;
  /** the scenario / instructions printed under the section title (exam-style questions) */
  intro?: string;
  /** option lists for "dd" questions */
  lists?: Record<string, { id: string; text: string; means?: string }[]>;
  /** the drawing that holds the "dd" boxes of an exam-style question */
  scene?: "attacks" | "infection" | "vpn" | "cloud" | "resilience" | "webarch" | "darkweb" | "threat";
  questions: Question[];
};

export type ActivityDefinition = {
  id: string;
  /** bump when questions change — older saved answers are then ignored */
  version: number;
  title: string;
  /** the lessons this activity covers, e.g. [1, 2] (empty for an extra activity) */
  lessons: number[];
  /** an extra activity, not tied to a lesson (listed under "Extra activities") */
  extra?: boolean;
  /** shown instead of "Lesson n" for an extra activity, e.g. "Exam practice" */
  label?: string;
  /** students may download the model answer (PDF) too */
  studentModel?: boolean;
  /** students may solve it again after submitting (the new attempt replaces the shown result; the best score is kept) */
  retake?: boolean;
  durationMin: number;
  /** e.g. "Work alone" */
  mode: string;
  /** one line for the activities list */
  summary: string;
  sections: Section[];
};

/**
 * question id → answer: an option / word / stamp / bin / key / line / column / ruling id, "T"/"F",
 * "id,id,id" (order, decode, multi), "0".."100" (dial), or "optionId@cluesSeen" (mystery)
 */
export type Answers = Record<string, string>;

/** Stored at users/{uid}/activities/{activityId} — one attempt only */
export interface ActivityProgress {
  activityId: string;
  version: number;
  userId: string;
  userName?: string | null;
  answers: Answers;
  score: number;
  maxScore: number;
  attempts: number;
  bestScore: number;
  firstSubmittedAt: number;
  submittedAt: number;
}

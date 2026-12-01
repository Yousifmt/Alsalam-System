"use client";

/* =========================================================
 * Interactive workspaces for the Lesson 8 lab
 * (application & web-application vulnerabilities).
 * Every click runs the web simulator behind the scenes, so
 * step checks and animations work like the other labs.
 * ========================================================= */

import React, { useState } from "react";
import {
  Bug,
  Cloud,
  Cookie,
  Cpu,
  Download,
  FileCode,
  Gift,
  Globe,
  Landmark,
  Layers,
  Lock,
  Package,
  Radar,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Timer,
  Upload,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, ResultBox, type WorkspaceProps } from "@/components/labs/net-workspaces";
import {
  BOF,
  BOF_CELLS,
  BUCKET_FILES,
  EXPLOIT_BYTES,
  FINDINGS,
  PAYOUT_ATTACKER,
  PORTAL_CONTROLS,
  PORTAL_REPORTS,
  PROCESSES,
  SARA_COOKIE,
  SBOM,
  SQLI_PAYLOADS,
  UPDATE,
  XSS_PAYLOADS,
  buildLoginQuery,
  buildSearchQuery,
  encArg,
  htmlEncode,
  isScript,
  severity,
  type QuerySeg,
  type WebState,
} from "@/lib/labs/web-sim";

const st = (p: WorkspaceProps) => p.env?.state as WebState | undefined;

/* ---------------- shared bits ---------------- */

function Toggle({ label, sub, checked, onChange, busy }: { label: string; sub?: string; checked: boolean; onChange: (on: boolean) => void; busy: boolean }) {
  return (
    <label className={`flex items-start gap-2 rounded-md border px-2 py-1.5 text-xs ${checked ? "border-emerald-500/50 bg-emerald-500/5" : ""}`}>
      <Switch className="mt-0.5" checked={checked} disabled={busy} onCheckedChange={onChange} />
      <span>
        <span className="font-medium">{label}</span>
        {sub && <span className="block text-[11px] text-muted-foreground">{sub}</span>}
      </span>
    </label>
  );
}

const Chip = ({ children, onClick, tone = "plain" }: { children: React.ReactNode; onClick: () => void; tone?: "plain" | "bad" }) => (
  <button
    type="button"
    onClick={onClick}
    className={`rounded-full border px-2 py-0.5 font-mono text-[11px] hover:bg-muted ${tone === "bad" ? "border-red-500/50 text-red-600" : ""}`}
  >
    {children}
  </button>
);

const Code = ({ children }: { children: React.ReactNode }) => (
  <pre className="overflow-x-auto rounded-md bg-slate-900 p-2 text-[11px] leading-relaxed text-slate-200">{children}</pre>
);

const SEG_CLS: Record<QuerySeg[0], string> = {
  code: "text-sky-300",
  data: "rounded bg-emerald-500/25 text-emerald-200",
  inject: "rounded bg-red-500/40 text-red-100",
  comment: "text-slate-500 line-through",
};
export function QueryLine({ segs }: { segs: QuerySeg[] }) {
  return (
    <div className="break-all rounded-md bg-slate-900 p-2 font-mono text-[11px] leading-relaxed">
      {segs.map(([k, t], i) => (
        <span key={i} className={SEG_CLS[k]}>
          {t}
        </span>
      ))}
    </div>
  );
}
const QueryLegend = () => (
  <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
    <span><span className="rounded bg-emerald-500/30 px-1">data</span> your input as text</span>
    <span><span className="rounded bg-red-500/40 px-1">code</span> input that escaped the quotes</span>
    <span><span className="line-through">comment</span> ignored by the DB</span>
  </div>
);

/* ================= 1. Buffer overflow ================= */

/** Live preview: where each byte of the input lands on the stack. */
function StackPreview({ cells }: { cells: string[] }) {
  return (
    // a phone is narrower than the stack: let it scroll sideways instead of stretching the page
    <div className="overflow-x-auto pb-1">
      <div className="flex gap-0.5">
        {Array.from({ length: BOF_CELLS }, (_, i) => {
          const region = i < BOF.buffer ? "buf" : i < BOF.buffer + BOF.saved ? "saved" : "ret";
          const v = cells[i];
          const over = v !== undefined && i >= BOF.buffer;
          return (
            <div
              key={i}
              className={`flex h-8 w-7 shrink-0 items-center justify-center rounded border font-mono text-[10px] ${
                over
                  ? "border-red-500 bg-red-500/20 text-red-700 dark:text-red-300"
                  : v !== undefined
                  ? "border-sky-500 bg-sky-500/15"
                  : region === "buf"
                  ? "border-sky-500/40"
                  : region === "saved"
                  ? "border-violet-500/40 bg-violet-500/5"
                  : "border-amber-500/50 bg-amber-500/5"
              }`}
            >
              {v === undefined ? "" : v.length > 1 ? v.slice(2) : v}
            </div>
          );
        })}
        {cells.length > BOF_CELLS && <span className="ml-1 self-center text-[10px] font-semibold text-red-600">+{cells.length - BOF_CELLS}</span>}
      </div>
      <div className="mt-0.5 flex gap-0.5 text-[9px] font-semibold uppercase text-muted-foreground">
        {/* cell = 1.75rem + 0.125rem gap */}
        <span style={{ width: "14.875rem" }} className="shrink-0 text-center text-sky-600">name[8] — the buffer</span>
        <span style={{ width: "7.375rem" }} className="shrink-0 text-center text-violet-600">saved frame</span>
        <span style={{ width: "7.375rem" }} className="shrink-0 text-center text-amber-600">return address</span>
      </div>
    </div>
  );
}

function BofWS(p: WorkspaceProps) {
  const s = st(p);
  const [text, setText] = useState("Alice");
  const [exploit, setExploit] = useState(false);
  const cells = exploit ? EXPLOIT_BYTES : Array.from(text);
  const n = cells.length;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-[1fr_15rem]">
        <Card title="Vulnerable C code" icon={<FileCode className="h-4 w-4" />}>
          <Code>
            {`void login(char *input) {
    char name[8];                 // 8-byte buffer on the stack
${
  s?.bof.safeLang
    ? "    // type-safe language: name[i] past 8 → exception"
    : s?.bof.bounds
    ? "    strncpy(name, input, sizeof(name) - 1); // ✔ max 7 + \\0"
    : "    strcpy(name, input);          // ⚠ copies EVERYTHING"
}
    greet(name);
}                                 // return → jumps to the return address`}
          </Code>
        </Card>
        <Card title="Defences" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="space-y-1.5">
            <Toggle label="Bounds checking" sub="copy at most the buffer size" checked={!!s?.bof.bounds} busy={p.busy} onChange={(on) => p.run(`bof set bounds ${on ? "on" : "off"}`)} />
            <Toggle label="Type-safe language" sub="Rust / Java / C#: no writes outside arrays" checked={!!s?.bof.safeLang} busy={p.busy} onChange={(on) => p.run(`bof set safelang ${on ? "on" : "off"}`)} />
          </div>
        </Card>
      </div>
      <Card title="Your input → name[8]" icon={<Cpu className="h-4 w-4" />}>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Chip onClick={() => { setExploit(false); setText("Alice"); }}>Alice</Chip>
          <Chip onClick={() => { setExploit(false); setText("A".repeat(16)); }} tone="bad">16 × A</Chip>
          <Chip onClick={() => setExploit(true)} tone="bad">Exploit payload</Chip>
        </div>
        <div className="flex gap-2">
          {exploit ? (
            <div className="flex h-9 flex-1 items-center overflow-hidden rounded-md border bg-muted/40 px-2 font-mono text-[11px] text-red-600">
              shellcode \x90\x90\x31\xc0… + AAAA + return → 0xbffff010
            </div>
          ) : (
            <Input value={text} maxLength={40} onChange={(e) => setText(e.target.value)} className="h-9 flex-1 font-mono text-xs" placeholder="type a name" />
          )}
          <Button disabled={p.busy || (!exploit && !text)} onClick={() => p.run(exploit ? "bof send exploit" : `bof send ${encArg(text)}`)}>
            <Send className="mr-1 h-4 w-4" /> Send
          </Button>
        </div>
        <div className={`mt-1 text-[11px] font-semibold ${n > BOF.buffer ? "text-red-600" : "text-muted-foreground"}`}>
          {n} / {BOF.buffer} bytes {n > BOF.buffer ? `— ${n - BOF.buffer} byte(s) will overflow!` : "— fits"}
        </div>
        <div className="mt-2 overflow-x-auto">
          <StackPreview cells={cells} />
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 2. Race condition / TOCTOU ================= */

function RaceWS(p: WorkspaceProps) {
  const s = st(p);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Gift card · balance $100" icon={<Timer className="h-4 w-4" />}>
          <Code>
            {s?.race.lock
              ? `lock(card)                    // 🔒 one at a time
if (card.balance >= 100)      // CHECK
    card.balance -= 100       // USE
unlock(card)`
              : `if (card.balance >= 100)      // CHECK
    // ← another request can run here!
    card.balance -= 100       // USE`}
          </Code>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("race withdraw single")}>Withdraw $100 (once)</Button>
            <Button size="sm" variant="destructive" disabled={p.busy} onClick={() => p.run("race withdraw double")}>2 requests at the same time</Button>
          </div>
          <div className="mt-2">
            <Toggle label="Locking (atomic transaction)" sub="check + withdraw can't be interrupted" checked={!!s?.race.lock} busy={p.busy} onChange={(on) => p.run(`race set lock ${on ? "on" : "off"}`)} />
          </div>
        </Card>
        <Card title="Nightly report job (runs as root)" icon={<FileCode className="h-4 w-4" />}>
          <Code>
            {s?.race.atomic
              ? `fd = open("/tmp/report.txt", NOFOLLOW)
if (owner(fd) == "sara")      // CHECK the opened file
    print(read(fd))           // USE the same file`
              : `if (owner("/tmp/report.txt") == "sara")   // CHECK
    // ← gap: the file can be swapped here
    print(open("/tmp/report.txt"))         // USE`}
          </Code>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("toctou run normal")}>Run job</Button>
            <Button size="sm" variant="destructive" disabled={p.busy} onClick={() => p.run("toctou run attack")}>Run job + attacker swaps the file</Button>
          </div>
          <div className="mt-2">
            <Toggle label="Check the opened file" sub="no gap between check and use" checked={!!s?.race.atomic} busy={p.busy} onChange={(on) => p.run(`toctou set atomic ${on ? "on" : "off"}`)} />
          </div>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 3. Memory injection / malicious update ================= */

function InjectWS(p: WorkspaceProps) {
  const s = st(p);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Task Manager — Sara's PC" icon={<Cpu className="h-4 w-4" />}>
          <div className="space-y-1">
            {PROCESSES.map((pr) => (
              <div key={pr.id} className="flex items-center gap-2 rounded border px-2 py-1 text-xs">
                <span className="w-24 font-mono font-medium">{pr.name}</span>
                <span className="flex-1 text-muted-foreground">{pr.user}</span>
                <Button size="sm" variant="outline" className="h-6 border-red-500/50 px-2 text-[11px] text-red-600" disabled={p.busy} onClick={() => p.run(`inject dll ${pr.id}`)}>
                  <Bug className="mr-1 h-3 w-3" /> Inject evil.dll
                </Button>
              </div>
            ))}
          </div>
          <div className="mt-2">
            <Toggle label="EDR memory protection" sub="watches memory writes & remote threads, not only files" checked={!!s?.inj.edr} busy={p.busy} onChange={(on) => p.run(`inject set edr ${on ? "on" : "off"}`)} />
          </div>
        </Card>
        <Card title="Software update" icon={<Download className="h-4 w-4" />}>
          <div className="rounded-md border p-2 text-xs">
            <div className="font-semibold">{UPDATE.app} → {UPDATE.version} available</div>
            <div className="text-muted-foreground">from updates.pdfview.example · “Security fixes”</div>
            <div className="mt-1 font-mono text-[11px]">expected publisher: {UPDATE.expectedPublisher}</div>
            <div className="font-mono text-[11px]">vendor SHA-256: {UPDATE.expectedHash}</div>
          </div>
          <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run("update install")}>
            <Download className="mr-1 h-4 w-4" /> Install update
          </Button>
          <div className="mt-2">
            <Toggle label="Verify digital signature" sub="publisher + hash must match before installing" checked={!!s?.inj.verify} busy={p.busy} onChange={(on) => p.run(`update set verify ${on ? "on" : "off"}`)} />
          </div>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 4. SQL injection ================= */

function SqliWS(p: WorkspaceProps) {
  const s = st(p);
  const param = !!s?.sqli.param;
  const [u, setU] = useState("alice");
  const [pw, setPw] = useState("pass123");
  const [q, setQ] = useState("phone");
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="shop.example/login" icon={<User className="h-4 w-4" />}>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <Chip onClick={() => { setU("alice"); setPw("pass123"); }}>alice / pass123</Chip>
            <Chip tone="bad" onClick={() => { setU(SQLI_PAYLOADS.bypass); setPw("x"); }}>{SQLI_PAYLOADS.bypass}</Chip>
            <Chip tone="bad" onClick={() => { setU(SQLI_PAYLOADS.admin); setPw("x"); }}>{SQLI_PAYLOADS.admin}</Chip>
          </div>
          <Input value={u} onChange={(e) => setU(e.target.value)} placeholder="username" className="h-8 font-mono text-xs" maxLength={80} />
          <Input value={pw} onChange={(e) => setPw(e.target.value)} placeholder="password" type="password" className="mt-1.5 h-8 text-xs" maxLength={40} />
          <Button size="sm" className="mt-2" disabled={p.busy || !u} onClick={() => p.run(`sqli login ${encArg(u)} ${encArg(pw)}`)}>Log in</Button>
        </Card>
        <Card title="Search products" icon={<Search className="h-4 w-4" />}>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <Chip onClick={() => setQ("phone")}>phone</Chip>
            <Chip tone="bad" onClick={() => setQ(SQLI_PAYLOADS.union)}>UNION payload</Chip>
          </div>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search…" className="h-8 font-mono text-xs" maxLength={90} />
          <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run(`sqli search ${encArg(q)}`)}>
            <Search className="mr-1 h-4 w-4" /> Search
          </Button>
          <div className="mt-2">
            <Toggle label="Parameterized queries" sub="prepared statement: SQL and input sent separately" checked={param} busy={p.busy} onChange={(on) => p.run(`sqli set param ${on ? "on" : "off"}`)} />
          </div>
        </Card>
      </div>
      <Card title="What the database receives (live)" icon={<Layers className="h-4 w-4" />}>
        <div className="space-y-1.5">
          <QueryLine segs={buildLoginQuery(u, pw, param)} />
          {param && <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">parameters (always data): [ &quot;{u}&quot;, &quot;{pw.replace(/./g, "•")}&quot; ]</div>}
          <QueryLine segs={buildSearchQuery(q, param)} />
          {param && <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">parameters (always data): [ &quot;%{q}%&quot; ]</div>}
        </div>
        <QueryLegend />
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 5. XSS ================= */

function XssWS(p: WorkspaceProps) {
  const s = st(p);
  const [t, setT] = useState(XSS_PAYLOADS.normal);
  const x = s?.xss;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Write a review" icon={<FileCode className="h-4 w-4" />}>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <Chip onClick={() => setT(XSS_PAYLOADS.normal)}>Normal review</Chip>
            <Chip tone="bad" onClick={() => setT(XSS_PAYLOADS.script)}>&lt;script&gt; review</Chip>
            <Chip tone="bad" onClick={() => setT(XSS_PAYLOADS.img)}>&lt;img onerror&gt; review</Chip>
          </div>
          <Textarea value={t} onChange={(e) => setT(e.target.value)} rows={3} maxLength={200} className="font-mono text-xs" />
          <Button size="sm" className="mt-2" disabled={p.busy || !t.trim()} onClick={() => p.run(`xss post ${encArg(t)}`)}>
            <Send className="mr-1 h-4 w-4" /> Post review
          </Button>
        </Card>
        <Card title="Product page — reviews" icon={<Globe className="h-4 w-4" />}>
          <div className="max-h-36 space-y-1 overflow-y-auto">
            {(x?.reviews ?? []).map((r, i) =>
              x?.encode ? (
                <div key={i} className="break-all rounded bg-muted/50 px-2 py-1 font-mono text-[11px]">{htmlEncode(r)}</div>
              ) : isScript(r) ? (
                <div key={i} className="rounded border border-dashed border-red-500/60 px-2 py-1 text-[11px] text-red-600">
                  (looks empty — the browser treats it as CODE and runs it)
                </div>
              ) : (
                <div key={i} className="rounded bg-muted/50 px-2 py-1 text-[11px]">{r}</div>
              )
            )}
          </div>
        </Card>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
        <Card title="Victim: Sara (logged in)" icon={<Cookie className="h-4 w-4" />}>
          <div className="mb-2 font-mono text-[11px] text-muted-foreground">
            cookie: {SARA_COOKIE} {x?.httpOnly ? "· HttpOnly 🔒" : ""}
          </div>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("xss view")}>Sara opens the product page</Button>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("xss link")} className="h-auto whitespace-normal py-1 text-left">
              Sara clicks the link in a phishing email
            </Button>
            <div className="break-all font-mono text-[10px] text-red-600">https://shop.example/search?q=&lt;script&gt;…&lt;/script&gt;</div>
          </div>
        </Card>
        <Card title="Defences" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="space-y-1.5">
            <Toggle label="HttpOnly session cookie" sub="JavaScript cannot read it (defense in depth)" checked={!!x?.httpOnly} busy={p.busy} onChange={(on) => p.run(`xss set httponly ${on ? "on" : "off"}`)} />
            <Toggle label="Output encoding" sub={`< > " ' become &lt; &gt; &quot; … — shown, never run`} checked={!!x?.encode} busy={p.busy} onChange={(on) => p.run(`xss set encode ${on ? "on" : "off"}`)} />
          </div>
          <div className="mt-2 rounded-md border border-red-500/40 bg-red-500/5 p-1.5 text-[11px]">
            <div className="font-semibold text-red-600">evil.example — received cookies</div>
            {(x?.stolen ?? []).length ? (x?.stolen ?? []).map((c, i) => <div key={i} className="font-mono">{c}</div>) : <div className="text-muted-foreground">nothing yet</div>}
          </div>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 6. CSRF ================= */

function CsrfWS(p: WorkspaceProps) {
  const s = st(p);
  const c = s?.csrf;
  const [to, setTo] = useState("ali");
  const [amount, setAmount] = useState("100");
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Tab 1 · bank.example" icon={<Landmark className="h-4 w-4" />}>
          <div className="mb-2 flex items-center gap-2 text-xs">
            <span className={`h-2 w-2 rounded-full ${c?.loggedIn ? "bg-emerald-500" : "bg-slate-400"}`} />
            {c?.loggedIn ? "Sara is logged in (session cookie stored)" : "Logged out"}
            <Button size="sm" variant="ghost" className="ml-auto h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(c?.loggedIn ? "csrf logout" : "csrf login")}>
              {c?.loggedIn ? "Log out" : "Log in"}
            </Button>
          </div>
          <div className="text-lg font-bold">${(c?.balance ?? 0).toLocaleString()}</div>
          <div className="mt-2 flex gap-1.5">
            <select className="h-8 rounded-md border bg-background px-1.5 text-xs" value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="ali">to: Ali</option>
              <option value="omar">to: Omar</option>
            </select>
            <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 5))} className="h-8 w-20 text-xs" />
            <Button size="sm" disabled={p.busy} onClick={() => p.run(`csrf transfer ${to} ${amount || "100"}`)}>Send</Button>
          </div>
          {c?.token && <div className="mt-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">&lt;input type=&quot;hidden&quot; name=&quot;csrf_token&quot; value=&quot;b81f…&quot;&gt;</div>}
          {(c?.history ?? []).length > 0 && (
            <div className="mt-2 space-y-0.5 text-[11px]">
              {(c?.history ?? []).map((h, i) => (
                <div key={i} className={h.includes("never") ? "text-red-600" : "text-muted-foreground"}>{h}</div>
              ))}
            </div>
          )}
        </Card>
        <Card title="Tab 2 · prize.example (attacker)" icon={<Gift className="h-4 w-4" />}>
          <div className="mb-2 rounded-md bg-amber-500/10 p-2 text-center text-sm font-semibold">🎁 You won a new phone! Claim it now</div>
          <Code>
            {`<form action="https://bank.example/transfer"
      method="POST" id="f" hidden>
  <input name="to" value="attacker">
  <input name="amount" value="1000">
</form>
<script>f.submit()</script>   // sends itself`}
          </Code>
          <Button size="sm" variant="destructive" className="mt-2" disabled={p.busy} onClick={() => p.run("csrf prize")}>Open the prize page</Button>
        </Card>
      </div>
      <Card title="Defences" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-2">
          <Toggle label="Anti-CSRF token" sub="secret value in every bank form" checked={!!c?.token} busy={p.busy} onChange={(on) => p.run(`csrf set token ${on ? "on" : "off"}`)} />
          <Toggle label="SameSite=Strict cookie" sub="not sent on requests started by other sites" checked={!!c?.samesite} busy={p.busy} onChange={(on) => p.run(`csrf set samesite ${on ? "on" : "off"}`)} />
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 7. Cloud & supply chain ================= */

function CloudWS(p: WorkspaceProps) {
  const s = st(p);
  const c = s?.cloud;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Cloud storage · shop-backups" icon={<Cloud className="h-4 w-4" />}>
          <div className="mb-2 space-y-0.5 font-mono text-[11px]">
            {BUCKET_FILES.map((f) => <div key={f}>📄 {f}</div>)}
          </div>
          <Toggle label="Public access" sub={c?.bucketPublic ? "anyone with the URL can read it" : "only authorized roles"} checked={!!c?.bucketPublic} busy={p.busy} onChange={(on) => p.run(`cloud set public ${on ? "on" : "off"}`)} />
          <Button size="sm" variant="destructive" className="mt-2" disabled={p.busy} onClick={() => p.run("cloud browse")}>
            <Globe className="mr-1 h-4 w-4" /> Attacker: browse the bucket URL
          </Button>
        </Card>
        <Card title="CASB — cloud access security broker" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="mb-2 space-y-0.5 text-[11px]">
            <div>✅ Company Drive — sanctioned</div>
            <div>⚠️ FileDrop (personal file sharing) — unsanctioned</div>
          </div>
          <Toggle label="CASB policy" sub="no customer data in unsanctioned apps" checked={!!c?.casb} busy={p.busy} onChange={(on) => p.run(`casb set ${on ? "on" : "off"}`)} />
          <Button size="sm" variant="outline" className="mt-2" disabled={p.busy} onClick={() => p.run("casb upload")}>
            <Upload className="mr-1 h-4 w-4" /> Upload customers.xlsx to FileDrop
          </Button>
        </Card>
      </div>
      <Card title="Supply chain · shopnova-web" icon={<Package className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("sbom generate")}>Generate SBOM</Button>
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("sbom scan")}>Scan dependencies</Button>
        </div>
        {c?.sbom && (
          <div className="mt-2 space-y-1">
            {SBOM.map((comp) => {
              const vuln = !!comp.cve && !c.updated;
              return (
                <div key={comp.name} className={`flex items-center gap-2 rounded border px-2 py-1 text-xs ${vuln ? "border-red-500/50" : ""}`}>
                  <span className="w-28 font-mono">{comp.name}</span>
                  <span className="w-16 font-mono">{comp.name === "log4j-core" && c.updated ? "2.17.1" : comp.version}</span>
                  <span className="flex-1 text-muted-foreground">{comp.type}</span>
                  {comp.cve && !c.updated && (
                    <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`sbom update ${comp.name}`)}>
                      Update → {comp.fixed}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 8. Scan, score & fix ================= */

const sevCls = (v: number) =>
  v >= 9 ? "bg-red-600 text-white" : v >= 7 ? "bg-orange-500 text-white" : v >= 4 ? "bg-amber-400 text-black" : "bg-sky-500 text-white";

function ScanWS(p: WorkspaceProps) {
  const s = st(p);
  const v = s?.vuln;
  const rows = FINDINGS.filter((f) => v?.scanned && (v.scanned === "cred" || !f.credOnly)).sort((a, b) => b.cvss - a.cvss);
  return (
    <div className="space-y-3">
      <Card title="Vulnerability scanner" icon={<Radar className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("scan run noncred")}>Non-credentialed scan</Button>
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("scan run cred")}>
            <Lock className="mr-1 h-3.5 w-3.5" /> Credentialed scan
          </Button>
          <Button size="sm" disabled={p.busy || !v?.scanned} onClick={() => p.run("scan rescan")}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Re-scan
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
          <span className="rounded bg-sky-500 px-1.5 text-white">0.1 Low</span>
          <span className="rounded bg-amber-400 px-1.5 text-black">4.0 Medium</span>
          <span className="rounded bg-orange-500 px-1.5 text-white">7.0 High</span>
          <span className="rounded bg-red-600 px-1.5 text-white">9.0 Critical</span>
        </div>
      </Card>
      {rows.length > 0 && (
        <Card title={`Findings (${v?.scanned === "cred" ? "credentialed" : "non-credentialed"})`} icon={<Bug className="h-4 w-4" />}>
          <div className="space-y-1">
            {rows.map((f) => {
              const fp = v?.fp.includes(f.id);
              const fixed = v?.fixed[f.id];
              return (
                <div key={f.id} className={`flex flex-wrap items-center gap-1.5 rounded border px-2 py-1 text-xs ${fp || fixed ? "opacity-60" : ""}`}>
                  <span className="w-7 font-bold">{f.id}</span>
                  <span className={`w-20 rounded px-1 text-center text-[10px] font-bold ${sevCls(f.cvss)}`}>{f.cvss.toFixed(1)} {severity(f.cvss)}</span>
                  <span className={`min-w-0 flex-1 ${fp ? "line-through" : ""}`}>
                    {f.title} <span className="text-muted-foreground">· {f.host} · {f.cve}</span>
                  </span>
                  {fp ? (
                    <span className="text-[11px] font-semibold text-muted-foreground">False positive</span>
                  ) : fixed ? (
                    <span className="text-[11px] font-semibold text-emerald-600">{fixed === "patch" ? "Patched ✓" : "Control ✓"}</span>
                  ) : (
                    <span className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[11px]" disabled={p.busy} onClick={() => p.run(`scan logs ${f.id}`)}>Evidence</Button>
                      <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[11px]" disabled={p.busy} onClick={() => p.run(`scan fp ${f.id}`)}>False +</Button>
                      <Button size="sm" variant="outline" className="h-6 px-1.5 text-[11px]" disabled={p.busy} onClick={() => p.run(`scan fix ${f.id} patch`)}>Patch</Button>
                      <Button size="sm" variant="outline" className="h-6 px-1.5 text-[11px]" disabled={p.busy} onClick={() => p.run(`scan fix ${f.id} control`)}>Control</Button>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= Final mission · Partner Portal ================= */

function PortalWS(p: WorkspaceProps) {
  const s = st(p);
  const c = s?.portal.controls;
  const [orderId, setOrderId] = useState("1001");
  const hacked = s?.portal.payout === PAYOUT_ATTACKER;
  return (
    <div className="space-y-3">
      <Card title="Bug-bounty reports" icon={<Bug className="h-4 w-4" />}>
        <div className="grid gap-1.5 md:grid-cols-2">
          {PORTAL_REPORTS.map((r) => (
            <div key={r.id} className="rounded-md border bg-muted/30 p-2 text-[11px]">
              <div className="font-semibold">{r.title}</div>
              <div className="mt-0.5 text-muted-foreground">“{r.text}”</div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Partner Portal — logged in as Gulf Traders" icon={<Globe className="h-4 w-4" />}>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
              Order lookup
              <Chip tone="bad" onClick={() => setOrderId("1' OR '1'='1' --")}>use Report 1&apos;s input</Chip>
            </div>
            <div className="flex gap-1.5">
              <Input value={orderId} onChange={(e) => setOrderId(e.target.value)} maxLength={80} placeholder="Order ID" className="h-8 font-mono text-xs" />
              <Button size="sm" disabled={p.busy || !orderId.trim()} onClick={() => p.run(`portal lookup ${encArg(orderId)}`)}>
                <Search className="mr-1 h-3.5 w-3.5" /> Look up
              </Button>
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold">Shared notes</div>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("portal notes")}>
              <FileCode className="mr-1 h-3.5 w-3.5" /> Open Shared notes
            </Button>
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold">Payout account</div>
            <div className={`mb-1.5 font-mono text-[11px] ${hacked ? "font-semibold text-red-600" : ""}`}>
              {s?.portal.payout} {hacked && "⚠ changed!"}
            </div>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("portal email")}>
              <Send className="mr-1 h-3.5 w-3.5" /> Click the link in the “partner survey” email
            </Button>
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold">Invoice link (private window, NOT logged in)</div>
            <div className="mb-1.5 break-all font-mono text-[10px] text-muted-foreground">https://partner-invoices.storage.example/INV-2041.pdf</div>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("portal invoice")}>
              <Download className="mr-1 h-3.5 w-3.5" /> Open the link
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Security controls — only one fixes each report" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {PORTAL_CONTROLS.map((ctl) => (
            <Toggle
              key={ctl.id}
              label={ctl.label}
              sub={ctl.sub}
              checked={!!c?.[ctl.id]}
              busy={p.busy}
              onChange={(on) => p.run(`portal set ${ctl.id} ${on ? "on" : "off"}`)}
            />
          ))}
        </div>
      </Card>

      <Button className="w-full" disabled={p.busy} onClick={() => p.run("portal retest")}>
        <RefreshCw className="mr-1 h-4 w-4" /> Run regression test (replay all 4 reports)
      </Button>
      <ResultBox lines={p.output} />
    </div>
  );
}

export const WEB_WORKSPACES: Record<string, React.FC<WorkspaceProps>> = {
  "web-final": PortalWS,
  bof: BofWS,
  race: RaceWS,
  inject: InjectWS,
  sqli: SqliWS,
  xss: XssWS,
  csrf: CsrfWS,
  cloud: CloudWS,
  scan: ScanWS,
};

/* =========================================================
 * Lab: Application & Web App Vulnerabilities
 * (Security+ SY0-701 — Lesson 8, focus on Topic 8B)
 * INTERACTIVE lab (no terminal). The student tests "ShopNova",
 * a fictional online shop: memory bugs → timing bugs → code
 * injection & malicious updates → SQLi → XSS → CSRF → cloud &
 * supply chain → scan, score (CVSS) and remediate.
 * Every part: watch the attack work, then turn on the defence
 * and watch it fail.
 * ========================================================= */

import type { LabDefinition, LabEvent, ShellEnv } from "./types";
import { newWebState, webCommands } from "./web-sim";

type WebEv = Extract<LabEvent, { type: "web" }>;
const web = (e: LabEvent, kind: string): WebEv | null => (e.type === "web" && e.kind === kind ? e : null);
const I = (e: LabEvent, kind: string, key: string) => web(e, kind)?.info?.[key];
const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

function env(): ShellEnv {
  const s = newWebState();
  return { files: {}, meta: {}, commands: webCommands(s), state: s };
}

export const webLab: LabDefinition = {
  id: "web-app-vulns",
  version: 1,
  mode: "interactive",
  title: "Application & Web App Vulnerabilities",
  description:
    "Lesson 8 hands-on: buffer overflow, race conditions / Time-of-Check to Time-of-Use (TOCTOU), memory injection, malicious updates, Structured Query Language (SQL) injection, Cross-Site Scripting (XSS), Cross-Site Request Forgery (CSRF), cloud & supply-chain risks — then scan, score with the Common Vulnerability Scoring System (CVSS) and remediate.",
  lesson: "Lesson 8 · Explain Vulnerability Management",
  durationMin: 70,
  challenges: [
    /* ================================================ 1 */
    {
      id: "bof",
      workspace: "bof",
      title: "Buffer Overflow",
      concepts: ["Buffer", "Stack", "Return address", "Type-safe languages"],
      concept:
        "A buffer is a fixed-size space in memory. If a program copies input into it WITHOUT checking the length, the extra bytes overflow into the memory next to it. On the stack, next to the buffer is the RETURN ADDRESS — where the Central Processing Unit (CPU) jumps when the function ends. Overwrite it, and you control where the program goes.",
      story: "ShopNova's old C login service copies your name into name[8]. Watch the stack while you type.",
      tasks: [
        {
          id: "b1",
          allow: [/^bof send /],
          text: "Send a short name",
          guide: "8 bytes or less fits inside the buffer — the return address stays safe.",
          action: "Click “Alice” (or type up to 8 characters) and Send.",
          check: (e) => I(e, "bof", "result") === "ok",
        },
        {
          id: "b2",
          allow: [/^bof send /],
          text: "Overflow the buffer",
          guide: "16 × 'A' = 8 too many: they overwrite the saved frame and the return address (0x41414141 = \"AAAA\").",
          action: "Click “16 × A” and Send.",
          check: (e) => I(e, "bof", "result") === "crash",
        },
        {
          id: "b3",
          allow: [/^bof send /],
          text: "Hijack the return address",
          guide: "Attacker input = shellcode + filler + an address that points back to the shellcode.",
          action: "Click “Exploit payload” and Send.",
          check: (e) => I(e, "bof", "result") === "shell",
        },
        {
          id: "b4",
          allow: [/^bof set /, /^bof send /],
          text: "Fix it",
          guide: "Bounds checking copies at most the buffer size; a type-safe language refuses to write outside the array.",
          action: "Turn on a defence, then send the exploit again.",
          check: (e) => I(e, "bof", "id") === "exploit" && ["truncated", "exception"].includes(String(I(e, "bof", "result"))),
        },
      ],
      hints: ["The buffer is 8 bytes. Bytes 13–16 are the return address."],
      tools: [],
      starters: [],
      question: {
        prompt: "In a stack buffer overflow, what does the attacker overwrite to take control of the program?",
        options: ["The Central Processing Unit (CPU) cache", "The return address", "The file system", "The Domain Name System (DNS) cache"],
        correctIndex: 1,
        explanation: "Changing the return address makes the function 'return' into the attacker's code.",
      },
      setup: async () => env(),
    },

    /* ================================================ 2 */
    {
      id: "race",
      workspace: "race",
      title: "Race Condition & Time-of-Check to Time-of-Use (TOCTOU)",
      navTitle: "Race Condition & TOCTOU",
      concepts: ["Race condition", "Time-of-Check to Time-of-Use (TOCTOU)", "Locking"],
      concept:
        "A race condition happens when two parts of a program use the same resource at the same time and the result depends on timing. Time-of-Check to Time-of-Use (TOCTOU) is a race where the program CHECKS something, then USES it a moment later — and the attacker changes it in between.",
      story: "A ShopNova gift card holds $100. And a nightly job prints reports from /tmp as root.",
      tasks: [
        {
          id: "r1",
          allow: [/^race withdraw single$/],
          text: "Withdraw once",
          guide: "Normal flow: check the balance, then withdraw.",
          action: "Click “Withdraw $100 (once)”.",
          check: (e) => I(e, "race", "id") === "single",
        },
        {
          id: "r2",
          allow: [/^race withdraw double$/],
          text: "Withdraw twice at the same moment",
          guide: "Both requests check the balance BEFORE either one withdraws — both see $100.",
          action: "Click “2 requests at the same time”.",
          check: (e) => Number(I(e, "race", "balance") ?? 0) < 0,
        },
        {
          id: "r3",
          allow: [/^race set /, /^race withdraw /],
          text: "Lock the balance",
          guide: "A lock makes check + withdraw one atomic step: the second request must wait.",
          action: "Turn on Locking, then send the 2 requests again.",
          check: (e) => I(e, "race", "id") === "double" && web(e, "race")?.ok === true,
        },
        {
          id: "r4",
          allow: [/^toctou run attack$/],
          text: "TOCTOU: swap the file in the gap",
          guide: "The job checks the file, then opens it. The attacker replaces it with a link to /etc/shadow in between.",
          action: "Click “Run job + attacker swaps the file”.",
          check: (e) => I(e, "toctou", "leaked") === true,
        },
        {
          id: "r5",
          allow: [/^toctou set /, /^toctou run /],
          text: "Remove the gap",
          guide: "Open the file first, then check the file you actually opened.",
          action: "Turn on “Check the opened file”, then run the attack again.",
          check: (e) => I(e, "toctou", "id") === "attack" && I(e, "toctou", "leaked") === false,
        },
      ],
      hints: ["Watch the order of events on the timeline — the problem is what happens BETWEEN check and use."],
      tools: [],
      starters: [],
      question: {
        prompt: "What does TOCTOU stand for?",
        options: ["Time-of-Check to Time-of-Use", "Type-of-Code to Type-of-User", "Token-of-Client to Token-of-User", "Time-out-Count to Time-out-Use"],
        correctIndex: 0,
        explanation: "The resource changes between the moment it is checked and the moment it is used.",
      },
      setup: async () => env(),
    },

    /* ================================================ 3 */
    {
      id: "inject",
      workspace: "inject",
      title: "Memory Injection & Malicious Update",
      concepts: ["Memory injection", "Dynamic Link Library (DLL) injection", "Malicious update", "Code signing"],
      concept:
        "Memory injection puts malicious code INSIDE a legitimate running process. It hides behind a trusted name and gets that process's rights. A malicious update abuses trust in the vendor: attackers poison the official update, so the victim installs malware themselves.",
      story: "Sara's computer: malware wants to hide inside a trusted process, and a Portable Document Format (PDF) reader wants to update.",
      tasks: [
        {
          id: "m1",
          allow: [/^inject dll /],
          text: "Inject code into a trusted process",
          guide: "The malware writes evil.dll into explorer.exe's memory and starts a thread there.",
          action: "Click “Inject evil.dll” on explorer.exe.",
          check: (e) => web(e, "inject")?.ok === false,
        },
        {
          id: "m2",
          allow: [/^inject set /, /^inject dll /],
          text: "Detect it with Endpoint Detection and Response (EDR)",
          guide: "Antivirus checks files on disk; EDR also watches memory and suspicious threads.",
          action: "Turn on EDR memory protection, then try the injection again.",
          check: (e) => web(e, "inject")?.ok === true,
        },
        {
          id: "m3",
          allow: [/^update install$/],
          text: "Install the update",
          guide: "The vendor's build server was hacked — the update looks official.",
          action: "Click “Install update”.",
          check: (e) => web(e, "update")?.ok === false,
        },
        {
          id: "m4",
          allow: [/^update set /, /^update install$/],
          text: "Verify before installing",
          guide: "A digital signature + hash proves WHO made the update and that nobody changed it.",
          action: "Turn on signature verification, then install again.",
          check: (e) => web(e, "update")?.ok === true,
        },
      ],
      hints: ["A trusted process name in Task Manager does not prove the code inside it is trusted."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which control best protects against a malicious software update?",
        options: ["A longer password", "Verifying the update's digital signature", "Disabling the firewall", "Defragmenting the disk"],
        correctIndex: 1,
        explanation: "Code signing proves the publisher and integrity — a tampered update fails the check.",
      },
      setup: async () => env(),
    },

    /* ================================================ 4 */
    {
      id: "sqli",
      workspace: "sqli",
      title: "Structured Query Language (SQL) Injection",
      navTitle: "SQL Injection",
      concepts: ["SQL injection (SQLi)", "Authentication bypass", "UNION", "Parameterized queries"],
      concept:
        "The app builds a SQL query by gluing your input into it. A single quote (') ends the text, and everything after it becomes SQL CODE. The fix is a parameterized query (prepared statement): the query and the input are sent separately, so input is always treated as data.",
      story: "ShopNova's login and search pages talk to the database. Watch the query being built as you type.",
      tasks: [
        {
          id: "q1",
          allow: [/^sqli login /],
          text: "Log in normally",
          guide: "Your input is placed between quotes as DATA (green).",
          action: "Log in as alice / pass123.",
          check: (e) => I(e, "sqli-login", "result") === "ok",
        },
        {
          id: "q2",
          allow: [/^sqli login /],
          text: "Bypass the login",
          guide: "' ends the string · OR '1'='1' is always true · -- comments out the password check.",
          action: "Use the username  ' OR '1'='1' --  with any password.",
          check: (e) => I(e, "sqli-login", "result") === "bypass",
        },
        {
          id: "q3",
          allow: [/^sqli search /],
          text: "Steal data with UNION",
          guide: "UNION SELECT adds rows from ANOTHER table to the search results.",
          action: "Search for the UNION payload.",
          check: (e) => I(e, "sqli-search", "leaked") === true,
        },
        {
          id: "q4",
          allow: [/^sqli set /, /^sqli login /],
          text: "Use parameterized queries",
          guide: "The query has ? placeholders; the input is sent separately and never becomes code.",
          action: "Turn on parameterized queries, then try the login bypass again.",
          check: (e) => I(e, "sqli-login", "param") === true && I(e, "sqli-login", "injected") === true && I(e, "sqli-login", "result") === "fail",
        },
      ],
      hints: ["Copy the payload with the chip buttons — the quote at the start is the important part."],
      tools: [],
      starters: [],
      question: {
        prompt: "What is the BEST defense against Structured Query Language (SQL) injection?",
        options: ["Hiding error messages", "Parameterized queries (prepared statements)", "Using Hypertext Transfer Protocol Secure (HTTPS)", "A longer database password"],
        correctIndex: 1,
        explanation: "With parameters the database never mixes data with code. Input validation helps too.",
      },
      setup: async () => env(),
    },

    /* ================================================ 5 */
    {
      id: "xss",
      workspace: "xss",
      title: "Cross-Site Scripting (XSS)",
      concepts: ["Stored XSS", "Reflected XSS", "Output encoding", "HttpOnly"],
      concept:
        "XSS happens when a site puts user input into a page WITHOUT encoding it, so the browser runs it as code. The script runs in the VICTIM's browser, inside the trusted site — it can steal the session cookie or change the page. Stored XSS is saved on the server; reflected XSS comes back in a link.",
      story: "ShopNova lets customers post product reviews. Sara, a customer, is logged in.",
      tasks: [
        {
          id: "x1",
          allow: [/^xss post /],
          text: "Post a normal review",
          guide: "Plain text is shown as text.",
          action: "Click the “Normal review” chip and Post.",
          check: (e) => I(e, "xss-post", "malicious") === false,
        },
        {
          id: "x2",
          allow: [/^xss post /],
          text: "Post a review with a script",
          guide: "The server saves it as-is — this is STORED XSS.",
          action: "Click the “<script> review” chip and Post.",
          check: (e) => I(e, "xss-post", "malicious") === true,
        },
        {
          id: "x3",
          allow: [/^xss view$/],
          text: "The victim opens the page",
          guide: "Sara's browser trusts shop.example, so it runs the script with HER cookie.",
          action: "Click “Sara opens the product page”.",
          check: (e) => I(e, "xss-view", "ran") === true && !!I(e, "xss-view", "stolen"),
        },
        {
          id: "x4",
          allow: [/^xss link$/],
          text: "Reflected XSS",
          guide: "Not saved anywhere: the script is inside a link, and the search page echoes it back.",
          action: "Click “Sara clicks the link in a phishing email”.",
          check: (e) => I(e, "xss-link", "ran") === true && !!I(e, "xss-link", "stolen"),
        },
        {
          id: "x5",
          allow: [/^xss set httponly /, /^xss (view|link)$/],
          text: "Protect the cookie",
          guide: "HttpOnly cookies can't be read by JavaScript. Defense in depth — the script still runs.",
          action: "Turn on HttpOnly, then let Sara open the page again.",
          check: (e) => {
            const k = web(e, "xss-view") ? "xss-view" : "xss-link";
            return I(e, k, "ran") === true && I(e, k, "httpOnly") === true && !I(e, k, "stolen");
          },
        },
        {
          id: "x6",
          allow: [/^xss set encode /, /^xss (view|link)$/],
          text: "Fix the root cause",
          guide: "Output encoding turns < into &lt; — the browser shows the script instead of running it.",
          action: "Turn on output encoding, then let Sara open the page again.",
          check: (e) => {
            const k = web(e, "xss-view") ? "xss-view" : "xss-link";
            return I(e, k, "encoded") === true && I(e, k, "ran") === false && !!I(e, k, "payload");
          },
        },
      ],
      hints: ["XSS attacks the site's USERS (their browsers); Structured Query Language injection (SQLi) attacks the site's DATABASE."],
      tools: [],
      starters: [],
      question: {
        prompt: "Where does the malicious script run in a Cross-Site Scripting (XSS) attack?",
        options: ["On the database server", "In the victim's web browser", "On the attacker's firewall", "In the Domain Name System (DNS) server"],
        correctIndex: 1,
        explanation: "XSS injects script into a trusted page, and the victim's browser executes it.",
      },
      setup: async () => env(),
    },

    /* ================================================ 6 */
    {
      id: "csrf",
      workspace: "csrf",
      title: "Cross-Site Request Forgery (CSRF)",
      concepts: ["CSRF", "Session cookie", "Anti-CSRF token", "SameSite"],
      concept:
        "CSRF tricks a LOGGED-IN user's browser into sending a request they never meant to send. The browser automatically attaches the site's session cookie, so the site believes the user did it. Fix: a secret anti-CSRF token in every form (another site can't know it) and SameSite cookies.",
      story: "Sara is logged in to her bank in one tab. In another tab she opens a “You won a prize!” page.",
      tasks: [
        {
          id: "c1",
          allow: [/^csrf transfer /],
          text: "Make a real transfer",
          guide: "Sara clicks Send on the bank's page: the browser sends the form + her cookie.",
          action: "Send $100 to Ali from the bank page.",
          check: (e) => I(e, "csrf-transfer", "result") === "done",
        },
        {
          id: "c2",
          allow: [/^csrf prize$/],
          text: "Open the attacker's page",
          guide: "The page hides a form that posts to bank.example/transfer and submits itself.",
          action: "Click “Open the prize page”.",
          check: (e) => I(e, "csrf-prize", "result") === "done",
        },
        {
          id: "c3",
          allow: [/^csrf (logout|prize)$/],
          text: "Try it while logged out",
          guide: "No session cookie = the bank doesn't know who is asking.",
          action: "Log Sara out, then open the prize page again.",
          check: (e) => I(e, "csrf-prize", "result") === "no-session",
        },
        {
          id: "c4",
          allow: [/^csrf (login|set|prize)/],
          text: "Add an anti-CSRF token",
          guide: "The bank puts a secret token in its own forms and rejects requests without it.",
          action: "Log in, turn on the anti-CSRF token, then open the prize page.",
          check: (e) => ["no-token", "samesite"].includes(String(I(e, "csrf-prize", "result"))),
        },
      ],
      hints: ["CSRF does not steal the cookie — it USES it, because the browser attaches it automatically."],
      tools: [],
      starters: [],
      question: {
        prompt: "Why does an anti-Cross-Site Request Forgery (CSRF) token stop the attack?",
        options: [
          "It encrypts the session cookie",
          "The attacker's site cannot know the secret token, so its forged request is rejected",
          "It blocks all JavaScript",
          "It logs the user out after every click",
        ],
        correctIndex: 1,
        explanation: "The token is unique per session/form; a request from another site arrives without it.",
      },
      setup: async () => env(),
    },

    /* ================================================ 7 */
    {
      id: "cloud",
      workspace: "cloud",
      title: "Cloud & Supply Chain",
      concepts: ["Cloud misconfiguration", "Cloud Access Security Broker (CASB)", "Shadow Information Technology (IT)", "Software Bill of Materials (SBOM)", "Dependency analysis"],
      concept:
        "Cloud apps add new risks: one wrong setting can expose data to the whole Internet, and employees may use cloud apps the Information Technology (IT) team never approved (shadow IT). A Cloud Access Security Broker (CASB) sits between users and cloud apps to enforce policy. Supply chain: your app is built from many third-party parts — a Software Bill of Materials (SBOM) lists them so you can find the vulnerable one.",
      story: "ShopNova stores backups in the cloud and is built on open-source libraries.",
      tasks: [
        {
          id: "k1",
          allow: [/^cloud browse$/],
          text: "Find the open bucket",
          guide: "A public storage bucket is readable by anyone with the Uniform Resource Locator (URL) — no hacking needed.",
          action: "As the attacker, click “Browse the bucket URL”.",
          check: (e) => I(e, "cloud-browse", "open") === true,
        },
        {
          id: "k2",
          allow: [/^cloud (set|browse)/],
          text: "Make it private",
          guide: "Default-deny: only the roles that need the data can read it.",
          action: "Set the bucket to Private, then browse again.",
          check: (e) => I(e, "cloud-browse", "open") === false,
        },
        {
          id: "k3",
          allow: [/^casb upload$/],
          text: "Shadow IT",
          guide: "An employee shares the customer list with a personal file app.",
          action: "Click “Upload customers.xlsx to FileDrop”.",
          check: (e) => I(e, "casb-upload", "blocked") === false,
        },
        {
          id: "k4",
          allow: [/^casb (set|upload)/],
          text: "Enforce policy with a CASB",
          guide: "The CASB sees cloud traffic and blocks sensitive data going to unsanctioned apps.",
          action: "Turn on the CASB policy, then try the upload again.",
          check: (e) => I(e, "casb-upload", "blocked") === true,
        },
        {
          id: "k5",
          allow: [/^sbom generate$/],
          text: "Build the SBOM",
          guide: "Software Bill of Materials = the ingredient list of your software.",
          action: "Click “Generate SBOM”.",
          check: (e) => !!web(e, "sbom-generate"),
        },
        {
          id: "k6",
          allow: [/^sbom scan$/],
          text: "Run dependency analysis",
          guide: "The tool compares every component's version with known vulnerabilities: Common Vulnerabilities and Exposures (CVEs).",
          action: "Click “Scan dependencies”.",
          check: (e) => list(I(e, "sbom-scan", "vulns")).length > 0,
        },
        {
          id: "k7",
          allow: [/^sbom (update|scan)/],
          text: "Update the vulnerable library",
          guide: "Fixing the supply chain = updating the component to the fixed version.",
          action: "Update log4j-core, then scan again.",
          check: (e) => !!web(e, "sbom-scan") && I(e, "sbom-scan", "updated") === true && list(I(e, "sbom-scan", "vulns")).length === 0,
        },
      ],
      hints: ["Log4Shell (CVE-2021-44228) was in a library used by thousands of apps — that's a supply-chain risk."],
      tools: [],
      starters: [],
      question: {
        prompt: "What is a Software Bill of Materials (SBOM)?",
        options: [
          "A firewall rule set",
          "A list of all components and libraries that make up a piece of software",
          "A type of malware",
          "A cloud storage bucket",
        ],
        correctIndex: 1,
        explanation: "With an SBOM you can quickly see if you use a component that has a new vulnerability.",
      },
      setup: async () => env(),
    },

    /* ================================================ 8 */
    {
      id: "scan",
      workspace: "scan",
      title: "Scan, Score & Fix",
      concepts: ["Vulnerability scanning", "Credentialed scan", "Common Vulnerabilities and Exposures (CVE)", "Common Vulnerability Scoring System (CVSS)", "False positive", "Remediation"],
      concept:
        "A vulnerability scanner finds known weaknesses — Common Vulnerabilities and Exposures (CVEs) — and scores them with the Common Vulnerability Scoring System (CVSS): 0.1 Low · 4.0 Medium · 7.0 High · 9.0 Critical. Validate the results (false positives happen), fix the highest risk first, use a compensating control when you can't patch, then re-scan to prove the fix.",
      story: "Time to test ShopNova's servers the way an auditor would.",
      tasks: [
        {
          id: "v1",
          allow: [/^scan run noncred$/],
          text: "Non-credentialed scan",
          guide: "Scans from the outside, like an attacker — sees only exposed services.",
          action: "Click “Non-credentialed scan”.",
          check: (e) => I(e, "scan-run", "id") === "noncred",
        },
        {
          id: "v2",
          allow: [/^scan run cred$/],
          text: "Credentialed scan",
          guide: "Logs in to each host — sees missing patches and old software inside.",
          action: "Click “Credentialed scan”.",
          check: (e) => I(e, "scan-run", "id") === "cred",
        },
        {
          id: "v3",
          allow: [/^scan (logs|fp) /],
          text: "Find the false positive",
          guide: "A finding is not proof. Check the evidence before you act.",
          action: "Check the evidence of W2 (Apache Struts), then mark it as a false positive.",
          check: (e) => web(e, "scan-fp")?.ok === true,
        },
        {
          id: "v4",
          allow: [/^scan (fix|logs) /],
          text: "Fix the highest risk first",
          guide: "Prioritize by CVSS: the highest REAL score goes first.",
          action: "Patch the most critical real finding.",
          check: (e) => web(e, "scan-fix")?.ok === true && I(e, "scan-fix", "id") === "W3",
        },
        {
          id: "v5",
          allow: [/^scan (fix|logs) /],
          text: "Fix the High findings",
          guide: "Patch what can be patched. End-of-life systems get no patches → compensating control.",
          action: "Handle W4 and W5 with the right remediation.",
          check: (e) => ["W4", "W5"].every((x) => list(I(e, "scan-fix", "fixed")).includes(x)),
        },
        {
          id: "v6",
          allow: [/^scan rescan$/],
          text: "Re-scan to validate",
          guide: "Remediation isn't done until a new scan confirms it.",
          action: "Click “Re-scan”.",
          check: (e) => web(e, "scan-rescan")?.ok === true,
        },
      ],
      hints: ["W2 has the highest score, but check its evidence: is Apache Struts even installed?"],
      tools: [],
      starters: [],
      question: {
        prompt: "A vulnerability has a Common Vulnerability Scoring System (CVSS) score of 9.8. What is its severity?",
        options: ["Low", "Medium", "High", "Critical"],
        correctIndex: 3,
        explanation: "CVSS 9.0–10.0 = Critical, 7.0–8.9 = High, 4.0–6.9 = Medium, 0.1–3.9 = Low.",
      },
      setup: async () => env(),
    },

    /* ================================================ final mission */
    {
      id: "final-mission",
      workspace: "web-final",
      title: "Final Mission: Bug-Bounty Reports for the Partner Portal",
      navTitle: "🏁 Final Mission",
      concepts: ["Reproduce", "Root-cause fix", "Verify", "Regression test"],
      concept:
        "Real security work: a researcher reports bugs, you reproduce each one, switch on the control that fixes its ROOT CAUSE, and prove the fix. All 8 controls are in one panel — only one is right for each report. Still stuck? “Show how” tells you exactly what to do (−10 points).",
      story:
        "ShopNova launched a Partner Portal and a bug-bounty researcher sent 4 reports (top of the panel on the right). You are logged in as the partner Gulf Traders.",
      tasks: [
        {
          id: "pf1",
          allow: [/^portal (lookup|set) /],
          text: "Report 1: reproduce the order-lookup leak, fix it with the right control, then prove the fix",
          guide: "Use the partner's exact input from Report 1. After the fix, the same input must show no one else's orders.",
          hint: {
            text: "In Order lookup type  1' OR '1'='1' --  and click Look up → every partner's orders appear (Structured Query Language (SQL) injection). Switch on “Parameterized queries”, then look up the same input again → “No order found”.",
          },
          check: (e, { mem }) =>
            mem.has("web:portal-lookup:leak") &&
            I(e, "portal-lookup", "injected") === true &&
            I(e, "portal-lookup", "param") === true &&
            I(e, "portal-lookup", "leaked") === false,
        },
        {
          id: "pf2",
          allow: [/^portal (notes$|set )/],
          text: "Report 2: reproduce the jump to the fake login page, fix it, then prove the fix",
          guide: "Careful: a control that only protects cookies won't stop a script that just redirects.",
          hint: {
            text: "Click “Open Shared notes” → you are sent to partner-login.example (stored Cross-Site Scripting, XSS). Switch on “Output encoding”, then open the notes again → the script is shown as text.",
          },
          check: (e, { mem }) => mem.has("web:portal-notes:ran") && I(e, "portal-notes", "ran") === false && I(e, "portal-notes", "encoded") === true,
        },
        {
          id: "pf3",
          allow: [/^portal (email$|set )/],
          text: "Report 3: reproduce the payout-account change, fix it, then prove the fix",
          guide: "The partner was logged in and only clicked a link in an email.",
          hint: {
            text: "Click the “partner survey” email link → the payout account changes (Cross-Site Request Forgery, CSRF). Switch on “Anti-CSRF tokens”, then click the link again → 403, nothing changes.",
          },
          check: (e, { mem }) => mem.has("web:portal-email:changed") && I(e, "portal-email", "result") === "blocked" && I(e, "portal-email", "token") === true,
        },
        {
          id: "pf4",
          allow: [/^portal (invoice$|set )/],
          text: "Report 4: reproduce the invoice download without login, fix it, then prove the fix",
          guide: "Where are the invoices stored — and who is allowed to read them?",
          hint: {
            text: "Click “Open the link” → the PDF downloads without logging in (cloud storage misconfiguration). Switch on “Private storage”, then open the link again → 403 AccessDenied.",
          },
          check: (e, { mem }) => mem.has("web:portal-invoice:open") && I(e, "portal-invoice", "open") === false,
        },
        {
          id: "pf5",
          allow: [/^portal (retest$|set )/],
          text: "Run the regression test: all four attacks must now fail",
          guide: "One fix must not undo another — replay all four reports at once.",
          hint: { text: "Click “Run regression test”. If a line is red, switch that report's control back on and run the test again." },
          check: (e) => web(e, "portal-retest")?.ok === true,
        },
      ],
      hints: [],
      tools: [],
      starters: [],
      setup: async () => env(),
    },
  ],
};

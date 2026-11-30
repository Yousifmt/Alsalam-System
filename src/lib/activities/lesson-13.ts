import type { ActivityDefinition } from "./types";

/**
 * Lesson 13 — Analyze Indicators of Malicious Activity (13A malware, 13B physical & network, 13C application).
 * An important lesson: 4 pages, built around reading indicators — lineups, payloads, logs and attack chains.
 */
export const maliciousIndicators: ActivityDefinition = {
  id: "l13-malicious-indicators",
  version: 2,
  title: "Individual Activity: Indicators of Malicious Activity",
  lessons: [13],
  durationMin: 30,
  mode: "Work alone",
  summary: "Malware families, a malware lineup, suspicious signs, password attacks, the attack chain, poisoned tables and attack payloads.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. Malware Families",
      hint: "(drag each card into its family)",
      bins: [
        { id: "virus", label: "Virus", means: "needs a host file or media to spread" },
        { id: "worm", label: "Worm", means: "spreads by itself over the network" },
        { id: "trojan", label: "Trojan", means: "malware hidden inside a program that looks harmless" },
        { id: "pup", label: "PUP", means: "a potentially unwanted program — bloatware or grayware" },
      ],
      questions: [
        { id: "A1", kind: "sort", text: "Macro inside a Word file", answer: "virus", explain: "A macro virus needs a host file (the document) to spread." },
        { id: "A2", kind: "sort", text: "Spreads itself across the network", answer: "worm", explain: "Worms propagate on their own over network links." },
        { id: "A3", kind: "sort", text: "'Free game' with a hidden backdoor", answer: "trojan", explain: "A Trojan is malicious code concealed inside a benign-looking program." },
        { id: "A4", kind: "sort", text: "Bloatware that shows adverts", answer: "pup", explain: "Bloatware and adware are potentially unwanted programs (grayware)." },
      ],
    },
    {
      id: "B",
      title: "B. The Malware Lineup",
      hint: "(read each case file, then drag the culprit onto it; 2 suspects are innocent)",
      pool: [
        { id: "ransom", text: "Ransomware", icon: "lock", means: "malware that encrypts or locks your data and demands payment" },
        { id: "worm", text: "Worm", icon: "bug", means: "malware that spreads by itself over the network" },
        { id: "crypto", text: "Cryptojacker", icon: "cpu", means: "malware that hijacks your CPU to mine cryptocurrency" },
        { id: "bomb", text: "Logic bomb", icon: "bomb", means: "code that waits for a trigger, such as a date, before it acts" },
        { id: "rootkit", text: "Rootkit", icon: "ghost", means: "malware with SYSTEM/root rights that hides itself by replacing system tools and purging logs" },
        { id: "bot", text: "Bot (C2)", icon: "radio", means: "a compromised host that beacons to a command & control server and waits for orders" },
      ],
      questions: [
        {
          id: "B1",
          kind: "case",
          title: "The Locked Files",
          clues: ["Every file now ends in .locked", "A note demands payment in Bitcoin", "Documents won't open"],
          answer: "ransom",
          explain: "Encrypted files plus a ransom note = crypto-ransomware.",
        },
        {
          id: "B2",
          kind: "case",
          title: "The Busy Server",
          clues: ["CPU at 100% all night", "Electricity bill keeps rising", "An unknown process talks to a mining pool"],
          answer: "crypto",
          explain: "Hijacked processing power used to mine cryptocurrency = cryptojacking.",
        },
        {
          id: "B3",
          kind: "case",
          title: "The Invisible Intruder",
          clues: ["System tools were replaced", "Log files were purged", "Attacker has root rights, but no process shows"],
          answer: "rootkit",
          explain: "Replaced system utilities, purged logs and hidden processes are the marks of a rootkit.",
        },
        {
          id: "B4",
          kind: "case",
          title: "The Heartbeat",
          clues: ["The PC calls the same outside IP every 60 s", "It waits for commands", "Many office PCs do the same"],
          answer: "bot",
          explain: "Regular beaconing to a C2 server from many hosts = bots in a botnet.",
        },
      ],
    },
    /* ---------------- page 2 ---------------- */
    {
      id: "C",
      title: "C. Normal or Suspicious?",
      hint: "(swipe each event — or use the arrows)",
      page: 2,
      choices: [
        { id: "normal", label: "Normal", tone: "green", means: "expected, everyday activity" },
        { id: "sus", label: "Suspicious", tone: "red", means: "an indicator of malicious activity" },
      ],
      questions: [
        { id: "C1", kind: "swipe", text: "A new Run registry key starts an unknown .exe at every login", answer: "sus", explain: "A new registry Run key is a classic persistence indicator." },
        { id: "C2", kind: "swipe", text: "Windows Update installs this month's patches", answer: "normal", explain: "Scheduled patching is normal activity." },
        { id: "C3", kind: "swipe", text: "PsExec is run from an HR laptop against the domain controller", answer: "sus", explain: "PsExec from an unusual host to a server is a lateral movement indicator." },
        { id: "C4", kind: "swipe", text: "The security log has no events at all from 02:00 to 04:00", answer: "sus", explain: "Missing logs suggest an attacker cleared or stopped logging." },
      ],
    },
    {
      id: "D",
      title: "D. Read the Login Pattern",
      hint: "(tap each card until it shows the password attack)",
      page: 2,
      choices: [
        { id: "brute", label: "Brute force", tone: "red", means: "trying every possible combination against one account" },
        { id: "dict", label: "Dictionary", tone: "amber", means: "trying common words and known passwords against one account" },
        { id: "spray", label: "Spraying", tone: "violet", means: "trying one common password against many accounts" },
      ],
      questions: [
        { id: "D1", kind: "flip", text: "admin · aaaa ✗\nadmin · aaab ✗\nadmin · aaac ✗", answer: "brute", explain: "Every combination, one after another, on one account = brute force." },
        { id: "D2", kind: "flip", text: "admin · password ✗\nadmin · letmein ✗\nadmin · dragon ✗", answer: "dict", explain: "Common words and well-known passwords = a dictionary attack." },
        { id: "D3", kind: "flip", text: "alice · Spring2026! ✗\nbob · Spring2026! ✗\ncarol · Spring2026! ✗", answer: "spray", explain: "One password tried on many accounts = password spraying (it avoids lockouts)." },
      ],
    },
    {
      id: "F",
      title: "E. The Attack Chain",
      hint: "(drag the stages in order, left to right; 1 card is extra)",
      page: 2,
      pool: [
        { id: "c2", text: "Command & control", means: "the compromised host beacons to the attacker's server for orders" },
        { id: "exfil", text: "Data exfiltration", means: "copying the stolen data out of the network" },
        { id: "patch", text: "Patching", means: "fixing vulnerabilities — a defence, not an attack stage (the extra card)" },
        { id: "recon", text: "Reconnaissance", means: "gathering information and harvesting credentials before the attack" },
        { id: "lateral", text: "Lateral movement", means: "moving from host to host, pivoting and escalating privileges" },
        { id: "deliver", text: "Weaponization & delivery", means: "building the exploit and getting it to the target" },
      ],
      questions: [
        { id: "F1", kind: "chain", answer: "recon", explain: "1 Reconnaissance — scan the target and harvest credentials." },
        { id: "F2", kind: "chain", answer: "deliver", explain: "2 Weaponization & delivery — build the exploit and get it in (the breach)." },
        { id: "F3", kind: "chain", answer: "c2", explain: "3 Command & control — the implant beacons home and gains persistence." },
        { id: "F4", kind: "chain", answer: "lateral", explain: "4 Lateral movement — pivot to other hosts and escalate privileges." },
        { id: "F5", kind: "chain", answer: "exfil", explain: "5 Data exfiltration — the stolen data leaves the network." },
      ],
    },
    {
      id: "H",
      title: "F. Spot the Poison",
      hint: "(click the line that gives the attack away)",
      page: 2,
      questions: [
        {
          id: "H1",
          kind: "spot",
          prompt: "ARP poisoning: click a line that shows it.",
          frame: "table",
          title: "arp -a  (a workstation)",
          columns: ["IP address", "MAC address"],
          lines: [
            { id: "gw", label: "192.168.1.1", value: "66-77-88-99-aa-bb" },
            { id: "pc20", label: "192.168.1.20", value: "10-20-30-40-50-60", why: "A normal host with its own MAC address." },
            { id: "att", label: "192.168.1.50", value: "66-77-88-99-aa-bb" },
            { id: "pc30", label: "192.168.1.30", value: "10-20-30-40-50-61", why: "A normal host with its own MAC address." },
          ],
          answer: ["gw", "att"],
          explain: "The gateway (.1) has the same MAC as host .50 — the attacker's spoofed ARP replies made .50 pose as the default gateway.",
        },
        {
          id: "H2",
          kind: "spot",
          prompt: "DNS poisoning: click the entry that sends users to a fake site.",
          frame: "table",
          title: "hosts file",
          columns: ["IP address", "Name"],
          lines: [
            { id: "lo", label: "127.0.0.1", value: "localhost", why: "The normal loopback entry." },
            { id: "intra", label: "10.0.0.5", value: "intranet.company.example", why: "An internal site — a normal entry." },
            { id: "bank", label: "203.0.113.66", value: "www.bank.example" },
            { id: "lo6", label: "::1", value: "localhost", why: "The normal IPv6 loopback entry." },
          ],
          answer: ["bank"],
          explain: "A HOSTS entry pointing a bank's name at an outside IP redirects users to a fake site — client-side DNS poisoning.",
        },
      ],
    },
    /* ---------------- page 3 ---------------- */
    {
      id: "J",
      title: "G. Read the Payload",
      hint: "(read each snippet, then click the attack it shows)",
      page: 3,
      choices: [
        { id: "sqli", label: "SQL injection", tone: "red", means: "code injected into a database query" },
        { id: "xxe", label: "XXE (XML)", tone: "violet", means: "an XML external entity that pulls in files or data" },
        { id: "trav", label: "Directory traversal", tone: "amber", means: "../ sequences that reach files outside the web root" },
        { id: "cmd", label: "Command injection", tone: "slate", means: "OS shell commands run by the server" },
        { id: "csrf", label: "CSRF", tone: "orange", means: "a hidden request that rides on the user's logged-in session at another site" },
        { id: "ssrf", label: "SSRF", tone: "blue", means: "making the server itself request an internal address" },
      ],
      questions: [
        { id: "J1", kind: "code", code: "SELECT * FROM users WHERE name = '' or 1=1--", answer: "sqli", explain: "' or 1=1-- makes the WHERE clause always true — SQL injection." },
        { id: "J2", kind: "code", code: '<!ENTITY bar SYSTEM "file:///etc/config">', answer: "xxe", explain: "An XML external entity that reads a local file — XXE." },
        { id: "J4", kind: "code", code: "GET /?show=%2e%2e%2f%2e%2e%2fetc/config", answer: "trav", explain: "%2e%2e%2f is ../ percent-encoded — directory traversal hidden by encoding." },
        { id: "J5", kind: "code", code: "GET /ping?host=10.0.0.1; cat /etc/passwd", answer: "cmd", explain: "; cat /etc/passwd tacks a shell command onto the input — command injection." },
        {
          id: "J6",
          kind: "code",
          code: '<img src="https://bank.example/transfer?to=mallory&amount=5000">',
          answer: "csrf",
          explain: "A hidden request to a site where the victim is logged in — their browser sends it with their session: CSRF.",
        },
        {
          id: "J7",
          kind: "code",
          code: "GET /preview?url=http://169.254.169.254/latest/meta-data/",
          answer: "ssrf",
          explain: "The server is tricked into fetching an internal address (the cloud metadata service) — SSRF.",
        },
      ],
    },
    {
      id: "E",
      title: "H. Mystery Attack",
      hint: "(fewer clues needed = more marks)",
      page: 3,
      questions: [
        {
          id: "E1",
          kind: "mystery",
          clues: [
            "I never need to know your actual password.",
            "I take a stolen NTLM hash and reuse it to log in to other hosts.",
            "My name: pass the ___.",
          ],
          answer: "pth",
          options: [
            { id: "spray", text: "Password spraying", why: "Spraying guesses passwords — it doesn't reuse a stolen hash." },
            { id: "ptt", text: "Pass the ticket", why: "Pass the ticket reuses Kerberos tickets, not NTLM hashes." },
            { id: "pth", text: "Pass the hash" },
            { id: "brute", text: "Brute force", why: "Brute force guesses passwords — it doesn't reuse a stolen hash." },
          ],
          explain: "Pass the hash (PtH) is a credential replay attack: the NTLM hash is used directly, so the password is never needed.",
        },
      ],
    },
  ],
};

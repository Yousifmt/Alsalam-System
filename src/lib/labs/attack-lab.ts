/* =========================================================
 * Lab: Attack Lab — Indicators of Malicious Activity
 * (Security+ SY0-701 — Lesson 13)
 * Mixed lab: parts with a control panel (malware, payloads,
 * physical, DDoS, on-path, wireless) and terminal parts
 * (threat hunt, passwords & credentials, crypto attacks,
 * application attacks, final mission).
 * Every part: watch the attack work, spot its indicator,
 * then switch on the defence and watch it fail.
 * ========================================================= */

import type { LabDefinition, LabEvent, ShellEnv } from "./types";
import { MW_SPECIMENS, appEnv, atkCommands, cryptoAttackEnv, finalEnv, huntEnv, newAtkState, passwordEnv, type AtkState } from "./attack-sim";

type AtkEv = Extract<LabEvent, { type: "atk" }>;
const atk = (e: LabEvent, kind: string): AtkEv | null => (e.type === "atk" && e.kind === kind ? e : null);
const I = (e: LabEvent, kind: string, key: string) => atk(e, kind)?.info?.[key];
const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const norm = (s: string) => s.trim().toLowerCase();
const submitted = (e: LabEvent, ...ok: string[]) => e.type === "submit" && ok.map(norm).includes(norm(e.value));

/** interactive parts share one simulator state per part */
function panelEnv(): ShellEnv {
  const s = newAtkState();
  return { files: {}, meta: {}, commands: atkCommands(s), state: s };
}
const st = (env: ShellEnv) => env.state as AtkState;

export const attackLab: LabDefinition = {
  id: "attack-indicators",
  version: 2,
  title: "Attack Lab: Indicators of Malicious Activity",
  description:
    "Lesson 13 — every attack, live: malware types and payloads, a threat hunt, physical attacks, Distributed Denial of Service (DDoS), on-path, wireless, password and credential attacks, cryptographic attacks and application attacks. Watch each attack work, spot its indicators, then stop it.",
  lesson: "Lesson 13 · Analyze Indicators of Malicious Activity",
  durationMin: 110,
  challenges: [
    /* ================================================ 1 · 13A */
    {
      id: "malware-types",
      workspace: "mw-types",
      title: "Malware Types (by Vector)",
      navTitle: "Malware Types",
      concepts: ["Virus", "Worm", "Trojan", "Potentially Unwanted Program (PUP)", "Fileless malware"],
      concept:
        "Malware is first classified by HOW it gets in and spreads (its vector). A virus needs a host file and a user. A worm spreads by itself across the network. A Trojan hides inside a program you wanted. A potentially unwanted program (PUP) arrives bundled with an installer. Fileless malware lives only in memory, using tools already built into the system.",
      story: "Five suspicious samples were found at Northwind. Run each one in the isolated lab network and watch how it behaves.",
      tasks: [
        {
          id: "m1",
          allow: [/^mw run docm$/],
          text: "Open the Word document with macros",
          guide: "A virus needs a HOST file and a USER to run it.",
          action: "Click Run on invoice_8831.docm.",
          check: (e) => !!atk(e, "mw-virus"),
        },
        {
          id: "m2",
          allow: [/^mw run worm$/],
          text: "Release the worm",
          guide: "Nobody clicks anything: it copies itself through a vulnerable network service. Watch which PCs survive.",
          action: "Click Run on netscan.bin.",
          check: (e) => !!atk(e, "mw-worm"),
        },
        {
          id: "m3",
          allow: [/^mw run trojan$/],
          text: "Install the “free game”",
          guide: "A Trojan does what it promises — plus something hidden.",
          action: "Click Run on FreeGame_Setup.exe.",
          check: (e) => !!atk(e, "mw-trojan"),
        },
        {
          id: "m4",
          allow: [/^mw run pup$/],
          text: "Install the PDF converter",
          guide: "A PUP (grayware) gets your “consent” through a pre-ticked box.",
          action: "Click Run on PDFConverter_Setup.exe.",
          check: (e) => !!atk(e, "mw-pup"),
        },
        {
          id: "m5",
          allow: [/^mw (run fileless|scan )/],
          text: "Run the fileless malware — then find it",
          guide: "It never writes a file. Which scan can still see it?",
          action: "Run the PowerShell sample, then try “Scan disk” and “Scan memory”.",
          check: (e) => I(e, "mw-scan", "found") === true,
        },
        {
          id: "m6",
          allow: [/^mw label /],
          text: "Label every sample by its vector",
          guide: "How did it get in, and how does it spread?",
          action: "Choose the right type for each of the 5 samples.",
          check: (_e, { env }) => MW_SPECIMENS.every((x) => st(env).mw.labels[x.id] === x.type),
        },
      ],
      hints: ["The worm is the only one that spread to other PCs without anyone opening anything."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which type of malware spreads across a network WITHOUT any user action?",
        options: ["Worm", "Macro virus", "Trojan", "Potentially unwanted program (PUP)"],
        correctIndex: 0,
        explanation: "Worms exploit network services to copy themselves; viruses need a host file and a user.",
      },
      setup: async () => panelEnv(),
    },

    /* ================================================ 2 · 13A */
    {
      id: "malware-payloads",
      workspace: "mw-payloads",
      title: "Malware Payloads & Their Indicators",
      navTitle: "Payloads & Indicators",
      concepts: ["Keylogger / spyware", "Remote Access Trojan (RAT) & botnet", "Rootkit", "Cryptojacking", "Logic bomb"],
      concept:
        "The payload is WHAT malware does once inside. Every payload leaves indicators: account compromise, regular calls to a command-and-control (C2) server (beaconing), missing logs, high resource consumption, or sudden data loss.",
      story: "Sara's PC is the test machine. Run each payload and look for the indicator it leaves.",
      tasks: [
        {
          id: "p1",
          allow: [/^pay (run keylogger|type )/],
          text: "Install the keylogger — then log in to the bank as Sara",
          guide: "Spyware records what the user does. Type ANY password in Sara's bank login and watch where it goes.",
          action: "Install it, then type a password in the bank login and click “Log in”.",
          check: (e) => I(e, "pay-keylogger", "id") === "captured",
        },
        {
          id: "p2",
          allow: [/^pay (run rat|c2 )/],
          text: "Install the Remote Access Trojan (RAT) — then give the bot an order",
          guide: "Indicator: a regular call home (beaconing) to a command-and-control (C2) server. You are the attacker at the C2 console now.",
          action: "Install it, choose a command in the C2 console and send it.",
          check: (e) => !!atk(e, "pay-c2") && I(e, "pay-c2", "id") !== "nobot",
        },
        {
          id: "p3",
          allow: [/^pay (run rootkit|tasklist|offline)$/],
          text: "Install the rootkit — then try to find it",
          guide: "A rootkit runs with SYSTEM rights and makes the system's own tools lie. Look at the PC from OUTSIDE.",
          action: "Run it, open Task Manager, then run the offline scan.",
          check: (e) => I(e, "pay-offline", "found") === true,
        },
        {
          id: "p4",
          allow: [/^pay run miner$/],
          text: "Run the cryptominer",
          guide: "Indicator: resource consumption — the processor never rests.",
          action: "Click Run on the cryptominer.",
          check: (e) => !!atk(e, "pay-miner"),
        },
        {
          id: "p5",
          allow: [/^pay (run bomb|offboard )/],
          text: "Plant the logic bomb — then HR offboards an employee",
          guide: "A logic bomb waits for a condition. Which employee leaving is the trigger? Offboarding anyone else changes nothing.",
          action: "Plant it, then disable the right account in the HR form.",
          check: (e) => I(e, "pay-bomb", "phase") === "triggered",
        },
      ],
      hints: ["The rootkit hides from Task Manager because it replaced the tool itself — the offline scan runs from a clean USB."],
      tools: [],
      starters: [],
      question: {
        prompt: "A PC's processor is at 98% all day, but nothing the user runs explains it. Most likely?",
        options: ["Cryptojacking", "A logic bomb", "A keylogger", "A browser toolbar (PUP)"],
        correctIndex: 0,
        explanation: "Cryptojacking hijacks the processor to mine cryptocurrency — resource consumption is its main indicator.",
      },
      setup: async () => panelEnv(),
    },

    /* ================================================ 3 · 13B */
    {
      id: "threat-hunt",
      title: "Threat Hunt: Malicious Code Indicators",
      navTitle: "Threat Hunt",
      concepts: ["Indicators of Compromise (IoCs)", "Persistence", "Credential dumping", "Lateral movement", "MITRE ATT&CK"],
      concept:
        "Indicators of compromise (IoCs) are the traces an attack leaves; tactics, techniques and procedures (TTPs) describe HOW it was done. MITRE ATT&CK gives every technique an ID. Follow the traces on an infected PC — one tool at a time.",
      story: "The Endpoint Detection and Response (EDR) tool flagged pc-hr-21. You have a terminal on it.",
      tasks: [
        {
          id: "h1",
          text: "List the running processes",
          guide: "Check the Parent column: which program should never start PowerShell?",
          cmds: [{ cmd: "tasklist" }],
          check: (e) => !!atk(e, "hunt-tasklist"),
        },
        {
          id: "h2",
          text: "Find out who that PowerShell talks to",
          guide: "netstat lists the connections; grep keeps only the lines with its process ID (PID).",
          cmds: [{ cmd: "netstat -ano | grep <PID>", note: "PID: the powershell.exe PID from step 1 (5532)" }],
          check: (e) => e.type === "grep" && e.pattern === "5532" && e.found,
        },
        {
          id: "h3",
          text: "Check the Run key — how it starts again after a reboot",
          guide: "Persistence: everything in this key starts at every logon. Look for a look-alike name.",
          cmds: [{ cmd: "reg query HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" }],
          check: (e) => !!atk(e, "hunt-reg"),
        },
        {
          id: "h4",
          text: "Decode the hidden command",
          guide: "-enc means Base64. The analyst saved the value in encoded_cmd.txt.",
          cmds: [{ cmd: "base64 -d <file>", note: "file: encoded_cmd.txt" }],
          check: (e) => !!atk(e, "hunt-decode"),
        },
        {
          id: "h5",
          text: "Find the second way it survives",
          guide: "Scheduled tasks run commands on a timer — check for one that hides PowerShell.",
          cmds: [{ cmd: "schtasks /query /fo LIST" }],
          check: (e) => !!atk(e, "hunt-schtasks"),
        },
        {
          id: "h6",
          text: "What did the attacker do next?",
          guide: "Event 4688 = a new process was created. Look for credential dumping and lateral movement.",
          cmds: [{ cmd: "wevtutil qe Security /q:<event ID>", note: "event ID: 4688" }],
          check: (e) => I(e, "hunt-events", "id") === "4688",
        },
        {
          id: "h7",
          text: "Name the credential-dumping technique in MITRE ATT&CK",
          guide: "procdump reading lsass.exe = dumping credentials from memory.",
          cmds: [{ cmd: "mitre <technique>", note: "technique: T1003.001" }],
          check: (e) => I(e, "hunt-mitre", "id") === "T1003.001",
        },
      ],
      hints: ["The suspicious parent → child pair is WINWORD.EXE → powershell.exe (a macro started PowerShell)."],
      tools: [],
      starters: [],
      question: {
        prompt: "Malware adds a registry Run key that starts PowerShell at every logon. This is an example of:",
        options: ["Persistence", "Lateral movement", "Data exfiltration", "Reconnaissance"],
        correctIndex: 0,
        explanation: "Persistence keeps the attacker's code running after reboots — Run keys and scheduled tasks are classic examples.",
      },
      setup: async () => huntEnv(),
    },

    /* ================================================ 4 · 13B */
    {
      id: "physical",
      workspace: "physical",
      title: "Physical Attacks",
      concepts: ["Radio Frequency Identification (RFID) cloning", "Skimming", "Brute force", "Environmental attack"],
      concept:
        "Physical attacks target buildings, badges and equipment. Simple badges repeat a fixed number (a static token), so they can be read from a distance (skimming) and copied (cloning). Smart badges with a cryptoprocessor answer a random challenge instead. Attackers can also force their way in, or cause a denial of service through the environment — power or cooling.",
      story: "A red-team tester tries to reach Northwind's server room.",
      tasks: [
        {
          id: "ph1",
          allow: [/^phys skim /],
          text: "Skim Sara's badge",
          guide: "A hidden badge reader only works within about 1 m. Get close enough — in the lift, in a queue.",
          action: "Move the distance slider, then click “Read badge”.",
          check: (e) => I(e, "phys-skim", "id") === "static",
        },
        {
          id: "ph2",
          allow: [/^phys (skim |clone|door)/],
          text: "Clone it and open the server-room door",
          guide: "Indicator to watch: one person in two places at the same time.",
          action: "Click “Write to blank card”, then drag the card onto the door reader.",
          check: (e) => I(e, "phys-door", "id") === "granted",
        },
        {
          id: "ph3",
          allow: [/^phys (set smart|skim |clone|door)/],
          text: "Switch to smart badges — then try the whole attack again",
          guide: "The cryptoprocessor answers a random challenge; a copy can't compute the answer.",
          action: "Turn on smart badges, then drag a card onto the door — your old copy, or read and clone Sara's new smart badge.",
          check: (e) => I(e, "phys-door", "id") === "denied" && I(e, "phys-door", "smart") === true && I(e, "phys-door", "card") === true,
        },
        {
          id: "ph4",
          allow: [/^phys (set envmon|cooling )/],
          text: "Environmental attack: switch off the server-room cooling — then add monitoring and try again",
          guide: "No hacking needed: heat alone can take servers down. What would warn you in time?",
          action: "Switch the cooling off, turn it back on, enable monitoring, then switch it off again.",
          check: (e) => I(e, "phys-hvac", "id") === "caught",
        },
      ],
      hints: ["A smart badge's secret key never leaves its chip — that's why the clone has nothing to copy."],
      tools: [],
      starters: [],
      question: {
        prompt: "Why can't a copy of a smart badge open the door?",
        options: [
          "It must answer a random challenge with a secret key that never leaves the chip",
          "Smart badges have the owner's photo on them",
          "The door checks the colour of the badge",
          "Smart badges only work at short range",
        ],
        correctIndex: 0,
        explanation: "Challenge–response: every answer is different, so recording or copying one answer is useless.",
      },
      setup: async () => panelEnv(),
    },

    /* ================================================ 5 · 13B */
    {
      id: "ddos",
      workspace: "ddos",
      title: "Distributed Denial of Service (DDoS)",
      navTitle: "DDoS",
      concepts: ["Botnet & command and control (C2)", "SYN flood", "Reflection", "Amplification", "Scrubbing"],
      concept:
        "A Distributed Denial of Service (DDoS) uses thousands of compromised hosts (a botnet), controlled by a command-and-control (C2) server, to exhaust a target's resources or bandwidth. A SYN flood fills the server's table of half-open connections. A reflected, amplified attack bounces small spoofed requests off open servers, which send much bigger answers to the victim.",
      story: "ShopNova's Black Friday sale starts — and so does the attack.",
      tasks: [
        {
          id: "d1",
          allow: [/^ddos syn /],
          text: "Launch a SYN flood big enough to fill the server's table",
          guide: "Each bot sends about 240 SYN per second. Too few bots and real users still get in — how many does it take?",
          action: "Set the number of bots with the slider, then click “SYN flood”.",
          check: (e) => I(e, "ddos-syn", "full") === true,
        },
        {
          id: "d2",
          allow: [/^ddos (set syncookies|syn )/],
          text: "Turn on SYN cookies and repeat the flood",
          guide: "SYN cookies store nothing until the handshake is complete.",
          action: "Switch on SYN cookies, then launch the flood again.",
          check: (e) => I(e, "ddos-syn", "synCookies") === true,
        },
        {
          id: "d3",
          allow: [/^ddos amp /],
          text: "DNS amplification: fill the shop's 10 Gbps link",
          guide: "The attacker only has 0.2 Gbps. Which query type makes the BIGGEST answer — the biggest multiplier?",
          action: "Choose a DNS query type, then click “Launch reflection”.",
          check: (e) => I(e, "ddos-amp", "full") === true && I(e, "ddos-amp", "scrubbing") === false,
        },
        {
          id: "d4",
          allow: [/^ddos (set scrubbing|amp )/],
          text: "Turn on the scrubbing service and repeat",
          guide: "When the pipe itself is full, the traffic must be filtered BEFORE it reaches you.",
          action: "Switch on DDoS scrubbing, then launch the reflection again.",
          check: (e) => I(e, "ddos-amp", "scrubbing") === true,
        },
      ],
      hints: ["SYN cookies fix the server's memory; only an upstream service can fix a full Internet link."],
      tools: [],
      starters: [],
      question: {
        prompt: "In an amplification attack, why does the victim receive more traffic than the attacker sends?",
        options: [
          "Small requests with the victim's spoofed address trigger much larger answers sent to the victim",
          "The victim's firewall copies every packet",
          "The attacker has a faster Internet link",
          "DNS encrypts its answers, which makes them bigger",
        ],
        correctIndex: 0,
        explanation: "Reflection hides the attacker; amplification multiplies the traffic — 60 bytes in, 3,000 bytes out.",
      },
      setup: async () => panelEnv(),
    },

    /* ================================================ 6 · 13B */
    {
      id: "on-path",
      workspace: "onpath",
      title: "On-Path Attacks: ARP Poisoning & Downgrade",
      navTitle: "On-Path",
      concepts: ["On-path (man-in-the-middle)", "Address Resolution Protocol (ARP) poisoning", "Downgrade", "Dynamic ARP Inspection (DAI)", "HOSTS file"],
      concept:
        "An on-path attacker sits between two hosts and reads or changes their traffic. On a local network, Address Resolution Protocol (ARP) poisoning tells the victim that the gateway's IP address belongs to the attacker's MAC address. From there the attacker can steal clear-text logins or force a weaker encryption version (a downgrade attack).",
      story: "The attacker is plugged into the same office switch as Sara.",
      tasks: [
        {
          id: "o1",
          allow: [/^op arp$/],
          text: "Look at Sara's ARP table",
          guide: "It maps the gateway's IP address to its Media Access Control (MAC) address.",
          action: "Click “Show ARP table”.",
          check: (e) => !!atk(e, "op-arp"),
        },
        {
          id: "o2",
          allow: [/^op (poison |login|arp)/],
          text: "Forge an ARP reply to get in the middle — then let Sara log in",
          guide: "Which device does ALL of Sara's Internet traffic pass through? Pretend to be that one. Indicator: two IP addresses with the same MAC address.",
          action: "Choose the IP address to claim, send the forged reply, then click “Sara logs in (HTTP)”.",
          check: (e) => I(e, "op-login", "id") === "captured",
        },
        {
          id: "o3",
          allow: [/^op (tls |poison |arp)/],
          text: "Sara opens her bank — downgrade the connection",
          guide: "You can edit her first Transport Layer Security (TLS) “hello” before it reaches the bank. The bank picks the BEST version still offered.",
          action: "Untick versions in the intercepted ClientHello, then click “Forward to the bank”. (Not in the middle any more? Send the forged gateway ARP reply again first.)",
          check: (e) => I(e, "op-tls", "id") === "downgraded",
        },
        {
          id: "o4",
          allow: [/^op (set tls12|tls |poison |arp)/],
          text: "Make the bank accept only TLS 1.2 and 1.3 — then try again",
          guide: "A server that refuses old versions can't be talked down to them.",
          action: "Switch on “Only TLS 1.2+”, then forward the edited hello again.",
          check: (e) => I(e, "op-tls", "id") === "refused",
        },
        {
          id: "o5",
          allow: [/^op (set dai|poison |arp)/],
          text: "Turn on Dynamic ARP Inspection (DAI) — then forge the reply again",
          guide: "The switch compares every ARP reply with the addresses it handed out (DHCP snooping).",
          action: "Switch on DAI, then send the forged gateway reply again.",
          check: (e) => I(e, "op-poison", "id") === "blocked",
        },
        {
          id: "o6",
          allow: [/^op hostsdel /],
          text: "Malware also edited Sara's HOSTS file — remove the malicious line",
          guide: "The HOSTS file is read BEFORE DNS. Which line sends a real website to an attacker's address?",
          action: "Click the delete button on the bad line.",
          check: (e) => I(e, "op-hostsfix", "id") === "fixed",
        },
      ],
      hints: ["DAI drops forged ARP replies on the switch port — the victim's table stays correct."],
      tools: [],
      starters: [],
      question: {
        prompt: "In ARP poisoning, the attacker usually pretends to be:",
        options: ["The default gateway", "The DNS server's certificate", "The Wi-Fi access point", "The domain controller"],
        correctIndex: 0,
        explanation: "Posing as the gateway puts the attacker on the path of everything the victim sends off the local network.",
      },
      setup: async () => panelEnv(),
    },

    /* ================================================ 7 · 13B */
    {
      id: "wireless",
      workspace: "wireless",
      title: "Wireless Attacks",
      concepts: ["Rogue access point", "Evil twin", "Deauthentication", "Jamming", "Wireless intrusion detection (WIDS)"],
      concept:
        "An evil twin is a rogue access point that copies the company's network name (SSID). Attackers kick users off the real network with forged deauthentication frames or radio jamming, so their devices reconnect to the stronger twin — where the attacker steals passwords and sees all traffic.",
      story: "Someone in the car park is broadcasting “Northwind-Corp”.",
      tasks: [
        {
          id: "w1",
          allow: [/^wifi scan$/],
          text: "Scan for networks",
          guide: "Same name — different BSSID (the access point's MAC address) and channel.",
          action: "Click “Scan”.",
          check: (e) => !!atk(e, "wifi-scan"),
        },
        {
          id: "w2",
          allow: [/^wifi deauth /],
          text: "Kick Sara off the real network",
          guide: "Pick the right target: a device connected to Northwind-Corp. Its laptop reconnects to the strongest network with that name.",
          action: "Choose the target device, then send deauthentication frames.",
          check: (e) => I(e, "wifi-deauth", "joined") === "twin",
        },
        {
          id: "w3",
          allow: [/^wifi (set pmf|deauth )/],
          text: "Turn on 802.11w Protected Management Frames (PMF) — then try again",
          guide: "With PMF, deauthentication frames must be signed by the real access point.",
          action: "Switch on PMF, then send deauth frames to Sara again.",
          check: (e) => I(e, "wifi-deauth", "id") === "ignored",
        },
        {
          id: "w4",
          allow: [/^wifi (set enterprise|jam )/],
          text: "Radio jamming can't be blocked — make sure Sara never joins the twin",
          guide: "Jam the channel of the REAL access point (check the scan). WPA3-Enterprise checks the network's certificate before sending any password.",
          action: "Switch on WPA3-Enterprise, choose the channel, then jam it.",
          check: (e) => I(e, "wifi-jam", "id") === "refused",
        },
        {
          id: "w5",
          allow: [/^wifi (wids|flag )/],
          text: "Run the wireless intrusion detection system (WIDS) and flag the rogue access point",
          guide: "Compare every BSSID it hears with IT's inventory.",
          action: "Run the WIDS, then flag the access point that isn't in the inventory.",
          check: (e) => !!atk(e, "wifi-flag")?.ok,
        },
      ],
      hints: ["Jamming is radio noise: no setting stops it, but WPA3-Enterprise stops the laptop from trusting the twin."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which control stops forged deauthentication frames?",
        options: ["802.11w Protected Management Frames (PMF)", "Hiding the SSID", "MAC address filtering", "A stronger antenna"],
        correctIndex: 0,
        explanation: "PMF signs management frames, so a forged “deauthenticate” from the attacker is ignored.",
      },
      setup: async () => panelEnv(),
    },

    /* ================================================ 8 · 13B */
    {
      id: "passwords",
      title: "Password & Credential Attacks",
      navTitle: "Passwords & Credentials",
      concepts: ["Online brute force", "Password spraying", "Account lockout", "Credential dumping", "Pass the hash (PtH)"],
      concept:
        "Online attacks guess against a live login service — so account lockout stops them. Password spraying avoids lockout by trying ONE common password on MANY accounts. Once inside, attackers dump credentials from memory and reuse the hashes (pass the hash) or Kerberos tickets (pass the ticket) without ever knowing the password.",
      story: "The target is the Secure Shell (SSH) server srv01. Lockout policy: 5 failed logins.",
      tasks: [
        {
          id: "pw1",
          text: "Brute-force the admin account with a wordlist",
          guide: "Many passwords against ONE account. Watch the lockout.",
          cmds: [{ cmd: "hydra -l admin -P words.txt ssh://10.0.0.5" }],
          check: (e) => list(I(e, "pw-hydra", "locked")).includes("admin"),
        },
        {
          id: "pw2",
          text: "Password spraying",
          guide: "ONE common password against ALL accounts — one try each, so nobody gets locked.",
          cmds: [{ cmd: "hydra -L users.txt -p <password> ssh://10.0.0.5", note: "password: Winter2025!" }],
          check: (e) => I(e, "pw-hydra", "mode") === "spray" && list(I(e, "pw-hydra", "found")).length > 0,
        },
        {
          id: "pw3",
          text: "Read the indicators in the log",
          guide: "Brute force = many failures for one user. Spraying = one failure each for many users, seconds apart.",
          cmds: [{ cmd: "grep <word> auth.log", note: "word: Failed" }],
          check: (e) => e.type === "grep" && e.file === "auth.log" && e.found,
        },
        {
          id: "pw4",
          text: "Dump the credentials stored in memory",
          guide: "An admin logged in to this PC earlier — the NTLM hash is still in memory (lsass).",
          cmds: [{ cmd: "mimikatz sekurlsa::logonpasswords" }],
          check: (e) => !!atk(e, "pw-dump"),
        },
        {
          id: "pw5",
          text: "Pass the hash: log in to files01 as admin — without the password",
          guide: "Windows (NTLM) accepts the hash itself as proof.",
          cmds: [{ cmd: "psexec -hashes :8846f7eaee8fb117ad06bdd830b7586c admin@files01", note: "the admin's NTLM hash that mimikatz dumped in step 4 — no password needed" }],
          check: (e) => I(e, "pw-pth", "id") === "success",
        },
      ],
      hints: ["Copy the 32 characters after “NTLM :” in the admin block of the mimikatz output."],
      tools: [],
      starters: [],
      question: {
        prompt: "An attacker tries the password “Winter2025!” once against 500 different accounts. This is:",
        options: ["Password spraying", "Brute force", "Pass the hash", "A dictionary attack on one account"],
        correctIndex: 0,
        explanation: "Spraying stays under the lockout limit by trying one common password per account.",
      },
      setup: async () => passwordEnv(),
    },

    /* ================================================ 9 · 13B */
    {
      id: "crypto-attacks",
      title: "Cryptographic Attacks",
      navTitle: "Crypto Attacks",
      concepts: ["Collision", "Birthday attack", "Downgrade", "Weak cipher suites"],
      concept:
        "A collision is two different inputs with the same hash — it lets an attacker forge a digital signature. The birthday paradox makes collisions far easier than hitting one specific hash: about √(2ⁿ) tries instead of 2ⁿ. Downgrade attacks force old versions and weak ciphers that can be broken.",
      story: "Check the cryptography Northwind's systems still rely on.",
      tasks: [
        {
          id: "c1",
          text: "Hash both messages with Message Digest 5 (MD5)",
          guide: "msg1.bin and msg2.bin are DIFFERENT files…",
          cmds: [{ cmd: "md5sum msg1.bin msg2.bin" }],
          check: (_e, { mem }) => mem.has("hashed:md5:msg1.bin") && mem.has("hashed:md5:msg2.bin"),
        },
        {
          id: "c2",
          text: "Now hash them with Secure Hash Algorithm (SHA-256)",
          guide: "Same MD5, different SHA-256 = a real MD5 collision. MD5 can't prove integrity any more.",
          cmds: [{ cmd: "sha256sum msg1.bin msg2.bin" }],
          check: (_e, { mem }) => mem.has("hashed:sha256:msg1.bin") && mem.has("hashed:sha256:msg2.bin"),
        },
        {
          id: "c3",
          text: "Run a birthday attack on a 16-bit hash",
          guide: "How many random messages until two of them share a hash?",
          cmds: [{ cmd: "birthday <bits>", note: "bits: 16" }],
          check: (e) => I(e, "cr-birthday", "bits") === 16,
        },
        {
          id: "c4",
          text: "Add 8 bits and run it again",
          guide: "Guessing ONE hash gets 2⁸ = 256× harder — finding ANY collision only about 16× harder.",
          cmds: [{ cmd: "birthday <bits>", note: "bits: 24" }],
          check: (e) => I(e, "cr-birthday", "bits") === 24,
        },
        {
          id: "c5",
          text: "Scan a server for downgrade risks",
          guide: "Old versions and weak ciphers are exactly what a downgrade attack forces clients to use.",
          cmds: [{ cmd: "sslscan <host>", note: "host: shop.example (then compare bank.example)" }],
          check: (e) => I(e, "cr-sslscan", "id") === "shop.example",
        },
      ],
      hints: ["md5sum prints the same value for both files — that is the collision."],
      tools: [],
      starters: [],
      question: {
        prompt: "Why is a birthday attack a danger for short hashes?",
        options: [
          "A collision needs only about √(2ⁿ) tries — far fewer than 2ⁿ",
          "It reverses the hash back into the password",
          "It only works on birthdays and other dates",
          "It makes the hash longer",
        ],
        correctIndex: 0,
        explanation: "With 2ⁿ possible hashes, two random inputs collide after roughly √(2ⁿ) tries — the birthday paradox.",
      },
      setup: async () => cryptoAttackEnv(),
    },

    /* ================================================ 10 · 13C */
    {
      id: "app-attacks",
      title: "Application Attacks",
      navTitle: "App Attacks",
      concepts: ["Directory traversal", "Command injection", "Server-side request forgery (SSRF)", "XML external entity (XXE)", "LDAP injection", "Replay"],
      concept:
        "Application attacks abuse how an app handles input. The trick is always the same: data the app passes on — to the file system, the shell, another server, an XML parser or a directory query — is treated as instructions. Every request also leaves indicators in the web server log.",
      story: "victim.example is a test copy of the shop. Attack it with curl — every request lands in access.log.",
      tasks: [
        {
          id: "a1",
          text: "Directory traversal",
          guide: "../ climbs out of the web folder. Watch the input filter.",
          cmds: [{ cmd: 'curl "http://victim.example/?show=../../../../etc/config"', note: "each ../ climbs one folder up, out of the web folder" }],
          check: (e) => I(e, "app-traversal", "id") === "blocked",
        },
        {
          id: "a2",
          text: "Get past the filter with percent encoding",
          guide: "%2e = .  and  %2f = /  — the filter checks the text BEFORE the server decodes it.",
          cmds: [{ cmd: 'curl "http://victim.example/?show=%2e%2e%2f%2e%2e%2f%2e%2e%2f%2e%2e%2fetc/config"' }],
          check: (e) => I(e, "app-traversal", "id") === "leaked",
        },
        {
          id: "a3",
          text: "Command injection",
          guide: "; ends the ping command — the server runs whatever comes next.",
          cmds: [{ cmd: 'curl "http://victim.example/ping?host=198.51.100.1;<command>"', note: "command: cat /etc/passwd" }],
          check: (e) => !!atk(e, "app-cmdi"),
        },
        {
          id: "a4",
          text: "Server-side request forgery (SSRF)",
          guide: "Make the SERVER fetch an internal address that you can't reach yourself.",
          cmds: [{ cmd: 'curl "http://victim.example/preview?url=http://169.254.169.254/latest/meta-data/iam/"', note: "169.254.169.254 = the cloud metadata service, reachable only from inside" }],
          check: (e) => !!atk(e, "app-ssrf"),
        },
        {
          id: "a5",
          text: "XML external entity (XXE)",
          guide: "Read xxe.xml first: its entity points to a file on the server.",
          cmds: [{ cmd: "cat xxe.xml" }, { cmd: "curl -X POST --data @xxe.xml http://victim.example/import" }],
          check: (e) => !!atk(e, "app-xxe"),
        },
        {
          id: "a6",
          text: "Lightweight Directory Access Protocol (LDAP) injection",
          guide: "The app builds (&(uid=USER)(userPassword=PASS)). Close the filter early. In a URL a raw & starts a new parameter, so send it encoded as %26.",
          cmds: [{ cmd: 'curl "http://victim.example/login?user=admin)(%26)&pass=x"', note: "admin)(%26) = admin)(&) — %26 is the & sign encoded for the URL" }],
          check: (e) => !!atk(e, "app-ldap"),
        },
        {
          id: "a7",
          text: "Replay a stolen session cookie",
          guide: "If the server trusts the cookie alone, whoever holds it IS the user.",
          cmds: [{ cmd: "cat stolen_cookie.txt" }, { cmd: 'curl -b "<cookie>" http://victim.example/account', note: "cookie: session=9f1c2e7b" }],
          check: (e) => !!atk(e, "app-replay"),
        },
        {
          id: "a8",
          text: "Find your attacks in the web server log",
          guide: "Status codes tell the story: 403 = blocked, 200 = served.",
          cmds: [{ cmd: 'grep "<text>" access.log', note: "text: etc/config" }],
          check: (e) => e.type === "grep" && e.file === "access.log" && e.found,
        },
      ],
      hints: ["Keep the quotes around the URL — the ; and & characters must reach the server."],
      tools: [],
      starters: [],
      question: {
        prompt: "A request contains ?file=%2e%2e%2f%2e%2e%2fetc/passwd. Which attack is this?",
        options: ["Directory traversal with percent encoding", "SQL injection", "Cross-site scripting", "Server-side request forgery"],
        correctIndex: 0,
        explanation: "%2e%2e%2f decodes to ../ — climbing out of the web folder, encoded to slip past a filter.",
      },
      setup: async () => appEnv(),
    },

    /* ================================================ final mission */
    {
      id: "final-mission",
      title: "Final Mission: Reconstruct the Weekend Breach",
      navTitle: "🏁 Final Mission",
      concepts: ["Log analysis", "Indicators of compromise", "Attack timeline"],
      concept:
        "Everything in this lab left traces. Now you're the analyst: five log files from a real-looking weekend breach. Each step says WHAT to find — pick the right command from the box below, read the output, and submit your answer. Stuck? “Show how” gives you the exact command (−10 points).",
      story: "Monday 08:00. The weekend shift saw “strange traffic”. Evidence: access.log, auth.log, dns.log, netflow.csv, process.log. Type ls to start.",
      toolbox: [
        { cmd: "ls", note: "list the evidence files" },
        { cmd: "cat <file>", note: "show a whole file" },
        { cmd: 'grep "<text>" <file>', note: "lines that contain the text" },
        { cmd: 'grep -c "<text>" <file>', note: "how many lines contain the text" },
        { cmd: 'cut -d " " -f <column> <file> | sort | uniq -c | sort -rn', note: "count how often each value in a column appears (most first)" },
        { cmd: "sort -rn <file> | head -n <N>", note: "the N biggest lines by their first number" },
        { cmd: "submit <answer>", note: "submit an answer" },
      ],
      tasks: [
        {
          id: "f1",
          text: "Which IP address got through the web server's traversal filter? Submit it.",
          guide: "Look for ../ — and its percent-encoded form — in access.log. Which attempt got a 200?",
          hint: { text: "grep for the encoded form %2e%2e: the line with status 200 is the one that worked. Then: submit 203.0.113.77", cmd: 'grep "%2e%2e" access.log' },
          check: (e) => submitted(e, "203.0.113.77"),
        },
        {
          id: "f2",
          text: "Which VPN account was taken over? Submit the username.",
          guide: "Many accounts failed from ONE address within seconds — then one succeeded.",
          hint: { text: "grep the attacker's address 198.51.100.9 in auth.log: 8 failures (spraying), then “Accepted password for nadia”. Then: submit nadia", cmd: 'grep "198.51.100.9" auth.log' },
          check: (e) => submitted(e, "nadia"),
        },
        {
          id: "f3",
          text: "Which scheduled task keeps the attacker's code running? Submit the task name.",
          guide: "Persistence often uses schtasks. Look in process.log.",
          hint: { text: "grep schtasks in process.log — the name comes after /tn. Then: submit SysHealthCheck", cmd: 'grep "schtasks" process.log' },
          check: (e) => submitted(e, "SysHealthCheck"),
        },
        {
          id: "f4",
          text: "Which domain does the infected PC beacon to? Submit the domain.",
          guide: "Beaconing = the same domain again and again, at a regular interval. Count the domains in dns.log.",
          hint: { text: "Column 3 of dns.log is the domain. Count them: telemetry-cdn.example appears every minute. Then: submit telemetry-cdn.example", cmd: 'cut -d " " -f 3 dns.log | sort | uniq -c | sort -rn' },
          check: (e) => submitted(e, "telemetry-cdn.example"),
        },
        {
          id: "f5",
          text: "Where was the stolen data sent? Submit the destination IP address.",
          guide: "Data exfiltration = an unusually LARGE outbound transfer. netflow.csv starts each line with the bytes.",
          hint: { text: "Sort netflow.csv by bytes, biggest first: 6.4 GB went to 203.0.113.200. Then: submit 203.0.113.200", cmd: "sort -rn netflow.csv | head -n 3" },
          check: (e) => submitted(e, "203.0.113.200"),
        },
      ],
      hints: [],
      tools: [],
      starters: [],
      setup: async () => finalEnv(),
    },
  ],
};

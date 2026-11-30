import type { ActivityDefinition } from "./types";

/** Lesson 11 — Enhance Application Security Capabilities (11A protocol baselines, 11B app security). From the slides; 3 pages. */
export const applicationSecurity: ActivityDefinition = {
  id: "l11-application-security",
  version: 2,
  title: "Individual Activity: Application Security",
  lessons: [11],
  durationMin: 25,
  mode: "Work alone",
  summary: "Secure protocols, TLS settings, email security, input validation, secure coding and DNS — upgrade, switch, flip, swipe, tick and solve.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. Upgrade the Protocol",
      hint: "(click the secure version of each insecure protocol)",
      choices: [
        { id: "ssh", label: "SSH", tone: "green", means: "secure remote shell — replaces Telnet" },
        { id: "https", label: "HTTPS", tone: "green", means: "HTTP over TLS — replaces HTTP" },
        { id: "sftp", label: "SFTP", tone: "green", means: "file transfer over SSH — replaces FTP" },
        { id: "snmpv3", label: "SNMPv3", tone: "green", means: "the secure version of SNMP" },
        { id: "ldaps", label: "LDAPS", tone: "green", means: "LDAP over TLS — replaces cleartext LDAP" },
        { id: "imaps", label: "IMAPS", tone: "green", means: "secure mailbox access — replaces IMAP" },
      ],
      questions: [
        { id: "A1", kind: "upgrade", text: "Telnet", answer: "ssh", explain: "Telnet sends everything in clear text; SSH encrypts the remote shell." },
        { id: "A2", kind: "upgrade", text: "HTTP", answer: "https", explain: "HTTPS is HTTP protected with TLS." },
        { id: "A3", kind: "upgrade", text: "FTP", answer: "sftp", explain: "SFTP is FTP tunneled through SSH (FTPS, FTP over TLS, is the other option)." },
        { id: "A4", kind: "upgrade", text: "SNMPv2", answer: "snmpv3", explain: "Only SNMPv3 has security features; older versions should be avoided." },
        { id: "A5", kind: "upgrade", text: "LDAP", answer: "ldaps", explain: "LDAP is cleartext by default; LDAPS protects it with TLS." },
      ],
    },
    {
      id: "B",
      title: "B. Lock Down the Web Server's TLS",
      hint: "(turn ON only the versions that are safe to use)",
      device: "web01 · TLS settings",
      questions: [
        { id: "B1", kind: "toggle", text: "SSL 3.0", answer: "off", why: "All SSL versions are broken and must be disabled.", explain: "Disable SSL 2.0 and 3.0." },
        { id: "B2", kind: "toggle", text: "TLS 1.0", answer: "off", why: "TLS 1.0 is outdated — only TLS 1.2 or newer is safe.", explain: "Disable TLS 1.0." },
        { id: "B3", kind: "toggle", text: "TLS 1.1", answer: "off", why: "TLS 1.1 is outdated — only TLS 1.2 or newer is safe.", explain: "Disable TLS 1.1." },
        { id: "B4", kind: "toggle", text: "TLS 1.2", answer: "on", why: "TLS 1.2 is still considered safe.", explain: "Use TLS 1.2 or newer." },
        { id: "B5", kind: "toggle", text: "TLS 1.3", answer: "on", why: "TLS 1.3 is the newest and safest version.", explain: "Use TLS 1.3 (with its shortened cipher suites)." },
      ],
    },
    {
      id: "C",
      title: "C. SPF, DKIM or DMARC?",
      hint: "(tap each card until it shows the right name)",
      choices: [
        { id: "spf", label: "SPF", tone: "blue", means: "lists the servers allowed to send email for a domain (a DNS TXT record)" },
        { id: "dkim", label: "DKIM", tone: "violet", means: "the sender signs each email; the receiver checks the signature with a key in DNS" },
        { id: "dmarc", label: "DMARC", tone: "teal", means: "uses the SPF and DKIM results to decide what to do with a message, and sends reports" },
      ],
      questions: [
        { id: "C1", kind: "flip", text: "Lists the servers allowed to send its email", answer: "spf", explain: "SPF (Sender Policy Framework) publishes the authorized senders in a DNS TXT record." },
        { id: "C2", kind: "flip", text: "Signs each email; checked using DNS", answer: "dkim", explain: "DKIM (DomainKeys Identified Mail) adds a digital signature to each email." },
        { id: "C3", kind: "flip", text: "Uses SPF + DKIM results; sends reports", answer: "dmarc", explain: "DMARC sets the rules for handling messages based on SPF and DKIM, and reports on email activity." },
      ],
    },
    /* ---------------- page 2 ---------------- */
    {
      id: "D",
      title: "D. Validate the Input",
      hint: "(the Age field takes a whole number from 1 to 120 — accept or reject each input)",
      page: 2,
      choices: [
        { id: "accept", label: "Accept", tone: "green", means: "the input passes every check" },
        { id: "reject", label: "Reject", tone: "red", means: "the input fails a check" },
      ],
      questions: [
        { id: "D1", kind: "swipe", text: "27", answer: "accept", why: { reject: "27 is a whole number between 1 and 120 — it passes." }, explain: "27 passes the data type and range checks." },
        { id: "D2", kind: "swipe", text: "-5", answer: "reject", why: { accept: "-5 is below 1 — the range check fails." }, explain: "A range check rejects -5." },
        { id: "D3", kind: "swipe", text: "abc", answer: "reject", why: { accept: "abc is not a number — the data type check fails." }, explain: "A data type check rejects text in a number field." },
        { id: "D4", kind: "swipe", text: "<script>alert(1)</script>", answer: "reject", why: { accept: "This is an injection attempt — it must never be accepted." }, explain: "Input validation stops injection attacks such as XSS." },
        { id: "D5", kind: "swipe", text: "120", answer: "accept", why: { reject: "120 is the top of the allowed range — it passes." }, explain: "120 is inside the range 1–120." },
      ],
    },
    {
      id: "E",
      title: "E. Secure Coding",
      hint: "(one tick per row)",
      page: 2,
      rowHeading: "What it does",
      columns: [
        { id: "sign", label: "Code signing", means: "a digital signature proving who made the code and that it wasn't changed" },
        { id: "sandbox", label: "Sandboxing", means: "running software isolated from the OS, other apps and the network" },
        { id: "errors", label: "Error handling", means: "handling errors safely and logging them instead of showing them to users" },
        { id: "server", label: "Server-side validation", means: "checking input on the server, where it can't be bypassed" },
      ],
      questions: [
        { id: "E1", kind: "grid", text: "Proves the app came from the real developer", answer: "sign", explain: "Code signing uses a digital signature to prove the publisher and integrity." },
        { id: "E2", kind: "grid", text: "Runs untrusted code isolated from the OS", answer: "sandbox", explain: "A sandbox isolates software — 'safe detonation'." },
        { id: "E3", kind: "grid", text: "Writes error details to the log, not the screen", answer: "errors", explain: "Good error handling reports errors to logs instead of the user interface." },
        { id: "E4", kind: "grid", text: "Checks input where the user can't bypass it", answer: "server", explain: "Client-side checks can be bypassed, so security checks belong on the server." },
      ],
    },
    /* ---------------- page 3 ---------------- */
    {
      id: "F",
      title: "F. Spot the Error",
      hint: "(click the ONE wrong word in each sentence)",
      page: 3,
      questions: [
        {
          id: "F1",
          kind: "wrongword",
          parts: [
            "Use ",
            { id: "v2", word: "SNMPv2" },
            " because its ",
            { id: "secure", word: "secure", why: "The sentence is about secure features — that part is right." },
            " features protect the ",
            { id: "community", word: "community strings", why: "SNMP does use community strings — that part is right." },
            ".",
          ],
          answer: "v2",
          fix: "only SNMPv3 has secure features. Avoid older versions.",
          explain: "SNMPv3 is the secure version; the default community strings 'public' and 'private' make older versions risky.",
        },
        {
          id: "F2",
          kind: "wrongword",
          parts: [
            "An ",
            { id: "relay", word: "open relay", why: "Open relay is the right term here." },
            " is a ",
            { id: "properly", word: "properly" },
            " configured SMTP server that attackers use to send ",
            { id: "spam", word: "spam", why: "Open relays are used to send spam — that part is right." },
            ".",
          ],
          answer: "properly",
          fix: "an open relay is an IMPROPERLY configured SMTP server.",
          explain: "An open relay is a misconfigured mail server that will forward anyone's email — spammers love it.",
        },
        {
          id: "F3",
          kind: "wrongword",
          parts: [
            { id: "sftp", word: "SFTP", why: "SFTP is the protocol described in the first half — that part is right." },
            " is FTP tunneled through ",
            { id: "ssh", word: "SSH", why: "SFTP does run over SSH — that part is right." },
            ", while FTPS protects FTP with ",
            { id: "ipsec", word: "IPsec" },
            ".",
          ],
          answer: "ipsec",
          fix: "FTPS protects FTP with TLS.",
          explain: "SFTP = FTP over SSH. FTPS = FTP over TLS (SSL).",
        },
      ],
    },
    {
      id: "H",
      title: "G. Mystery Protection",
      hint: "(fewer clues needed = more marks)",
      page: 3,
      questions: [
        {
          id: "H1",
          kind: "mystery",
          clues: [
            "I stop attackers from giving you a fake IP address for a website.",
            "I add a validation process to DNS responses, so spoofing and poisoning fail.",
            "My name means the security extensions for DNS.",
          ],
          answer: "dnssec",
          options: [
            { id: "dmarc", text: "DMARC", why: "DMARC protects email, not DNS answers." },
            { id: "filter", text: "DNS filtering", why: "DNS filtering blocks bad domains — it doesn't validate DNS answers." },
            { id: "dnssec", text: "DNSSEC" },
            { id: "spf", text: "SPF", why: "SPF lists allowed email senders — it doesn't protect DNS answers." },
          ],
          explain: "DNSSEC (DNS Security Extensions) validates DNS responses to stop spoofing and cache poisoning.",
        },
      ],
    },
  ],
};

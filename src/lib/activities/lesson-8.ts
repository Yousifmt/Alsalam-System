import type { ActivityDefinition } from "./types";

/**
 * Lesson 8 — Vulnerability Management (8A–8D).
 * From the Lesson 8 class activity "Vulnerability Detective" plus the slides; 3 pages.
 */
export const vulnerabilityDetective: ActivityDefinition = {
  id: "l8-vulnerability-detective",
  version: 2,
  title: "Individual Activity: Vulnerability Detective",
  lessons: [8],
  durationMin: 25,
  mode: "Work alone",
  summary: "CVSS, false positives, pen tests, mobile risks, the fix cycle and a mystery flaw — gauges, flip cards, scales, swipes and more.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. Rate the Risk",
      hint: "(click the CVSS severity zone on each gauge)",
      choices: [
        { id: "low", label: "Low", tone: "green", means: "CVSS 0.1 – 3.9" },
        { id: "medium", label: "Medium", tone: "amber", means: "CVSS 4.0 – 6.9" },
        { id: "high", label: "High", tone: "orange", means: "CVSS 7.0 – 8.9" },
        { id: "critical", label: "Critical", tone: "red", means: "CVSS 9.0 – 10.0" },
      ],
      questions: [
        { id: "A1", kind: "gauge", text: "7.5", answer: "high", explain: "7.0 to 8.9 is High." },
        { id: "A2", kind: "gauge", text: "2.1", answer: "low", explain: "0.1 to 3.9 is Low." },
        { id: "A3", kind: "gauge", text: "9.8", answer: "critical", explain: "9.0 and above is Critical." },
        { id: "A4", kind: "gauge", text: "5.3", answer: "medium", explain: "4.0 to 6.9 is Medium." },
      ],
    },
    {
      id: "B",
      title: "B. Scan Verdict",
      hint: "(tap each card to flip it to the right result)",
      choices: [
        { id: "fp", label: "False positive", tone: "amber", means: "the scanner reports a vulnerability that is not really there" },
        { id: "fn", label: "False negative", tone: "red", means: "a real vulnerability that the scan did not report" },
      ],
      questions: [
        { id: "B1", kind: "flip", text: "The scanner flags a flaw on a patched server. The logs show nothing wrong.", answer: "fp", explain: "A reported flaw that isn't really there is a false positive." },
        { id: "B2", kind: "flip", text: "An attacker used a flaw that the scan never reported.", answer: "fn", explain: "A real flaw the scan missed is a false negative." },
        { id: "B3", kind: "flip", text: "The report lists a service as vulnerable, but it is not even running.", answer: "fp", explain: "The vulnerability can't exist if the service isn't running — a false positive." },
        { id: "B4", kind: "flip", text: "The scan said the server was clean, but it was hacked through a known flaw.", answer: "fn", explain: "The scan missed a real flaw — a false negative." },
      ],
    },
    {
      id: "C",
      title: "C. Pen Test Type",
      hint: "(how much does the tester know? click the point on the scale)",
      choices: [
        { id: "unknown", label: "Unknown", tone: "slate", means: "the tester gets no information, like a real outsider (black box)" },
        { id: "partial", label: "Partially known", tone: "amber", means: "the tester gets some information, such as a user account (gray box)" },
        { id: "known", label: "Known", tone: "green", means: "the tester gets full information, such as diagrams and source code (white box)" },
      ],
      questions: [
        { id: "C1", kind: "scale", text: "The tester gets network diagrams and source code.", answer: "known", explain: "Full information is a known environment (white box) test." },
        { id: "C2", kind: "scale", text: "The tester gets nothing, like a real outsider.", answer: "unknown", explain: "No information is an unknown environment (black box) test." },
        { id: "C3", kind: "scale", text: "The tester gets a standard user account only.", answer: "partial", explain: "Some information is a partially known environment (gray box) test." },
      ],
    },

    /* ---------------- page 2 ---------------- */
    {
      id: "D",
      title: "D. Odd One Out",
      hint: "(cross out the one that does not belong)",
      page: 2,
      questions: [
        {
          id: "D1",
          kind: "odd",
          prompt: "Web application attacks",
          answer: "bof",
          options: [
            { id: "xss", text: "XSS", why: "Cross-site scripting is a web application attack." },
            { id: "bof", text: "Buffer overflow" },
            { id: "sqli", text: "SQLi", why: "SQL injection is a web application attack." },
            { id: "csrf", text: "CSRF", why: "Cross-site request forgery is a web application attack." },
          ],
          explain: "XSS, CSRF and SQLi are web application attacks. A buffer overflow is a memory flaw in an application.",
        },
        {
          id: "D2",
          kind: "odd",
          prompt: "Threat intelligence sources",
          answer: "nessus",
          options: [
            { id: "isac", text: "ISAC", why: "An ISAC shares threat information between organizations." },
            { id: "abuse", text: "Abuse.ch", why: "Abuse.ch is a threat feed." },
            { id: "nessus", text: "Nessus" },
            { id: "xforce", text: "X-Force Exchange", why: "IBM X-Force Exchange is a threat intelligence portal." },
          ],
          explain: "ISACs, Abuse.ch and X-Force Exchange share threat intelligence. Nessus is a vulnerability scanner.",
        },
        {
          id: "D3",
          kind: "odd",
          prompt: "Mobile device risks",
          answer: "race",
          options: [
            { id: "root", text: "Rooting", why: "Rooting gives admin access on Android — a mobile risk." },
            { id: "jail", text: "Jailbreaking", why: "Jailbreaking removes iOS restrictions — a mobile risk." },
            { id: "race", text: "Race condition" },
            { id: "side", text: "Sideloading", why: "Sideloading installs apps from outside the official store — a mobile risk." },
          ],
          explain: "Rooting, jailbreaking and sideloading are mobile device risks. A race condition is an application flaw.",
        },
      ],
    },
    {
      id: "E",
      title: "E. Fix It in Order",
      hint: "(drag the steps, or use the arrows)",
      page: 2,
      questions: [
        {
          id: "E1",
          kind: "order",
          prompt: "The vulnerability management cycle:",
          steps: [
            { id: "scan", text: "Scan the systems and find vulnerabilities" },
            { id: "prio", text: "Prioritize by CVSS score, exposure and impact" },
            { id: "fix", text: "Patch, or add a compensating control" },
            { id: "rescan", text: "Re-scan to confirm the fix" },
          ],
          explain: "Find (scan) → decide what matters most (prioritize) → fix (patch or compensating control) → validate (re-scan).",
        },
      ],
    },
    {
      id: "F",
      title: "F. Mobile Device Risks",
      hint: "(one tick per row)",
      page: 2,
      rowHeading: "What happened",
      columns: [
        { id: "root", label: "Rooting", means: "gaining root (admin) access on an Android device" },
        { id: "jail", label: "Jailbreaking", means: "gaining full access to an iOS device (iPhone or iPad)" },
        { id: "side", label: "Sideloading", means: "installing apps from outside the official app store" },
      ],
      questions: [
        { id: "F1", kind: "grid", text: "Gaining admin access on an Android phone", answer: "root", explain: "Rooting = root (admin) access on Android." },
        { id: "F2", kind: "grid", text: "Removing the restrictions on an iPhone", answer: "jail", explain: "Jailbreaking = full access on iOS." },
        { id: "F3", kind: "grid", text: "Installing an APK file from a website", answer: "side", explain: "Sideloading = installing apps from outside the official store." },
      ],
    },

    /* ---------------- page 3 ---------------- */
    {
      id: "G",
      title: "G. Remediate or Validate?",
      hint: "(swipe each card — or use the arrows)",
      page: 3,
      choices: [
        { id: "remediate", label: "Remediate", tone: "orange", means: "fixing or reducing the vulnerability" },
        { id: "validate", label: "Validate", tone: "green", means: "checking that the fix really worked" },
      ],
      questions: [
        { id: "G1", kind: "swipe", text: "Patching", answer: "remediate", explain: "Patching fixes the vulnerability — remediation." },
        { id: "G2", kind: "swipe", text: "Re-scanning", answer: "validate", explain: "Re-scanning confirms the fix — validation." },
        { id: "G3", kind: "swipe", text: "Network segmentation", answer: "remediate", explain: "Segmentation reduces the exposure — remediation." },
        { id: "G4", kind: "swipe", text: "Auditing", answer: "validate", explain: "Auditing checks that controls are in place — validation." },
        { id: "G5", kind: "swipe", text: "Compensating controls", answer: "remediate", explain: "A compensating control reduces the risk when you can't patch — remediation." },
      ],
    },
    {
      id: "H",
      title: "H. Deep or Dark?",
      hint: "(circle one)",
      page: 3,
      questions: [
        {
          id: "H1",
          kind: "mcq",
          prompt: "Your online bank statement can't be found with a search engine. It is part of the…",
          answer: "deep",
          options: [
            { id: "deep", text: "Deep web" },
            { id: "darkweb", text: "Dark web", why: "The dark web is reachable only over a dark net — your bank isn't." },
            { id: "darknet", text: "Dark net", why: "A dark net is an anonymizing overlay network like TOR." },
            { id: "surface", text: "Surface web", why: "The surface web is what search engines DO index." },
          ],
          explain: "The deep web is any part of the web that search engines don't index.",
        },
        {
          id: "H2",
          kind: "mcq",
          prompt: "TOR, Freenet and I2P are examples of a…",
          answer: "darknet",
          options: [
            { id: "vpn", text: "VPN", why: "A VPN is an encrypted tunnel to one network, not an anonymizing overlay." },
            { id: "darknet", text: "Dark net" },
            { id: "deep", text: "Deep web", why: "The deep web is just un-indexed pages." },
            { id: "cdn", text: "CDN", why: "A CDN copies content to servers around the world." },
          ],
          explain: "A dark net is an overlay network on top of the Internet that anonymizes its users.",
        },
        {
          id: "H3",
          kind: "mcq",
          prompt: "Sites you can reach ONLY through a dark net are the…",
          answer: "darkweb",
          options: [
            { id: "intranet", text: "Intranet", why: "An intranet is a company's internal network." },
            { id: "deep", text: "Deep web", why: "Deep web pages are on the normal web, just not indexed." },
            { id: "darkweb", text: "Dark web" },
            { id: "surface", text: "Surface web", why: "The surface web is open to everyone." },
          ],
          explain: "The dark web is the sites and services accessible only over a dark net.",
        },
      ],
    },
    {
      id: "I",
      title: "I. Mystery Vulnerability",
      hint: "(fewer clues needed = more marks)",
      page: 3,
      questions: [
        {
          id: "I1",
          kind: "mystery",
          clues: [
            "I am usually found in file systems and shared databases.",
            "A check is made, then things change before the resource is used.",
            "My name stands for time-of-check to time-of-use.",
          ],
          answer: "toctou",
          options: [
            { id: "bof", text: "Buffer overflow", why: "A buffer overflow writes past the end of memory — it is not about timing between a check and a use." },
            { id: "toctou", text: "TOCTOU" },
            { id: "sqli", text: "SQLi", why: "SQL injection puts code into a database query — it is not about timing." },
            { id: "update", text: "Malicious update", why: "A malicious update is a poisoned software update — it is not about timing." },
          ],
          explain: "TOCTOU (time-of-check to time-of-use) is a race condition: the resource changes between the check and its use.",
        },
      ],
    },
  ],
};

import type { ActivityDefinition } from "./types";

/** Lesson 9 — Evaluate Network Security Capabilities (9A baselines & wireless, 9B capability enhancement). From the slides. */
export const networkSecurity: ActivityDefinition = {
  id: "l9-network-security",
  version: 1,
  title: "Individual Activity: Network Security Capabilities",
  lessons: [9],
  durationMin: 20,
  mode: "Work alone",
  summary: "Harden a switch, rank Wi-Fi security, detection methods, baselines and web filtering — switches, ladder, swipe, flip and tick.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. Harden the Switch",
      hint: "(set every setting to the SECURE position)",
      device: "Core-SW-01 · Admin settings",
      questions: [
        { id: "A1", kind: "toggle", text: "Use the default admin password", answer: "off", why: "Default credentials are published online — change them.", explain: "Always change default credentials on switches and routers." },
        { id: "A2", kind: "toggle", text: "Telnet management", answer: "off", why: "Telnet sends everything, including passwords, in clear text.", explain: "Disable Telnet — use a secure management protocol instead." },
        { id: "A3", kind: "toggle", text: "SSH management", answer: "on", why: "SSH is the secure, encrypted way to manage the switch.", explain: "Use secure management protocols such as SSH." },
        { id: "A4", kind: "toggle", text: "Logging and monitoring", answer: "on", why: "Without logs you can't see or investigate an attack.", explain: "Enable logging and monitoring." },
        { id: "A5", kind: "toggle", text: "Unused ports left enabled", answer: "off", why: "An enabled unused port lets anyone plug in.", explain: "Disable unnecessary ports and services." },
        { id: "A6", kind: "toggle", text: "Port security (limit MAC addresses)", answer: "on", why: "Port security stops unknown devices using a port.", explain: "Configure port security, e.g. MAC limiting." },
      ],
    },
    {
      id: "B",
      title: "B. The Wi-Fi Security Ladder",
      hint: "(put them in order — WEAKEST at the top, STRONGEST at the bottom)",
      questions: [
        {
          id: "B1",
          kind: "order",
          prompt: "Wireless security, from weakest to strongest:",
          steps: [
            { id: "open", text: "Open — no encryption at all" },
            { id: "wep", text: "WEP — old encryption, easily broken" },
            { id: "wpa2", text: "WPA2 — strong, uses AES" },
            { id: "wpa3", text: "WPA3 — strongest, uses SAE instead of a pre-shared key" },
          ],
          explain: "Open (nothing) → WEP (broken) → WPA2 → WPA3 (SAE, the current standard).",
        },
      ],
    },

    /* ---------------- page 2 ---------------- */
    {
      id: "C",
      title: "C. How Does the IDS Know?",
      hint: "(swipe each card — or use the arrows)",
      page: 2,
      choices: [
        { id: "sig", label: "Signature-based", tone: "violet", means: "matches traffic against known attack patterns" },
        { id: "anom", label: "Anomaly / behavior", tone: "teal", means: "learns what is normal and alerts on anything unusual" },
      ],
      questions: [
        { id: "C1", kind: "swipe", text: "Matches traffic against a database of known attacks", answer: "sig", explain: "Comparing against known attack patterns is signature-based detection." },
        { id: "C2", kind: "swipe", text: "Learns what is normal, then alerts on anything unusual", answer: "anom", explain: "A baseline of normal + alerts on deviations is anomaly-based detection." },
        { id: "C3", kind: "swipe", text: "Snort rules downloaded from a threat feed", answer: "sig", explain: "Snort rules are signatures of known attacks." },
        { id: "C4", kind: "swipe", text: "A user suddenly downloads 50 GB at 3 am (UEBA)", answer: "anom", explain: "User and entity behavior analytics spots unusual behavior — behavior-based detection." },
      ],
    },
    {
      id: "D",
      title: "D. Guide or Tool?",
      hint: "(tap each card to flip it)",
      page: 2,
      choices: [
        { id: "guide", label: "Baseline guide", tone: "blue", means: "a published set of secure configuration settings" },
        { id: "tool", label: "Config tool", tone: "orange", means: "software that deploys and enforces configurations" },
      ],
      questions: [
        { id: "D1", kind: "flip", text: "CIS Benchmarks", answer: "guide", explain: "The Center for Internet Security publishes benchmark baseline guides." },
        { id: "D2", kind: "flip", text: "Ansible", answer: "tool", explain: "Ansible is a configuration management tool that deploys settings." },
        { id: "D3", kind: "flip", text: "STIGs (Security Technical Implementation Guides)", answer: "guide", explain: "STIGs are secure configuration guides." },
        { id: "D4", kind: "flip", text: "Puppet", answer: "tool", explain: "Puppet is a configuration management tool." },
      ],
    },
    {
      id: "E",
      title: "E. What Does Web Filtering Do?",
      hint: "(tick exactly three)",
      page: 2,
      questions: [
        {
          id: "E1",
          kind: "multi",
          prompt: "Tick the THREE things web filtering does for the company:",
          answers: ["block", "aup", "phish"],
          options: [
            { id: "block", text: "Blocks malicious or inappropriate websites" },
            { id: "disk", text: "Encrypts the laptop's hard drive", why: "That is full disk encryption, not web filtering." },
            { id: "aup", text: "Enforces the acceptable use policy" },
            { id: "speed", text: "Makes the Internet connection faster", why: "Filtering checks traffic — it doesn't speed it up." },
            { id: "phish", text: "Protects users from phishing sites" },
            { id: "pw", text: "Replaces the need for passwords", why: "Web filtering has nothing to do with sign-in." },
          ],
          explain: "Web filtering blocks malicious/inappropriate sites, enforces acceptable use, blocks malware and protects against phishing.",
        },
      ],
    },
  ],
};

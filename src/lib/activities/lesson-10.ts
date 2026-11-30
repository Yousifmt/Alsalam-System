import type { ActivityDefinition } from "./types";

/** Lesson 10 — Assess Endpoint Security Capabilities (10A endpoint security, 10B mobile hardening). From the slides. */
export const endpointSecurity: ActivityDefinition = {
  id: "l10-endpoint-security",
  version: 1,
  title: "Individual Activity: Endpoint & Mobile Security",
  lessons: [10],
  durationMin: 20,
  mode: "Work alone",
  summary: "Advanced endpoint protection, mobile deployment models, hardening rulings, mobile words and a mystery device — connect, tick, rule, drag and solve.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. Advanced Endpoint Protection",
      hint: "(click a tool, then click what it does; one description is extra)",
      pool: [
        { id: "uba", text: "Spots unusual behavior by users and devices, like logins at strange times", means: "UEBA (user and entity behavior analytics)" },
        { id: "av", text: "A cable lock that stops a laptop being stolen", means: "a physical control — not endpoint software (the extra one)" },
        { id: "edr", text: "Records activity on each endpoint and helps investigate and respond to threats", means: "EDR (endpoint detection and response)" },
        { id: "hips", text: "Runs on one host and detects or blocks intrusions on it", means: "HIDS/HIPS (host-based intrusion detection/prevention)" },
        { id: "xdr", text: "Joins data from endpoints, network, cloud and email in one view", means: "XDR (extended detection and response)" },
      ],
      questions: [
        { id: "A1", kind: "connect", term: "EDR", answer: "edr", explain: "Endpoint Detection and Response monitors endpoints and helps investigate and respond." },
        { id: "A2", kind: "connect", term: "XDR", answer: "xdr", explain: "Extended Detection and Response extends EDR across many sources: endpoints, network, cloud, email." },
        { id: "A3", kind: "connect", term: "HIPS", answer: "hips", explain: "A host-based IPS protects the single host it runs on." },
        { id: "A4", kind: "connect", term: "UEBA", answer: "uba", explain: "User and Entity Behavior Analytics alerts on unusual behavior." },
      ],
    },
    {
      id: "B",
      title: "B. Mobile Deployment Models",
      hint: "(one tick per row)",
      rowHeading: "Who owns the phone and how it's used",
      columns: [
        { id: "byod", label: "BYOD", means: "Bring your own device — the employee's own phone is used for work" },
        { id: "cobo", label: "COBO", means: "Corporate owned, business only — company phone, work use only" },
        { id: "cope", label: "COPE", means: "Corporate owned, personally enabled — company phone that may also be used personally" },
        { id: "cyod", label: "CYOD", means: "Choose your own device — staff pick from a list of company-approved devices" },
      ],
      questions: [
        { id: "B1", kind: "grid", text: "Staff use their own personal phones for work", answer: "byod", explain: "BYOD: the employee owns the device." },
        { id: "B2", kind: "grid", text: "Company phone — work use only", answer: "cobo", explain: "COBO: corporate owned, business only." },
        { id: "B3", kind: "grid", text: "Company phone — personal use is allowed too", answer: "cope", explain: "COPE: corporate owned, personally enabled." },
        { id: "B4", kind: "grid", text: "Staff choose a model from an approved list", answer: "cyod", explain: "CYOD: choose your own device from the approved list." },
      ],
    },

    /* ---------------- page 2 ---------------- */
    {
      id: "C",
      title: "C. Secure or Risky?",
      hint: "(rule on each laptop setting)",
      page: 2,
      choices: [
        { id: "secure", label: "Secure", tone: "green" },
        { id: "risky", label: "Risky", tone: "red" },
      ],
      questions: [
        { id: "C1", kind: "verdict", text: "Full disk encryption is turned on.", answer: "secure", why: { risky: "FDE protects the data if the laptop is lost or stolen." }, explain: "Secure — full disk encryption protects data at rest." },
        { id: "C2", kind: "verdict", text: "Everyone logs in as a local administrator every day.", answer: "risky", why: { secure: "Daily admin rights break the principle of least privilege — malware gets admin rights too." }, explain: "Risky — use least privilege: normal accounts for daily work." },
        { id: "C3", kind: "verdict", text: "Any USB device can be plugged in and used.", answer: "risky", why: { secure: "Open physical ports let malware or data theft in through USB." }, explain: "Risky — protect physical ports." },
        { id: "C4", kind: "verdict", text: "Only apps on an approved allow list can run.", answer: "secure", why: { risky: "An allow list stops unknown programs, including most malware." }, explain: "Secure — application allow lists block unapproved software." },
        { id: "C5", kind: "verdict", text: "Default passwords are never changed.", answer: "risky", why: { secure: "Default passwords are public knowledge." }, explain: "Risky — always change defaults." },
      ],
    },
    {
      id: "D",
      title: "D. Mobile Words",
      hint: "(drag a word from the box into each blank; 2 words are extra)",
      page: 2,
      pool: [
        { id: "geofencing", text: "Geofencing", means: "using the device's location to allow or block something inside a set area" },
        { id: "nfc", text: "NFC", means: "near-field communication, used for tap-to-pay" },
        { id: "eviltwin", text: "evil twin", means: "a fake Wi-Fi network with the same name as a real one" },
        { id: "tethering", text: "Tethering", means: "sharing a phone's mobile data connection with other devices" },
        { id: "bluetooth", text: "Bluetooth", means: "a short-range wireless link for headsets and peripherals" },
        { id: "exif", text: "GPS tag", means: "location data saved inside a photo's EXIF data" },
      ],
      questions: [
        { id: "D1", kind: "blank", before: "An", after: "is a fake Wi-Fi network with the same name as a real one.", answer: "eviltwin", explain: "An evil twin pretends to be a trusted network to intercept traffic." },
        { id: "D2", kind: "blank", before: "", after: "lets an app work only inside a set area, like the office.", answer: "geofencing", explain: "Geofencing uses location to allow or block actions inside a boundary." },
        { id: "D3", kind: "blank", before: "", after: "shares your phone's mobile data with a laptop.", answer: "tethering", explain: "Tethering (or a hotspot) shares the phone's cellular connection." },
        { id: "D4", kind: "blank", before: "A photo's", after: "can reveal exactly where it was taken.", answer: "exif", explain: "GPS tagging saves the location in the photo's EXIF data — a privacy risk." },
      ],
    },
    {
      id: "E",
      title: "E. Mystery Device",
      hint: "(fewer clues needed = more marks)",
      page: 2,
      questions: [
        {
          id: "E1",
          kind: "mystery",
          clues: [
            "I help protect industrial control systems (ICS/SCADA).",
            "Data can pass through me in only ONE direction.",
            "I am also called a unidirectional gateway.",
          ],
          answer: "diode",
          options: [
            { id: "vpn", text: "VPN", why: "A VPN is a two-way encrypted tunnel." },
            { id: "diode", text: "Data diode" },
            { id: "proxy", text: "Proxy", why: "A proxy forwards requests and replies — two-way traffic." },
            { id: "lb", text: "Load balancer", why: "A load balancer spreads requests across servers — two-way traffic." },
          ],
          explain: "A data diode (unidirectional gateway) lets data flow in one direction only — used to protect ICS/SCADA networks.",
        },
      ],
    },
  ],
};

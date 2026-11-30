/* =========================================================
 * Lab: Secure Network Architecture (Security+ SY0-701 — Lesson 5)
 * INTERACTIVE lab (no terminal): students drag, click and choose
 * on a live network. Follows the lesson order 5A → 5B → 5C.
 * Each step = one concept + one action. Names/IPs are fictional.
 * ========================================================= */

import type { LabDefinition, LabEvent, ShellEnv } from "./types";
import { utf8 } from "./crypto";
import { NET_HELP, NET_MAN, netCommands, newState, testFlow, type NetState, type Rule } from "./net-sim";

type NetEv = Extract<LabEvent, { type: "net" }>;
const net = (e: LabEvent, kind: NetEv["kind"]): NetEv | null => (e.type === "net" && e.kind === kind ? e : null);

function env(state: Partial<NetState>, rules: Rule[], files: Record<string, string> = {}): ShellEnv {
  const s = newState({ ...state, rules });
  const out: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(files)) out[k] = utf8(v);
  return { files: out, meta: { me: s.me }, commands: netCommands(s), help: NET_HELP, manPages: NET_MAN, state: s };
}

const CLIENTS = "10.0.10.0/24";
const SERVERS = "10.0.20.0/24";
const DMZ = "10.0.30.0/24";
const MGMT = "10.0.99.0/24";

export const networkLab: LabDefinition = {
  id: "network-architecture",
  version: 2,
  mode: "interactive",
  title: "Secure Network Architecture",
  description:
    "Lesson 5, hands-on without a terminal: build zones, close ports, write firewall rules, place an Intrusion Prevention System (IPS), use a proxy, Web Application Firewall (WAF) and load balancer, build a Virtual Private Network (VPN) and use a jump server.",
  lesson: "Lesson 5 · Enterprise Network Architecture",
  durationMin: 45,
  challenges: [
    /* ================================================ 1 · 5A */
    {
      id: "segmentation",
      workspace: "zones",
      title: "Segmentation & Zones",
      concepts: ["Subnet", "Virtual Local Area Network (VLAN)", "Security zone"],
      concept: "Segmentation splits the network into zones — each one a Virtual Local Area Network (VLAN) with its own subnet. Traffic between zones must pass the firewall.",
      story: "You are on a client personal computer (PC). Build the zones, then see what you can reach.",
      tasks: [
        {
          id: "z1",
          allow: [/^ipcalc /],
          text: "Check the Clients subnet",
          guide: "A subnet is one network segment with its own range of addresses.",
          action: "Click “Subnet info” on the Clients zone.",
          check: (e) => net(e, "ipcalc")?.info?.cidr === "10.0.10.0/24",
        },
        {
          id: "z2",
          allow: [/^assign /],
          text: "Put each device in its zone",
          guide: "Hosts with the same security needs share a zone.",
          action: "Drag pc2, db, web and jump into the right zones.",
          check: (e) => {
            const placed = (net(e, "assign")?.info?.placed as string[]) ?? [];
            return ["pc2", "db", "web", "jump"].every((h) => placed.includes(h));
          },
        },
        {
          id: "z3",
          allow: [/^ping 10\.0\.10\.12$/],
          text: "Ping a PC in your zone",
          guide: "Same VLAN → hosts talk directly, without the firewall.",
          action: "Click “Ping” next to pc2.",
          check: (e) => !!net(e, "ping")?.ok && net(e, "ping")?.dst === "pc2",
        },
        {
          id: "z4",
          allow: [/^ping 10\.0\.20\.5$/],
          text: "Ping the database",
          guide: "Different zone → the firewall decides. Clients may not reach the database.",
          action: "Click “Ping” next to db.",
          check: (e) => net(e, "ping")?.dst === "db" && net(e, "ping")?.ok === false,
        },
      ],
      hints: ["The database holds sensitive data → Servers. The web server is public → the demilitarized zone (DMZ)."],
      tools: [],
      starters: [],
      question: {
        prompt: "Why are clients and database servers placed in different zones?",
        options: [
          "To make the Internet faster",
          "So traffic between them must pass the firewall's access rules",
          "To save Internet Protocol (IP) addresses",
          "Because servers cannot use Virtual Local Area Networks (VLANs)",
        ],
        correctIndex: 1,
        explanation: "Segmentation puts a control point (the firewall) between zones and limits how far an attacker can move.",
      },
      setup: async () =>
        env({}, [
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 80, action: "ACCEPT" },
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 443, action: "ACCEPT" },
          { src: MGMT, proto: "tcp", dport: 22, action: "ACCEPT" },
        ]),
    },

    /* ================================================ 2 · 5A */
    {
      id: "port-security",
      workspace: "ports",
      title: "Attack Surface & Port Security",
      concepts: ["Attack surface", "Port security", "802.1X", "Remote Authentication Dial-In User Service (RADIUS)"],
      concept: "Every open port and every switch port is a way in. Close what you don't need and control who can plug in.",
      story: "Shrink the web server's attack surface, then secure the switch.",
      tasks: [
        {
          id: "s1",
          allow: [/^nmap /],
          text: "Scan the web server",
          guide: "Open ports = the attack surface.",
          action: "Click “Scan ports”.",
          check: (e) => net(e, "nmap")?.dst === "web",
        },
        {
          id: "s2",
          allow: [/^iptables /],
          text: "Close Telnet",
          guide: "Telnet (23) sends passwords in clear text — nobody needs it.",
          action: "Switch port 23 (telnet) to Closed.",
          check: (e) => net(e, "rule")?.info?.target === "DROP" && net(e, "rule")?.info?.dport === 23,
        },
        {
          id: "s3",
          allow: [/^nmap /],
          text: "Scan again",
          guide: "Port 23 is now filtered — a smaller attack surface.",
          action: "Click “Scan ports” again.",
          check: (e) => ((net(e, "nmap")?.info?.ports as string[]) ?? []).some((r) => r.startsWith("23/tcp") && r.includes("filtered")),
        },
        {
          id: "s4",
          allow: [/^plug /],
          text: "Plug in an unknown laptop",
          guide: "Port security: port 7 accepts only the printer's Media Access Control (MAC) address.",
          action: "Plug the rogue laptop into port 7.",
          check: (e) => net(e, "plug")?.ok === false,
        },
        {
          id: "s5",
          allow: [/^8021x-login /],
          text: "Log in with 802.1X",
          guide: "Your laptop (supplicant) asks the switch (authenticator), which checks a Remote Authentication Dial-In User Service (RADIUS) server.",
          action: "Sign in as alice / Welcome#2026.",
          check: (e) => !!net(e, "dot1x")?.ok,
        },
      ],
      hints: ["The login details are written under the 802.1X form."],
      tools: [],
      starters: [],
      question: {
        prompt: "In 802.1X, what role does the switch play?",
        options: ["Supplicant", "Authenticator", "Authentication server", "Certificate authority"],
        correctIndex: 1,
        explanation: "Supplicant = the device, Authenticator = the switch or access point (AP), Authentication server = Remote Authentication Dial-In User Service (RADIUS).",
      },
      setup: async () => env({}, [{ src: CLIENTS, dst: DMZ, action: "ACCEPT" }]),
    },

    /* ================================================ 3 · 5B */
    {
      id: "firewall",
      workspace: "firewall",
      title: "Firewalls & Access Control Lists (ACLs)",
      navTitle: "Firewalls & ACLs",
      concepts: ["Access Control List (ACL)", "Implicit deny", "Stateful inspection"],
      concept: "A firewall checks each packet's source, destination and port against an ordered list of rules: the Access Control List (ACL).",
      story: "Publish the web server to the Internet — and nothing else.",
      tasks: [
        {
          id: "f1",
          allow: [/^packet-tracer \S+ 10\.0\.30\.10 tcp 443$/],
          text: "Test Hypertext Transfer Protocol Secure (HTTPS) from the Internet",
          guide: "No rule allows it → implicit deny.",
          action: "Test traffic: Internet → web, port 443.",
          check: (e) => net(e, "packet")?.port === 443 && net(e, "packet")?.dst === "web" && net(e, "packet")?.ok === false,
        },
        {
          id: "f2",
          allow: [/^iptables /],
          text: "Allow HTTPS to the web server",
          guide: "Allow only what is needed: one server, one port.",
          action: "Add rule: Any → web · 443 · ALLOW.",
          check: (e) => net(e, "rule")?.info?.target === "ACCEPT" && net(e, "rule")?.info?.dport === 443,
        },
        {
          id: "f3",
          allow: [/^packet-tracer \S+ 10\.0\.30\.10 tcp 443$/],
          text: "Test again",
          guide: "The packet now matches your rule.",
          action: "Test traffic: Internet → web, port 443.",
          check: (e) => net(e, "packet")?.port === 443 && net(e, "packet")?.dst === "web" && !!net(e, "packet")?.ok,
        },
        {
          id: "f4",
          allow: [/^packet-tracer \S+ 10\.0\.20\.5 tcp \d+$/],
          text: "Try the database from the Internet",
          guide: "Implicit deny protects everything you did not allow.",
          action: "Test traffic: Internet → db, port 3306.",
          check: (e) => net(e, "packet")?.dst === "db" && net(e, "packet")?.ok === false,
        },
        {
          id: "f5",
          allow: [/^conntrack /],
          text: "Look at the state table",
          guide: "A stateful firewall remembers allowed connections, so replies come back in automatically.",
          action: "Click “State table”.",
          check: (e) => ((net(e, "conntrack")?.info?.entries as string[]) ?? []).length > 0,
        },
      ],
      hints: ["Rules are checked top to bottom; the first match wins."],
      tools: [],
      starters: [],
      question: {
        prompt: "What happens to traffic that matches no firewall rule?",
        options: ["It is allowed", "It is logged and allowed", "It is dropped (implicit deny)", "It is sent to the Intrusion Detection System (IDS)"],
        correctIndex: 2,
        explanation: "Default-deny: anything not explicitly allowed is blocked.",
      },
      setup: async () =>
        env({}, [
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 443, action: "ACCEPT" },
          { src: MGMT, proto: "tcp", dport: 22, action: "ACCEPT" },
        ]),
    },

    /* ================================================ 4 · 5B */
    {
      id: "ids-ips",
      workspace: "sensor",
      title: "Intrusion Detection System (IDS) vs Intrusion Prevention System (IPS)",
      navTitle: "IDS vs IPS",
      concepts: ["Intrusion Detection System (IDS)", "Intrusion Prevention System (IPS)", "Inline vs Test Access Point (TAP)", "Fail-open / fail-closed"],
      concept: "An IDS watches a COPY of traffic and alerts. An IPS sits INLINE and can block.",
      story: "Place the sensor, attack the web server, and compare.",
      tasks: [
        {
          id: "i1",
          allow: [/^sensor mode ids$/],
          text: "Connect the sensor to the TAP",
          guide: "On a Test Access Point (TAP) or Switched Port Analyzer (SPAN) port the sensor only receives a copy → it works as an IDS.",
          action: "Drag (or click) the sensor into the “TAP / SPAN” slot.",
          check: (e) => net(e, "sensor")?.info?.mode === "ids",
        },
        {
          id: "i2",
          allow: [/^curl /],
          text: "Send an attack",
          guide: "The IDS cannot stop it — it only raises an alert.",
          action: "Click “Send attack”.",
          check: (e) => !!net(e, "http")?.ok && !!net(e, "http")?.info?.attack,
        },
        {
          id: "i3",
          allow: [/^sensor mode ips$/],
          text: "Move the sensor inline",
          guide: "Inline (bump-in-the-wire) → all traffic passes through it → it works as an IPS.",
          action: "Drag (or click) the sensor into the “Inline” slot.",
          check: (e) => net(e, "sensor")?.info?.mode === "ips",
        },
        {
          id: "i4",
          allow: [/^curl /],
          text: "Send the attack again",
          guide: "Now the attack is blocked.",
          action: "Click “Send attack”.",
          check: (e) => net(e, "http")?.ok === false && net(e, "http")?.blockedAt === "sensor",
        },
        {
          id: "i5",
          allow: [/^sensor (failmode|crash)/],
          text: "Make the IPS fail closed",
          guide: "Fail-closed = if the IPS breaks, traffic stops (security over availability).",
          action: "Choose “Fail-closed”, then click “Crash the IPS”.",
          check: (e) => net(e, "sensor")?.info?.action === "crash" && net(e, "sensor")?.info?.failmode === "close",
        },
      ],
      hints: ["Fail-open keeps traffic flowing when the IPS breaks; fail-closed blocks it."],
      tools: [],
      starters: [],
      question: {
        prompt: "What is the main difference between an Intrusion Detection System (IDS) and an Intrusion Prevention System (IPS)?",
        options: [
          "An IDS encrypts traffic",
          "An IPS is inline and can block; an IDS only detects and alerts",
          "An IDS is always inline",
          "There is no difference",
        ],
        correctIndex: 1,
        explanation: "IDS = passive (a copy from a Test Access Point (TAP) or Switched Port Analyzer (SPAN), alerts). IPS = active (inline, blocks).",
      },
      setup: async () =>
        env({ sensor: "none" }, [
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 80, action: "ACCEPT" },
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 443, action: "ACCEPT" },
        ]),
    },

    /* ================================================ 5 · 5B */
    {
      id: "proxy-waf-lb",
      workspace: "web",
      title: "Proxy, Web Application Firewall (WAF) & Load Balancer",
      navTitle: "Proxy, WAF & Load Balancer",
      concepts: ["Forward proxy", "Web Application Firewall (WAF)", "Load balancer"],
      concept: "A proxy filters users' web access, a Web Application Firewall (WAF) protects web apps, a load balancer shares traffic across servers.",
      story: "Browse through the proxy, attack the shop, and watch the load balancer.",
      tasks: [
        {
          id: "w1",
          allow: [/^curl http:\/\/news\.example$/],
          text: "Browse the Internet directly",
          guide: "Clients may not reach the Internet directly.",
          action: "Proxy card: open news.example → Direct.",
          check: (e) => net(e, "http")?.dst === "news" && net(e, "http")?.ok === false,
        },
        {
          id: "w2",
          allow: [/^curl -x \S+ http:\/\/news\.example$/],
          text: "Browse through the proxy",
          guide: "The forward proxy fetches the page for you and can filter it.",
          action: "Proxy card: open news.example → Via proxy.",
          check: (e) => net(e, "http")?.dst === "news" && !!net(e, "http")?.ok,
        },
        {
          id: "w3",
          allow: [/^curl -x \S+ http:\/\/casino\.example$/],
          text: "Try a blocked category",
          guide: "Content filtering: the proxy blocks categories like gambling.",
          action: "Proxy card: open casino.example → Via proxy.",
          check: (e) => net(e, "http")?.dst === "casino" && net(e, "http")?.blockedAt === "proxy",
        },
        {
          id: "w4",
          allow: [/^curl \"https:\/\/shop\./],
          text: "Attack the shop",
          guide: "A WAF reads Hypertext Transfer Protocol (HTTP) requests and blocks web attacks like Structured Query Language (SQL) injection.",
          action: "WAF card: click “Send SQL injection”.",
          check: (e) => net(e, "http")?.blockedAt === "waf",
        },
        {
          id: "w5",
          allow: [/^curl http:\/\/lb\./],
          text: "Send 3 requests to the load balancer",
          guide: "Round robin: each request goes to the next server.",
          action: "Load balancer card: click “Send request” 3 times.",
          check: (_e, { mem }) => ["web1", "web2", "web3"].every((n) => mem.has(`net:http:${n}`)),
        },
        {
          id: "w6",
          allow: [/^(lbctl |curl http:\/\/lb\.)/],
          text: "Crash a server",
          guide: "Health checks remove the failed server — users don't notice (availability).",
          action: "Click “Crash web2”, then “Send request”.",
          check: (e) => !!net(e, "http")?.info?.lb && ((net(e, "http")?.info?.down as string[]) ?? []).includes("web2"),
        },
      ],
      hints: ["The firewall forces all web browsing through the proxy."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which device inspects Hypertext Transfer Protocol (HTTP) requests to block attacks like Structured Query Language (SQL) injection?",
        options: ["Load balancer", "Forward proxy", "Web application firewall (WAF)", "Switch"],
        correctIndex: 2,
        explanation: "A WAF understands web traffic and matches it against attack signatures.",
      },
      setup: async () =>
        env({ proxyOnly: true, waf: true }, [
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 80, action: "ACCEPT" },
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 443, action: "ACCEPT" },
          { src: CLIENTS, dst: DMZ, proto: "tcp", dport: 3128, action: "ACCEPT" },
        ]),
    },

    /* ================================================ 6 · 5C */
    {
      id: "vpn",
      workspace: "vpn",
      title: "Virtual Private Network (VPN) & Internet Protocol Security (IPSec)",
      navTitle: "VPN & IPSec",
      concepts: ["Tunnel", "Internet Protocol Security (IPSec)", "Authentication Header (AH)", "Encapsulating Security Payload (ESP)"],
      concept: "A Virtual Private Network (VPN) builds a protected tunnel across an untrusted network. In Internet Protocol Security (IPSec), the Authentication Header (AH) only signs packets; the Encapsulating Security Payload (ESP) also encrypts them.",
      story: "Headquarters (HQ) and a branch talk over the Internet. Watch what an eavesdropper sees.",
      tasks: [
        {
          id: "v1",
          allow: [/^tcpdump /],
          text: "Eavesdrop without a VPN",
          guide: "Anyone on the path can read the traffic — even passwords.",
          action: "Click “Eavesdrop”.",
          check: (e) => net(e, "tcpdump")?.info?.up === false,
        },
        {
          id: "v2",
          allow: [/^(ipsec |tcpdump )/],
          text: "Build a tunnel with AH",
          guide: "AH proves the packets were not changed (integrity) — but does it hide them?",
          action: "Choose AH, click “Connect tunnel”, then “Eavesdrop”.",
          check: (e) => net(e, "tcpdump")?.info?.up === true && net(e, "tcpdump")?.info?.proto === "ah",
        },
        {
          id: "v3",
          allow: [/^(ipsec |tcpdump )/],
          text: "Switch to ESP",
          guide: "ESP encrypts the data → the eavesdropper sees nothing useful.",
          action: "Choose ESP, then click “Eavesdrop”.",
          check: (e) => net(e, "tcpdump")?.info?.encrypted === true,
        },
      ],
      hints: ["Changing AH/ESP while connected re-negotiates the tunnel automatically."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which Internet Protocol Security (IPSec) protocol encrypts the packet payload?",
        options: ["Authentication Header (AH)", "Encapsulating Security Payload (ESP)", "Internet Key Exchange (IKE)", "Remote Authentication Dial-In User Service (RADIUS)"],
        correctIndex: 1,
        explanation: "ESP gives confidentiality (and integrity). AH gives integrity/authentication only. IKE sets up the keys.",
      },
      setup: async () => env({}, []),
    },

    /* ================================================ 7 · 5C */
    {
      id: "remote-access",
      workspace: "ssh",
      title: "Secure Shell (SSH) & Jump Server",
      navTitle: "SSH & Jump Server",
      concepts: ["Secure Shell (SSH)", "Public key authentication", "Jump server", "Secure Admin Workstation (SAW)"],
      concept: "Admins connect with Secure Shell (SSH) from a Secure Admin Workstation (SAW), through a jump server — never straight to the servers.",
      story: "You are on the admin workstation. Log in securely and reach the database server.",
      tasks: [
        {
          id: "r1",
          allow: [/^ssh admin@jump\./],
          text: "Connect to the jump server",
          guide: "SSH encrypts the session; the host key proves it is the real server.",
          action: "Click “Connect” on the jump server (password).",
          check: (e) => net(e, "ssh")?.info?.action === "login" && !!net(e, "ssh")?.ok && net(e, "ssh")?.dst === "jump",
        },
        {
          id: "r2",
          allow: [/^ssh-keygen /],
          text: "Create an SSH key pair",
          guide: "Keys are stronger than passwords.",
          action: "Click “Generate key pair”.",
          check: (e) => net(e, "keygen")?.info?.file === "admin_key",
        },
        {
          id: "r3",
          allow: [/^ssh-copy-id /],
          text: "Install your public key",
          guide: "Only the PUBLIC key is copied; the private key stays on your SAW.",
          action: "Click “Install public key on jump”.",
          check: (e) => net(e, "ssh")?.info?.action === "copy-id",
        },
        {
          id: "r4",
          allow: [/^ssh -i /],
          text: "Connect with your key",
          guide: "Public key authentication — no password is sent.",
          action: "Click “Connect” on the jump server (key).",
          check: (e) => net(e, "ssh")?.info?.method === "publickey",
        },
        {
          id: "r5",
          allow: [/^ssh admin@db\./],
          text: "Try the database directly",
          guide: "Servers accept SSH only from the jump server.",
          action: "Click “Connect directly” on db.",
          check: (e) => net(e, "ssh")?.dst === "db" && net(e, "ssh")?.ok === false,
        },
        {
          id: "r6",
          allow: [/^ssh -J /],
          text: "Go through the jump server",
          guide: "One controlled, logged entry point for all admin access.",
          action: "Click “Connect via jump” on db.",
          check: (e) => !!net(e, "ssh")?.ok && net(e, "ssh")?.dst === "db" && net(e, "ssh")?.info?.via === "jump",
        },
      ],
      hints: ["Being blocked in step 5 is the expected result."],
      tools: [],
      starters: [],
      question: {
        prompt:
          "A company needs admin access to internal servers while allowing as little traffic as possible through the security boundary. Which is most secure?",
        options: ["A bastion host / jump server", "A perimeter network", "A Web Application Firewall (WAF)", "Single sign-on (SSO)"],
        correctIndex: 0,
        explanation: "A jump (bastion) host is the single entry point for admin connections; servers accept nothing else.",
      },
      setup: async () => env({ me: "saw" }, [{ src: "10.0.99.10", dst: SERVERS, proto: "tcp", dport: 22, action: "ACCEPT" }]),
    },

    /* ================================================ final mission */
    {
      id: "final-mission",
      workspace: "net-final",
      title: "Final Mission: Secure the New File Server",
      navTitle: "🏁 Final Mission",
      concepts: ["Least privilege", "Rule order", "Implicit deny", "VPN", "IDS"],
      concept:
        "Everything in this lab together, on a new job. Each step says WHAT must be true — use the Firewall, VPN and Sensor tabs on the right to make it happen, and prove it with a test. Still stuck? “Show how” tells you exactly what to click (−10 points).",
      story:
        "The new file server files (10.0.20.6) is live. A contractor allowed the Clients zone to reach the WHOLE Servers zone on every port, pc2 has malware, and a branch office needs access. Fix it.",
      tasks: [
        {
          id: "nf1",
          allow: [/^iptables /, /^packet-tracer /, /^conntrack /],
          text: "Least privilege: Clients may use ONLY file sharing — Server Message Block (SMB), port 445 — on files, and nothing else in the Servers zone",
          guide: "Replace the too-broad rule. Prove it with two tests from your PC: files port 445 → allowed, db port 3306 → blocked.",
          hint: {
            text: "Firewall tab: delete rule 1 (Clients → 10.0.20.0/24, all ports). Add: Clients 10.0.10.0/24 → files 10.0.20.6 · port 445 · ALLOW. Then Test traffic: Your PC → files port 445 (allowed), and Your PC → db port 3306 (blocked).",
          },
          check: (_e, { env, mem }) => {
            const s = env.state as NetState;
            return (
              testFlow(s, "you", "files", 445) &&
              !testFlow(s, "you", "files", 22) &&
              !testFlow(s, "you", "db", 3306) &&
              mem.has("net:packet:you>files:445:ok") &&
              mem.has("net:packet:you>db:3306:no")
            );
          },
        },
        {
          id: "nf2",
          allow: [/^iptables /, /^packet-tracer /, /^conntrack /],
          text: "Quarantine pc2 (10.0.10.12): it must NOT reach files — your PC still must",
          guide: "Add a DENY rule for pc2, then test pc2 → files port 445. Still allowed? Look at the ORDER of the rules.",
          hint: {
            text: "Add: pc2 10.0.10.12 → files 10.0.20.6 · port 445 · DENY. New rules go to the BOTTOM, so the Clients ALLOW rule matches pc2 first. Click ↑ (Move to top) on your DENY rule, then Test traffic: pc2 → files port 445 (blocked).",
          },
          check: (_e, { env, mem }) => {
            const s = env.state as NetState;
            return !testFlow(s, "pc2", "files", 445) && testFlow(s, "you", "files", 445) && mem.has("net:packet:pc2>files:445:no");
          },
        },
        {
          id: "nf3",
          allow: [/^packet-tracer /, /^iptables /, /^conntrack /],
          text: "Prove the Internet cannot reach the file share",
          guide: "Test from the Internet to files on port 445. Which firewall behaviour stops it?",
          hint: { text: "Test traffic: Internet 203.0.113.7 → files 10.0.20.6 · port 445. No rule allows it → implicit deny blocks it." },
          check: (_e, { env, mem }) => !testFlow(env.state as NetState, "attacker", "files", 445) && mem.has("net:packet:attacker>files:445:no"),
        },
        {
          id: "nf4",
          allow: [/^ipsec /, /^tcpdump /],
          text: "Give the branch office a Virtual Private Network (VPN) tunnel that an eavesdropper cannot read",
          guide: "The tunnel is set to Authentication Header (AH). Is that enough? Prove it by eavesdropping.",
          hint: { text: "VPN tab: choose ESP (Encapsulating Security Payload — it encrypts), click “Connect tunnel”, then “Eavesdrop”. You should see only encrypted packets." },
          check: (e) => e.type === "net" && e.kind === "tcpdump" && e.info?.encrypted === true,
        },
        {
          id: "nf5",
          allow: [/^sensor /, /^curl /],
          text: "The security team wants ALERTS on attacks — but the sensor must never stop file access",
          guide: "Which sensor mode only watches a copy of the traffic? Place it, then send an attack.",
          hint: { text: "Sensor tab: put the sensor on the “TAP / SPAN” slot — that makes it an Intrusion Detection System (IDS). Then click “Send attack”: you get an alert and traffic keeps flowing." },
          check: (e, { env }) =>
            (env.state as NetState).sensor === "ids" && e.type === "net" && e.kind === "http" && !!e.ok && !!e.info?.attack,
        },
      ],
      hints: [],
      tools: [],
      starters: [],
      setup: async () =>
        env({ ipsecProto: "ah" }, [
          { src: CLIENTS, dst: SERVERS, action: "ACCEPT" }, // the contractor's rule: far too broad
          { src: CLIENTS, dst: DMZ, action: "ACCEPT" },
          { src: MGMT, proto: "tcp", dport: 22, action: "ACCEPT" },
        ]),
    },
  ],
};

import type { ActivityDefinition, DropdownQ, Section } from "./types";

/**
 * Extra activity — exam-style drop-down PBQs (performance-based questions), rebuilt from the
 * "Security+ drop-down questions" pack. Every answer was checked: where the pack was wrong
 * the answer here is the right one (see the explanations).
 *
 * The pictures are drawn by src/components/activities/pbq-scenes.tsx (one scene per section);
 * each question here is one drop-down box in that picture.
 */

type Opt = { id: string; text: string; means?: string };
const opts = (...items: (string | [string, string])[]): Opt[] =>
  items.map((x) => {
    const [text, means] = Array.isArray(x) ? x : [x, undefined];
    return { id: text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), text, means };
  });
const id = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** one drop-down box */
const dd = (qid: string, list: string, label: string, answer: string, explain: string, extra: Partial<DropdownQ> = {}): DropdownQ => ({
  id: qid,
  kind: "dd",
  list,
  label,
  answer: id(answer),
  explain,
  ...extra,
});

/* ======================================================================= 1. attacks */

const attacks: Section = {
  id: "P1",
  page: 1,
  scene: "attacks",
  title: "1. Identify the Attack",
  hint: "(two drop-downs per row)",
  intro:
    "Select the appropriate attack and remediation from each drop-down list to label the corresponding attack with its remediation. INSTRUCTIONS: Not all attacks and remediation actions will be used.",
  lists: {
    attack: opts(
      ["Botnet", "many infected machines controlled together — used for DDoS floods"],
      ["RAT", "a remote access Trojan gives an attacker a hidden remote-control connection"],
      ["Logic Bomb", "code that does damage when a condition (date, event) is met"],
      ["Backdoor", "a hidden way into a system that skips normal authentication"],
      ["Virus", "needs a user to run an infected file — it does not spread by itself"],
      ["Spyware", "secretly watches user activity and reports it"],
      ["Worm", "spreads by itself across the network with no user action"],
      ["Adware", "shows unwanted adverts"],
      ["Ransomware", "encrypts files and demands payment"],
      ["Keylogger", "records every key pressed to steal passwords"],
      ["Phishing", "a fake message that tricks a person into giving data away"],
    ),
    fix: opts(
      ["Enable DDoS protection", "absorbs / filters floods of traffic"],
      ["Patch vulnerable systems", "fixes known software bugs"],
      ["Disable vulnerable services", "turns off services that are not needed"],
      ["Change the default system password", "the operating system's own default login"],
      ["Update the cryptographic algorithms", "replaces weak ciphers"],
      ["Change the default application password", "an application's (e.g. a database's) built-in default login"],
      ["Implement 2FA using push notification", "a stolen password alone is no longer enough"],
      ["Conduct a code review", "people read the source code to find hidden or unsafe code"],
      ["Implement application fuzzing", "sends random input to find crashes"],
      ["Implement a host-based IPS", "watches the host and blocks malicious connections and activity"],
      ["Disable remote access services", "turns off RDP/VNC style services"],
    ),
  },
  questions: [
    dd("P1a1", "attack", "Event 1 · Attack", "Botnet", "SYN packets from many sources at once is a distributed denial of service — the sources are the machines of a botnet."),
    dd("P1f1", "fix", "Event 1 · Remediation", "Enable DDoS protection", "A SYN flood from many sources is stopped by DDoS protection (filtering / scrubbing the flood), not by patching one host."),
    dd("P1a2", "attack", "Event 2 · Attack", "RAT", "A hidden connection that lets an outsider run commands on a user's machine is a Remote Access Trojan (RAT)."),
    dd("P1f2", "fix", "Event 2 · Remediation", "Implement a host-based IPS", "A host-based IPS on the user's machine detects and blocks the RAT's remote-control connection and activity."),
    dd("P1a3", "attack", "Event 3 · Attack", "Worm", "Malware that spreads by itself (self-propagating) is a worm."),
    dd(
      "P1f3",
      "fix",
      "Event 3 · Remediation",
      "Change the default application password",
      "The worm got in with the well-known default login of the SQL database — that is an application's password, so change the default APPLICATION password. (The source pack says 'system password' — that is wrong: the credentials belong to the database application, not the operating system.)",
      { why: { "change-the-default-system-password": "The well-known credentials are the SQL database's (an application's) default login, not the operating system's." } },
    ),
    dd("P1a4", "attack", "Event 4 · Attack", "Keylogger", "Hardware that records keyboard input to harvest credentials is a (hardware) keylogger."),
    dd("P1f4", "fix", "Event 4 · Remediation", "Implement 2FA using push notification", "A keylogger steals passwords. With 2FA (a push notification to the phone) a stolen password alone can't be used to log in."),
    dd("P1a5", "attack", "Event 5 · Attack", "Backdoor", "Hidden access added to an application that bypasses the login is a backdoor."),
    dd("P1f5", "fix", "Event 5 · Remediation", "Conduct a code review", "The app was developed in-house, so its source code is available: a code review finds and removes the hidden backdoor."),
  ],
};

/* ======================================================================= 2. web architecture */

const webarch: Section = {
  id: "P2",
  page: 2,
  scene: "webarch",
  title: "3. Secure Web Architecture",
  hint: "(Part 1: the diagram · Part 2: the command)",
  intro:
    "A recent black-box penetration test of http://example.com discovered that external website vulnerabilities exist, such as directory traversals, cross-site scripting, cross-site forgery, and insecure protocols. You are tasked with reducing the attack space and enabling secure protocols. INSTRUCTIONS: Part 1 — use the drop-down menus to select the appropriate technologies for each location to implement a secure and resilient web architecture. Not all technologies will be used, and technologies may be used multiple times. Part 2 — use the drop-down menus to select the appropriate command snippets. Each command section must be filled.",
  lists: {
    device: opts(
      ["Switch", "connects devices inside one network — no filtering"],
      ["Router", "connects the company to the Internet (the edge)"],
      ["Web server", "hosts the website itself"],
      ["PKI certificate", "a certificate is a file, not a network device"],
      ["WAF", "web application firewall — inspects HTTP traffic (SQL injection, XSS)"],
      ["Firewall", "network firewall — filters ports and IP addresses"],
    ),
    cmd: opts(
      ["1024 bit long modulus", "a 1024-bit key is too weak today"],
      ["/certificate/example.com.crt", ".crt is the signed certificate the CA sends back"],
      ["/certificate/example.com.p7b", ".p7b is a certificate chain (PKCS#7)"],
      ["rsa:2048", "creates a new 2048-bit RSA key"],
      ["rsa:1024", "a 1024-bit key is too weak today"],
      ["/certificate/example.com.pem", ".pem is a generic encoded file, not the request"],
      ["2048 bit long modulus", "the line OpenSSL prints while it makes a 2048-bit key"],
      ["/certificate/example.com.csr", ".csr is the certificate signing request sent to the CA"],
    ),
  },
  questions: [
    dd("P2d1", "device", "Internet edge", "Router", "The router is the first device: it connects the company network to the Internet."),
    dd("P2d2", "device", "Behind the router", "Firewall", "A network firewall right behind the edge router filters ports and addresses before anything reaches the web tier."),
    dd("P2d3", "device", "Web filter (path A)", "WAF", "Two WAFs side by side inspect the HTTP traffic (SQL injection, XSS…) and keep the site up if one fails.", { group: "waf" }),
    dd("P2d4", "device", "Web filter (path B)", "WAF", "Two WAFs side by side inspect the HTTP traffic (SQL injection, XSS…) and keep the site up if one fails.", { group: "waf" }),
    dd("P2d5", "device", "Inside", "Web server", "The web server sits innermost, behind the firewall and the WAFs."),
    dd("P2c1", "cmd", "-newkey", "rsa:2048", "-newkey rsa:2048 makes a new 2048-bit RSA key pair (1024 bits is too weak)."),
    dd(
      "P2c2",
      "cmd",
      "-out",
      "/certificate/example.com.csr",
      "The command makes a certificate signing REQUEST, so -out is the .csr file that is sent to the CA. (The source pack puts rsa:2048 here — wrong: -out needs a file name.)",
    ),
    dd(
      "P2c3",
      "cmd",
      "Output",
      "2048 bit long modulus",
      "While it makes the key OpenSSL prints \"Generating a 2048 bit RSA private key\" — the 2048-bit modulus. (The source pack puts rsa:2048 here — wrong.)",
    ),
  ],
};

/* ======================================================================= 3. infection */

const infection: Section = {
  id: "P3",
  page: 1,
  scene: "infection",
  title: "2. Malware Investigation",
  hint: "(click each host and the firewall to read its log)",
  intro:
    "You are a security administrator investigating a potential infection on a network. INSTRUCTIONS: Click on each host and firewall. Review all logs to determine which host originated the infection and then identify if each remaining host is clean or infected.",
  lists: {
    state: opts(
      ["Origin", "where the infection started"],
      ["Infected", "the malware reached it and was not removed"],
      ["Clean", "the malware was stopped or never arrived"],
    ),
  },
  questions: [
    dd("P3h1", "state", "192.168.10.22", "Origin", "The first event in all the logs: at 2:31 on 4/18 svch0st.exe disabled this host's AV scan and updates, and at the same minute the firewall shows it calling out to the attacker. Everything else happens later."),
    dd("P3h2", "state", "192.168.10.37", "Clean", "On 4/18 it downloaded definition v10.2.3.4440, found svch0st.exe and QUARANTINED it (Files quarantined: 1) — clean."),
    dd("P3h3", "state", "192.168.10.41", "Infected", "It couldn't reach the update server, only a heuristic match fired, and the AV was UNABLE to quarantine the file — so it is infected."),
    dd("P3h4", "state", "10.10.9.12", "Clean", "Like .37: the new definition found svch0st.exe and the file was QUARANTINED — clean."),
    dd("P3h5", "state", "10.10.9.18", "Infected", "Its log is like .41's: it couldn't reach the update server, only a heuristic match fired and it was UNABLE to quarantine svch0st.exe — infected. The firewall also shows it reaching other hosts over SMB."),
  ],
};

/* ======================================================================= 4. cloud */

const cloud: Section = {
  id: "P4",
  page: 2,
  scene: "cloud",
  title: "4. Cloud Architecture",
  hint: "(choose the resource for every box)",
  intro:
    "A security analyst is creating the first draft of a network diagram for the company's new customer-facing payment application that will be hosted by a third-party cloud service provider. INSTRUCTIONS: Click the ? to select the appropriate icons to create a secure, redundant web application. Then use the dropdown menu to select the appropriate subnet type. Every space in the diagram must be filled.",
  lists: {
    res: opts(
      ["Autoscaling Instance", "adds or removes servers automatically as the load changes"],
      ["Database", "stores the application data"],
      ["Instance", "a single virtual server"],
      ["Load Balancer", "spreads the incoming requests over many servers"],
      ["WAF", "web application firewall — filters the web traffic first"],
    ),
    subnet: opts(
      ["Public Subnet", "reachable from the Internet"],
      ["Private Subnet", "no direct route from the Internet"],
      ["DMZ", "a screened network for public servers"],
    ),
  },
  questions: [
    dd("P4r1", "res", "In front of the gateway", "WAF", "The WAF is the first thing web traffic meets: it filters attacks before they reach the network."),
    dd("P4r2", "res", "Public subnet · left", "Autoscaling Instance", "The web tier in the public subnet scales out automatically to handle the load."),
    dd("P4r3", "res", "Public subnet · right", "Load Balancer", "The load balancer is linked to the Internet gateway and spreads the requests over the servers."),
    dd("P4r4", "res", "Between the tiers", "Instance", "A single instance connects the public tier to the private application tier."),
    dd("P4r5", "res", "Middle subnet · 1", "Database", "The middle subnet holds the database, an instance and an autoscaling group (any order).", { group: "mid" }),
    dd("P4r6", "res", "Middle subnet · 2", "Instance", "The middle subnet holds the database, an instance and an autoscaling group (any order).", { group: "mid" }),
    dd("P4r7", "res", "Middle subnet · 3", "Autoscaling Instance", "The middle subnet holds the database, an instance and an autoscaling group (any order).", { group: "mid" }),
    dd("P4r8", "res", "Bottom subnet", "Instance", "The bottom private subnet holds one instance."),
    dd("P4s1", "subnet", "Middle subnet type", "Private Subnet", "The database and application servers must not be reachable from the Internet, so the middle subnet is private."),
  ],
};

/* ======================================================================= 5. VPN */

const vpnSide = (n: 1 | 2) => {
  const peer = n === 1 ? "5.5.5.20" : "5.5.5.10";
  const local = n === 1 ? "192.168.1.0/24" : "192.168.2.0/24";
  const remote = n === 1 ? "192.168.2.0/24" : "192.168.1.0/24";
  const c = `Concentrator ${n}`;
  return [
    dd(`P5c${n}peer`, "peer", `${c} · Remote peer IP`, peer, `The remote peer is the OTHER concentrator's public address: ${peer}.`),
    dd(
      `P5c${n}auth`,
      "auth",
      `${c} · Authentication`,
      "PSK",
      "The task asks for a secret password shared by both sides — that is a pre-shared key (PSK). (The source pack says PKI — wrong: PKI uses certificates, not a password.)",
      { why: { pki: "PKI authenticates with certificates — the task asks for a shared secret password." } },
    ),
    dd(`P5c${n}e1`, "enc1", `${c} · Phase 1 encryption`, "AES256", "AES-256 is the strongest cipher in the list (3DES is outdated; secp160r1 is a weak 160-bit curve)."),
    dd(`P5c${n}h1`, "hash", `${c} · Phase 1 hash`, "SHA256", "SHA-256 is the strongest hash in the list (MD5 and SHA1 are broken)."),
    dd(`P5c${n}p2`, "proto", `${c} · Phase 2 protocol`, "ESP", "All traffic must be ENCRYPTED: ESP encrypts, AH only signs (integrity, no confidentiality)."),
    dd(`P5c${n}e2`, "enc2", `${c} · Phase 2 encryption`, "AES256", "AES-256 again — the strongest cipher for the data itself (3DES and Blowfish are old 64-bit block ciphers)."),
    dd(`P5c${n}h2`, "hash", `${c} · Phase 2 hash`, "SHA256", "SHA-256 again — the strongest hash."),
    dd(
      `P5c${n}ln`,
      "net",
      `${c} · Local network`,
      local,
      `Concentrator ${n}'s own LAN is ${local}. (The source pack shows 255.255.255.0 — that is only a subnet mask, not a network.)`,
    ),
    dd(`P5c${n}rn`, "net", `${c} · Remote network`, remote, `The LAN behind the other concentrator is ${remote}.`),
  ];
};

const vpn: Section = {
  id: "P5",
  page: 3,
  scene: "vpn",
  title: "5. Site-to-Site VPN",
  hint: "(set up both concentrators)",
  intro:
    "A systems administrator is configuring a site-to-site VPN between two branch offices. Some of the settings have already been configured correctly. Requirements: • Most secure algorithms should be selected • All traffic should be encrypted over the VPN • A secret password will be used to authenticate the two VPN concentrators. INSTRUCTIONS: Configure the appropriate settings on the two VPN concentrators.",
  lists: {
    peer: opts(["5.5.5.10", "Concentrator 1's own address"], ["5.5.5.20", "Concentrator 2's own address"], ["192.168.1.0/24", "a LAN, not a peer address"], ["192.168.2.0/24", "a LAN, not a peer address"]),
    auth: opts(["PKI", "authenticates with certificates from a CA — not a shared password"], ["PSK", "pre-shared key — a secret password both sides know"], ["RADIUS", "a central login server for users, not a shared secret between two concentrators"]),
    enc1: opts("AES256", ["ECC secp160r1", "a tiny 160-bit curve — weak, and ECC is not a bulk cipher"], ["3DES", "outdated and slow"]),
    enc2: opts(["3DES", "outdated and slow"], "AES256", ["BLOWFISH", "old 64-bit block cipher"]),
    hash: opts("SHA256", ["MD5", "broken"], ["SHA1", "broken"]),
    proto: opts(["ESP", "encrypts and protects the packets"], ["AH", "only integrity — the data is NOT encrypted"]),
    net: opts(["192.168.1.0/24", "the LAN of Branch office 1"], ["192.168.2.0/24", "the LAN of Branch office 2"], ["5.5.5.0/24", "the Internet link between the concentrators"], ["255.255.255.0", "a subnet mask, not a network"]),
  },
  questions: [...vpnSide(1), ...vpnSide(2)],
};

/* ======================================================================= 6. dark web */

/** a "select all that apply" checkbox: ticked = weak practice (an empty box counts as not ticked) */
const practice = (qid: string, label: string, explain: string) => dd(qid, "tick", label, "Ticked", explain, { check: true });

const darkweb: Section = {
  id: "P6",
  page: 4,
  scene: "darkweb",
  title: "6. Leaked Data on the Dark Web",
  hint: "(click the three exhibits to review the data)",
  intro:
    "An organization has learned that its data is being exchanged on the dark web. The CIO has requested that you investigate and implement the most secure solution to protect employee accounts. INSTRUCTIONS: Review the data to identify weak security practices and provide the most appropriate security solution to meet the CIO's requirements.",
  lists: {
    tick: opts(["Ticked", "marked as a weak practice"], ["Not ticked", "left as a good practice — but the exhibits show it is weak"]),
    fix: opts(
      ["PIN code", "short and easy to guess or shoulder-surf"],
      ["FIDO security key", "phishing-resistant hardware key"],
      ["SMS authentication", "codes can be stolen by SIM swapping"],
      ["OTP token", "better, but a one-time code can still be phished"],
    ),
  },
  questions: [
    practice("P6p1", "Password age", "The user data shows passwords last changed about 4 years ago — old passwords have had years to leak."),
    practice("P6p2", "Password expiration", "Passwords are set to never expire, so a leaked password keeps working forever."),
    practice("P6p3", "Password reuse", "The same password is used for email, VPN and HR, and password history is 0 — one leak opens every system."),
    practice("P6p4", "Password complexity", "Passwords are plain lowercase dictionary words — cracked in seconds."),
    practice("P6p5", "Password length", "Passwords are only 6–7 characters — far too short."),
    dd(
      "P6s1",
      "fix",
      "Solution",
      "FIDO security key",
      "A FIDO hardware security key is phishing-resistant MFA: even a leaked password can't log in without the physical key. A PIN is weak, SMS can be SIM-swapped and OTP codes can be phished. (The exam's wording \"containment step…\" is odd — the question really asks for the most secure way to protect the accounts.)",
    ),
  ],
};

/* ======================================================================= 7. resilience */

const resilience: Section = {
  id: "P7",
  page: 4,
  scene: "resilience",
  title: "7. Five-Nines Data Center",
  hint: "(choose a component for every box)",
  intro:
    "A security architect is tasked with designing a highly resilient, business-critical application. The application SLA is 99.999%. INSTRUCTIONS: Select the network, power, and server components for the appropriate locations to achieve application resiliency. A component should be selected for each location, and components may be selected more than once.",
  lists: {
    part: opts(
      ["UPS A", "battery power for a few minutes when the mains fails"],
      ["Load balancers", "spread traffic over the web servers and skip a failed one"],
      ["Cloud Service Provider", "a provider, not a component of this data center"],
      ["SONET ring", "a fibre WAN ring — not a power source"],
      ["Layer 3 device", "too vague — one device is a single point of failure"],
      ["Power supply B", "the server's second power supply"],
      ["Proxy", "forwards web requests — not redundancy"],
      ["Active-passive firewalls", "the passive one sits idle until a failover — slower"],
      ["Layer 4 firewall", "one firewall is a single point of failure"],
      ["Active-active firewalls", "both firewalls carry traffic — no single point of failure"],
      ["Generator", "long-term power when the mains is down for hours"],
      ["Active-standby routers", "the standby router waits — failover is not instant"],
      ["SAN", "storage, not network or power"],
      ["ISP", "the Internet provider, not a box inside the data center"],
      ["Active-active routers", "both routers forward traffic — no single point of failure"],
      ["UPS B", "the second UPS"],
      ["Power supply A", "the server's first power supply"],
    ),
  },
  questions: [
    dd("P7e1", "part", "Internet edge", "Active-active routers", "Two routers both carrying traffic: if one fails the other already works — no downtime."),
    dd("P7f1", "part", "Left column · upper", "Active-active firewalls", "Every firewall position needs an active-active pair so there is no single point of failure."),
    dd("P7f2", "part", "Center · under the routers", "Active-active firewalls", "Every firewall position needs an active-active pair so there is no single point of failure."),
    dd(
      "P7f3",
      "part",
      "Right column · upper",
      "Active-active firewalls",
      "Same as the left column: the edge routers feed a firewall pair on each path, then the load balancers. (The source pack puts Active-active routers here — inconsistent: the routers are already at the edge, and this path needs its firewall like the left one.)",
    ),
    dd("P7l1", "part", "Left column · lower", "Load balancers", "Load balancers spread the traffic over web servers A and B and stop sending to a server that fails."),
    dd("P7l2", "part", "Center · lower", "Load balancers", "Load balancers spread the traffic over web servers A and B and stop sending to a server that fails."),
    dd("P7l3", "part", "Right column · lower", "Load balancers", "Load balancers spread the traffic over web servers A and B and stop sending to a server that fails."),
    dd("P7p1", "part", "Web Server A · power 1", "Power supply A", "Each web server has two power supplies (A and B) fed by different UPSs, so one can fail.", { group: "psuA" }),
    dd("P7p2", "part", "Web Server A · power 2", "Power supply B", "Each web server has two power supplies (A and B) fed by different UPSs, so one can fail.", { group: "psuA" }),
    dd("P7p3", "part", "Web Server B · power 1", "Power supply A", "Each web server has two power supplies (A and B) fed by different UPSs, so one can fail.", { group: "psuB" }),
    dd("P7p4", "part", "Web Server B · power 2", "Power supply B", "Each web server has two power supplies (A and B) fed by different UPSs, so one can fail.", { group: "psuB" }),
    dd("P7u1", "part", "Utility · first box", "UPS A", "Two UPS units — one per power supply — carry the load the moment the mains fails.", { group: "ups" }),
    dd("P7u2", "part", "Utility · second box", "UPS B", "Two UPS units — one per power supply — carry the load the moment the mains fails.", { group: "ups" }),
    dd(
      "P7g1",
      "part",
      "Utility · third box",
      "Generator",
      "A UPS lasts only minutes; the generator keeps the site running for hours. (The source pack says SONET ring — wrong: that is a fibre network ring, not a power source.)",
      { why: { "sonet-ring": "A SONET ring is a fibre WAN ring — it gives no power. Long outages need a generator." } },
    ),
  ],
};

/* ======================================================================= 8. possible question */

/** a port checkbox ("select two"): ticked = insecure, close it */
const port = (n: string, insecure: boolean, explain: string) =>
  dd(`P8p${n}`, "tick", n, insecure ? "Ticked" : "Not ticked", explain, { check: true });

const threat: Section = {
  id: "P8",
  page: 5,
  scene: "threat",
  title: "8. Possible Question",
  hint: "(rebuilt from what students remember of the exam)",
  intro:
    "You are a security analyst at a healthcare organization. Your organization uses a threat intelligence feed and maintains server logs to monitor for malicious activity. Use the information below and the server's terminal (type help to list the commands) to respond.",
  lists: {
    ip: opts(
      ["185.10.20.5", "High confidence in the feed AND in the logs, 150 SSH hits — the real attacker"],
      ["192.168.10.8", "only Medium confidence in the threat feed, and it is an internal (private) address — investigate, don't block first"],
      ["172.16.5.20", "Low confidence and only 8 hits — not a priority"],
    ),
    cmd: opts(
      ["netstat", "shows the network connections"],
      ["grep", "searches text (e.g. a log file) for a pattern"],
      ["chmod", "changes file permissions — it doesn't find or block anything"],
      ["systemctl stop", "stops a running service"],
      ["iptables", "adds host firewall rules"],
    ),
    act: opts(["DROP", "silently discards the packets"], ["ACCEPT", "lets the traffic in — the opposite of blocking"], ["LOG", "only writes a log line, the traffic still gets in"]),
    tick: opts(["Ticked", "marked as insecure"], ["Not ticked", "left open"]),
  },
  questions: [
    dd(
      "P8ip",
      "ip",
      "Source IP to block",
      "185.10.20.5",
      "Look for the IP that is HIGH confidence in the threat feed AND seen a lot in our own logs: 185.10.20.5 (SSH, High/High, 150 hits in 30 days — an SSH brute-force). It is also the only public address; the other two are private.",
    ),
    dd("P8c1", "cmd", "Step 1 · see the connections", "netstat", "netstat lists the open network connections — you see the SSH sessions from the attacker."),
    dd("P8c2", "cmd", "Step 2 · search the log", "grep", "grep searches the SSH log (/var/log/auth.log) for the attacker's IP to confirm the failed logins."),
    dd("P8c3", "cmd", "Step 3 · firewall command", "iptables", "iptables adds a host firewall rule — this is how you block the source IP."),
    dd("P8bip", "ip", "Step 3 · source (-s)", "185.10.20.5", "-s is the source to block: the attacker 185.10.20.5."),
    dd("P8act", "act", "Step 3 · action (-j)", "DROP", "-j DROP discards every packet from that source. ACCEPT would let it in; LOG only records it."),
    dd("P8c4", "cmd", "Step 4 · stop the service", "systemctl stop", "systemctl stop vsftpd stops the FTP service — FTP sends logins in clear text. chmod only changes file permissions."),
    port("21", true, "21 = FTP: user names, passwords and files in clear text — insecure (use SFTP 22 / FTPS)."),
    port("22", false, "22 = SSH: encrypted — a secure protocol (the attack on it is stopped by blocking the IP, not by closing SSH)."),
    port("23", true, "23 = Telnet: the whole session, passwords included, in clear text — insecure (use SSH 22)."),
    port("25", false, "25 = SMTP: mail transfer between servers, normally protected with STARTTLS — not one of the two to close here."),
    port("443", false, "443 = HTTPS: encrypted web traffic — secure."),
    port("500", false, "500 = IKE (IPsec VPN key exchange) — a secure protocol."),
  ],
};

export const dropdownQuestions: ActivityDefinition = {
  id: "x-dropdown-pbq",
  version: 2,
  title: "Drop Down Questions Activity",
  lessons: [],
  extra: true,
  studentModel: true,
  retake: true,
  label: "Exam practice · PBQs",
  durationMin: 45,
  mode: "Work alone",
  summary: "Seven real performance-based questions from previous final exams: attacks, web architecture, a malware investigation, cloud design, a site-to-site VPN, leaked passwords and a five-nines data center, plus a possible exam question on threat intelligence.",
  sections: [attacks, infection, webarch, cloud, vpn, darkweb, resilience, threat],
};

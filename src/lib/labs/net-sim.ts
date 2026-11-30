/* =========================================================
 * Network simulator for the Lesson 5 lab.
 * A small company network: Internet → firewall → 4 zones (VLANs).
 * Commands use real syntax: ipcalc, ping, traceroute, nmap, iptables,
 * conntrack, curl, tcpdump, ipsec (strongSwan), ssh, ssh-keygen…
 * Every command emits a `net` event that drives the animation.
 * ========================================================= */

import type { LabEvent, ShellCommand } from "./types";
import { fail, info, parseOpts, str, txt, errL } from "./shell";
import { bytesToB64, fromUtf8, randomBytes, toHex, utf8 } from "./crypto";

export const IDS_LOG = "/var/log/suricata/fast.log";

/* ---------------- topology ---------------- */

export type Zone = "internet" | "clients" | "servers" | "dmz" | "mgmt";

export interface Host {
  name: string;
  ip: string;
  zone: Zone;
  ports: Record<number, string>;
  aliases?: string[];
}

export const ZONES: Record<Zone, { cidr: string; vlan?: number; gw?: string; label: string }> = {
  internet: { cidr: "0.0.0.0/0", label: "Internet" },
  clients: { cidr: "10.0.10.0/24", vlan: 10, gw: "10.0.10.1", label: "Clients" },
  servers: { cidr: "10.0.20.0/24", vlan: 20, gw: "10.0.20.1", label: "Servers" },
  dmz: { cidr: "10.0.30.0/24", vlan: 30, gw: "10.0.30.1", label: "DMZ" },
  mgmt: { cidr: "10.0.99.0/24", vlan: 99, gw: "10.0.99.1", label: "Management" },
};

export const HOSTS: Host[] = [
  { name: "you", ip: "10.0.10.11", zone: "clients", ports: {}, aliases: ["pc1"] },
  { name: "pc2", ip: "10.0.10.12", zone: "clients", ports: { 445: "microsoft-ds" } },
  { name: "db", ip: "10.0.20.5", zone: "servers", ports: { 22: "ssh", 3306: "mysql" }, aliases: ["db.corp.example"] },
  { name: "files", ip: "10.0.20.6", zone: "servers", ports: { 22: "ssh", 445: "microsoft-ds" }, aliases: ["files.corp.example"] },
  {
    name: "web",
    ip: "10.0.30.10",
    zone: "dmz",
    ports: { 22: "ssh", 23: "telnet", 80: "http", 443: "https", 3306: "mysql" },
    aliases: ["www.corp.example", "shop.corp.example"],
  },
  { name: "proxy", ip: "10.0.30.3", zone: "dmz", ports: { 3128: "squid-http" }, aliases: ["proxy.corp.example"] },
  { name: "lb", ip: "10.0.30.5", zone: "dmz", ports: { 80: "http" }, aliases: ["lb.corp.example"] },
  { name: "web1", ip: "10.0.30.11", zone: "dmz", ports: { 80: "http" } },
  { name: "web2", ip: "10.0.30.12", zone: "dmz", ports: { 80: "http" } },
  { name: "web3", ip: "10.0.30.13", zone: "dmz", ports: { 80: "http" } },
  { name: "jump", ip: "10.0.99.10", zone: "mgmt", ports: { 22: "ssh" }, aliases: ["jump.corp.example"] },
  { name: "saw", ip: "10.0.99.20", zone: "mgmt", ports: {}, aliases: ["admin-workstation"] },
  { name: "radius", ip: "10.0.99.5", zone: "mgmt", ports: { 1812: "radius" } },
  { name: "attacker", ip: "203.0.113.7", zone: "internet", ports: {} },
  { name: "news", ip: "198.51.100.20", zone: "internet", ports: { 80: "http", 443: "https" }, aliases: ["news.example"] },
  { name: "casino", ip: "198.51.100.66", zone: "internet", ports: { 80: "http" }, aliases: ["casino.example"] },
];

/* ---------------- addressing ---------------- */

const ipToInt = (ip: string) => ip.split(".").reduce((a, o) => a * 256 + Number(o), 0);
const intToIp = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");
const isIp = (s: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s);

export function inCidr(ip: string, cidr: string) {
  const [net, bitsS = "32"] = cidr.split("/");
  const bits = Number(bitsS);
  if (bits === 0) return true;
  const size = 2 ** (32 - bits);
  return Math.floor(ipToInt(ip) / size) === Math.floor(ipToInt(net) / size);
}

export function findHost(q: string): Host | undefined {
  const n = q.toLowerCase().replace(/^.*@/, "");
  return HOSTS.find((h) => h.ip === n || h.name === n || h.aliases?.includes(n));
}

function resolve(q: string | undefined, cmd: string): Host {
  if (!q) return fail(`usage: ${cmd} <host>`);
  const h = findHost(q);
  if (!h) return fail(`${cmd}: ${q}: Name or service not known`);
  return h;
}

const label = (h: Host) => (h.aliases?.[0] ? `${h.aliases[0]} (${h.ip})` : `${h.name} (${h.ip})`);

/* ---------------- firewall ---------------- */

export interface Rule {
  src?: string;
  dst?: string;
  proto?: "tcp" | "udp" | "icmp" | "all";
  dport?: number;
  action: "ACCEPT" | "DROP" | "REJECT";
}

const ruleText = (r: Rule) =>
  `${r.action.padEnd(7)} ${(r.proto ?? "all").padEnd(5)} ${(r.src ?? "0.0.0.0/0").padEnd(16)} ${(r.dst ?? "0.0.0.0/0").padEnd(16)} ${
    r.dport ? `${r.proto ?? "tcp"} dpt:${r.dport}` : ""
  }`.trimEnd();

export interface NetState {
  /** the machine the student is typing on */
  me: string;
  rules: Rule[];
  conntrack: string[];
  sensor: "none" | "ids" | "ips";
  waf: boolean;
  /** clients may reach the Internet only through the proxy */
  proxyOnly: boolean;
  lbNext: number;
  lbDown: string[];
  ipsecUp: boolean;
  ipsecProto: "esp" | "ah";
  failMode: "open" | "close";
  sensorCrashed: boolean;
  placed: Record<string, string>;
  errDisabled: number[];
  knownHosts: string[];
  authorized: string[];
}

export function newState(partial: Partial<NetState> = {}): NetState {
  return {
    me: "you",
    rules: [],
    conntrack: [],
    sensor: "none",
    waf: false,
    proxyOnly: false,
    lbNext: 0,
    lbDown: [],
    ipsecUp: false,
    ipsecProto: "esp",
    failMode: "open",
    sensorCrashed: false,
    placed: {},
    errDisabled: [],
    knownHosts: [],
    authorized: [],
    ...partial,
  };
}

interface Flow {
  ok: boolean;
  path: string[];
  blockedAt?: string;
  why: string;
}

/** Decide whether traffic from src to dst (proto/port) is allowed. */
function flow(s: NetState, src: Host, dst: Host, proto: Rule["proto"], port?: number): Flow {
  if (src.zone === dst.zone && src.zone !== "internet") {
    return { ok: true, path: [src.name, dst.name], why: `same VLAN (${ZONES[src.zone].vlan}) — does not pass the firewall` };
  }
  const idx = s.rules.findIndex(
    (r) =>
      (!r.src || inCidr(src.ip, r.src)) &&
      (!r.dst || inCidr(dst.ip, r.dst)) &&
      (!r.proto || r.proto === "all" || r.proto === proto) &&
      (!r.dport || r.dport === port)
  );
  const path = [src.name, "fw", dst.name];
  if (idx === -1) return { ok: false, path, blockedAt: "fw", why: "no rule matched → default policy DROP (implicit deny)" };
  const r = s.rules[idx];
  const ok = r.action === "ACCEPT";
  return { ok, path, blockedAt: ok ? undefined : "fw", why: `rule ${idx + 1}: ${ruleText(r)}` };
}

/** Would TCP traffic from `from` to `to`:`port` pass the firewall right now? (used by step checks) */
export function testFlow(s: NetState, from: string, to: string, port: number): boolean {
  const a = findHost(from);
  const b = findHost(to);
  return !!a && !!b && flow(s, a, b, "tcp", port).ok;
}

const ev = (e: Omit<Extract<LabEvent, { type: "net" }>, "type">): LabEvent => ({ type: "net", ...e });
const ms = () => (0.3 + Math.random() * 0.9).toFixed(3);

/* ---------------- commands ---------------- */

export function netCommands(s: NetState): Record<string, ShellCommand> {
  const me = () => findHost(s.me)!;

  return {
    assign: async ({ args }) => {
      const [hostQ, zoneQ] = args;
      const h = resolve(hostQ, "assign");
      const zone = (zoneQ ?? "") as Zone;
      if (!ZONES[zone] || zone === "internet") fail("usage: assign <host> <clients|servers|dmz|mgmt>");
      const reasons: Record<string, string> = {
        clients: "User PCs belong in the Clients zone.",
        servers: "Internal servers with sensitive data belong in the protected Servers zone.",
        dmz: "Public-facing servers go in the DMZ, so the Internet never touches the internal zones.",
        mgmt: "Admin tools (jump server, RADIUS) live in a separate Management zone.",
      };
      const ok = h.zone === zone;
      if (ok) s.placed[h.name] = zone;
      return {
        stdout: txt(ok ? `✔ ${h.name} → ${ZONES[zone].label} (VLAN ${ZONES[zone].vlan}). ${reasons[zone]}` : `✗ ${h.name} does not belong in ${ZONES[zone].label}. Hint: ${reasons[h.zone]}`),
        tone: ok ? "ok" : "err",
        events: [ev({ kind: "assign", ok, dst: h.name, info: { zone, correct: h.zone, placed: Object.keys(s.placed) } })],
      };
    },

    ipcalc: async ({ args }) => {
      const cidr = args[0];
      if (!cidr || !/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(cidr)) fail("usage: ipcalc <network/prefix>   e.g. ipcalc 10.0.10.0/24");
      const [addr, bitsS] = cidr.split("/");
      const bits = Number(bitsS);
      const size = 2 ** (32 - bits);
      const net = Math.floor(ipToInt(addr) / size) * size;
      const mask = intToIp(2 ** 32 - size);
      const bin = (n: number) =>
        n.toString(2).padStart(32, "0").replace(/(.{8})(?!$)/g, "$1.");
      const hosts = Math.max(size - 2, 0);
      const out = `Address:   ${intToIp(net).padEnd(18)} ${bin(net)}
Netmask:   ${(mask + " = " + bits).padEnd(18)} ${bin(2 ** 32 - size)}
Network:   ${intToIp(net)}/${bits}
HostMin:   ${intToIp(net + 1)}
HostMax:   ${intToIp(net + size - 2)}
Broadcast: ${intToIp(net + size - 1)}
Hosts/Net: ${hosts}`;
      return {
        stdout: txt(out),
        events: [ev({ kind: "ipcalc", ok: true, info: { cidr, prefix: bits, hosts, network: intToIp(net), broadcast: intToIp(net + size - 1) } })],
      };
    },

    ping: async ({ args }) => {
      const { pos } = parseOpts(args, ["c"]);
      const dst = resolve(pos[0], "ping");
      const f = flow(s, me(), dst, "icmp");
      const head = `PING ${dst.aliases?.[0] ?? dst.name} (${dst.ip}) 56(84) bytes of data.`;
      const body = f.ok
        ? [1, 2, 3].map((i) => `64 bytes from ${dst.ip}: icmp_seq=${i} ttl=${f.path.length > 2 ? 63 : 64} time=${ms()} ms`).join("\n") +
          `\n\n--- ${dst.ip} ping statistics ---\n3 packets transmitted, 3 received, 0% packet loss`
        : `\n--- ${dst.ip} ping statistics ---\n3 packets transmitted, 0 received, 100% packet loss`;
      return {
        stdout: txt(`${head}\n${body}`),
        tone: f.ok ? undefined : "err",
        events: [ev({ kind: "ping", ok: f.ok, src: s.me, dst: dst.name, path: f.path, blockedAt: f.blockedAt, info: { why: f.why } })],
      };
    },

    traceroute: async ({ args }) => {
      const dst = resolve(args[0], "traceroute");
      const src = me();
      const f = flow(s, src, dst, "udp", 33434);
      const lines = [`traceroute to ${dst.ip} (${dst.ip}), 30 hops max, 60 byte packets`];
      if (f.path.length === 2) lines.push(` 1  ${label(dst)}  ${ms()} ms`);
      else {
        lines.push(` 1  ${ZONES[src.zone].gw ?? "10.0.0.1"} (fw.corp.example)  ${ms()} ms`);
        if (f.ok) lines.push(` 2  ${label(dst)}  ${ms()} ms`);
        else lines.push(" 2  * * *", " 3  * * *", " 4  * * *");
      }
      return {
        stdout: txt(lines.join("\n")),
        events: [ev({ kind: "traceroute", ok: f.ok, src: s.me, dst: dst.name, path: f.path, blockedAt: f.blockedAt })],
      };
    },

    nmap: async ({ args }) => {
      const { pos } = parseOpts(args, ["p"]);
      const dst = resolve(pos[0], "nmap");
      const rows: string[] = [];
      let open = 0;
      for (const [p, svc] of Object.entries(dst.ports)) {
        const st = flow(s, me(), dst, "tcp", Number(p)).ok ? "open" : "filtered";
        if (st === "open") open++;
        rows.push(`${(p + "/tcp").padEnd(9)}${st.padEnd(9)}${svc}`);
      }
      const out = `Starting Nmap 7.94 ( https://nmap.org )
Nmap scan report for ${label(dst)}
Host is up (0.00052s latency).
Not shown: ${1000 - rows.length} closed tcp ports (conn-refused)
PORT     STATE    SERVICE
${rows.join("\n")}

Nmap done: 1 IP address (1 host up) scanned in 1.21 seconds`;
      return {
        stdout: txt(out),
        events: [ev({ kind: "nmap", ok: true, src: s.me, dst: dst.name, info: { ports: rows, open } })],
      };
    },

    iptables: async ({ args }) => {
      const { o } = parseOpts(args, ["A", "I", "D", "s", "d", "p", "dport", "j", "P"]);
      if (o.L || o.S || (!o.A && !o.I && !o.D)) {
        const lines = ["Chain FORWARD (policy DROP)", "num  target  prot  source           destination"];
        s.rules.forEach((r, i) => lines.push(`${String(i + 1).padEnd(4)} ${ruleText(r)}`));
        return { stdout: txt(lines.join("\n")), events: [ev({ kind: "rule", ok: true, info: { action: "list", rules: s.rules.map(ruleText) } })] };
      }
      if (str(o.D)) {
        const n = Number(args[args.indexOf("-D") + 2]);
        if (!n || !s.rules[n - 1]) fail("iptables: Index of deletion too big.");
        s.rules.splice(n - 1, 1);
        return { events: [ev({ kind: "rule", ok: true, info: { action: "delete", rules: s.rules.map(ruleText) } })] };
      }
      const chain = str(o.A) ?? str(o.I);
      if (chain !== "FORWARD") fail("iptables: in this lab use the FORWARD chain (traffic passing THROUGH the firewall)");
      const target = str(o.j);
      if (!target || !["ACCEPT", "DROP", "REJECT"].includes(target)) fail("iptables: -j must be ACCEPT, DROP or REJECT");
      const proto = (str(o.p) ?? "all") as Rule["proto"];
      if (!["tcp", "udp", "icmp", "all"].includes(proto!)) fail(`iptables: unknown protocol "${proto}"`);
      const dport = str(o.dport) ? Number(str(o.dport)) : undefined;
      if (dport && proto !== "tcp" && proto !== "udp") fail("iptables: --dport needs -p tcp or -p udp");
      const rule: Rule = { src: str(o.s), dst: str(o.d), proto, dport, action: target as Rule["action"] };
      if (o.I) s.rules.unshift(rule);
      else s.rules.push(rule);
      return {
        events: [
          ev({
            kind: "rule",
            ok: true,
            info: { action: o.I ? "insert" : "append", rule: ruleText(rule), rules: s.rules.map(ruleText), target: target!, dport: dport ?? 0 },
          }),
        ],
      };
    },

    "packet-tracer": async ({ args }) => {
      const [srcQ, dstQ, protoQ, portQ] = args;
      if (!srcQ || !dstQ || !protoQ) fail("usage: packet-tracer <source-ip> <destination-ip> <tcp|udp|icmp> [port]");
      const src = findHost(srcQ) ?? { name: srcQ, ip: srcQ, zone: "internet" as Zone, ports: {} };
      if (!isIp(src.ip)) fail(`packet-tracer: bad source ${srcQ}`);
      const dst = resolve(dstQ, "packet-tracer");
      const port = portQ ? Number(portQ) : undefined;
      const f = flow(s, src, dst, protoQ as Rule["proto"], port);
      if (f.ok) {
        s.conntrack.push(
          `${protoQ} ${protoQ === "tcp" ? "6" : "17"} 431999 ESTABLISHED src=${src.ip} dst=${dst.ip} sport=${40000 + Math.floor(Math.random() * 20000)} dport=${port ?? 0} [ASSURED]`
        );
      }
      const out = `Phase 1: ROUTE-LOOKUP   → ${dst.ip} is in zone ${ZONES[dst.zone].label} (VLAN ${ZONES[dst.zone].vlan ?? "-"})
Phase 2: ACCESS-LIST    → ${f.why}
Phase 3: CONN-TRACK     → ${f.ok ? "new connection added to the state table" : "not created"}

Result: ${f.ok ? "ALLOW" : "DROP"}`;
      return {
        stdout: txt(out),
        tone: f.ok ? "ok" : "err",
        events: [
          ev({ kind: "packet", ok: f.ok, src: src.name, dst: dst.name, port, path: [src.zone === "internet" && !findHost(srcQ) ? "attacker" : src.name, "fw", dst.name], blockedAt: f.blockedAt, info: { why: f.why } }),
        ],
      };
    },

    conntrack: async ({ args }) => {
      if (!args.includes("-L")) fail("usage: conntrack -L");
      const out = s.conntrack.length ? s.conntrack.join("\n") : "(no tracked connections)";
      return {
        stdout: txt(`${out}\nconntrack v1.4.8: ${s.conntrack.length} flow entries have been shown.`),
        events: [ev({ kind: "conntrack", ok: true, info: { entries: s.conntrack } })],
      };
    },

    plug: async ({ args }) => {
      const [device, portS] = args;
      const port = Number(portS);
      const macs: Record<string, string> = { printer: "00:1b:a9:44:7c:10", "rogue-laptop": "3c:22:fb:aa:01:9e" };
      if (!device || !macs[device] || !port) fail("usage: plug <printer|rogue-laptop> <port>");
      if (s.errDisabled.includes(port)) {
        return {
          stdout: txt(`%LINK-3-UPDOWN: Interface Gi0/${port} is err-disabled — an admin must re-enable it`),
          tone: "err",
          events: [ev({ kind: "plug", ok: false, info: { device, port, mac: macs[device], reason: "err-disabled" } })],
        };
      }
      const allowed = port === 7 ? macs.printer : null;
      const ok = !allowed || allowed === macs[device];
      if (!ok) s.errDisabled.push(port);
      const out = ok
        ? `%LINK-3-UPDOWN: Interface Gi0/${port}, changed state to up\n%PORT_SECURITY: MAC ${macs[device]} is allowed on Gi0/${port} — forwarding`
        : `%PORT_SECURITY-2-PSECURE_VIOLATION: Security violation caused by MAC ${macs[device]} on port Gi0/${port}\n(only ${allowed} is allowed here)\n%PM-4-ERR_DISABLE: psecure-violation error detected on Gi0/${port}, putting Gi0/${port} in err-disable state`;
      return {
        stdout: txt(out),
        tone: ok ? "ok" : "err",
        events: [ev({ kind: "plug", ok, info: { device, port, mac: macs[device] } })],
      };
    },

    "8021x-login": async ({ args }) => {
      const [user, pass] = args;
      if (!user || !pass) fail("usage: 8021x-login <username> <password>");
      const ok = user === "alice" && pass === "Welcome#2026";
      const out = `[supplicant]     EAPOL-Start  → switch
[authenticator]  EAP-Request/Identity
[supplicant]     EAP-Response/Identity: ${user}
[authenticator]  RADIUS Access-Request → radius (10.0.99.5)
[RADIUS server]  ${ok ? "Access-Accept  (assign VLAN 10)" : "Access-Reject  (bad credentials)"}
[authenticator]  ${ok ? "EAP-Success — port AUTHORIZED, you are on VLAN 10" : "EAP-Failure — port stays UNAUTHORIZED"}`;
      return { stdout: txt(out), tone: ok ? "ok" : "err", events: [ev({ kind: "dot1x", ok, info: { user } })] };
    },

    curl: async ({ args, env }) => {
      const { o, pos } = parseOpts(args, ["x", "proxy", "H", "A", "o"]);
      const url = pos[0];
      if (!url) fail("usage: curl [-x http://proxy:3128] <url>");
      const m = url.match(/^(https?):\/\/([^/:]+)(?::\d+)?(\/.*)?$/i);
      if (!m) fail(`curl: (3) URL rejected: Malformed input to a URL function`);
      const host = resolve(m![2], "curl: (6) Could not resolve host:");
      const path = decodeURIComponent(m![3] ?? "/");
      const proxy = str(o.x) ?? str(o.proxy);
      const src = me();

      // --- Internet sites: only through the forward proxy ---
      if (host.zone === "internet") {
        if (!proxy) {
          if (s.proxyOnly) {
            return {
              msgs: [errL(`curl: (28) Failed to connect to ${m![2]} port 80 after 10001 ms: Timeout was reached`)],
              events: [ev({ kind: "http", ok: false, src: s.me, dst: host.name, path: [s.me, "fw", host.name], blockedAt: "fw", info: { reason: "direct Internet access blocked — use the proxy" } })],
            };
          }
        } else {
          const blocked = host.name === "casino";
          const out = blocked
            ? `HTTP/1.1 403 Forbidden\nServer: squid\nX-Squid-Error: ERR_ACCESS_DENIED\n\nBlocked by proxy policy: category "Gambling"`
            : `HTTP/1.1 200 OK\nVia: 1.1 proxy.corp.example (squid)\n\n<title>News Today</title>`;
          return {
            stdout: txt(out),
            tone: blocked ? "err" : undefined,
            events: [
              ev({ kind: "http", ok: !blocked, src: s.me, dst: host.name, path: [s.me, "fw", "proxy", "fw", host.name], blockedAt: blocked ? "proxy" : undefined, info: { via: "proxy", code: blocked ? 403 : 200 } }),
            ],
          };
        }
      }

      // --- Load balancer: round robin over healthy nodes ---
      if (host.name === "lb") {
        const pool = ["web1", "web2", "web3"].filter((n) => !s.lbDown.includes(n));
        const node = pool[s.lbNext++ % pool.length];
        const n = findHost(node)!;
        return {
          stdout: txt(`HTTP/1.1 200 OK\nX-Served-By: ${node}\n\n<h1>Corp Web — served by ${node} (${n.ip})</h1>`),
          events: [ev({ kind: "http", ok: true, src: s.me, dst: node, path: [s.me, "fw", "lb", node], info: { node, down: s.lbDown, lb: true } })],
        };
      }

      // --- Web server behind IDS/IPS/WAF ---
      const f = flow(s, src, host, "tcp", m![1] === "https" ? 443 : 80);
      if (!f.ok) {
        return {
          msgs: [errL(`curl: (28) Failed to connect to ${m![2]}: Connection timed out`)],
          events: [ev({ kind: "http", ok: false, src: s.me, dst: host.name, path: f.path, blockedAt: f.blockedAt })],
        };
      }
      const traversal = /\.\.\/|etc\/passwd/i.test(path);
      const sqli = /'\s*or\s*'?1'?\s*=\s*'?1|union\s+select/i.test(path);
      const attack = traversal ? "path traversal" : sqli ? "SQL injection" : "";
      const via = [s.me, "fw", ...(s.sensor !== "none" ? ["sensor"] : []), ...(s.waf ? ["waf"] : []), host.name];
      const logFile = IDS_LOG;
      const log = (action: string) => {
        if (!attack) return "";
        const line = `11/29/2026-10:${String(10 + Math.floor(Math.random() * 49))}:07  [${action}] [1:2024897:3] ET WEB_SERVER ${attack.toUpperCase()} attempt [Priority: 1] {TCP} ${src.ip}:51514 -> ${host.ip}:80`;
        const prev = env.files[IDS_LOG] ? fromUtf8(env.files[IDS_LOG]) : "";
        env.files[IDS_LOG] = utf8(prev + line + "\n");
        return line;
      };

      if (s.sensor === "ips" && s.sensorCrashed) {
        if (s.failMode === "close") {
          return {
            msgs: [errL(`curl: (28) Failed to connect to ${m![2]}: Connection timed out (IPS is down — fail-closed)`)],
            events: [ev({ kind: "http", ok: false, src: s.me, dst: host.name, path: via, blockedAt: "sensor", info: { attack, sensor: "ips-down" } })],
          };
        }
      }
      if (attack && s.waf && sqli) {
        return {
          stdout: txt(`HTTP/1.1 403 Forbidden\nServer: WAF\n\nRequest blocked: ${attack} signature (rule 942100)`),
          tone: "err",
          events: [ev({ kind: "http", ok: false, src: s.me, dst: host.name, path: via, blockedAt: "waf", info: { attack, blockedBy: "WAF", code: 403 } })],
        };
      }
      if (attack && s.sensor === "ips" && !s.sensorCrashed) {
        return {
          msgs: [errL("curl: (56) Recv failure: Connection reset by peer")],
          events: [
            ev({ kind: "http", ok: false, src: s.me, dst: host.name, path: via, blockedAt: "sensor", info: { attack, sensor: "ips", log: log("Drop") } }),
          ],
        };
      }
      const body = traversal
        ? "root:x:0:0:root:/root:/bin/bash\ndaemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin"
        : "<h1>Corp Web</h1>";
      return {
        stdout: txt(`HTTP/1.1 200 OK\nServer: nginx\n\n${body}`),
        events: [
          ev({
            kind: "http",
            ok: true,
            src: s.me,
            dst: host.name,
            path: via,
            info: { attack, sensor: s.sensor, log: s.sensor === "ids" ? log("Alert") : "", logFile, code: 200 },
          }),
        ],
      };
    },

    sensor: async ({ args }) => {
      if (args[0] === "failmode" && (args[1] === "open" || args[1] === "close")) {
        s.failMode = args[1];
        return {
          stdout: txt(s.failMode === "open" ? "Fail-open: if the IPS fails, traffic keeps flowing (availability first)." : "Fail-closed: if the IPS fails, all traffic stops (security first)."),
          events: [ev({ kind: "sensor", ok: true, info: { action: "failmode", failmode: s.failMode, mode: s.sensor } })],
        };
      }
      if (args[0] === "crash") {
        if (s.sensor !== "ips") fail("sensor: only an INLINE sensor (IPS) can stop traffic when it fails");
        s.sensorCrashed = true;
        const flows = s.failMode === "open";
        return {
          stdout: txt(`IPS crashed!  Fail-${s.failMode === "open" ? "open → traffic still passes, but is NOT inspected" : "closed → all traffic through the IPS is blocked"}`),
          tone: flows ? undefined : "err",
          events: [
            ev({ kind: "sensor", ok: flows, path: ["you", "fw", "sensor", "web"], blockedAt: flows ? undefined : "sensor", info: { action: "crash", failmode: s.failMode, mode: "ips" } }),
          ],
        };
      }
      if (args[0] !== "mode" || !["ids", "ips"].includes(args[1] ?? "")) fail("usage: sensor mode <ids|ips>");
      s.sensorCrashed = false;
      s.sensor = args[1] as "ids" | "ips";
      const out =
        s.sensor === "ids"
          ? "Sensor mode: IDS — connected to a SPAN/mirror port (passive).\nIt sees a COPY of the traffic: it can alert, but cannot block."
          : "Sensor mode: IPS — installed INLINE (bump-in-the-wire).\nTraffic flows THROUGH it: malicious packets are dropped.";
      return { stdout: txt(out), events: [ev({ kind: "sensor", ok: true, info: { action: "mode", mode: s.sensor } })] };
    },

    lbctl: async ({ args }) => {
      const [action, node] = args;
      if (action === "status" || !action) {
        const rows = ["web1", "web2", "web3"].map((n) => `${n.padEnd(6)} ${findHost(n)!.ip.padEnd(12)} ${s.lbDown.includes(n) ? "DOWN (health check failed)" : "UP"}`);
        return { stdout: txt(`pool web  (round robin)\n${rows.join("\n")}`), events: [ev({ kind: "lb", ok: true, info: { action: "status", down: s.lbDown } })] };
      }
      if (action !== "stop" || !["web1", "web2", "web3"].includes(node ?? "")) fail("usage: lbctl status | lbctl stop <web1|web2|web3>");
      if (!s.lbDown.includes(node!)) s.lbDown.push(node!);
      return {
        stdout: txt(`${node}: service stopped (simulated crash)\nhealth check ${node}:80 … FAILED (3/3) → ${node} removed from the pool`),
        tone: "err",
        events: [ev({ kind: "lb", ok: true, info: { action: "stop", node: node!, down: s.lbDown } })],
      };
    },

    tcpdump: async ({ args }) => {
      const { o } = parseOpts(args, ["i", "c"]);
      if (str(o.i) !== "wan") fail("usage: tcpdump -i wan");
      const t = () => `10:21:${String(10 + Math.floor(Math.random() * 49))}.${Math.floor(Math.random() * 900000) + 100000}`;
      const plain = [
        `IP 10.0.10.11.51514 > 198.51.100.200.80: HTTP POST /login`,
        `IP 10.0.10.11.51514 > 198.51.100.200.80: user=alice&pass=Welcome#2026`,
        `IP 198.51.100.200.80 > 10.0.10.11.51514: HTTP/1.1 200 OK`,
      ];
      const lines = s.ipsecUp && s.ipsecProto === "ah"
        ? plain.map((l, i) => `${t()} IP 203.0.113.1 > 198.51.100.1: AH(spi=0x7a10c3e1,seq=0x${i + 1}) ${l.replace(/^IP \S+ > \S+ /, "")}`)
        : s.ipsecUp
        ? [1, 2, 3].map((i) => `${t()} IP 203.0.113.1 > 198.51.100.1: ESP(spi=0xc1f3a2b4,seq=0x${i}), length ${116 + i * 16}`)
        : [
            `${t()} IP 10.0.10.11.51514 > 198.51.100.200.80: HTTP POST /login`,
            `${t()} IP 10.0.10.11.51514 > 198.51.100.200.80: user=alice&pass=Welcome#2026`,
            `${t()} IP 198.51.100.200.80 > 10.0.10.11.51514: HTTP/1.1 200 OK`,
          ];
      return {
        stdout: txt(`tcpdump: listening on wan, link-type EN10MB (Ethernet)\n${lines.join("\n")}\n3 packets captured`),
        events: [ev({ kind: "tcpdump", ok: true, info: { encrypted: s.ipsecUp && s.ipsecProto === "esp", up: s.ipsecUp, proto: s.ipsecProto, lines } })],
      };
    },

    ipsec: async ({ args }) => {
      const [action, conn] = args;
      if (action === "proto") {
        if (conn !== "ah" && conn !== "esp") fail("usage: ipsec proto <ah|esp>");
        s.ipsecProto = conn as "esp" | "ah";
        return {
          stdout: txt(conn === "esp" ? "Protocol ESP: encrypts AND authenticates the packets." : "Protocol AH: signs the packets (integrity) but does NOT encrypt them."),
          events: [ev({ kind: "ipsec", ok: true, info: { action: "proto", proto: conn, up: s.ipsecUp } })],
        };
      }
      if (action === "status" || action === "statusall") {
        const out = s.ipsecUp
          ? "Security Associations (1 up, 0 connecting):\n  site-b[1]: ESTABLISHED, 203.0.113.1[hq.corp.example]...198.51.100.1[branch.corp.example]\n  site-b{1}:  INSTALLED, TUNNEL, ESP SPIs: c1f3a2b4_i 8d22e0f1_o\n  site-b{1}:  AES_CBC_256/HMAC_SHA2_256_128, 10.0.0.0/16 === 10.50.0.0/16"
          : "Security Associations (0 up, 0 connecting):\n  none";
        return { stdout: txt(out), events: [ev({ kind: "ipsec", ok: s.ipsecUp, info: { action: "status", up: s.ipsecUp, proto: s.ipsecProto } })] };
      }
      if (action === "up" || action === "down") {
        if (conn !== "site-b") fail(`no config named '${conn ?? ""}' (try: site-b)`);
        if (action === "down") {
          s.ipsecUp = false;
          return { stdout: txt("closing IKE_SA site-b[1]\nconnection 'site-b' closed"), events: [ev({ kind: "ipsec", ok: true, info: { action: "down", up: false } })] };
        }
        s.ipsecUp = true;
        const out = `initiating IKE_SA site-b[1] to 198.51.100.1
sending packet: from 203.0.113.1[500] to 198.51.100.1[500]
── IKE Phase 1: authenticate the peers ──
authentication of 'hq.corp.example' (myself) with pre-shared key successful
authentication of 'branch.corp.example' with pre-shared key successful
IKE_SA site-b[1] established
── IKE Phase 2: agree on the cipher for the data ──
CHILD_SA site-b{1} established with SPIs c1f3a2b4_i 8d22e0f1_o
  mode TUNNEL, protocol ${s.ipsecProto.toUpperCase()}, ${s.ipsecProto === "esp" ? "AES_CBC_256/HMAC_SHA2_256_128" : "HMAC_SHA2_256_128 (no encryption)"}
connection 'site-b' established successfully`;
        return { stdout: txt(out), tone: "ok", events: [ev({ kind: "ipsec", ok: true, info: { action: "up", up: true, proto: s.ipsecProto } })] };
      }
      return fail("usage: ipsec up <conn> | ipsec down <conn> | ipsec status");
    },

    "ssh-keygen": async ({ args, env }) => {
      const { o } = parseOpts(args, ["t", "f", "N", "C"]);
      const type = str(o.t) ?? "ed25519";
      if (!["ed25519", "rsa"].includes(type)) fail("ssh-keygen: use -t ed25519 or -t rsa");
      const file = str(o.f);
      if (!file) fail("usage: ssh-keygen -t ed25519 -f <keyfile>");
      const fp = bytesToB64(randomBytes(32)).replace(/=+$/, "");
      env.files[file!] = utf8(`-----BEGIN OPENSSH PRIVATE KEY-----\n${bytesToB64(randomBytes(96))}\n-----END OPENSSH PRIVATE KEY-----\n`);
      env.files[`${file}.pub`] = utf8(`ssh-${type} AAAAC3NzaC1lZDI1NTE5AAAAI${bytesToB64(randomBytes(24))} admin@saw\n`);
      const out = `Generating public/private ${type} key pair.
Your identification has been saved in ${file}
Your public key has been saved in ${file}.pub
The key fingerprint is:
SHA256:${fp} admin@saw`;
      return { stdout: txt(out), events: [ev({ kind: "keygen", ok: true, info: { file: file!, type } })] };
    },

    "ssh-copy-id": async ({ args, env }) => {
      const { o, pos } = parseOpts(args, ["i"]);
      const key = str(o.i);
      if (!key || !pos[0]) fail("usage: ssh-copy-id -i <key.pub> user@host");
      if (!env.files[key!]) fail(`ssh-copy-id: ERROR: failed to open ID file '${key}': No such file`);
      const dst = resolve(pos[0], "ssh-copy-id");
      const f = flow(s, me(), dst, "tcp", 22);
      if (!f.ok) fail(`ssh: connect to host ${dst.ip} port 22: Connection timed out`);
      s.authorized.push(`${dst.name}:${key!.replace(/\.pub$/, "")}`);
      const out = `/usr/bin/ssh-copy-id: INFO: 1 key(s) remain to be installed
admin@${dst.aliases?.[0] ?? dst.name}'s password: ******** (typed once)

Number of key(s) added: 1

Now try logging into the machine, with: "ssh -i ${key!.replace(/\.pub$/, "")} ${pos[0]}"`;
      return { stdout: txt(out), tone: "ok", events: [ev({ kind: "ssh", ok: true, dst: dst.name, info: { action: "copy-id" } })] };
    },

    ssh: async ({ args }) => {
      const { o, pos } = parseOpts(args, ["i", "J", "p", "l"]);
      const target = pos[0];
      if (!target || !target.includes("@")) fail("usage: ssh [-i key] [-J user@jump] user@host");
      const dst = resolve(target, "ssh");
      const user = target.split("@")[0];
      const jumpQ = str(o.J);
      const src = me();
      let path: string[];
      let f: Flow;
      if (jumpQ) {
        const jump = resolve(jumpQ, "ssh");
        const a = flow(s, src, jump, "tcp", 22);
        const b = flow(s, jump, dst, "tcp", 22);
        f = a.ok ? b : a;
        path = a.ok ? [...a.path, ...b.path.slice(1)] : a.path;
      } else {
        f = flow(s, src, dst, "tcp", 22);
        path = f.path;
      }
      if (!f.ok) {
        return {
          msgs: [errL(`ssh: connect to host ${dst.ip} port 22: Connection timed out`), info(`(${f.why})`)],
          events: [ev({ kind: "ssh", ok: false, src: s.me, dst: dst.name, path, blockedAt: f.blockedAt, info: { action: "login", via: jumpQ ? "jump" : "direct" } })],
        };
      }
      const lines: string[] = [];
      if (!s.knownHosts.includes(dst.name)) {
        s.knownHosts.push(dst.name);
        lines.push(
          `The authenticity of host '${label(dst)}' can't be established.`,
          `ED25519 key fingerprint is SHA256:${toHex(randomBytes(12))}.`,
          "Are you sure you want to continue connecting (yes/no)? yes",
          `Warning: Permanently added '${dst.aliases?.[0] ?? dst.name}' (ED25519) to the list of known hosts.`
        );
      }
      const key = str(o.i);
      const byKey = !!key && s.authorized.includes(`${dst.name}:${key}`);
      lines.push(
        byKey ? `Authenticated to ${dst.aliases?.[0] ?? dst.name} using "publickey" (${key}) — no password needed.` : `${user}@${dst.name}'s password: ******** \nAuthenticated to ${dst.aliases?.[0] ?? dst.name} using "password".`,
        jumpQ ? `(connected through the jump server ${jumpQ})` : "",
        `Welcome to Ubuntu 24.04 LTS (${dst.name})`,
        `${user}@${dst.name}:~$ exit`,
        `Connection to ${dst.aliases?.[0] ?? dst.ip} closed.`
      );
      return {
        stdout: txt(lines.filter(Boolean).join("\n")),
        events: [ev({ kind: "ssh", ok: true, src: s.me, dst: dst.name, path, info: { action: "login", method: byKey ? "publickey" : "password", via: jumpQ ? "jump" : "direct" } })],
      };
    },
  };
}

/* ---------------- help & manuals ---------------- */

export const NET_HELP = `Commands in this lab:
  network    ipcalc  ping  traceroute  nmap
  firewall   iptables  packet-tracer  conntrack
  switch     plug <device> <port>   8021x-login <user> <password>
  web        curl  sensor mode <ids|ips>  lbctl
  vpn        tcpdump -i wan   ipsec up|down|status <conn>
  remote     ssh  ssh-keygen  ssh-copy-id
  files      ls  cat  grep  clear   ·   submit <answer>   man <command>`;

export const NET_MAN: Record<string, string> = {
  ipcalc: "ipcalc <network/prefix>     show the address range of a subnet",
  ping: "ping <host>                 send ICMP echo requests",
  traceroute: "traceroute <host>           show each router hop on the way",
  nmap: "nmap <host>                 list open ports (the host's attack surface)",
  iptables: `iptables -L                                         list firewall rules
iptables -A FORWARD [-s src] [-d dst] -p tcp --dport N -j ACCEPT|DROP   add rule at the END
iptables -I FORWARD ...                             insert rule at the TOP
Rules are checked top to bottom; first match wins; no match → policy DROP.`,
  "packet-tracer": "packet-tracer <src-ip> <dst-ip> <tcp|udp|icmp> [port]   simulate a packet through the firewall",
  conntrack: "conntrack -L                show the stateful firewall's connection table",
  plug: "plug <printer|rogue-laptop> <port>   plug a device into a switch port",
  "8021x-login": "8021x-login <user> <password>   authenticate a laptop with 802.1X (EAP + RADIUS)",
  curl: "curl [-x http://proxy.corp.example:3128] <url>   request a web page",
  sensor: "sensor mode <ids|ips>       IDS = passive copy (alert) · IPS = inline (block)",
  lbctl: "lbctl status | lbctl stop <web1|web2|web3>",
  tcpdump: "tcpdump -i wan              capture packets on the Internet link",
  ipsec: "ipsec up <conn> | ipsec down <conn> | ipsec status   (strongSwan)",
  ssh: "ssh [-i key] [-J user@jump] user@host",
  "ssh-keygen": "ssh-keygen -t ed25519 -f <keyfile>",
  "ssh-copy-id": "ssh-copy-id -i <key.pub> user@host",
};

/* =========================================================
 * Lab shell — a sandboxed Linux-like shell with REAL tools:
 *   coreutils (ls cat echo base64 grep diff …), md5sum/sha*sum,
 *   openssl (enc, genpkey, pkey, pkeyutl, dgst, x509, rand),
 *   john (dictionary attacks), and `submit` for answers.
 * Supports pipes (|) and redirection (> / >>).
 * ========================================================= */

import type { LabEvent, ShellCommand, ShellEnv, TermLine } from "./types";
import {
  b64ToBytes,
  bytesToB64,
  digestHex,
  fromUtf8,
  hexToBytes,
  isText,
  md5,
  opensslDecrypt,
  opensslEncrypt,
  pbkdf2Hex,
  pemBody,
  pemLabel,
  printable,
  publicPemFromPrivate,
  randomBytes,
  rsaDecrypt,
  rsaEncrypt,
  rsaGeneratePrivatePem,
  rsaSign,
  rsaVerify,
  toHex,
  utf8,
  wrapPem,
  type HashAlg,
} from "./crypto";

export interface ShellResult {
  lines: TermLine[];
  events: LabEvent[];
  clear?: boolean;
}

type Cmd = ShellCommand;

export class ShellError extends Error {}
export const fail = (msg: string): never => {
  throw new ShellError(msg);
};

export const info = (text: string): TermLine => ({ kind: "info", text });
export const errL = (text: string): TermLine => ({ kind: "err", text });
export const txt = (s: string) => utf8(s.endsWith("\n") ? s : s + "\n");

/* ---------------- file system ---------------- */

export const norm = (p: string) => p.replace(/^\.\//, "").replace(/^~\//, "").replace(/^\/home\/student\//, "");

export function rf(env: ShellEnv, name: string | undefined, cmd: string): Uint8Array {
  if (!name) return fail(`${cmd}: missing file operand`);
  const n = norm(name);
  if (!(n in env.files)) {
    if (Object.keys(env.files).some((f) => f.startsWith(n.replace(/\/?$/, "/")))) {
      return fail(`${cmd}: ${name}: Is a directory`);
    }
    return fail(`${cmd}: ${name}: No such file or directory`);
  }
  return env.files[n];
}

function input(env: ShellEnv, file: string | undefined, stdin: Uint8Array | null, cmd: string) {
  if (file && file !== "-") return rf(env, file, cmd);
  if (stdin) return stdin;
  return fail(`${cmd}: no input (give a file name or pipe data in)`);
}

export function writeOut(env: ShellEnv, file: string, data: Uint8Array, events: LabEvent[]) {
  env.files[norm(file)] = data;
  events.push({ type: "write", file: norm(file) });
}

/** -flag value parser (openssl style). `valued` lists flags that take a value. */
export function parseOpts(args: string[], valued: string[]) {
  const o: Record<string, string | true> = {};
  const pos: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("-") && a.length > 1) {
      let k = a.replace(/^-+/, "");
      let v: string | undefined;
      if (k.includes("=")) [k, v] = [k.slice(0, k.indexOf("=")), k.slice(k.indexOf("=") + 1)];
      if (v !== undefined) o[k] = v;
      else if (valued.includes(k)) {
        if (i + 1 >= args.length) fail(`option -${k} needs a value`);
        o[k] = args[++i];
      } else o[k] = true;
    } else pos.push(a);
  }
  return { o, pos };
}
export const str = (v: string | true | undefined) => (typeof v === "string" ? v : undefined);

/* ---------------- manual pages ---------------- */

export const MAN: Record<string, string> = {
  ls: "ls [-l] [dir]          list files",
  cat: "cat <file>...           print files (also reads a pipe)",
  head: "head [-n N] <file>      first N lines",
  echo: 'echo [-n] "text"        print text (-n = no trailing newline!)',
  base64: "base64 [-d] [file]      encode / decode base64",
  grep: "grep [-i] [-v] [-c] <pattern> [file]   show matching lines (-c: count them)",
  tail: "tail [-n N] <file>      last N lines",
  sort: "sort [-n] [-r] [file]   sort lines (-n numbers, -r reverse)",
  uniq: "uniq [-c] [file]        merge repeated neighbour lines (-c: count them) — use after sort",
  wc: "wc -l [file]            count lines",
  cut: "cut -d <sep> -f <n> [file]   keep one column, e.g. cut -d ' ' -f 1",
  diff: "diff <a> <b>            show lines that differ",
  cp: "cp <src> <dst>          copy a file",
  rm: "rm <file>               delete a file",
  md5sum: "md5sum <file>|-         MD5 digest (128-bit, broken — do not use for security)",
  sha256sum: "sha256sum <file>|-      SHA-256 digest   e.g.  echo -n hi | sha256sum",
  sha1sum: "sha1sum <file>|-        SHA-1 digest (deprecated)",
  sha512sum: "sha512sum <file>|-      SHA-512 digest",
  openssl: `openssl <command> [options]
  enc      symmetric ciphers   openssl enc -aes-256-cbc -pbkdf2 [-d] [-a] -in <f> -out <f> -k <password>
  genpkey  new private key     openssl genpkey -algorithm RSA [-pkeyopt rsa_keygen_bits:2048] -out <key.pem>
  pkey     key tools           openssl pkey -in <key.pem> -pubout -out <pub.pem>
  pkeyutl  RSA encrypt/decrypt openssl pkeyutl -encrypt -pubin -inkey <pub.pem> -in <f> -out <f>
                               openssl pkeyutl -decrypt -inkey <key.pem> -in <f>
  dgst     hash / sign / verify openssl dgst -sha256 <f>
                               openssl dgst -sha256 -sign <key.pem> -out <f.sig> <f>
                               openssl dgst -sha256 -verify <pub.pem> -signature <f.sig> <f>
  x509     certificates        openssl x509 -in <c.crt> -noout -text | -subject | -issuer | -dates
                               openssl x509 -in <c.crt> -noout -fingerprint -sha256
  rand     random bytes        openssl rand -hex 16
Type "man openssl-enc", "man openssl-pkeyutl", ... for details.`,
  "openssl-enc": `openssl enc -<cipher> [-d] [-a] [-pbkdf2] [-iter N] [-in file] [-out file] (-k pass | -kfile file | -pass pass:<pass>)
  -aes-256-cbc   AES with a 256-bit key (also -aes-128-cbc)
  -d             decrypt (default is encrypt)
  -a / -base64   base64 text instead of binary
  -pbkdf2        derive the key from the password with PBKDF2 (recommended)
A wrong password normally ends with "bad decrypt".`,
  "openssl-genpkey": "openssl genpkey -algorithm RSA [-pkeyopt rsa_keygen_bits:2048] [-out key.pem]\n  creates a PRIVATE key (it also contains the public part).",
  "openssl-pkey": "openssl pkey -in key.pem -pubout [-out pub.pem]\n  extracts the PUBLIC key from a private key so you can share it.",
  "openssl-pkeyutl": `openssl pkeyutl (-encrypt | -decrypt) -inkey <key> [-pubin] [-in file] [-out file]
  -pubin   the key file is a PUBLIC key (without it openssl expects a private key)
RSA can only encrypt small data (a key, a password, a short message).`,
  "openssl-dgst": `openssl dgst -sha256 [file]                                  hash
openssl dgst -sha256 -sign <private.pem> -out <sig> <file>         sign
openssl dgst -sha256 -verify <public.pem> -signature <sig> <file>  verify`,
  "openssl-req": "openssl req -new -key <private.key> -subj \"/CN=<site>\" -out <file.csr>   create a CSR\nopenssl req -in <file.csr> -noout -text                         view a CSR",
  strings: "strings <file>          show readable text hidden inside a binary file",
  "openssl-x509": "openssl x509 -in <cert> -noout [-text] [-subject] [-issuer] [-dates] [-ext subjectAltName] [-fingerprint -sha256]\n  note: -fingerprint uses SHA-1 unless you add -sha256",
  john: `john [--format=<fmt>] --wordlist=<file> <hashes>     dictionary attack
john --show <hashes>                                 show cracked passwords
  formats: raw-md5, raw-sha256, pbkdf2-hmac-sha256 (auto-detected if omitted)`,
  submit: "submit <answer>         submit an answer for the current challenge",
};

const HELP = `Commands available in this lab:
  files     ls  cat  head  tail  echo  cp  rm  grep  diff  base64
  logs      sort  uniq -c  wc -l  cut
  hashing   md5sum  sha1sum  sha256sum  sha512sum
  crypto    openssl (enc · genpkey · pkey · pkeyutl · dgst · x509 · rand)
  cracking  john
  lab       submit <answer>   man <command>   clear

Pipes and redirection work:   echo -n "hi" | sha256sum      cat a.txt > b.txt
Keys: ↑/↓ history · Tab completion · Ctrl+L clear`;

/* ---------------- coreutils ---------------- */

const cmdLs: Cmd = async ({ args, env }) => {
  const { o, pos } = parseOpts(args, []);
  const dir = pos[0] ? norm(pos[0]).replace(/\/?$/, "/") : "";
  const entries = new Map<string, number>();
  for (const [name, data] of Object.entries(env.files)) {
    if (!name.startsWith(dir)) continue;
    const rest = name.slice(dir.length);
    const slash = rest.indexOf("/");
    if (slash === -1) entries.set(rest, data.length);
    else entries.set(rest.slice(0, slash + 1), -1);
  }
  if (pos[0] && !entries.size) fail(`ls: cannot access '${pos[0]}': No such file or directory`);
  const names = [...entries.keys()].sort();
  const out = o.l
    ? names
        .map((n) =>
          entries.get(n)! < 0
            ? `drwxr-xr-x 2 student student  4096 ${n}`
            : `-rw-r--r-- 1 student student ${String(entries.get(n)).padStart(5)} ${n}`
        )
        .join("\n")
    : names.join("   ");
  return { stdout: out ? txt(out) : undefined };
};

const cmdCat: Cmd = async ({ args, env, stdin }) => {
  const events: LabEvent[] = [];
  if (!args.length) return { stdout: input(env, undefined, stdin, "cat") };
  const parts = args.map((a) => {
    events.push({ type: "cat", file: norm(a) });
    return rf(env, a, "cat");
  });
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return { stdout: out, events };
};

const cmdHead: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, ["n"]);
  const n = Number(str(o.n) ?? 10);
  const lines = fromUtf8(input(env, pos[0], stdin, "head")).split("\n").slice(0, n);
  return { stdout: txt(lines.join("\n")) };
};

const toLines = (b: Uint8Array) => {
  const l = fromUtf8(b).split("\n");
  if (l.length && l[l.length - 1] === "") l.pop();
  return l;
};

const cmdTail: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, ["n"]);
  const n = Number(str(o.n) ?? 10);
  return { stdout: txt(toLines(input(env, pos[0], stdin, "tail")).slice(-n).join("\n")) };
};

const cmdSort: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, []);
  const l = toLines(input(env, pos[0], stdin, "sort"));
  const num = (x: string) => parseFloat(x.trim()) || 0;
  l.sort((a, b) => (o.n ? num(a) - num(b) : a.localeCompare(b)));
  if (o.r) l.reverse();
  if (o.rn || o.nr) l.sort((a, b) => num(b) - num(a));
  return { stdout: txt(l.join("\n")) };
};

const cmdUniq: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, []);
  const out: [string, number][] = [];
  for (const x of toLines(input(env, pos[0], stdin, "uniq"))) {
    if (out.length && out[out.length - 1][0] === x) out[out.length - 1][1]++;
    else out.push([x, 1]);
  }
  return { stdout: txt(out.map(([x, n]) => (o.c ? `${String(n).padStart(7)} ${x}` : x)).join("\n")) };
};

const cmdWc: Cmd = async ({ args, env, stdin }) => {
  const { pos } = parseOpts(args, []);
  return { stdout: txt(String(toLines(input(env, pos[0], stdin, "wc")).length)) };
};

const cmdCut: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, ["d", "f"]);
  const d = str(o.d) ?? "\t";
  const fields = (str(o.f) ?? "1").split(",").map((x) => Number(x) - 1);
  const out = toLines(input(env, pos[0], stdin, "cut")).map((l) => {
    const parts = l.split(d);
    return fields.map((i) => parts[i] ?? "").join(d);
  });
  return { stdout: txt(out.join("\n")) };
};

const cmdEcho: Cmd = async ({ args }) => {
  const noNl = args[0] === "-n";
  const s = (noNl ? args.slice(1) : args).join(" ");
  return { stdout: utf8(noNl ? s : s + "\n") };
};

const cmdBase64: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, []);
  const data = input(env, pos[0], stdin, "base64");
  if (o.d || o.decode) {
    try {
      return { stdout: b64ToBytes(fromUtf8(data)) };
    } catch {
      return fail("base64: invalid input");
    }
  }
  return { stdout: txt((bytesToB64(data).match(/.{1,76}/g) ?? []).join("\n")) };
};

const cmdGrep: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, []);
  if (!pos[0]) fail("usage: grep [-i] [-v] <pattern> [file]");
  let re: RegExp;
  try {
    re = new RegExp(pos[0], o.i ? "i" : "");
  } catch {
    re = new RegExp(pos[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), o.i ? "i" : "");
  }
  const lines = fromUtf8(input(env, pos[1], stdin, "grep"))
    .split("\n")
    .filter((l) => l && re.test(l) !== !!o.v);
  const events: LabEvent[] = [
    { type: "grep", pattern: pos[0], file: pos[1] ? norm(pos[1]) : undefined, found: lines.length > 0, lines: lines.slice(0, 20) },
  ];
  if (o.c) return { stdout: txt(String(lines.length)), events };
  return lines.length ? { stdout: txt(lines.join("\n")), events } : { events };
};

const cmdDiff: Cmd = async ({ args, env }) => {
  const [a, b] = args;
  if (!a || !b) fail("usage: diff <file1> <file2>");
  const A = fromUtf8(rf(env, a, "diff")).split("\n");
  const B = fromUtf8(rf(env, b, "diff")).split("\n");
  const out: string[] = [];
  const n = Math.max(A.length, B.length);
  for (let i = 0; i < n; i++) {
    if (A[i] === B[i]) continue;
    if (A[i] !== undefined && B[i] !== undefined) out.push(`${i + 1}c${i + 1}`, `< ${A[i]}`, "---", `> ${B[i]}`);
    else if (A[i] !== undefined) out.push(`${i + 1}d${i}`, `< ${A[i]}`);
    else out.push(`${i}a${i + 1}`, `> ${B[i]}`);
  }
  return {
    stdout: out.length ? txt(out.join("\n")) : undefined,
    events: [{ type: "diff", a: norm(a), b: norm(b), differs: out.length > 0 }],
  };
};

const cmdCp: Cmd = async ({ args, env }) => {
  const [a, b] = args;
  if (!a || !b) fail("usage: cp <source> <dest>");
  const events: LabEvent[] = [];
  writeOut(env, b, rf(env, a, "cp").slice(), events);
  return { events };
};

const cmdRm: Cmd = async ({ args, env }) => {
  for (const a of args) {
    rf(env, a, "rm");
    delete env.files[norm(a)];
  }
  if (!args.length) fail("rm: missing operand");
  return {};
};

const hashCmd =
  (alg: HashAlg): Cmd =>
  async ({ args, env, stdin }) => {
    const targets = args.length ? args : ["-"];
    const out: string[] = [];
    const events: LabEvent[] = [];
    for (const t of targets) {
      const data = input(env, t, stdin, `${alg}sum`);
      const h = await digestHex(alg, data);
      out.push(`${h}  ${t}`);
      events.push({ type: "hash", alg, input: fromUtf8(data), output: h, file: t === "-" ? undefined : norm(t) });
    }
    return { stdout: txt(out.join("\n")), events };
  };

/* ---------------- openssl ---------------- */

function loadKey(env: ShellEnv, file: string | undefined, cmd: string) {
  if (!file) return fail(`${cmd}: no key given (use -inkey <file>)`);
  const pem = fromUtf8(rf(env, file, cmd));
  const label = pemLabel(pem);
  if (!label || !label.includes("KEY")) fail(`Could not read key from ${file} — not a PEM key`);
  return { pem, isPublic: label!.startsWith("PUBLIC") };
}

const opensslEnc: Cmd = async ({ args, env, stdin }) => {
  const { o } = parseOpts(args, ["in", "out", "k", "kfile", "pass", "iter", "md"]);
  const msgs: TermLine[] = [];
  const events: LabEvent[] = [];
  // like real OpenSSL: -kfile <file> / -pass file:<file> take the password from the file's first line
  const fromFile = str(o.kfile) ?? (str(o.pass)?.startsWith("file:") ? str(o.pass)!.slice(5) : undefined);
  const filePass = fromFile ? fromUtf8(rf(env, fromFile, "enc")).split(/\r?\n/)[0].trim() : undefined;
  const cipher = Object.keys(o).find((k) => /^aes-(128|256)-cbc$/.test(k));
  if (!cipher) {
    const other = Object.keys(o).find((k) => /^(des|des3|rc4|bf|aes-\d+-ecb)/.test(k));
    if (other) fail(`enc: -${other} is deprecated/insecure and disabled in this lab — use -aes-256-cbc`);
    fail("enc: choose a cipher, e.g. -aes-256-cbc");
  }
  const keyBits = cipher!.startsWith("aes-128") ? 128 : 256;
  const pass = filePass ?? str(o.k) ?? str(o.pass)?.replace(/^pass:/, "");
  if (!pass) fail("enc: no password given — use -k <password>, -kfile <file> or -pass pass:<password>");
  if (!o.pbkdf2 && !o.iter) {
    msgs.push(info("*** WARNING : deprecated key derivation used.\nUsing -iter or -pbkdf2 would be better."));
  }
  const iter = Number(str(o.iter) ?? 10000);
  const decrypt = !!o.d;
  const b64 = !!(o.a || o.base64);
  let data = input(env, str(o.in), stdin, "enc");
  const inFile = str(o.in) ? norm(str(o.in)!) : undefined;
  const outFile = str(o.out) ? norm(str(o.out)!) : undefined;

  let result: Uint8Array;
  if (decrypt) {
    if (b64) {
      try {
        data = b64ToBytes(fromUtf8(data));
      } catch {
        fail("error reading input file (not valid base64)");
      }
    }
    try {
      result = await opensslDecrypt(data, pass!, keyBits, iter);
    } catch (e) {
      const m = (e as Error).message;
      events.push({ type: "enc", decrypt, ok: false, pass: pass!, inFile, outFile });
      return {
        msgs: [
          ...msgs,
          errL(m === "bad decrypt" ? "bad decrypt\nerror:1C800064:Provider routines::bad decrypt" : `${m}\n(is the input encrypted? did you forget -a?)`),
        ],
        events,
      };
    }
  } else {
    const ct = await opensslEncrypt(data, pass!, keyBits, iter);
    result = b64 ? txt((bytesToB64(ct).match(/.{1,64}/g) ?? []).join("\n")) : ct;
  }

  events.push({
    type: "enc",
    decrypt,
    ok: true,
    pass: pass!,
    inFile,
    outFile,
    plaintext: fromUtf8(decrypt ? result : data),
  });
  if (outFile) {
    writeOut(env, outFile, result, events);
    return { msgs, events };
  }
  return { stdout: result, msgs, events };
};

const opensslGenpkey: Cmd = async ({ args, env }) => {
  const { o } = parseOpts(args, ["algorithm", "out", "pkeyopt"]);
  const alg = str(o.algorithm);
  if (!alg) fail("genpkey: specify -algorithm RSA");
  if (alg!.toUpperCase() !== "RSA") fail(`genpkey: algorithm ${alg} not supported in this lab (use RSA)`);
  const bitsOpt = str(o.pkeyopt)?.match(/^rsa_keygen_bits:(\d+)$/);
  const bits = bitsOpt ? Number(bitsOpt[1]) : 2048;
  if (![1024, 2048, 3072, 4096].includes(bits)) fail("genpkey: rsa_keygen_bits must be 1024, 2048, 3072 or 4096");
  const msgs: TermLine[] = [info("." .repeat(6) + "+++++\n" + "." .repeat(11) + "+++++")];
  if (bits < 2048) msgs.push(info("note: 1024-bit RSA is considered too weak today (use 2048+)."));
  const pem = await rsaGeneratePrivatePem(bits);
  const events: LabEvent[] = [{ type: "genpkey", out: str(o.out) ? norm(str(o.out)!) : undefined }];
  if (str(o.out)) {
    writeOut(env, str(o.out)!, utf8(pem), events);
    return { msgs, events };
  }
  return { stdout: utf8(pem), msgs, events };
};

const opensslPkey: Cmd = async ({ args, env }) => {
  const { o } = parseOpts(args, ["in", "out"]);
  const inFile = str(o.in);
  const { pem, isPublic } = loadKey(env, inFile, "pkey");
  let out = pem;
  const events: LabEvent[] = [];
  if (o.pubout) {
    if (isPublic && !o.pubin) fail(`Could not read private key from ${inFile} (it is a PUBLIC key — use -pubin)`);
    out = isPublic ? pem : await publicPemFromPrivate(pem);
    events.push({ type: "pubout", keyFile: norm(inFile!), out: str(o.out) ? norm(str(o.out)!) : undefined });
  }
  if (str(o.out)) {
    writeOut(env, str(o.out)!, utf8(out), events);
    return { events };
  }
  return { stdout: utf8(out), events };
};

const opensslPkeyutl: Cmd = async ({ args, env, stdin }) => {
  const { o } = parseOpts(args, ["in", "out", "inkey", "pkeyopt"]);
  const keyFile = str(o.inkey);
  const { pem, isPublic } = loadKey(env, keyFile, "pkeyutl");
  const data = input(env, str(o.in), stdin, "pkeyutl");
  const inFile = str(o.in) ? norm(str(o.in)!) : undefined;
  const outFile = str(o.out) ? norm(str(o.out)!) : undefined;
  const events: LabEvent[] = [];
  const kf = norm(keyFile!);

  if (o.pubin && !isPublic) fail(`Could not read public key from ${keyFile} (that is a PRIVATE key — drop -pubin)`);
  if (!o.pubin && isPublic) fail(`Could not read private key from ${keyFile}\n(hint: it is a PUBLIC key — add -pubin)`);

  let result: Uint8Array;
  if (o.encrypt) {
    const pub = isPublic ? pem : await publicPemFromPrivate(pem);
    try {
      result = await rsaEncrypt(data, pub);
    } catch (e) {
      // RSA can only encrypt small data — show it (and let the lab see the attempt)
      events.push({ type: "pkeyutl", decrypt: false, ok: false, keyFile: kf, publicKey: isPublic, inFile, outFile, tooLarge: true, size: data.length });
      return { msgs: [errL(`pkeyutl: ${(e as Error).message}\n(input is ${data.length} bytes — a 2048-bit RSA key can encrypt at most 190 bytes)`)], events };
    }
    events.push({ type: "pkeyutl", decrypt: false, ok: true, keyFile: kf, publicKey: isPublic, inFile, outFile, plaintext: fromUtf8(data) });
  } else if (o.decrypt) {
    if (isPublic) {
      events.push({ type: "pkeyutl", decrypt: true, ok: false, keyFile: kf, publicKey: true, inFile, outFile });
      return { msgs: [errL("A private key is needed for this operation")], events };
    }
    try {
      result = await rsaDecrypt(data, pem);
    } catch {
      events.push({ type: "pkeyutl", decrypt: true, ok: false, keyFile: kf, publicKey: false, inFile, outFile });
      return {
        msgs: [errL("Public Key operation error\n(this private key does not match the public key the data was encrypted with)")],
        events,
      };
    }
    events.push({ type: "pkeyutl", decrypt: true, ok: true, keyFile: kf, publicKey: false, inFile, outFile, plaintext: fromUtf8(result) });
  } else {
    return fail("pkeyutl: choose -encrypt or -decrypt");
  }

  if (outFile) {
    writeOut(env, outFile, result, events);
    return { events };
  }
  return { stdout: result, events };
};

const DGST_ALGS: Record<string, [HashAlg, string]> = {
  md5: ["md5", "MD5"],
  sha1: ["sha1", "SHA1"],
  sha256: ["sha256", "SHA2-256"],
  sha512: ["sha512", "SHA2-512"],
};

const opensslDgst: Cmd = async ({ args, env, stdin }) => {
  const { o, pos } = parseOpts(args, ["sign", "verify", "signature", "out", "prverify"]);
  const algKey = Object.keys(DGST_ALGS).find((k) => o[k]) ?? "sha256";
  const [alg, label] = DGST_ALGS[algKey];
  const file = pos[0];
  const data = input(env, file, stdin, "dgst");
  const events: LabEvent[] = [];

  if (str(o.sign)) {
    if (alg !== "sha256") fail("dgst: use -sha256 for signatures in this lab");
    const { pem, isPublic } = loadKey(env, str(o.sign), "dgst");
    if (isPublic) fail(`Could not read private key from ${str(o.sign)}\n(signing needs the signer's PRIVATE key)`);
    const sig = await rsaSign(data, pem);
    events.push({ type: "sign", file: norm(file ?? "-"), keyFile: norm(str(o.sign)!), out: str(o.out) ? norm(str(o.out)!) : undefined });
    if (str(o.out)) {
      writeOut(env, str(o.out)!, sig, events);
      return { events };
    }
    return { stdout: sig, events };
  }

  if (str(o.verify)) {
    const sigFile = str(o.signature);
    if (!sigFile) fail("dgst: -verify needs -signature <file>");
    const { pem, isPublic } = loadKey(env, str(o.verify), "dgst");
    if (!isPublic) fail(`Could not read public key from ${str(o.verify)}\n(verification uses the signer's PUBLIC key)`);
    let ok = false;
    try {
      ok = await rsaVerify(data, rf(env, sigFile, "dgst"), pem);
    } catch {
      ok = false;
    }
    events.push({ type: "verify", file: norm(file ?? "-"), sigFile: norm(sigFile!), keyFile: norm(str(o.verify)!), ok });
    return ok
      ? { stdout: txt("Verified OK"), tone: "ok", events }
      : { stdout: txt("Verification failure"), tone: "err", events };
  }

  const h = await digestHex(alg, data);
  events.push({ type: "hash", alg, input: fromUtf8(data), output: h, file: file ? norm(file) : undefined });
  return { stdout: txt(`${label}(${file ?? "stdin"})= ${h}`), events };
};

/** Lab certificates are JSON wrapped in a CERTIFICATE PEM block. */
export interface LabCert {
  serial: string;
  issuer: string;
  subject: string;
  notBefore: number;
  notAfter: number;
  san: string[];
  keyBits: number;
  selfSigned: boolean;
  chain: { name: string; trusted: boolean }[];
}

const certDate = (ms: number) => {
  const d = new Date(ms);
  const mon = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return `${mon} ${String(d.getUTCDate()).padStart(2)} ${d.toISOString().slice(11, 19)} ${d.getUTCFullYear()} GMT`;
};

const opensslX509: Cmd = async ({ args, env }) => {
  const { o } = parseOpts(args, ["in", "ext"]);
  const file = str(o.in);
  if (!file) fail("x509: use -in <certificate file>");
  const pem = fromUtf8(rf(env, file, "x509"));
  if (pemLabel(pem) !== "CERTIFICATE") fail(`Could not read certificate from ${file}\nUnable to load certificate`);
  const der = b64ToBytes(pemBody(pem));
  const c = JSON.parse(fromUtf8(der)) as LabCert;
  const out: string[] = [];
  let fingerprint: string | undefined;

  if (o.subject) out.push(`subject=${c.subject}`);
  if (o.issuer) out.push(`issuer=${c.issuer}`);
  if (o.dates) out.push(`notBefore=${certDate(c.notBefore)}`, `notAfter=${certDate(c.notAfter)}`);
  if (o.serial) out.push(`serial=${c.serial.replace(/:/g, "").toUpperCase()}`);
  if (str(o.ext) === "subjectAltName") out.push("X509v3 Subject Alternative Name:", `    ${c.san.map((s) => `DNS:${s}`).join(", ")}`);
  if (o.fingerprint) {
    const alg: HashAlg = o.sha256 ? "sha256" : "sha1";
    fingerprint = (await digestHex(alg, der)).toUpperCase().match(/../g)!.join(":");
    out.push(`${alg} Fingerprint=${fingerprint}`);
  }
  if (o.text) {
    out.push(`Certificate:
    Data:
        Version: 3 (0x2)
        Serial Number: ${c.serial}
        Signature Algorithm: sha256WithRSAEncryption
        Issuer: ${c.issuer}
        Validity
            Not Before: ${certDate(c.notBefore)}
            Not After : ${certDate(c.notAfter)}
        Subject: ${c.subject}
        Subject Public Key Info:
            Public Key Algorithm: rsaEncryption
                Public-Key: (${c.keyBits} bit)
        X509v3 extensions:
            X509v3 Subject Alternative Name:
                ${c.san.map((s) => `DNS:${s}`).join(", ")}
            X509v3 Basic Constraints: critical
                CA:FALSE
    Certification path (as seen by the browser):
        ${c.chain.map((n, i) => `${"   ".repeat(i)}${i ? "└─ " : ""}${n.name}${i === 0 ? (n.trusted ? "   [trusted root ✓]" : "   [NOT a trusted root ✗]") : ""}`).join("\n        ")}`);
  }
  if (!o.noout) out.push(pem.trim());

  return {
    stdout: out.length ? txt(out.join("\n")) : undefined,
    events: [{ type: "x509", file: norm(file!), fingerprint }],
  };
};

const opensslRand: Cmd = async ({ args }) => {
  const { o, pos } = parseOpts(args, []);
  const n = Number(pos[0]);
  if (!n || n > 1024) fail("rand: usage openssl rand -hex <bytes>");
  const b = randomBytes(n);
  return {
    stdout: txt(o.hex ? toHex(b) : o.base64 ? bytesToB64(b) : printable(b)),
    events: [{ type: "rand", bytes: n }],
  };
};

/** Lab CSRs: JSON (subject + public key) inside a CERTIFICATE REQUEST PEM block. */
const opensslReq: Cmd = async ({ args, env }) => {
  const { o } = parseOpts(args, ["key", "subj", "out", "in"]);
  const events: LabEvent[] = [];

  if (o.new) {
    const keyFile = str(o.key);
    if (!keyFile) fail("req: use -key <private key file>");
    const { pem, isPublic } = loadKey(env, keyFile, "req");
    if (isPublic) fail(`req: ${keyFile} is a PUBLIC key — create the CSR from your PRIVATE key (only its public part goes into the CSR)`);
    const subj = str(o.subj);
    if (!subj || !subj.includes("=")) fail('req: add -subj "/CN=<site name>"');
    const subject = subj!.split("/").filter(Boolean).map((x) => x.replace("=", " = ")).join(", ");
    const pub = await publicPemFromPrivate(pem);
    const csr = wrapPem("CERTIFICATE REQUEST", bytesToB64(utf8(JSON.stringify({ subject, publicKey: pemBody(pub) }))));
    const out = str(o.out) ? norm(str(o.out)!) : undefined;
    events.push({ type: "csr", keyFile: norm(keyFile!), subject, out });
    if (out) {
      writeOut(env, out, utf8(csr), events);
      return { events };
    }
    return { stdout: utf8(csr), events };
  }

  const file = str(o.in);
  if (!file) fail('req: create with  -new -key <key> -subj "/CN=..." -out <file.csr>   or view with  -in <file.csr> -noout -text');
  const pem = fromUtf8(rf(env, file, "req"));
  if (pemLabel(pem) !== "CERTIFICATE REQUEST") fail(`req: ${file} is not a certificate request`);
  const csr = JSON.parse(fromUtf8(b64ToBytes(pemBody(pem)))) as { subject: string; publicKey: string };
  const mod = toHex(b64ToBytes(csr.publicKey).slice(33, 51)).match(/../g)!.join(":");
  events.push({ type: "csr-view", file: norm(file!), subject: csr.subject });
  return {
    stdout: txt(`Certificate Request:
    Data:
        Version: 1 (0x0)
        Subject: ${csr.subject}
        Subject Public Key Info:
            Public Key Algorithm: rsaEncryption
                Public-Key: (2048 bit)
                Modulus: ${mod}:...
    Signature Algorithm: sha256WithRSAEncryption
    (contains your PUBLIC key only — the private key never leaves your computer)`),
    events,
  };
};

const OPENSSL_SUB: Record<string, Cmd> = {
  req: opensslReq,
  enc: opensslEnc,
  genpkey: opensslGenpkey,
  pkey: opensslPkey,
  pkeyutl: opensslPkeyutl,
  dgst: opensslDgst,
  x509: opensslX509,
  rand: opensslRand,
};

const cmdOpenssl: Cmd = async (io) => {
  const [sub, ...rest] = io.args;
  if (!sub || sub === "help") return { stdout: txt(MAN.openssl) };
  if (sub === "version") return { stdout: txt("OpenSSL 3.0.13 30 Jan 2024 (Al-Salam lab sandbox)") };
  // `openssl aes-256-cbc ...` shorthand
  if (/^aes-(128|256)-cbc$/.test(sub)) return opensslEnc({ ...io, args: [`-${sub}`, ...rest] });
  const fn = OPENSSL_SUB[sub];
  if (!fn) return fail(`Invalid command '${sub}'; type "openssl help" for a list.`);
  return fn({ ...io, args: rest });
};

/* ---------------- john the ripper ---------------- */

type JohnFormat = "raw-md5" | "raw-sha256" | "pbkdf2-hmac-sha256";
const FORMAT_LABEL: Record<JohnFormat, string> = {
  "raw-md5": "Raw-MD5 [MD5 128/128 SSE2 4x3]",
  "raw-sha256": "Raw-SHA256 [SHA256 128/128 SSE2 4x]",
  "pbkdf2-hmac-sha256": "PBKDF2-HMAC-SHA256 [PBKDF2-SHA256 128/128 SSE2 4x]",
};

function detectFormat(hash: string): JohnFormat | null {
  if (hash.startsWith("$pbkdf2-sha256$")) return "pbkdf2-hmac-sha256";
  if (/^[a-f0-9]{32}$/i.test(hash)) return "raw-md5";
  if (/^[a-f0-9]{64}$/i.test(hash)) return "raw-sha256";
  return null;
}

const cmdJohn: Cmd = async ({ args, env }) => {
  const { o, pos } = parseOpts(args, []);
  const file = pos[0];
  if (!file) fail(MAN.john);
  const rows = fromUtf8(rf(env, file, "john"))
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf(":");
      return { user: l.slice(0, i), hash: l.slice(i + 1) };
    });

  if (o.show) {
    const cracked = rows.filter((r) => env.meta[`pot:${r.hash}`] !== undefined);
    return {
      stdout: txt(
        [...cracked.map((r) => `${r.user}:${env.meta[`pot:${r.hash}`]}`), "", `${cracked.length} password hashes cracked, ${rows.length - cracked.length} left`].join("\n")
      ),
    };
  }

  const wl = str(o.wordlist);
  if (!wl) fail("john: give a dictionary with --wordlist=<file>");
  const words = fromUtf8(rf(env, wl, "john")).split("\n").map((w) => w.trim()).filter(Boolean);

  const detected = rows.length ? detectFormat(rows[0].hash) : null;
  const requested = (str(o.format)?.toLowerCase() as JohnFormat | undefined) ?? detected;
  if (!requested || !(requested in FORMAT_LABEL)) fail(`Unknown ciphertext format name requested (${str(o.format) ?? "?"})`);
  const format = requested as JohnFormat;
  const targets = rows.filter((r) => detectFormat(r.hash) === format);
  if (!targets.length) return { msgs: [errL("No password hashes loaded (see FAQ)")] };

  const salted = format === "pbkdf2-hmac-sha256";
  const msgs: TermLine[] = [];
  if (!str(o.format)) msgs.push(info(`Warning: detected hash type "${format}"`));
  const head = [
    "Using default input encoding: UTF-8",
    `Loaded ${targets.length} password hash${targets.length === 1 ? "" : "es"} with ${salted ? `${targets.length} different salts` : "no different salts"} (${FORMAT_LABEL[format]})`,
  ];
  if (salted) head.push(`Cost 1 (iteration count) is ${targets[0].hash.split("$")[2]} for all loaded hashes`);
  head.push("Press 'q' or Ctrl-C to abort, almost any other key for status");

  const cracked: { user: string; password: string }[] = [];
  let guesses = 0;
  const t0 = performance.now();

  if (!salted) {
    const want = new Map<string, string[]>();
    for (const t of targets) want.set(t.hash.toLowerCase(), [...(want.get(t.hash.toLowerCase()) ?? []), t.user]);
    for (const w of words) {
      guesses++;
      const h = format === "raw-md5" ? md5(w) : await digestHex("sha256", w);
      const users = want.get(h);
      if (users) {
        users.forEach((u) => cracked.push({ user: u, password: w }));
        env.meta[`pot:${h}`] = w;
        want.delete(h);
      }
    }
  } else {
    for (const t of targets) {
      const [, , iter, saltHex, hashHex] = t.hash.split("$");
      for (const w of words) {
        guesses++;
        if ((await pbkdf2Hex(w, hexToBytes(saltHex), Number(iter))) === hashHex) {
          cracked.push({ user: t.user, password: w });
          env.meta[`pot:${t.hash}`] = w;
          break;
        }
      }
    }
  }

  let ms = performance.now() - t0;
  // Fast hashes finish too quickly to time — benchmark ~50 ms for an honest guesses/s figure.
  if (!salted && ms < 50) {
    let n = 0;
    const b0 = performance.now();
    while (performance.now() - b0 < 50) {
      const w = words[n++ % words.length];
      if (format === "raw-md5") md5(w);
      else await digestHex("sha256", w);
    }
    ms = (guesses / n) * (performance.now() - b0);
  }
  const secs = Math.max(ms / 1000, 0.000001);
  const rate = Math.round(guesses / secs);
  const elapsed = new Date(ms).toISOString().slice(11, 19);
  const out = [
    ...head,
    ...cracked.map((c) => `${c.password.padEnd(16)} (${c.user})`),
    `${cracked.length}g 0:${elapsed} DONE — ${guesses.toLocaleString()} guesses in ${secs.toFixed(2)}s (${rate.toLocaleString()} guesses/s)`,
    'Use the "--show" option to display all of the cracked passwords reliably',
    "Session completed.",
  ];

  return {
    stdout: txt(out.join("\n")),
    msgs,
    events: [{ type: "john", file: norm(file!), format, cracked, total: targets.length, guesses, ms }],
  };
};

/* ---------------- dispatcher ---------------- */

const COMMANDS: Record<string, Cmd> = {
  ls: cmdLs,
  cat: cmdCat,
  head: cmdHead,
  echo: cmdEcho,
  base64: cmdBase64,
  grep: cmdGrep,
  tail: cmdTail,
  sort: cmdSort,
  uniq: cmdUniq,
  wc: cmdWc,
  cut: cmdCut,
  diff: cmdDiff,
  cp: cmdCp,
  rm: cmdRm,
  md5sum: hashCmd("md5"),
  sha1sum: hashCmd("sha1"),
  sha256sum: hashCmd("sha256"),
  sha512sum: hashCmd("sha512"),
  openssl: cmdOpenssl,
  john: cmdJohn,
  strings: async ({ args, env, stdin }) => {
    const data = input(env, args[0], stdin, "strings");
    const found: string[] = [];
    let cur = "";
    for (const b of data) {
      if (b >= 32 && b < 127) cur += String.fromCharCode(b);
      else {
        if (cur.length >= 4) found.push(cur);
        cur = "";
      }
    }
    if (cur.length >= 4) found.push(cur);
    return {
      stdout: found.length ? txt(found.join("\n")) : undefined,
      events: args[0] ? [{ type: "strings", file: norm(args[0]), found: found.slice(0, 30) }] : [],
    };
  },
  pwd: async () => ({ stdout: txt("/home/student") }),
  whoami: async () => ({ stdout: txt("student") }),
  help: async ({ env }) => ({ stdout: txt(env.help ?? HELP) }),
  man: async ({ args, env }) => {
    const key = args.join("-");
    const page = env.manPages?.[key] ?? env.manPages?.[args[0] ?? ""] ?? MAN[key] ?? MAN[args[0] ?? ""];
    return page ? { stdout: txt(page) } : fail(`No manual entry for ${args.join(" ") || "?"}`);
  },
  clear: async () => ({ clear: true }),
  submit: async ({ args }) => {
    if (!args.length) fail("usage: submit <answer>");
    return { events: [{ type: "submit", value: args.join(" ").trim() }] };
  },
};

export const SHELL_COMMANDS = Object.keys(COMMANDS);
/** A built-in command, so a lab can wrap it (e.g. add an event) without re-implementing it. */
export const builtinCommand = (name: string) => COMMANDS[name];

type Tok = { v: string; q: boolean };

function tokenize(line: string): Tok[] {
  const out: Tok[] = [];
  let cur = "";
  let quote: string | null = null;
  let quoted = false;
  let has = false;
  const push = () => {
    if (has) out.push({ v: cur, q: quoted });
    cur = "";
    quoted = false;
    has = false;
  };
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"' && (line[i + 1] === '"' || line[i + 1] === "\\")) cur += line[++i];
      else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      quoted = true;
      has = true;
    } else if (/\s/.test(ch)) push();
    else if (ch === "|" || ch === ">") {
      push();
      if (ch === ">" && line[i + 1] === ">") {
        out.push({ v: ">>", q: false });
        i++;
      } else out.push({ v: ch, q: false });
    } else {
      cur += ch;
      has = true;
    }
  }
  if (quote) throw new ShellError("bash: unexpected EOF while looking for matching quote");
  push();
  return out;
}

export async function runCommand(line: string, env: ShellEnv): Promise<ShellResult> {
  const lines: TermLine[] = [];
  const events: LabEvent[] = [];

  try {
    let toks = tokenize(line.trim());
    if (!toks.length) return { lines, events };

    let redirect: { file: string; append: boolean } | null = null;
    const r = toks.findIndex((t) => !t.q && (t.v === ">" || t.v === ">>"));
    if (r !== -1) {
      const target = toks[r + 1];
      if (!target || (!target.q && ["|", ">", ">>"].includes(target.v))) {
        throw new ShellError("bash: syntax error near unexpected token `newline'");
      }
      redirect = { file: target.v, append: toks[r].v === ">>" };
      toks = toks.slice(0, r);
    }

    const segments: string[][] = [[]];
    for (const t of toks) {
      if (!t.q && t.v === "|") segments.push([]);
      else segments[segments.length - 1].push(t.v);
    }
    if (segments.some((s) => !s.length)) throw new ShellError("bash: syntax error near unexpected token `|'");

    let stdin: Uint8Array | null = null;
    let tone: "ok" | "err" | undefined;
    for (const [name, ...args] of segments) {
      const fn = env.commands?.[name] ?? COMMANDS[name];
      if (!fn) throw new ShellError(`bash: ${name}: command not found`);
      const res = await fn({ args, stdin, env });
      if (res.clear) return { lines: [], events, clear: true };
      lines.push(...(res.msgs ?? []));
      events.push(...(res.events ?? []));
      stdin = res.stdout ?? new Uint8Array();
      tone = res.tone;
    }

    if (redirect) {
      const prev = redirect.append ? env.files[norm(redirect.file)] ?? new Uint8Array() : new Uint8Array();
      const data = new Uint8Array(prev.length + (stdin?.length ?? 0));
      data.set(prev);
      if (stdin) data.set(stdin, prev.length);
      writeOut(env, redirect.file, data, events);
    } else if (stdin && stdin.length) {
      let text = isText(stdin) ? fromUtf8(stdin) : printable(stdin);
      if (text.endsWith("\n")) text = text.slice(0, -1);
      if (text.length > 20000) text = text.slice(0, 20000) + "\n… (output truncated)";
      lines.push({ kind: tone ?? "out", text });
    }
  } catch (e) {
    if (e instanceof ShellError) lines.push(errL(e.message));
    else lines.push(errL(`error: ${(e as Error)?.message ?? e}`));
  }

  return { lines, events };
}

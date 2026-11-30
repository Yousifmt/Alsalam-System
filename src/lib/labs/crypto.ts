/* =========================================================
 * Real cryptography for the labs (browser Web Crypto API).
 *
 * `opensslEncrypt` / `opensslDecrypt` produce the same format as
 *   openssl enc -aes-256-cbc -pbkdf2   (Salted__ + salt + ciphertext)
 * so what students type here works on a real Linux machine.
 *
 * MD5 is implemented by hand because Web Crypto omits it
 * (it is insecure — which is exactly what the lab shows).
 * ========================================================= */

const te = new TextEncoder();
const td = new TextDecoder("utf-8", { fatal: false });

export const utf8 = (s: string): Uint8Array<ArrayBuffer> => te.encode(s) as Uint8Array<ArrayBuffer>;
export const fromUtf8 = (b: Uint8Array) => td.decode(b);

export function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/* ---------------- encoding helpers ---------------- */

export function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const toHex = (b: Uint8Array | ArrayBuffer) =>
  Array.from(b instanceof Uint8Array ? b : new Uint8Array(b))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");

export function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

/** True if the bytes look like readable UTF-8 text. */
export function isText(b: Uint8Array): boolean {
  const s = td.decode(b);
  if (s.includes("�")) return false;
  return !/[\u0000-\u0008\u000E-\u001F]/.test(s);
}

/** Show bytes as text; unprintable bytes become "·" (what binary looks like in `cat`). */
export function printable(b: Uint8Array): string {
  return td.decode(b).replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F�]/g, "·");
}

export function wrapPem(label: string, b64: string): string {
  const lines = b64.match(/.{1,64}/g) ?? [];
  return [`-----BEGIN ${label}-----`, ...lines, `-----END ${label}-----`].join("\n") + "\n";
}

export function pemLabel(pem: string): string | null {
  const m = pem.match(/-----BEGIN ([A-Z0-9 ]+)-----/);
  return m ? m[1] : null;
}

export function pemBody(pem: string): string {
  return pem.replace(/-----(BEGIN|END) [A-Z0-9 ]+-----/g, "").replace(/\s+/g, "");
}

export const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/* ---------------- hashing ---------------- */

export type HashAlg = "md5" | "sha1" | "sha256" | "sha512";

export async function digestHex(alg: HashAlg, data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? utf8(data) : data;
  if (alg === "md5") return md5(bytes);
  const name = alg === "sha1" ? "SHA-1" : alg === "sha256" ? "SHA-256" : "SHA-512";
  return toHex(await crypto.subtle.digest(name, bytes as Uint8Array<ArrayBuffer>));
}

export function md5(data: Uint8Array | string): string {
  const bytes = typeof data === "string" ? utf8(data) : data;
  const K = new Array<number>(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const len = bytes.length;
  const nBlocks = ((len + 8) >>> 6) + 1;
  const w = new Uint32Array(nBlocks * 16);
  for (let i = 0; i < len; i++) w[i >> 2] |= bytes[i] << ((i % 4) * 8);
  w[len >> 2] |= 0x80 << ((len % 4) * 8);
  const bitLen = len * 8;
  w[nBlocks * 16 - 2] = bitLen >>> 0;
  w[nBlocks * 16 - 1] = Math.floor(bitLen / 2 ** 32);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let blk = 0; blk < nBlocks; blk++) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const tmp = D;
      D = C;
      C = B;
      const sum = (A + F + K[i] + w[blk * 16 + g]) >>> 0;
      B = (B + ((sum << S[i]) | (sum >>> (32 - S[i])))) >>> 0;
      A = tmp;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  return [a0, b0, c0, d0]
    .map((v) => {
      let s = "";
      for (let i = 0; i < 4; i++) s += ((v >>> (i * 8)) & 0xff).toString(16).padStart(2, "0");
      return s;
    })
    .join("");
}

/** PBKDF2-HMAC-SHA256 → hex (key stretching). */
export async function pbkdf2Hex(password: string, salt: Uint8Array, iterations: number, bytes = 32) {
  const base = await crypto.subtle.importKey("raw", utf8(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as Uint8Array<ArrayBuffer>, iterations, hash: "SHA-256" },
    base,
    bytes * 8
  );
  return toHex(bits);
}

/* ---------------- AES (OpenSSL `enc -pbkdf2` compatible) ---------------- */

const MAGIC = utf8("Salted__");

async function deriveKeyIv(pass: string, salt: Uint8Array, keyBytes: number, iter: number) {
  const base = await crypto.subtle.importKey("raw", utf8(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: salt as Uint8Array<ArrayBuffer>, iterations: iter, hash: "SHA-256" },
      base,
      (keyBytes + 16) * 8
    )
  );
  const key = await crypto.subtle.importKey("raw", bits.slice(0, keyBytes), "AES-CBC", false, [
    "encrypt",
    "decrypt",
  ]);
  return { key, iv: bits.slice(keyBytes) };
}

export async function opensslEncrypt(plain: Uint8Array, pass: string, keyBits = 256, iter = 10000) {
  const salt = randomBytes(8);
  const { key, iv } = await deriveKeyIv(pass, salt, keyBits / 8, iter);
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-CBC", iv }, key, plain as Uint8Array<ArrayBuffer>)
  );
  return concat(MAGIC, salt, ct);
}

/** Throws "bad decrypt" on a wrong password — exactly like OpenSSL. */
export async function opensslDecrypt(data: Uint8Array, pass: string, keyBits = 256, iter = 10000) {
  if (data.length < 32 || fromUtf8(data.slice(0, 8)) !== "Salted__") {
    throw new Error("bad magic number");
  }
  const salt = data.slice(8, 16);
  const { key, iv } = await deriveKeyIv(pass, salt, keyBits / 8, iter);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-CBC", iv }, key, data.slice(16)));
  } catch {
    throw new Error("bad decrypt");
  }
}

/* ---------------- RSA ---------------- */

const OAEP = { name: "RSA-OAEP", hash: "SHA-256" } as const;
const SIGN = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as const;

export async function rsaGeneratePrivatePem(bits = 2048): Promise<string> {
  const pair = await crypto.subtle.generateKey(
    { ...OAEP, modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ["encrypt", "decrypt"]
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  return wrapPem("PRIVATE KEY", bytesToB64(pkcs8));
}

/** Extract the public key from a private key (like `openssl pkey -pubout`). */
export async function publicPemFromPrivate(privatePem: string): Promise<string> {
  const priv = await crypto.subtle.importKey("pkcs8", b64ToBytes(pemBody(privatePem)), OAEP, true, ["decrypt"]);
  const jwk = await crypto.subtle.exportKey("jwk", priv);
  const pub = await crypto.subtle.importKey(
    "jwk",
    { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RSA-OAEP-256", ext: true },
    OAEP,
    true,
    ["encrypt"]
  );
  return wrapPem("PUBLIC KEY", bytesToB64(new Uint8Array(await crypto.subtle.exportKey("spki", pub))));
}

export async function rsaEncrypt(plain: Uint8Array, publicPem: string) {
  const key = await crypto.subtle.importKey("spki", b64ToBytes(pemBody(publicPem)), OAEP, false, ["encrypt"]);
  try {
    return new Uint8Array(await crypto.subtle.encrypt(OAEP, key, plain as Uint8Array<ArrayBuffer>));
  } catch {
    throw new Error("data too large for key size (RSA can only encrypt small data)");
  }
}

export async function rsaDecrypt(data: Uint8Array, privatePem: string) {
  const key = await crypto.subtle.importKey("pkcs8", b64ToBytes(pemBody(privatePem)), OAEP, false, ["decrypt"]);
  return new Uint8Array(await crypto.subtle.decrypt(OAEP, key, data as Uint8Array<ArrayBuffer>));
}

export async function rsaSign(data: Uint8Array, privatePem: string) {
  const key = await crypto.subtle.importKey("pkcs8", b64ToBytes(pemBody(privatePem)), SIGN, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign(SIGN, key, data as Uint8Array<ArrayBuffer>));
}

export async function rsaVerify(data: Uint8Array, sig: Uint8Array, publicPem: string) {
  const key = await crypto.subtle.importKey("spki", b64ToBytes(pemBody(publicPem)), SIGN, false, ["verify"]);
  return crypto.subtle.verify(SIGN, key, sig as Uint8Array<ArrayBuffer>, data as Uint8Array<ArrayBuffer>);
}

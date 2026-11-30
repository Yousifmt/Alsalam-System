/* =========================================================
 * Lab: Crypto Workshop (Security+ SY0-701 — Lesson 3)
 * Follows the lesson in order. Every step = one concept + one
 * command that applies it. Students only fill <highlighted> words.
 * All organisations and domains are fictional (.example).
 * ========================================================= */

import type { LabDefinition, LabEvent, ShellEnv } from "./types";
import {
  bytesToB64,
  digestHex,
  fromUtf8,
  md5,
  pbkdf2Hex,
  publicPemFromPrivate,
  randomBytes,
  rsaGeneratePrivatePem,
  rsaSign,
  toHex,
  utf8,
  wrapPem,
} from "./crypto";
import type { LabCert } from "./shell";

/* ---------------- helpers ---------------- */

const is = <T extends LabEvent["type"]>(e: LabEvent, t: T): e is Extract<LabEvent, { type: T }> =>
  e.type === t;

const ans = (s: string) => s.trim().toLowerCase().replace(/^\.\//, "").replace(/\s+/g, " ");
const submitted = (e: LabEvent, ...accepted: string[]) =>
  is(e, "submit") && accepted.map(ans).includes(ans(e.value));

function fs(files: Record<string, string | Uint8Array>, meta: Record<string, string> = {}): ShellEnv {
  const out: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(files)) out[k] = typeof v === "string" ? utf8(v) : v;
  return { files: out, meta };
}

async function keyPair() {
  const priv = await rsaGeneratePrivatePem(2048);
  return { priv, pub: await publicPemFromPrivate(priv) };
}

const DAY = 86_400_000;
const certPem = (c: LabCert) => wrapPem("CERTIFICATE", bytesToB64(utf8(JSON.stringify(c))));

const WORDLIST = [
  "123456", "password", "12345678", "qwerty", "abc123", "111111", "iloveyou", "monkey",
  "dragon", "letmein", "football", "shadow", "master", "sunshine", "welcome", "welcome1",
  "admin", "admin123", "passw0rd", "superman", "kuwait2024", "Kuwait123", "qwerty123",
  "starwars", "freedom", "Winter2023", "Spring2024", "Summer2023", "Summer2024", "changeme",
];
const USERS: [string, string][] = [
  ["ahmed", "Summer2024"],
  ["sara", "Summer2024"],
  ["omar", "123456"],
  ["fatima", "T!ger#Moon_88"],
  ["ali", "admin123"],
];

/* ======================================================== */

export const cryptoWorkshop: LabDefinition = {
  id: "crypto-workshop",
  version: 3,
  title: "Crypto Workshop",
  description:
    "Lesson 3 step by step: encryption, keys, hashing, signatures, certificates, password storage and obfuscation — with real tools.",
  lesson: "Lesson 3 · Cryptographic Solutions",
  durationMin: 50,
  challenges: [
    /* ================================================ 1 · 3A */
    {
      id: "symmetric",
      title: "Symmetric Encryption",
      concepts: ["Plaintext", "Ciphertext", "Advanced Encryption Standard (AES)", "Key length"],
      concept: "Encryption turns readable plaintext into ciphertext using a key. Symmetric = the SAME key encrypts and decrypts.",
      story: "Encrypt a message with the Advanced Encryption Standard (AES), decrypt it, and see what happens with the wrong key.",
      tasks: [
        {
          id: "s1",
          text: "Read the plaintext",
          guide: "Plaintext = normal readable data.",
          cmds: [{ cmd: "cat message.txt" }],
          check: (_e, { mem }) => mem.has("cat:message.txt"),
        },
        {
          id: "s2",
          text: "Encrypt it with AES-256",
          guide: "Plaintext + key → ciphertext.",
          cmds: [
            {
              cmd: "openssl enc -aes-256-cbc -pbkdf2 -a -in message.txt -out message.enc -k <key>",
              note: "key: choose any password, e.g. Blue42",
            },
          ],
          check: (e) => is(e, "enc") && !e.decrypt && e.ok && e.outFile === "message.enc",
        },
        {
          id: "s3",
          text: "Look at the ciphertext",
          guide: "Ciphertext is unreadable without the key.",
          cmds: [{ cmd: "cat message.enc" }],
          check: (_e, { mem }) => mem.has("cat:message.enc"),
        },
        {
          id: "s4",
          text: "Decrypt with the same key",
          guide: "Symmetric: the SAME key brings the plaintext back.",
          cmds: [
            { cmd: "openssl enc -d -aes-256-cbc -pbkdf2 -a -in message.enc -k <key>", note: "key: the one you used above" },
          ],
          check: (e) => is(e, "enc") && e.decrypt && e.ok && e.inFile === "message.enc",
        },
        {
          id: "s5",
          text: "Try a wrong key",
          guide: "Without the right key, decryption fails.",
          cmds: [
            { cmd: "openssl enc -d -aes-256-cbc -pbkdf2 -a -in message.enc -k <key>", note: "key: something different" },
          ],
          check: (e) => is(e, "enc") && e.decrypt && !e.ok && e.inFile === "message.enc",
        },
        {
          id: "s6",
          text: "Compare key lengths",
          guide: "A longer key = far more possible keys. 16 bytes = 128-bit, 32 bytes = 256-bit.",
          cmds: [{ cmd: "openssl rand -hex <bytes>", note: "run twice: bytes = 16, then 32" }],
          check: (_e, { mem }) => mem.has("rand:16") && mem.has("rand:32"),
        },
      ],
      hints: ["A wrong key gives \"bad decrypt\" — that is the expected result in step 5."],
      tools: [],
      starters: [],
      question: {
        prompt: "In symmetric encryption, which key decrypts the data?",
        options: ["A public key", "The same key used to encrypt", "A private key", "No key is needed"],
        correctIndex: 1,
        explanation: "Symmetric = one shared key for both. It is fast, but sharing that key safely is the hard part.",
      },
      setup: async () => fs({ "message.txt": "Meet me at the library at 5 PM.\n" }),
    },

    /* ================================================ 2 · 3A */
    {
      id: "asymmetric",
      title: "Asymmetric Encryption",
      concepts: ["Public key", "Private key", "Rivest–Shamir–Adleman (RSA)"],
      concept: "Asymmetric = a key PAIR. The public key is shared with everyone; the private key is kept secret.",
      story: "Create Bob's key pair, send him a secret, and see which key can open it.",
      tasks: [
        {
          id: "a1",
          text: "Create a private key",
          guide: "Every key pair starts with a private key. Keep it secret.",
          cmds: [{ cmd: "openssl genpkey -algorithm RSA -out <name>.key", note: "name: bob" }],
          check: (e) => is(e, "genpkey") && e.out === "bob.key",
        },
        {
          id: "a2",
          text: "Extract the public key",
          guide: "The public key comes from the private key and can be shared freely.",
          cmds: [{ cmd: "openssl pkey -in bob.key -pubout -out <name>.pub", note: "name: bob" }],
          check: (e) => is(e, "pubout") && e.keyFile === "bob.key" && e.out === "bob.pub",
        },
        {
          id: "a3",
          text: "Encrypt with the PUBLIC key",
          guide: "To send Bob a secret, lock it with Bob's public key.",
          cmds: [
            { cmd: "openssl pkeyutl -encrypt -pubin -inkey <key> -in secret.txt -out secret.bin", note: "key: bob.pub" },
          ],
          check: (e) => is(e, "pkeyutl") && !e.decrypt && e.ok && e.keyFile === "bob.pub",
        },
        {
          id: "a4",
          text: "Try to decrypt with the public key",
          guide: "A public key can NOT decrypt — that is why it is safe to share.",
          cmds: [{ cmd: "openssl pkeyutl -decrypt -pubin -inkey bob.pub -in secret.bin" }],
          check: (e) => is(e, "pkeyutl") && e.decrypt && e.publicKey,
        },
        {
          id: "a5",
          text: "Decrypt with the PRIVATE key",
          guide: "Only the matching private key can open it.",
          cmds: [{ cmd: "openssl pkeyutl -decrypt -inkey <key> -in secret.bin", note: "key: bob.key" }],
          check: (e) => is(e, "pkeyutl") && e.decrypt && e.ok,
        },
      ],
      hints: [".key = private (keep it), .pub = public (share it)."],
      tools: [],
      starters: [],
      question: {
        prompt: "Alice sends Bob a secret. Which key does she encrypt with?",
        options: ["Alice's private key", "Alice's public key", "Bob's public key", "Bob's private key"],
        correctIndex: 2,
        explanation: "Encrypt with the receiver's public key — only Bob's private key can open it.",
      },
      setup: async () => fs({ "secret.txt": "The exam is on Sunday.\n" }),
    },

    /* ================================================ 3 · 3A */
    {
      id: "hashing",
      title: "Hashing",
      concepts: ["Secure Hash Algorithm (SHA-256)", "Message Digest 5 (MD5)", "Integrity"],
      concept: "A hash is a one-way, fixed-length fingerprint of data. Same input → same hash. Any change → a different hash.",
      story: "Hash some text and files, then use a hash to check a download.",
      tasks: [
        {
          id: "h1",
          text: "Hash a word",
          guide: "The same input always gives the same hash.",
          cmds: [{ cmd: "echo -n <word> | sha256sum", note: "word: hello" }],
          check: (e) => is(e, "hash") && e.alg === "sha256" && e.input === "hello",
        },
        {
          id: "h2",
          text: "Change one letter",
          guide: "A tiny change gives a completely different hash (avalanche effect).",
          cmds: [{ cmd: "echo -n <word> | sha256sum", note: "word: Hello" }],
          check: (e) => is(e, "hash") && e.alg === "sha256" && e.input === "Hello",
        },
        {
          id: "h3",
          text: "Hash a big file",
          guide: "Fixed length: a big file still gives a 64-character Secure Hash Algorithm (SHA-256) hash.",
          cmds: [{ cmd: "sha256sum <file>", note: "file: big_file.txt" }],
          check: (_e, { mem }) => mem.has("hashed:sha256:big_file.txt"),
        },
        {
          id: "h4",
          text: "Compare with Message Digest 5 (MD5)",
          guide: "MD5 is shorter (128-bit) and broken — use SHA-256 instead.",
          cmds: [{ cmd: "md5sum <file>", note: "file: big_file.txt" }],
          check: (_e, { mem }) => mem.has("hashed:md5:big_file.txt"),
        },
        {
          id: "h5",
          text: "Check a download",
          guide: "Integrity: a download is genuine if its hash equals the official hash.",
          cmds: [
            { cmd: "cat official_hash.txt" },
            { cmd: "sha256sum download_A.iso download_B.iso" },
            { cmd: "submit <file>", note: "the download whose hash matches" },
          ],
          check: (e) => submitted(e, "download_B.iso"),
        },
      ],
      hints: ["echo -n prints the word without a newline, so only the word is hashed."],
      tools: [],
      starters: [],
      question: {
        prompt: "One character changed in a file. What happens to its Secure Hash Algorithm (SHA-256) hash?",
        options: ["Nothing", "Only one character changes", "It changes completely", "It gets shorter"],
        correctIndex: 2,
        explanation: "Any change gives a completely different hash. That is how hashes prove integrity.",
      },
      setup: async () => {
        const iso = "LINUX-INSTALLER v2.4 build 7781\n" + "data-block ".repeat(60) + "\n";
        const official = await digestHex("sha256", iso);
        const para =
          "Security+ notes. Hashing gives a fixed-length digest. Encryption keeps data confidential. Signatures prove who sent a message.\n";
        return fs(
          {
            "big_file.txt": para.repeat(40),
            "official_hash.txt": `Official SHA-256 of the installer:\n${official}\n`,
            "download_A.iso": iso.replace("build 7781", "build 7781-mod"),
            "download_B.iso": iso,
          },
          { official }
        );
      },
    },

    /* ================================================ 4 · 3A */
    {
      id: "signatures",
      title: "Digital Signatures",
      concepts: ["Integrity", "Authentication", "Non-repudiation"],
      concept: "A digital signature = the document's hash signed with the sender's PRIVATE key. Anyone checks it with the sender's PUBLIC key.",
      story: "Sign a contract as Alice, verify it, then tamper with it.",
      tasks: [
        {
          id: "d1",
          text: "Sign the contract",
          guide: "Alice signs with HER private key.",
          cmds: [{ cmd: "openssl dgst -sha256 -sign <key> -out contract.sig contract.txt", note: "key: alice.key" }],
          check: (e) => is(e, "sign") && e.file === "contract.txt" && e.keyFile === "alice.key",
        },
        {
          id: "d2",
          text: "Verify the signature",
          guide: "Anyone verifies with Alice's public key.",
          cmds: [
            { cmd: "openssl dgst -sha256 -verify <key> -signature contract.sig contract.txt", note: "key: alice.pub" },
          ],
          check: (e) => is(e, "verify") && e.file === "contract.txt" && e.ok,
        },
        {
          id: "d3",
          text: "Change the contract",
          guide: "Now someone edits the document after it was signed.",
          cmds: [{ cmd: 'echo "<text>" >> contract.txt', note: "text: anything, e.g. Amount: 99999 KWD" }],
          check: (_e, { mem }) => mem.has("wrote:contract.txt"),
        },
        {
          id: "d4",
          text: "Verify again",
          guide: "Integrity: any change breaks the signature.",
          cmds: [{ cmd: "openssl dgst -sha256 -verify alice.pub -signature contract.sig contract.txt" }],
          check: (e, { mem }) => is(e, "verify") && e.file === "contract.txt" && !e.ok && mem.has("wrote:contract.txt"),
        },
        {
          id: "d5",
          text: "Check a note \"from Alice\"",
          guide: "Authentication: a note signed by someone else fails with Alice's key.",
          cmds: [{ cmd: "openssl dgst -sha256 -verify alice.pub -signature note.sig note.txt" }],
          check: (e) => is(e, "verify") && e.file === "note.txt" && !e.ok,
        },
      ],
      hints: ["Sign = private key (.key). Verify = public key (.pub)."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which security goal does a digital signature NOT provide?",
        options: ["Integrity", "Authentication", "Non-repudiation", "Confidentiality"],
        correctIndex: 3,
        explanation: "A signature proves who signed and that nothing changed — but it does not hide the content.",
      },
      setup: async () => {
        const [alice, mallory] = await Promise.all([keyPair(), keyPair()]);
        const note = "Hi, please transfer the payment to my new account today. — Alice\n";
        return fs({
          "alice.key": alice.priv,
          "alice.pub": alice.pub,
          "contract.txt": "SERVICE AGREEMENT\nFrom: Alice\nTo: Bob\nAmount: 1,250 KWD\n",
          "note.txt": note,
          "note.sig": await rsaSign(utf8(note), mallory.priv),
        });
      },
    },

    /* ================================================ 5 · 3B */
    {
      id: "pki",
      title: "Certificates & Public Key Infrastructure (PKI)",
      navTitle: "Certificates & PKI",
      concepts: ["Certificate Signing Request (CSR)", "Certificate Authority (CA)", "Root of trust", "Subject Alternative Name (SAN)", "Revocation"],
      concept: "A certificate links a public key to a name (like a website) and is signed by a trusted Certificate Authority (CA).",
      story: "Request a certificate, then inspect real ones like a browser does.",
      tasks: [
        {
          id: "k1",
          text: "Create a Certificate Signing Request (CSR)",
          guide: "A CSR asks the CA for a certificate. It holds your PUBLIC key and site name.",
          cmds: [{ cmd: 'openssl req -new -key site.key -subj "/CN=<site>" -out site.csr', note: "site: www.mysite.example" }],
          check: (e) => is(e, "csr") && e.out === "site.csr",
        },
        {
          id: "k2",
          text: "Look inside the CSR",
          guide: "The private key is NOT in the CSR — it never leaves your computer.",
          cmds: [{ cmd: "openssl req -in site.csr -noout -text" }],
          check: (e) => is(e, "csr-view"),
        },
        {
          id: "k3",
          text: "Read a real certificate",
          guide: "Check who it belongs to (Subject), who signed it (Issuer) and the names it covers: Subject Alternative Name (SAN).",
          cmds: [{ cmd: "openssl x509 -in <cert> -noout -text", note: "cert: bank.crt" }],
          check: (_e, { mem }) => mem.has("x509:bank.crt"),
        },
        {
          id: "k4",
          text: "Spot a self-signed certificate",
          guide: "Self-signed: Subject = Issuer. No trusted CA vouches for it.",
          cmds: [{ cmd: "openssl x509 -in fake.crt -noout -subject -issuer" }],
          check: (_e, { mem }) => mem.has("x509:fake.crt"),
        },
        {
          id: "k5",
          text: "Check the SAN",
          guide: "The SAN must list the exact site name — otherwise the browser warns.",
          cmds: [{ cmd: "openssl x509 -in shop.crt -noout -ext subjectAltName" }],
          check: (_e, { mem }) => mem.has("x509:shop.crt"),
        },
        {
          id: "k6",
          text: "Check if a certificate is revoked",
          guide: "CAs publish revoked serial numbers in a Certificate Revocation List (CRL). Find this certificate's serial in it.",
          cmds: [
            { cmd: "openssl x509 -in old.crt -noout -serial" },
            { cmd: "grep <serial> revoked.crl", note: "serial: the value after serial=" },
          ],
          check: (e) => is(e, "grep") && e.file === "revoked.crl" && e.found,
        },
      ],
      hints: ["Copy the serial exactly as shown after serial= (letters and numbers only)."],
      tools: [],
      starters: [],
      question: {
        prompt: "A certificate is from a trusted Certificate Authority (CA) but the browser still warns. Most likely why?",
        options: ["It is self-signed", "The site name is not in the Subject Alternative Name (SAN)", "The key is 2048-bit", "It uses Secure Hash Algorithm (SHA-256)"],
        correctIndex: 1,
        explanation: "The SAN must contain the exact site name, even when the CA is trusted.",
      },
      setup: async () => {
        const now = Date.now();
        const chain = (leaf: string) => [
          { name: "TrustCore Global Root CA", trusted: true },
          { name: "TrustCore TLS Issuing CA 2", trusted: false },
          { name: leaf, trusted: false },
        ];
        const base = {
          issuer: "C = US, O = TrustCore Inc, CN = TrustCore TLS Issuing CA 2",
          notBefore: now - 90 * DAY,
          notAfter: now + 275 * DAY,
          keyBits: 2048,
          selfSigned: false,
        };
        const bank: LabCert = {
          ...base,
          serial: "4a:1f:9c:02:7e:55",
          subject: "C = KW, O = Northwind Bank, CN = www.northwind-bank.example",
          san: ["www.northwind-bank.example", "northwind-bank.example"],
          chain: chain("www.northwind-bank.example"),
        };
        const fake: LabCert = {
          ...base,
          serial: "01",
          issuer: "CN = login.northwind-bank.example",
          subject: "CN = login.northwind-bank.example",
          san: ["login.northwind-bank.example"],
          selfSigned: true,
          chain: [{ name: "login.northwind-bank.example (self-signed)", trusted: false }],
        };
        const shop: LabCert = {
          ...base,
          serial: "7c:20:e1:aa:03:9d",
          subject: "CN = *.fastpay-gateway.example",
          san: ["*.fastpay-gateway.example"],
          chain: chain("*.fastpay-gateway.example"),
        };
        const old: LabCert = {
          ...base,
          serial: "3f:9a:21:c4:d0:e1",
          subject: "CN = old.northwind-bank.example",
          san: ["old.northwind-bank.example"],
          chain: chain("old.northwind-bank.example"),
        };
        return fs(
          {
            "site.key": await rsaGeneratePrivatePem(2048),
            "bank.crt": certPem(bank),
            "fake.crt": certPem(fake),
            "shop.crt": certPem(shop),
            "old.crt": certPem(old),
            "revoked.crl":
              "Certificate Revocation List — TrustCore TLS Issuing CA 2\n" +
              "Serial Number: 18B2C77A0F44   Revoked: 2026-08-14   Reason: superseded\n" +
              "Serial Number: 3F9A21C4D0E1   Revoked: 2026-10-02   Reason: keyCompromise\n" +
              "Serial Number: 90DD1E3B5A27   Revoked: 2026-11-03   Reason: cessationOfOperation\n",
          },
          {
            "site:bank.crt": "www.northwind-bank.example",
            "site:fake.crt": "login.northwind-bank.example",
            "site:shop.crt": "pay.northwind-bank.example",
            "site:old.crt": "old.northwind-bank.example",
          }
        );
      },
    },

    /* ================================================ 6 · 3C */
    {
      id: "passwords",
      title: "Salting & Key Stretching",
      concepts: ["Password hashing", "Salt", "Password-Based Key Derivation Function 2 (PBKDF2)"],
      concept: "Websites store password HASHES, not passwords. Salt and key stretching make those hashes much harder to crack.",
      story: "Two shops leaked their password hashes. Crack both and compare.",
      tasks: [
        {
          id: "p1",
          text: "Look at unsalted hashes",
          guide: "No salt: users with the same password get the same hash.",
          cmds: [{ cmd: "cat oldshop.txt" }],
          check: (_e, { mem }) => mem.has("cat:oldshop.txt"),
        },
        {
          id: "p2",
          text: "Crack them",
          guide: "A dictionary attack tries common passwords. Fast Message Digest 5 (MD5) hashes fall almost instantly.",
          cmds: [{ cmd: "john --wordlist=words.txt <file>", note: "file: oldshop.txt" }],
          check: (e) => is(e, "john") && e.file === "oldshop.txt" && e.cracked.length > 0,
        },
        {
          id: "p3",
          text: "Look at salted hashes",
          guide: "Salt: a random value per user → equal passwords now have different hashes.",
          cmds: [{ cmd: "cat newshop.txt" }],
          check: (_e, { mem }) => mem.has("cat:newshop.txt"),
        },
        {
          id: "p4",
          text: "Crack them too",
          guide: "Key stretching with Password-Based Key Derivation Function 2 (PBKDF2) repeats hashing thousands of times → every guess is much slower. Compare guesses/s.",
          cmds: [{ cmd: "john --wordlist=words.txt <file>", note: "file: newshop.txt" }],
          check: (e) => is(e, "john") && e.file === "newshop.txt",
        },
        {
          id: "p5",
          text: "Who survived?",
          guide: "A strong password is not in any wordlist.",
          cmds: [
            { cmd: "john --show newshop.txt" },
            { cmd: "submit <name>", note: "the user that was not cracked" },
          ],
          check: (e) => submitted(e, "fatima"),
        },
      ],
      hints: ["The users are ahmed, sara, omar, fatima and ali."],
      tools: [],
      starters: [],
      question: {
        prompt: "What does adding a salt to passwords do?",
        options: [
          "Encrypts the password",
          "Gives the same password a different hash for each user",
          "Makes passwords impossible to crack",
          "Makes the hash shorter",
        ],
        correctIndex: 1,
        explanation: "A random salt per user hides duplicates and blocks precomputed tables. Strong passwords are still needed.",
      },
      setup: async () => {
        const ITER = 30000;
        const old = USERS.map(([u, p]) => `${u}:${md5(p)}`).join("\n");
        const fresh = await Promise.all(
          USERS.map(async ([u, p]) => {
            const salt = randomBytes(8);
            return `${u}:$pbkdf2-sha256$${ITER}$${toHex(salt)}$${await pbkdf2Hex(p, salt, ITER)}`;
          })
        );
        return fs({
          "oldshop.txt": `# OldShop — user:md5(password)\n${old}\n`,
          "newshop.txt": `# NewShop — user:$pbkdf2-sha256$iterations$salt$hash\n${fresh.join("\n")}\n`,
          "words.txt": WORDLIST.join("\n") + "\n",
        });
      },
    },

    /* ================================================ 7 · 3C */
    {
      id: "obfuscation",
      title: "Obfuscation",
      concepts: ["Steganography", "Data masking", "Tokenization"],
      concept: "Obfuscation hides data instead of locking it: inside another file, behind ****, or behind a token.",
      story: "Find a message hidden in a photo, then see how masking and tokenization protect card numbers.",
      tasks: [
        {
          id: "o1",
          text: "Look inside a photo",
          guide: "Steganography hides a message inside another file. strings shows the readable text in it.",
          cmds: [{ cmd: "strings <file>", note: "file: holiday.jpg" }],
          check: (e) => is(e, "strings") && e.file === "holiday.jpg",
        },
        {
          id: "o2",
          text: "Find the hidden message",
          guide: "Filter the output with grep.",
          cmds: [
            { cmd: "strings holiday.jpg | grep <word>", note: "word: SECRET" },
            { cmd: "submit <password>", note: "the Wi-Fi password in the message" },
          ],
          check: (e) => submitted(e, "Sunrise#2026"),
        },
        {
          id: "o3",
          text: "See data masking",
          guide: "Masking hides part of a value (****) so staff can work without seeing it all.",
          cmds: [{ cmd: "cat customers_masked.csv" }],
          check: (_e, { mem }) => mem.has("cat:customers_masked.csv"),
        },
        {
          id: "o4",
          text: "See tokenization",
          guide: "Tokenization swaps the real value for a random token. Only the secure vault can map it back.",
          cmds: [
            { cmd: "cat payments.csv" },
            { cmd: "grep <token> token_vault.txt", note: "token: tok_8f3a91" },
          ],
          check: (e) => is(e, "grep") && e.file === "token_vault.txt" && e.found,
        },
      ],
      hints: ["grep is case-sensitive: type SECRET in capitals."],
      tools: [],
      starters: [],
      question: {
        prompt: "Hiding a message inside an image file is called…",
        options: ["Tokenization", "Steganography", "Data masking", "Hashing"],
        correctIndex: 1,
        explanation: "Steganography conceals that a message exists by hiding it inside another file.",
      },
      setup: async () => {
        // binary noise with no readable runs, plus the hidden text
        const noise = (n: number) =>
          Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b >= 32 && b < 127 ? b | 0x80 : b));
        const jpg = new Uint8Array([
          0xff, 0xd8, 0xff, 0xe0, ...utf8("JFIF"), ...noise(400),
          ...utf8("Camera: Pixel 9"), ...noise(300),
          ...utf8("SECRET: the office Wi-Fi password is Sunrise#2026"), ...noise(200), 0xff, 0xd9,
        ]);
        return fs({
          "holiday.jpg": jpg,
          "customers_masked.csv": "name,card_number,phone\nAhmed,****-****-****-4821,9***-**12\nSara,****-****-****-7710,6***-**55\n",
          "payments.csv": "order,customer,card\n1001,Ahmed,tok_8f3a91\n1002,Sara,tok_c27d04\n",
          "token_vault.txt": "# SECURE VAULT — access restricted\ntok_8f3a91 → 4532-7781-0093-4821\ntok_c27d04 → 5199-2210-6634-7710\n",
        });
      },
    },

    /* ================================================ final mission */
    {
      id: "final-mission",
      title: "Final Mission: Send the Report Securely",
      navTitle: "🏁 Final Mission",
      concepts: ["Hybrid encryption", "Session key", "Digital signature"],
      concept:
        "Real systems — like Hypertext Transfer Protocol Secure (HTTPS) — combine everything you practised: a fast symmetric key encrypts the data, the receiver's public key protects that key, and a signature proves who sent it. Each step says WHAT to do; pick the right command from the box below and fill it in. Still stuck? “Show how” gives the exact command (−10 points).",
      story:
        "Send report.txt to Lina at headquarters (HQ): only Lina may read it, it must work for big files, and Lina must be able to prove it came from you. Your folder: report.txt, lina.pub (Lina's public key), me.key and me.pub (your key pair). Type ls to start.",
      tasks: [
        {
          id: "f1",
          text: "Encrypt report.txt with Lina's public key (lina.pub)",
          guide: "Expected: it FAILS. Read the error — it explains why you need the next steps.",
          hint: {
            text: "Encrypt report.txt with lina.pub using openssl pkeyutl (add -pubin because it is a public key). It will FAIL: Rivest–Shamir–Adleman (RSA) can only encrypt a few hundred bytes — that is why the next steps use a session key.",
            cmd: "openssl pkeyutl -encrypt -pubin -inkey lina.pub -in report.txt -out report.bin",
          },
          check: (e) => is(e, "pkeyutl") && !e.decrypt && !e.ok && !!e.tooLarge && e.inFile === "report.txt",
        },
        {
          id: "f2",
          text: "Create a random 32-byte (256-bit) session key in hex and save it in session.key",
          guide: "Then look at it with cat session.key — you need it in the next step.",
          hint: {
            text: "openssl rand makes random bytes, -hex prints them as text, and > saves the output into a file.",
            cmd: "openssl rand -hex 32 > session.key",
          },
          check: (e, { mem, env }) =>
            is(e, "write") &&
            e.file === "session.key" &&
            mem.has("rand:32") &&
            /^[0-9a-f]{64}$/.test(fromUtf8(env.files["session.key"] ?? new Uint8Array()).trim()),
        },
        {
          id: "f3",
          text: "Encrypt report.txt with the Advanced Encryption Standard (AES-256) and save it as report.enc",
          guide: "The password is the session key — the text inside session.key.",
          hint: {
            text: "Use -kfile session.key: OpenSSL reads the password straight from the file, so you don't have to copy anything.",
            cmd: "openssl enc -aes-256-cbc -pbkdf2 -a -in report.txt -out report.enc -kfile session.key",
          },
          check: (e, { env }) => {
            const key = env.files["session.key"];
            return (
              is(e, "enc") && !e.decrypt && e.ok && e.inFile === "report.txt" && e.outFile === "report.enc" && !!key && e.pass === fromUtf8(key).trim()
            );
          },
        },
        {
          id: "f4",
          text: "Encrypt session.key with Lina's public key (lina.pub) and save it as session.key.enc",
          guide: "The key is small, so Rivest–Shamir–Adleman (RSA) works this time — and only Lina's private key can open it.",
          hint: {
            text: "Encrypt session.key (not the report) with Lina's PUBLIC key.",
            cmd: "openssl pkeyutl -encrypt -pubin -inkey lina.pub -in session.key -out session.key.enc",
          },
          check: (e) => is(e, "pkeyutl") && !e.decrypt && e.ok && e.keyFile === "lina.pub" && e.inFile === "session.key" && e.outFile === "session.key.enc",
        },
        {
          id: "f5",
          text: "Sign report.enc with your private key (me.key) and save the signature as report.sig",
          guide: "The signature proves the file came from you and was not changed.",
          hint: {
            text: "Sign with your PRIVATE key (me.key) using openssl dgst -sha256 -sign.",
            cmd: "openssl dgst -sha256 -sign me.key -out report.sig report.enc",
          },
          check: (e) => is(e, "sign") && e.file === "report.enc" && e.keyFile === "me.key" && e.out === "report.sig",
        },
        {
          id: "f6",
          text: "Verify report.sig with your public key (me.pub) — exactly what Lina will do",
          guide: "You should see: Verified OK.",
          hint: {
            text: "Verify report.sig over report.enc with your public key (me.pub).",
            cmd: "openssl dgst -sha256 -verify me.pub -signature report.sig report.enc",
          },
          check: (e) => is(e, "verify") && e.file === "report.enc" && e.sigFile === "report.sig" && e.keyFile === "me.pub" && e.ok,
        },
      ],
      toolbox: [
        { cmd: "ls", note: "list the files in your folder" },
        { cmd: "cat <file>", note: "show what is inside a file" },
        { cmd: "openssl rand -hex <bytes> > <file>", note: "random bytes as hex text, saved into a file" },
        { cmd: "openssl enc -aes-256-cbc -pbkdf2 -a -in <file> -out <new file> -k <password>", note: "symmetric (AES-256) encryption with a password" },
        { cmd: "openssl enc -aes-256-cbc -pbkdf2 -a -in <file> -out <new file> -kfile <file with the password>", note: "same, but the password is read from a file" },
        { cmd: "openssl pkeyutl -encrypt -pubin -inkey <public key> -in <file> -out <new file>", note: "asymmetric (RSA) encryption with a public key" },
        { cmd: "openssl dgst -sha256 -sign <private key> -out <signature file> <file>", note: "sign a file" },
        { cmd: "openssl dgst -sha256 -verify <public key> -signature <signature file> <file>", note: "verify a signature" },
      ],
      hints: [],
      tools: [],
      starters: [],
      setup: async () => {
        const [me, lina] = await Promise.all([keyPair(), keyPair()]);
        const report =
          "NORTHWIND — QUARTERLY REPORT (CONFIDENTIAL)\n\n" +
          "Revenue: 4,820,000 KWD (+12%)\nNew branches: 3\nPlanned acquisition: SupplyCo (do not disclose)\n\n" +
          "Notes:\n" +
          "Regional sales grew in every quarter. The board approved the new data centre budget.\n".repeat(14);
        return fs({
          "report.txt": report,
          "lina.pub": lina.pub,
          "me.key": me.priv,
          "me.pub": me.pub,
          "README.txt":
            "Package for Lina (HQ) must contain:\n" +
            "  report.enc       the report, encrypted with a random session key\n" +
            "  session.key.enc  the session key, locked so only Lina can open it\n" +
            "  report.sig       your signature over report.enc\n",
        });
      },
    },
  ],
};

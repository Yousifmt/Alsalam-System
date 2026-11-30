import type { ActivityDefinition } from "./types";

/**
 * Lesson 4 — Identity and Access Management.
 * Straightforward questions that fix the key ideas of the lesson (no trick questions):
 * factors, MFA, FAR/FRR, access control models, LDAP names, Kerberos SSO.
 */
export const identityAccess: ActivityDefinition = {
  id: "l4-identity-access",
  version: 3,
  title: "Individual Activity: Identity & Access",
  lessons: [4],
  durationMin: 25,
  mode: "Work alone",
  summary: "Authentication factors, MFA, biometrics, access control models, LDAP and Kerberos — tick, rule, slide, sort, decode and solve.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. Factor Table",
      hint: "(tick the factor type of each one)",
      rowHeading: "Authenticator",
      columns: [
        { id: "know", label: "Something you know", means: "something memorised — a password, PIN or passphrase" },
        { id: "have", label: "Something you have", means: "something you carry — a smart card, key fob or phone" },
        { id: "are", label: "Something you are", means: "a body feature — a fingerprint, face or iris" },
        { id: "where", label: "Somewhere you are", means: "your location — a network, IP address or GPS position" },
      ],
      questions: [
        { id: "A1", kind: "grid", text: "PIN", answer: "know", explain: "A PIN is memorised — something you know (knowledge factor)." },
        { id: "A2", kind: "grid", text: "Smart card", answer: "have", explain: "A smart card is something you carry — something you have (ownership factor)." },
        { id: "A3", kind: "grid", text: "Fingerprint", answer: "are", explain: "A fingerprint is a body feature — something you are (biometric factor)." },
        { id: "A4", kind: "grid", text: "Signing in from the office network", answer: "where", explain: "Your network or location is somewhere you are (location factor)." },
      ],
    },
    {
      id: "B",
      title: "B. Is it MFA?",
      hint: "(MFA = two DIFFERENT factor types)",
      choices: [
        { id: "mfa", label: "MFA", tone: "green" },
        { id: "not", label: "Not MFA", tone: "red" },
      ],
      questions: [
        {
          id: "B1",
          kind: "verdict",
          text: "Password + a code from an authenticator app on your phone",
          answer: "mfa",
          why: { not: "A password is something you know and the phone is something you have — two different factor types." },
          explain: "MFA: something you know (password) + something you have (the phone).",
        },
        {
          id: "B2",
          kind: "verdict",
          text: "Password + PIN",
          answer: "not",
          why: { mfa: "A password and a PIN are both something you know — the same factor type twice." },
          explain: "Not MFA: both are something you know. MFA needs two different factor types.",
        },
        {
          id: "B3",
          kind: "verdict",
          text: "Smart card + PIN",
          answer: "mfa",
          why: { not: "The smart card is something you have and the PIN is something you know — two different types." },
          explain: "MFA: something you have (smart card) + something you know (PIN).",
        },
        {
          id: "B4",
          kind: "verdict",
          text: "Fingerprint + face scan",
          answer: "not",
          why: { mfa: "A fingerprint and a face are both something you are — the same factor type twice." },
          explain: "Not MFA: both are biometrics (something you are).",
        },
      ],
    },
    /* ---------------- page 2 ---------------- */
    {
      id: "C",
      title: "C. FAR or FRR?",
      hint: "(slide the knob to the right error)",
      page: 2,
      questions: [
        {
          id: "C1",
          kind: "dial",
          knob: "fingerprint",
          prompt: "The fingerprint scanner ACCEPTS an impostor.",
          left: "FAR — False Acceptance Rate",
          right: "FRR — False Rejection Rate",
          answer: "left",
          why: { right: "FRR is when a real user is rejected. Here a wrong person was accepted." },
          explain: "Accepting someone who should be rejected is a false acceptance — FAR (a Type II error).",
        },
        {
          id: "C2",
          kind: "dial",
          knob: "fingerprint",
          prompt: "The fingerprint scanner REJECTS a real employee.",
          left: "FAR — False Acceptance Rate",
          right: "FRR — False Rejection Rate",
          answer: "right",
          why: { left: "FAR is when an impostor is accepted. Here the right person was rejected." },
          explain: "Rejecting someone who should be accepted is a false rejection — FRR (a Type I error).",
        },
      ],
    },
    {
      id: "D",
      title: "D. Access Control Models",
      hint: "(drag each card into its model)",
      page: 2,
      bins: [
        { id: "dac", label: "DAC (Discretionary)", means: "Discretionary — the owner of the resource decides who gets access" },
        { id: "mac", label: "MAC (Mandatory)", means: "Mandatory — access is decided by security labels and clearance levels" },
        { id: "rbac", label: "RBAC (Role-based)", means: "Role-based — permissions are given to roles (groups), and users get them through their role" },
      ],
      questions: [
        { id: "D1", kind: "sort", text: "The file owner decides who can open it", answer: "dac", explain: "DAC (Discretionary Access Control) is based on ownership: the owner decides." },
        { id: "D2", kind: "sort", text: "Labels and clearance (Secret, Top Secret)", answer: "mac", explain: "MAC (Mandatory Access Control) compares a resource's label with the user's clearance." },
        { id: "D3", kind: "sort", text: "Permissions come from your job role", answer: "rbac", explain: "RBAC (Role-Based Access Control) gives permissions to roles; users get them by joining the role's group." },
      ],
    },
    {
      id: "E",
      title: "E. Decode the Directory",
      hint: "(tap each part until it shows what it means)",
      page: 2,
      questions: [
        {
          id: "E1",
          kind: "decode",
          prompt: "An LDAP distinguished name:",
          parts: [
            { text: "CN=Sara Ali", answer: "person" },
            { text: "OU=Training", answer: "dept" },
            { text: "O=AlSalam", answer: "org" },
            { text: "C=BH", answer: "country" },
          ],
          choices: [
            { id: "person", label: "Person" },
            { id: "dept", label: "Department" },
            { id: "org", label: "Organization" },
            { id: "country", label: "Country" },
          ],
          explain: "CN = common name (the person), OU = organizational unit (the department), O = organization, C = country.",
        },
      ],
    },
    /* ---------------- page 3 ---------------- */
    {
      id: "G",
      title: "F. Multiple Choice",
      hint: "(circle one)",
      page: 3,
      questions: [
        {
          id: "G1",
          kind: "mcq",
          prompt: "Users should get only the permissions they need for their job. This is…",
          answer: "least",
          options: [
            { id: "sod", text: "Separation of duties", why: "Separation of duties splits a task between people so no one can do it alone." },
            { id: "least", text: "Least privilege" },
            { id: "creep", text: "Authorization creep", why: "Authorization creep is the PROBLEM of collecting extra rights over time." },
            { id: "mfa", text: "MFA", why: "MFA is about proving identity, not about how many permissions you get." },
          ],
          explain: "The principle of least privilege: just the rights needed to do the job, nothing more.",
        },
        {
          id: "G2",
          kind: "mcq",
          prompt: "Partner staff sign in to our portal with their own company account, using a signed XML assertion. This is…",
          answer: "saml",
          options: [
            { id: "saml", text: "SAML" },
            { id: "radius", text: "RADIUS", why: "RADIUS authenticates network access (e.g. 802.1X), not web federation with XML." },
            { id: "ldap", text: "LDAP", why: "LDAP reads and updates the directory — it doesn't send signed assertions to partners." },
            { id: "ntlm", text: "NTLM", why: "NTLM is an older Windows network sign-in protocol." },
          ],
          explain: "SAML federation: the partner's identity provider sends a signed XML assertion, so no new account is needed.",
        },
        {
          id: "G3",
          kind: "mcq",
          prompt: "An app gets access to your photos without ever seeing your password, using a token. This is…",
          answer: "oauth",
          options: [
            { id: "kerberos", text: "Kerberos", why: "Kerberos is single sign-on inside a Windows domain, using tickets." },
            { id: "ldap", text: "LDAP", why: "LDAP is a directory protocol." },
            { id: "oauth", text: "OAuth" },
            { id: "pap", text: "Password vault", why: "A password vault stores passwords; here the app never gets one." },
          ],
          explain: "OAuth is an authorization framework: the app gets a token for limited access instead of your password.",
        },
      ],
    },
    {
      id: "H",
      title: "G. Protect the Admin Accounts",
      hint: "(tick exactly three)",
      page: 3,
      questions: [
        {
          id: "H1",
          kind: "multi",
          prompt: "Tick the THREE good practices for privileged (admin) accounts:",
          answers: ["temp", "vault", "saw"],
          options: [
            { id: "temp", text: "Give admin rights only when needed (temporary elevation)" },
            { id: "shared", text: "One shared admin password for the whole team", why: "Shared passwords remove accountability — nobody knows who did what." },
            { id: "vault", text: "Keep admin passwords in a password vault" },
            { id: "perm", text: "Permanent admin rights so no one is ever blocked", why: "Standing admin rights are exactly what privileged access management removes." },
            { id: "saw", text: "Do admin work only from a secure admin workstation" },
            { id: "nomfa", text: "Turn off MFA on admin accounts to save time", why: "Admin accounts need the strongest sign-in, not the weakest." },
          ],
          explain: "Privileged access management: temporary elevation (no standing privileges), password vaulting and secure admin workstations.",
        },
      ],
    },
    {
      id: "F",
      title: "H. Mystery Protocol",
      hint: "(fewer clues needed = more marks)",
      page: 3,
      questions: [
        {
          id: "F1",
          kind: "mystery",
          clues: [
            "I give you single sign-on: sign in once, then use many network services.",
            "I work with tickets — first you get a Ticket Granting Ticket (TGT).",
            "My Key Distribution Center (KDC) runs on the Active Directory domain controllers.",
          ],
          answer: "kerberos",
          options: [
            { id: "saml", text: "SAML", why: "SAML also gives SSO, but with XML assertions from an identity provider — no tickets and no KDC." },
            { id: "kerberos", text: "Kerberos" },
            { id: "ldap", text: "LDAP", why: "LDAP is for reading and updating the directory of accounts — it doesn't give out tickets." },
            { id: "oauth", text: "OAuth", why: "OAuth is for authorization (letting an app access your data) with tokens — no tickets or KDC." },
          ],
          explain: "Kerberos: sign in once to the KDC, get a Ticket Granting Ticket (TGT), then use it to get a service ticket for each server.",
        },
      ],
    },
  ],
};

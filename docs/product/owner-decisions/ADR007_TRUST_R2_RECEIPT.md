# ADR-007 TRUST-R2 acceptance receipt

Status: SIGNED — TRUST-R2 ACCEPTED (design acceptance; activates nothing)
Signer: Milton Adina (accountable owner, OWNER-DOC-001)
Signature: this file's introducing commit, SSH-signed with the owner's registered signing key (GitHub Verified)
Provenance: the owner selected "Accept all" in chat on 2026-11-24 at 10:53 PM CST, after reading `ADR-007-TRUST-R2-FOR-OWNER.md`. That option accepts the ADR text and items 1–4 below, with the instruction that the CTO agent makes the signed commit the same way as TRUST-R1. The agent made the commit under that instruction; the owner did not type it.
Signature date: 2026-11-24 (America/Chicago)
Reviewed source commit: 1bb5076f26265c04a34120032803fb57839e72a7 (branch `chore/adr-007-r2-edit-20261124`)

The owner accepts, as TRUST-R2 (OWNER_DECISIONS_2026-10-07 K14 extract, ADR007_RECEIPT_DRAFT RC-8),
the independently reviewed ADR-007 edit over these exact bytes:

| File | SHA-256 |
| --- | --- |
| `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1` |
| `docs/product/owner-decisions/OWNER-RELEASE-001.md` | `d502f38c1a18cff0e3f7e03b098caa744090b81fbd274995bbf84328b58ead44` |
| `docs/product/owner-decisions/ADR007_RECEIPT_DRAFT.md` | `30edf22cfba2ac71630c05f90ed7243dd9e2832d7f8eb3542ed586049337c7f0` |
| `docs/product/owner-decisions/ADR007_TRUST_R1_RECEIPT.md` | `f9bed9c04a26a7c31b8ac3096ce581be0c4c7eec80b747952d86e9ed0998dd05` |

TRUST-R1 bound an earlier ADR digest (`930c0bd1…`). This receipt supersedes that ADR binding only.
The ratified decision text (RC-1..RC-8, OWNER-RELEASE-001) is unchanged and still governs.

## Independent review evidence
- **Reviews:** three independent read-only reviews, then an exhaustive clause trace of every
  ratified clause against the ADR.
- **Edits:** four rounds, then a final trace with 0 CONFLICT and 0 MISSING against the
  ratified text.
- **Finding codes:** reconciled with the implemented verifier (`backend/src/release-authority/`).
- **Gates:** `scripts/adr007-contract.test.mjs` passes 6/6, and
  `scripts/check-release-authority-readiness.mjs` passes.

## Accepted with the ADR
1. **IP-1:** a local staging stack may boot under its own staging boot policy (delegated
   decision D2, 2026-11-20).
2. **IP-3:** the AC-012 rule that no key is treated as trusted refers to production boot
   policies only. Staging evidence never satisfies AC-012.
3. **IP-2 (OD-3):** boot-installation receipts carry no `expires_at`. A receipt ends only when
   a strictly higher `anti_rollback_version` supersedes it, or when its root key is revoked.
4. **RC-1 and staging:** RC-1's rule that no automated process ever holds signing material
   does **not** extend to disposable staging test keys. Such keys are:
   - generated for staging only;
   - trusted by no production or pilot boot policy;
   - never registered as release-authority signing material;
   - destroyed on staging teardown.

   Staging signing is test evidence only and never satisfies AC-012.

## Scope and limits
- **Status stays Proposed.** INV-AUTHZ-028 requires ADR-007 to stay `Proposed` until the
  runtime enforcement envelope has independent evidence. The design acceptance is recorded
  here, and the status line changes only when that evidence exists.
- **No authority is granted:**
  - no key is trusted;
  - no boot policy is installed;
  - no manifest reaches `ENABLED`;
  - no profile is approved;
  - nothing is activated (RELEASE-AUTH-AC-012).
- **Not covered:** PROFILE-R1, PROFILE-R2, and every OWNER-ACT ceremony. Those include root and
  online key custody, installing protected public material, cohort identities, and each live
  activation receipt.

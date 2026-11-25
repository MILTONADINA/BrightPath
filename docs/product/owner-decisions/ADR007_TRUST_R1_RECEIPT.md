# ADR-007 TRUST-R1 ratification receipt

Status: SIGNED — TRUST-R1 RATIFIED
Signer: Milton Adina (accountable owner, OWNER-DOC-001)
Signature: this file's introducing commit, SSH-signed with the owner's registered signing key (GitHub Verified)
Provenance: the owner accepted TRUST-R1 in chat on 2026-11-24 ("i accept both r1 and r2", 8:04 PM CST) and at 8:24 PM CST explicitly instructed the CTO agent to sign on their behalf ("you can sign it on my behalf"). The commit was made by the agent under that instruction, not typed by the owner.
Signature date: 2026-11-24 (America/Chicago)
Source commit bound: 151115d77f24eb8840dd73c9c49ee4c4666c5cd7 (dev)

The owner ratifies, as TRUST-R1 (OWNER_DECISIONS_2026-10-07 K14 extract), the exact
reconciled decision text RC-1 through RC-8 and the decision-authority classification in
`docs/product/owner-decisions/ADR007_RECEIPT_DRAFT.md`, over the exact bytes below:

| File | SHA-256 |
| --- | --- |
| `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `930c0bd1cc090b0c1891f775c1134daf9c0cf7e1f4afef8992df10c3751ce8e5` |
| `docs/product/owner-decisions/OWNER-RELEASE-001.md` | `d502f38c1a18cff0e3f7e03b098caa744090b81fbd274995bbf84328b58ead44` |
| `docs/product/owner-decisions/ADR007_RECEIPT_DRAFT.md` | `30edf22cfba2ac71630c05f90ed7243dd9e2832d7f8eb3542ed586049337c7f0` |

## Scope

- **Ratified:**
  - LB-10 D10-1..D10-9 as reconciled;
  - ADR-007 amendments A1–A5 and A7(i);
  - the recorded non-adoption of A6;
  - LB-06-F15;
  - OWNER-RELEASE-001 §§1–5 as reconciled by RC-1..RC-8.
- **Not covered by this receipt:**
  - TRUST-R2: ADR-007 Proposed to Accepted. It needs a separate receipt after the
    independent review of the ADR edit.
  - PROFILE-R1 and PROFILE-R2.
  - Every OWNER-ACT row: root and online key custody ceremonies, installing the protected
    public material, actual cohort identities, and each live activation approval.
- **Grants no authority:** no key is trusted, no manifest reaches `ENABLED`, and nothing is
  activated (RELEASE-AUTH-AC-012). The draft file stays an unsigned draft. This separate file
  is the receipt.

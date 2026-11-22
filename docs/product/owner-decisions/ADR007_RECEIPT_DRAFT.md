# ADR-007 TRUST-R1 ratification draft

Status: UNSIGNED DRAFT — NOT APPROVED
Signer: PENDING
Signature: PENDING
Signature date: PENDING
Signed commit SHA: PENDING
Receipt SHA-256: PENDING

This is proposed text for owner review, not an approval, signed receipt, ADR
acceptance, key ceremony or live activation. TRUST-R1 ratification is pending.
The CTO reconciliation rule of 2026-11-21 under owner delegation uses
OWNER-RELEASE-001 (2026-11-18) over conflicting LB-10-D10-1 clauses for local
implementation with disposable test keys only. ADR-007 remains Proposed.

## Exact reconciled clauses for prospective owner signature

The owner would bind the exact reviewed ADR-007 and OWNER-RELEASE-001 bytes
and their digests in an owner-authored Verified signed commit under OWNER-DOC-001,
not using an ADR-007 boot-root/approver key. All signature fields above remain
PENDING until the owner performs that act. Engineering must not fill them in.

| Clause | Proposed ratification text |
| --- | --- |
| RC-1 | Supersede the CI KMS build-attester role, mandatory matching signed build-attester statement and failure-to-run admission stop. No automated process ever holds signing material or signs. CI supplies unsigned exact commit/catalogue/artifact provenance evidence; the human owner reviews and signs. Evidence verification remains mandatory. |
| RC-2 | Supersede compensated/time-limited Q-A authority, its 2027-03-31/2027-06-30 sunset, single-tenant/profile and repeated-compromise quorum triggers, including inherited A5 wording. One human signer is not a quorum. A second trusted human requires 2-of-N through a new boot-policy version. Independent manifest validity/entitlement caps, successor receipts and compromise containment remain. |
| RC-3 | Supersede the historical cooling-off and operative J-U03 minimum 24-hour admission dwell, its scheduling and same-set exception as authority controls, including A5. No mandatory admission dwell. Admission is not activation. Owner-only promotion and owner-authorized widening remain required; same-set rebinds still need evidence and receipts. |
| RC-4 | Supersede mandatory two-provider notices and missing-sender admission refusal. Notices confer no authority and are not admission prerequisites. Append-only transition receipts and atomic audit/outbox remain required. Any delivery automation cannot sign, promote or widen authority. Counsel-led compromise notification obligations remain separate. |
| RC-5 | Retain non-conflicting LB-10-D10-1 safeguards: environment-separated keys, PIN/touch and statement comparison by owner, protected boot-policy key registration, runtime registry reduction only, append-only receipts, manifest validity caps and per-successor receipts. No agent holds or drives real keys. |
| RC-6 | Apply OWNER-RELEASE-001 §§1–5: owner-only canonical dev-to-main promotion; bound abort automation may disable only; owner with root key authorizes recovery/re-enable/widening; compromise disables dependent profiles, revokes, rotates and re-admits with preserved evidence; uncached protected-boundary checks and measured revocation behavior, not an invented SLO. |
| RC-7 | Reserve §§6–8 for owner acts: offline hardware root/backup and non-exportable signing custody, protected public-material installation, actual cohort identities/revision/effective interval, and per-manifest live activation receipt after evidence review. No standing activation permission. |
| RC-8 | TRUST-R1 ratifies exact decision text; TRUST-R2 separately accepts the independently reviewed ADR edit. PROFILE-R1/R2 remain separate product-profile receipts. Neither this draft nor staging nor local test keys satisfy RELEASE-AUTH-AC-012. Activation remains blocked. Single-human signing does not defend against owner malice or takeover of the owner's accounts plus token. |

## Decision authority classification

Exactly one primary class per decision ID. OWNER-SIGNATURE means a policy
requires immutable owner ratification; OWNER-ACT means a ceremony, concrete
identity or live approval must be performed by the owner; CTO-ENGINEERING means
local implementation/evidence preparation, never independent production approval.
Engineering-class amendments still appear in the prospective TRUST-R1 bundle.
The inventory is the LB-10 ADR-007 decision set, including folded LB-06-F15,
plus all ADR acceptance criteria and the newer OWNER-RELEASE-001 record.

| Decision ID | Classification | Disposition / boundary |
| --- | --- | --- |
| LB-10-D10-1 | OWNER-SIGNATURE | Single-human signer; RC-1 through RC-5 supersessions. |
| LB-10-D10-2 | OWNER-ACT | Real custody and protected installation ceremony; no CI signer. |
| LB-10-D10-3 | OWNER-ACT | Actual cohort identities and revision/effective interval. |
| LB-10-D10-4 | OWNER-SIGNATURE | Uncached checks; target measurement before activation. |
| LB-10-D10-5 | OWNER-SIGNATURE | Owner-only promotion; no worker promotion. |
| LB-10-D10-6 | OWNER-SIGNATURE | Disable-only automation; owner root-authorized recovery. |
| LB-10-D10-7 | OWNER-SIGNATURE | Compromise containment/revocation/rotation/re-admission. |
| LB-10-D10-8 | OWNER-ACT | Each live activation needs its own receipt. |
| LB-10-D10-9 | OWNER-SIGNATURE | Publication baseline route remains subject to non-conflicting decisions. |
| ADR-007-A1 | CTO-ENGINEERING | Profile-scoped applicability needs explicit evidence, not blanket N/A. |
| ADR-007-A2 | CTO-ENGINEERING | Build totality and complete admission semantics. |
| ADR-007-A3 | CTO-ENGINEERING | Two-stage enforcement order. |
| ADR-007-A4 | CTO-ENGINEERING | Edge N/A only with no enabled Edge operation and bound evidence. |
| ADR-007-A5 | OWNER-SIGNATURE | Superseded single-signer compensation/dwell/sunset under RC-1 through RC-4; independent caps remain. |
| ADR-007-A6 | OWNER-SIGNATURE | Retain recorded non-adoption; do not invent a new selector approval. |
| ADR-007-A7 | CTO-ENGINEERING | Explicit surface/channel dimension. |
| LB-06-F15 | CTO-ENGINEERING | Build-time absence, not a runtime flag for globally unreleased code. |
| LB-10-ACCEPT | OWNER-ACT | TRUST-R1 signature and separate TRUST-R2 after independent review. |
| OWNER-RELEASE-001 | OWNER-SIGNATURE | Ratify reconciled exact policy; owner ceremonies remain separate. |
| RELEASE-AUTH-AC-001 | CTO-ENGINEERING | Inventory/catalogue mutation evidence. |
| RELEASE-AUTH-AC-002 | CTO-ENGINEERING | Independent trust-root tamper evidence. |
| RELEASE-AUTH-AC-003 | CTO-ENGINEERING | State-machine/CAS/replay evidence. |
| RELEASE-AUTH-AC-004 | CTO-ENGINEERING | Selector and overlap evidence. |
| RELEASE-AUTH-AC-005 | CTO-ENGINEERING | Fixed-TCB adversarial evidence. |
| RELEASE-AUTH-AC-006 | CTO-ENGINEERING | All execution-boundary adapters. |
| RELEASE-AUTH-AC-007 | CTO-ENGINEERING | Cross-instance fence and in-flight bounds evidence. |
| RELEASE-AUTH-AC-008 | CTO-ENGINEERING | Byte-capability exposure and immutable confirmation evidence. |
| RELEASE-AUTH-AC-009 | CTO-ENGINEERING | Provider mapping and late reconciliation evidence. |
| RELEASE-AUTH-AC-010 | CTO-ENGINEERING | Unavailable/indeterminate and original-identity evidence. |
| RELEASE-AUTH-AC-011 | CTO-ENGINEERING | Coexistence and immutable provenance receipts. |
| RELEASE-AUTH-AC-012 | OWNER-ACT | Immutable owner decision receipts; staging cannot satisfy RELEASE-AUTH-AC-012. |
| RELEASE-AUTH-AC-013 | CTO-ENGINEERING | Staging environment isolation; never production trust. |

## Acceptance and evidence handoff

The AC rows above map every criterion to its implementation/evidence boundary;
these are required evidence, not completed acceptance claims. Local disposable
production-format tests can prepare evidence but cannot replace owner receipts,
real target measurements or ceremonies. An independent review must precede
TRUST-R2. The owner must bind exact chosen options, text, date and signer for
all decision rows, reviewed source commit and file digests, then retain immutable
receipt references in the boot-policy/release evidence. Missing semantic approval,
TRUST-R1, TRUST-R2, real keys, cohort records and live activation receipts remain
open; no signature, approval or deployment is asserted by this file.

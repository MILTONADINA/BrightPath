# OWNER-RELEASE-001 — Answers to the ADR-007 owner questions

| Field | Value |
| --- | --- |
| Decision IDs | `ADR-007-SIGNED-RELEASE-AUTHORITY.md` header "Owner decisions still required"; `RELEASE-AUTH-AC-012` |
| Accountable | The owner (BrightPath's only human authority) |
| Status | POLICY DECIDED 2026-11-18 by the CTO under owner delegation ("use advisor to answer the ADR-007 open questions based on the vision of brightpath"). Five answers are policy; three remain owner actions. ADR-007 stays **Proposed** and activation stays blocked: `RELEASE-AUTH-AC-012` still needs an immutable owner receipt per decision, and the keys do not exist yet. |
| Unblocks | Local implementation of ADR-007 (P2) with test keys generated inside tests and never committed |
| Does not unblock | Any manifest reaching `ENABLED`, any key being trusted, any production claim |

## Basis

BrightPath is built by one person for schools across Africa, delivered from one
backend to web and native surfaces. Release authority must therefore be honest
about having one human signer, must never let an automated session or worker
sign or promote, must fail closed on low-connectivity infrastructure, and must
not depend on one hosting vendor (ADR-009 records the self-hosted target; ADR-007
was written against Vercel). Every answer below is host-neutral: wherever ADR-007
says "Vercel project/environment identity", read "the exact deployment-target
identity (Vercel project/environment, or the self-hosted instance identity under
ADR-009)".

## Answers recorded as policy

1. **Signing identities and quorum.** The owner is the only signer. This is
   stated as a single-signer policy, not presented as a quorum (two keys held by
   one person are not two approvals). No agent session, CI job, worker or
   automated process ever holds signing material or signs. The quorum rule
   becomes 2-of-N automatically when a second trusted human is added, through a
   new boot-policy version.
2. **Production-promotion authority.** The owner only, through the canonical
   `dev → main` merge-commit pull request (ADR-004), triggered by the owner's
   explicit instruction ("update main"). Engineering sessions prepare the
   evidence bundle and never merge to `main` or sign a profile.
3. **Emergency disable and recovery authority.** Disabling removes authority, so
   it is allowed to the owner and to the abort signals bound in each manifest
   (§4 rollout signals/abort thresholds) without a fresh signature.
   Re-enabling, recovery to a successor manifest and any widening of authority
   require the owner with the root key (§10).
4. **Compromise policy.** On suspected key compromise: (a) disable every profile
   whose admission depends on the key; (b) revoke the key through the recovery
   root; (c) rotate; (d) re-admit needed manifests under the new key. Every
   manifest signed after the suspected compromise time is untrusted until
   re-admitted. Evidence is preserved. Notification timing to schools and
   regulators is a counsel item (LB-08) and does not block implementation.
5. **Revocation SLO.** Keep ADR-007 §7's default for V1: no positive
   authorization decision is cached across protected boundaries. No SLO number is
   invented. The SLO is recorded as a **measured** value: the time from fence
   commit to the last admitted start of a protected response, reservation,
   enqueue or effect on the local stack, plus the declared in-flight byte bounds
   per data class (§7, §8). It is re-measured on the real target before any
   activation.

## Owner actions (requirements recorded; not performed in any session)

6. **Root and online key custody.** Requirement: the root key is offline and
   hardware-held, with a separate offline backup; the online signing key is
   non-exportable (KMS/HSM or hardware token). Key generation is an owner
   ceremony; private material never passes through an engineering session, the
   repository, CI, logs or runtime configuration. The public verification
   material enters only through the protected boot-policy path (§2).
7. **Staged deployment selector / cohort.** Shape decided: environment identity
   plus a server-owned list of tenant ids (optionally leaf school ids) with a
   monotonic revision and effective interval (§6). Never caller-chosen. The
   actual ids do not exist until the first schools are onboarded
   (OWNER-2026-11-07-B: no school information before shipping), so the owner
   records the list at activation time.
8. **Live activation approval.** Not a standing approval: each manifest's move
   `STAGED → ENABLED` needs its own owner receipt at the time, after the
   evidence bundle (acceptance criteria AC-001..AC-011 for that profile) is
   reviewed. This record approves the procedure, not any activation.

## Explicit supersessions (CTO reconciliation rule, 2026-11-21)

Under owner delegation, this record (2026-11-18) governs conflicts with
LB-10-D10-1. TRUST-R1 owner ratification remains pending. These are local
implementation instructions with disposable test keys, not signed receipts.
Non-conflicting clauses remain applicable. ADR-007 remains Proposed.

| Clause | Superseded LB-10-D10-1 text (verbatim excerpt) | Replacement under the CTO reconciliation rule of 2026-11-21 |
| --- | --- | --- |
| RC-1 | "build-attester (CI-bound KMS key; signs only the artifact-digest statement)"; "admission requires a matching build-attester statement for the exact commit and catalogue digest"; "If the build-attester cannot run (G-16 recurs) admissions stop; control 1 is never waived." | No automated process holds signing material or signs. CI produces unsigned digest/provenance evidence for owner review and human signing; exact commit/catalogue binding and admission validation remain mandatory. No CI signing-key dependency survives. |
| RC-2 | "Q-A is bound to the profile ID FIRST_SCHOOL_PORTAL_V1 and to a production cohort of exactly one tenant"; "Replace the Q-A expiry 2027-03-31 with 2027-06-30 (the entitlement expiry), keeping the second-tenant and other-profile triggers."; "a release-trust key is lost or suspected compromised a second time" | Single human signer, not a compensated/time-limited quorum. A second trusted human triggers 2-of-N through a new boot-policy version. Dates, tenant count, profile count and compromise count do not create another signer or an automatic quorum change. Compromise containment remains mandatory. Independent manifest validity/entitlement caps and per-successor receipts remain. |
| RC-3 | "a dwell of at least 24 hours between admission (the admission receipt timestamp) and the first selectable transition"; "Same-set re-binds to a new commit stay exempt (still attested, receipted and noticed)." | No mandatory admission dwell or cooling-off gate, including inherited A5/J-U03 text. Admission remains distinct from activation; every widening requires the owner, and production promotion is owner-only. Same-set rebinds retain evidence and receipt requirements, not CI attestation or notice prerequisites. |
| RC-4 | "sends a notice to two recipients on different providers"; "If no sender exists, control 3 fails and no manifest is admitted" | Out-of-band notices are not a compensating authority or admission prerequisite. Append-only transition receipts and atomic audit/outbox remain mandatory; any notice delivery cannot sign, promote or widen authority. This does not waive compromise notification obligations under counsel review. |

RC-3 replaces both the historical struck cooling-off rule and the operative
J-U03 admission dwell; RC-2 replaces corresponding A5 sunset/reversal triggers,
not independent validity caps. Unchanged safeguards include environment-separated
keys, owner PIN/touch and statement comparison, protected root registration,
runtime revocation-only registry changes, append-only receipts, manifest validity
caps and successor receipts. No agent holds or drives a real signing key.
Root-authorized owner recovery follows §3; automated aborts only remove authority.
The unsigned TRUST-R1 draft and decision classifications are in
`ADR007_RECEIPT_DRAFT.md`. TRUST-R2 acceptance after independent review, actual
key/cohort ceremonies and each live activation remain separate owner acts.
Staging cannot satisfy RELEASE-AUTH-AC-012.

## Consequences

- ADR-007 remains Proposed (`scripts/check-release-authority-readiness.mjs`
  requires it until evidence and owner receipts exist).
- P2 engineering proceeds locally: catalogue, boot-policy verifier, manifest
  admission, state machine, selector, fence and audit, proved with throwaway
  test keys. Security-sensitive; built by Opus agents with independent review.
- When the owner generates real keys and records receipts for items 6–8, a new
  boot-policy version installs the public material and `RELEASE-AUTH-AC-012` can
  be evidenced.

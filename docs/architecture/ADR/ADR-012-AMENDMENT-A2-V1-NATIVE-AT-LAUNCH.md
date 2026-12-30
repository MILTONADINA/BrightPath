# ADR-012 Amendment A2: Flutter at launch; accept the design before activation

Status: ACCEPTED BY THE OWNER 2026-12-13 CST — SIGNED
Decision owner: Milton Adina. Only his signed commit accepts or rejects this draft.
Source decision: owner, 2026-12-12 18:29 CST. Device order O17: owner, 2026-12-12.

## Decision

The Flutter app ships at launch on iOS and Android. V1 is no longer portal-only.
This supersedes the first-release timing in
`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:47,62` and
`docs/product/owner-decisions/OWNER-UX-001.md:17-19` (D3.6).
It does not add native operations to FIRST_SCHOOL_PORTAL_V1. That portal profile
keeps its BFF-only operations. Native needs its own signed release profile.

## What the signature changes

`python3 scripts/sign-owner-receipt.py ADR012-A2 ACCEPT --allowed-signers <absolute-path>`
requires the owner to type `ACCEPT ADR-012 AMENDMENT A2`. It checks the five
reviewed SHA-256 pins. It prepares every edit before writing any file. It makes
one owner-signed local commit with these six files, or refuses the decision.
`show` prints each replacement and the complete new receipt. It signs nothing.

1. This draft's status becomes `ACCEPTED BY THE OWNER <date> — SIGNED`.
2. `docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md:3` becomes
   `- **Status:** Accepted`. Its following acceptance-terms line points here.
   This is the exact case-sensitive form the custody verifier counts
   (`scripts/verify-session-custody-claims.mjs:106-127,161-166`).
3. `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:3` becomes
   `- **Status:** Accepted`, followed by `Custody-Evidence: INV-SEC-022` and an
   acceptance-terms link here. Status and marker land together, as its
   Activation requires (`:607-609`).
4. A new receipt is written at
   `docs/product/owner-decisions/OWNER-IDENTITY-001-NATIVE-CUSTODY.md`.
   It records OWNER-IDENTITY-001-NATIVE-CUSTODY under OWNER-NATIVE-SECURITY-001.
   It cites Accepted TM-NATIVE-SESSION-CUSTODY and Accepted ADR-012. It binds
   the reviewed source digests and the resulting digests of all five changed
   documents. It records the source commit, signature date and signing identity.
5. `docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:3` becomes
   `- **Status:** Accepted`, with an acceptance-terms link here. Acceptance is
   not implementation. ADR-012 Activation step 3 still needs ADR-011 built.
6. Only the following INV-SEC-077 passages change in
   `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:9550-9556`.

Exact old normative text (including line breaks):

```text
In FIRST_SCHOOL_PORTAL_V1 every user
operation names the BFF_SESSION channel only. A Bearer-class or second channel, or a missing
channel, fails, and Bearer-class operations stay disabled until the custody decision is accepted.
```

Exact new normative text:

```text
Portal operations name BFF_SESSION only. Native operations name BEARER only, and only
those listed by the signed native release profile may be enabled. Each operation names exactly
one channel per surface. A missing or second channel fails. A Bearer-class operation stays
disabled while no native release profile is approved.
```

Exact old falsifier text:

```text
or a V1
operation naming a channel other than BFF_SESSION, while the tests below pass.
```

Exact new falsifier text:

```text
or a portal operation naming a channel other than BFF_SESSION, a native operation naming
a channel other than BEARER, a missing or second channel on either surface, or a Bearer-class
operation enabled without an approved native release profile, while the tests below pass.
```

The falsifier changes too, so it does not contradict the new normative text.
The builder changes neither passage. The owner's signature changes both.

## Smallest owner choices for v1

O10 is No for v1. Captured work from before any re-authentication is retained
under its owner but is undeliverable. The profile must count that loss in its
RPO and disclose it. This includes process death during rotation, credential
loss, key invalidation and account switch. Same-principal re-binding is not
built or authorized for v1. NATIVE-SESSION-AC-003 is unchanged
(`docs/architecture/NATIVE_APP_ARCHITECTURE.md:232-233`). The 2026-11-20 Yes
returns after v1, but still needs its clause, implementation and evidence
before any re-binding. ADR-012 already allows No with explicit RPO accounting
(`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:357-366,615-617`).

O11 is re-sequenced. Design acceptance happens with this signature. Activation
still needs ADR-012 steps 3, 5 and 6 (`:614,618-625`):

- ADR-011 built and its encryption evidence recorded.
- F1-F16, F18 and F19 passing. D1-D7 recorded on the named OS and package
  versions, with the device limits below stated honestly.
- A second owner signature on `native-release-profile-approval.json`, after
  the evidence exists. It must pass both `scripts/check-native-release-approval.sh`
  and `scripts/verify-session-custody-claims.mjs`.

V1 admits no push provider. F17 is replaced by the push-inert proof that A1
already allows: no provider configured, no device token registered or sent
(ADR-012 `:618-625,640-643`). This is not a waiver of push evidence for any
later profile that admits push. Nothing else is waived. O1-O9 do not change.
In particular O8's store-console confirmation is still required before
activation (`:584-600`). A1 answers threat-model section 9 items 1-3
(`:629-650`). The old evidence-before-acceptance ordering in the threat model
(`docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md:288-298`) and ADR-012
(`:599-601`) is superseded only as to ordering. Those evidence obligations
remain activation obligations. Their historical body text is not a new pass.

## Device tier and named launch deviations

Under owner order O17 (2026-12-12), the iOS tier runs on the iOS Simulator.
The Android tier runs on the owner's Android phone. Record model, OS, build,
package versions, observations and limitations. A simulator result is labelled
Simulator, not a physical-device pass. D1-D7 remain evidence rows.

The iOS launch deviations from ADR-012 `:536-546` and ADR-011 `:101-102` are:

- D1: hardware Keychain inspection, physical background execution and physical
  process-death/crash-report custody are not proved by a simulator dump.
- D2: physical pre-first-unlock/locked-device background sync, screen-lock
  removal and re-add, and an on-device OS upgrade are not proved by simulated
  lifecycle or runtime changes. Rotation/persist fault injection still runs.
- D3: an encrypted iOS backup restored to a new physical device cannot be
  exercised on the simulator. Simulator uninstall/reinstall is separate proof,
  not backup restore or device-transfer proof.
- D5: a rooted/jailbroken physical iOS extraction and subsequent revocation
  cannot be established by simulator filesystem access. Android D5 remains due.
- D7: interception on a dedicated physical iOS phone with an installed
  full-trust profile is not a simulator result. A simulator can trust a test CA
  and exercise traffic, but cannot prove that physical full-trust-profile case.

D4 is Android-specific. D6's A/B isolation can run on the simulator, but its
result makes no physical-keystore claim. Android D1-D7 remain due; an unrooted
phone alone does not prove D5, and one phone alone does not prove D3 transfer.
Record any unperformed step as NOT RUN with its reason, never PASS. The second
owner-signed native profile must name these iOS launch deviations, their risk
and the missing physical follow-up evidence. This draft supplies no results
and does not silently waive a falsifier or approve a release profile.

## Clauses and project rules

Changed by the owner's signature: INV-SEC-077's normative channel text and
matching falsifier (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:9540-9567`);
the TM, ADR-012 and ADR-011 statuses cited above; the ADR-012 marker; this
amendment status; and the new native-custody receipt. New tooling clause
INV-VERIFY-172 requires all-or-none multi-file receipts and full preview.
It does not accept this draft or a custody design.

Unchanged clauses:

- INV-SEC-022, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:10063-10108`:
  Accepted custody claims still need an Accepted TM and a marked Accepted ADR.
- INV-VERIFY-082, same file `:15207-15252`: publishing still fails closed on
  ref, profile approval and accepted marked custody ADR evidence. Its scope is
  Android publishing, not proof of iOS release hardening.
- INV-SEC-088, same file `:16315-16347`: session-end custody events stay atomic.
- INV-TENANCY-032, same file `:3478-3488`: custody-event tenant isolation stays.
- NATIVE-SESSION-AC-003, `docs/architecture/NATIVE_APP_ARCHITECTURE.md:232-233`:
  no stale-generation authority or replay.

Once activation evidence exists, this decision removes the timing/design
blocks below. It does not bypass any of these rules:

- `CLAUDE.md:75-88`, rule 3: the native profile can be approved and proved;
  one authority, one secure adapter and NestJS-only business data remain.
- `apps/flutter/AGENTS.md:17-29`: the native custody decision can be approved
  and proved; offline/profile controls and the separate pinning gate remain.
- ADR-007-A7, `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:1237-1247`:
  native gets its own BEARER profile, not Bearer access to a BFF-only operation.
  `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:1037-1048` keeps
  channel enforcement, cookie-plus-Bearer refusal and build-time exclusion.
- `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:47,62`: the
  release-2-only native/App Store timing and portal-only v1 rationale are
  superseded, not the rest of that historical decision record.
- `docs/product/owner-decisions/OWNER-UX-001.md:17-19,46-58`: D3.6's native
  delay is superseded. Native attendance ends the temporary portal-attendance
  exception only when the app actually ships for that school. Screen scope,
  accessibility and measured budgets still need their own evidence.

Corrections to the task outline: ADR-007-A7 already permits a separate native
BEARER profile. It is not rewritten. The 11-07 record says native apps and the
App Store are out of v1, not just a literal "v1 is portal-only" sentence.
ADR-011's `Accepted: 2026-11-18` field contradicts its first Proposed Status;
the first Status governs. Its topic-blind verifier warning (`:115-119`) is
historical: the verifier now requires the custody marker. ADR-011 gets no
marker and never counts as session-custody evidence. The TM's pre-A1 gaps and
acceptance order are historical where A1 and this amendment supersede them.

## What the signature does not do

It enables nothing. It signs no `native-release-profile-approval.json`.
That needs a second owner signature after the evidence exists. It changes
none of O1-O9. It does not build encryption, prove custody, register a push
provider, admit an operation, change a kill switch or establish store readiness.
REJECT changes only this draft's status to `REJECTED BY THE OWNER <date> — SIGNED`.
No TM, ADR, invariant passage or receipt changes on rejection.

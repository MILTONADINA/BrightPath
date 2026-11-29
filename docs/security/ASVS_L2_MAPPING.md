# OWASP ASVS 5.0 Level 2 mapping (skeleton)

Status: SKELETON. Scorecard row B4 (`docs/architecture/MASTERPIECE_WORKFLOW.md:366`)
asks for one row per Level 2 requirement. That table cannot be written here
because the requirement list is not in the repository. This file holds the
method, the empty row-level table header, and the evidence that exists for each
chapter. Nothing below is a claim that a requirement is met.

## 1. Why this is a skeleton

Check run for this draft: `grep -rln -i "asvs" docs scripts`. Hits were
`docs/architecture/MASTERPIECE_WORKFLOW.md`, `docs/architecture/ENGINEERING_GRAPH.md`,
`docs/ops/LAUNCH_PACKET.md`, `docs/audit/findings/pentest.md`,
`docs/audit/findings/security.md`, `docs/audit/_round*_findings.json` and
`docs/evidence/p2-release-authority-remaining-20261127.md`. Each one mentions
ASVS in passing. None holds a requirement list or a requirement id table. No
file name contains "asvs". This document does not write requirement texts from
memory.

What the CTO must fetch. The official list file from the OWASP ASVS GitHub
release for 5.0.0 (repository `OWASP/ASVS`, release tag `v5.0.0`). Use the
release's own machine-readable list, if the release has one; if it has only
a document, the CTO converts it once and records how. Save it unchanged at `docs/security/asvs/ASVS-5.0.0.<ext>` and record
its SHA-256 in this file. I did not fetch it: this job may only write under
`docs/` and has no instruction to download.

## 2. Numbering warning

Existing audit rows cite ASVS ids such as "ASVS V4.2" and "ASVS 3.3"
(`docs/audit/findings/security.md:5`, `docs/audit/findings/pentest.md:47`).
Those look like ASVS 4.0 numbering (my recollection of 4.0, not a fact from this
repository: V4 access control, V3 session management). The 5.0 chapter list in
section 4 differs. Every old id
must be re-mapped against the official 5.0.0 list, never carried over.

## 3. Method

1. Fetch and pin the official list (section 1). Level 2 rows are those whose
   level column says 2 or lower (Level 1 rows are included in Level 2).
2. Generate one row per requirement into the table of section 5. A script, not
   hand typing, so the ids are exact.
3. For each row choose exactly one status:
   - `EVIDENCE`: names a gate section, test file or clause id (path and
     line or clause id), and says what the evidence proves.
   - `N/A: <reason>`: the reason names the release-profile fact or the code
     fact that makes the requirement inapplicable, with a path.
   - `GAP`: nothing proves it. One sentence says what to build.
4. Evidence must be a check that fails when the control is removed: a test, a
   gate or a clause with an enforcing gate. A document that says "we do X" is
   not evidence (INV-SEC-009, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:7690`).
5. An independent reviewer signs the N/A reasons and the final table. The
   scorecard says N/A reasons and sign-off need an owner or independent
   reviewer.
6. Re-run the generator when the profile or the pinned list changes.

## 4. Evidence that exists, by chapter

The chapter labels are the ASVS 5.0 chapter topics as I recall them. They are
labels only. Confirm each against the pinned list before use.

| Chapter | Topic label (to confirm) | Evidence that exists today | What is missing |
| --- | --- | --- | --- |
| V1 | Encoding and sanitization | `backend/src/common/security-content/rich-text-sanitizer.helper.ts` with `fr-006-rich-text-sanitizer.spec.ts`; `context-encoders.helper.ts` with `fr-007-context-encoders.spec.ts`; raw SQL rule INV-SEC-033 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8530`) with `fr-003-raw-sql-allowlist.spec.ts` | Row-level mapping |
| V2 | Validation and business logic | INV-SEC-008 runtime-validated bindings (`PLATFORM_INVARIANTS_SPEC.md:7653`); INV-SEC-004 client value is not authority (`:7526`); `fr-002-authority-fields.spec.ts`; `fr-015-body-cap.spec.ts`; idempotency design `docs/architecture/specs/SECURITY_SPEC.md:204`; DTO rule `backend/AGENTS.md` | Row-level mapping |
| V3 | Web frontend security | INV-SEC-002 CSP (`PLATFORM_INVARIANTS_SPEC.md:7399`); INV-SEC-085 (`:7448`); `fr-009-header-policy.spec.ts`; self-host CSP `deploy/selfhost/Caddyfile:49`; no browser telemetry test `apps/portal/src/tests/security/telemetry-off.test.ts`; spec `SECURITY_SPEC.md:18` | Header proof on the real target path: the operations policy records the receipt as absent because hosting is deferred (`backend/src/common/custody/ops-alert.policy.ts:9-12`) |
| V4 | API and web service | `fr-005-endpoint-conformance.spec.ts`; `fr-014-list-pagination-caps.spec.ts`; `fr-016-throttler-fail-closed.spec.ts`; rate-limit design `SECURITY_SPEC.md:60`; callback authentication INV-SEC-036 (`PLATFORM_INVARIANTS_SPEC.md:8683`); OpenAPI freshness gate (`backend/AGENTS.md`) | Row-level mapping |
| V5 | File handling | `backend/src/common/security-content/detected-file-type.helper.ts` with `fr-004-detected-file-type.spec.ts`; file bucket runbook `docs/ops/RUNBOOKS/FILE_BUCKET_PROVISIONING.md`. FIRST_SCHOOL_PORTAL_V1 enables no upload: file rows `BP-FILE-*` are disabled (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`, section 3 list B) | N/A for the first release only if the reviewer accepts the profile as the basis. The code is catalogued, so V5 is not N/A for the platform |
| V6 | Authentication | INV-SEC-012 (`PLATFORM_INVARIANTS_SPEC.md:7787`), -014 (`:7834`), -015 (`:7862`), -020 (`:8223`); atomic guess counting INV-SEC-083 (`:8069`); latency opacity INV-SEC-082 (`:8057`); provider-owned factors `SECURITY_SPEC.md:282`; MFA guard `backend/src/auth/mfa-policy.guard.ts`; profile rows 5, 52, 53 | Row-level mapping |
| V7 | Session management | ADR-005 `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md`; spec `SECURITY_SPEC.md:102`; INV-SEC-077 (`PLATFORM_INVARIANTS_SPEC.md:8004`); revoke route `backend/src/security/principal-session-revoke.controller.ts:50`; `backend/src/security/fr-010-factor-removal-ends-sessions.spec.ts` | The browser Supabase session is recorded as a transitional non-conformance and a release blocker (`AGENTS.md`, rule 3) |
| V8 | Authorization | ADR-006 `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md`; INV-AUTHZ-001 to -008 (`PLATFORM_INVARIANTS_SPEC.md:2974-3168`); INV-SEC-039 (`:9184`); closed cross-tenant class (`:1935`); tenant predicate rule `backend/AGENTS.md` | Two-tenant, two-sibling isolation evidence is a pre-release requirement (`FIRST_SCHOOL_PORTAL_V1.md`, section 1) |
| V9 | Self-contained tokens | INV-SEC-007 (`PLATFORM_INVARIANTS_SPEC.md:7626`); INV-SEC-026 token algorithms (`:8488`); the portal holds no provider token (ADR-005) | Row-level mapping |
| V10 | OAuth and OIDC | INV-SEC-023 backend-owned single-use ceremony (`PLATFORM_INVARIANTS_SPEC.md:8368`). The profile disables `BP-IDENTITY-OAUTH-001` | Reviewer decides which rows are N/A: BrightPath consumes OAuth for integrations and is not an OAuth provider (not established by a document: TO BE ESTABLISHED) |
| V11 | Cryptography | Backups: AES-256 plus HMAC (`deploy/selfhost/backup/pg-dump-hourly.sh:2-3`); age for the CI artifact (`.github/workflows/backup-database.yml:114`); `ENCRYPTION_KEY` rotation note (`docs/deployment/DEPLOYMENT_GUIDE.md:482-496`); passwords stay with the identity provider (`FIRST_SCHOOL_PORTAL_V1.md:253`) | GAP: no algorithm and key-custody inventory found |
| V12 | Secure communication | HSTS (`deploy/selfhost/Caddyfile:55`); egress vetting INV-SEC-081 (`PLATFORM_INVARIANTS_SPEC.md:8080`); native transport INV-SEC-021 (`:8266`) | TLS proof on the target path (same absent receipt as V3) |
| V13 | Configuration | INV-SEC-001 (`PLATFORM_INVARIANTS_SPEC.md:7376`), -006 (`:7575`), -035 (`:8564`), -084 (`:8190`), -086 (`:7595`); `.github/workflows/gitleaks.yml`; `deploy/selfhost/generate-secrets.sh` | Row-level mapping |
| V14 | Data protection | `docs/legal/` (privacy policy, DPA, `SUBPROCESSORS.md`, `BACKUP_RETENTION_SCHEDULE.md`); INV-SEC-005 (`PLATFORM_INVARIANTS_SPEC.md:7552`); telemetry inventory `backend/src/privacy-rights/telemetry-release-manifest.ts`; spec `SECURITY_SPEC.md:459` | Retention and erasure in backups: GAPs A to D in `BACKUP_RETENTION_SCHEDULE.md` |
| V15 | Secure coding and architecture | INV-SEC-016 (`PLATFORM_INVARIANTS_SPEC.md:8092`), -017 (`:8117`), -018 (`:8145`); Semgrep invariants `.claude/semgrep/brightpath-invariants.yml` with `scripts/semgrep-invariants-ratchet.sh`; threat model `docs/security/THREAT_MODEL.md` | Row-level mapping |
| V16 | Security logging and error handling | INV-SEC-005 (`:7552`); INV-SEC-010 (`:7712`); denial log `backend/src/auth/authz-denial-log.helper.ts:40`; audit integrity alert `backend/src/audit/audit-integrity-alert.service.ts:38-40`; typed errors `SECURITY_SPEC.md:495` | Alerts reach no person (GAP 1 in `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`) |
| V17 | WebRTC | N/A: a search of `apps` and `backend/src` for "webrtc" and "RTCPeerConnection" returned no file, and the self-host CSP blocks other connection origins (`deploy/selfhost/Caddyfile:43-49`). The reviewer confirms against the pinned list | Reviewer sign-off |

## 5. Row-level table (to be generated)

One row per Level 2 requirement, filled by the generator of section 3.

| ASVS id | Level | Requirement (copied from the pinned file, never typed) | Status | Evidence or reason | Reviewer |
| --- | --- | --- | --- | --- | --- |
| (empty: needs the official list file) | | | | | |

## 6. Dynamic checks that exist

The repository has active scan workflows (`.github/workflows/zap-scan.yml`,
`.github/workflows/nuclei-scan.yml`, `.github/workflows/security-scan.yml`).
Their header comments say they have no PR, schedule or other-branch trigger
(`zap-scan.yml:3-5`, `nuclei-scan.yml:3-5`).
What they target and whether they have a recent receipt: not read for this draft.

## Gaps summary

- GAP AG1: no script turns the pinned official list into the section 5 rows (it can be built once the list file is fetched).
- GAP AG2: no algorithm and key-custody inventory exists for V11.
- GAP AG3: no target-path header and TLS receipt exists for V3 and V12.
- GAP AG4: existing audit rows cite ASVS 4.0 ids and have no re-map table to 5.0.

## Open facts

TO BE ESTABLISHED items. Each goes to the launch packet.

1. TO BE ESTABLISHED: the official ASVS 5.0.0 requirement file and its SHA-256. Who: the CTO, from the OWASP ASVS GitHub release for 5.0.0.
2. TO BE ESTABLISHED: the independent reviewer who signs N/A reasons. Who: the owner.
3. TO BE ESTABLISHED: whether the platform or only FIRST_SCHOOL_PORTAL_V1 is the scope of the mapping (V5, V10). Who: the owner.
4. TO BE ESTABLISHED: whether BrightPath acts as an OAuth provider anywhere. Who: an engineer, by reading the OAuth ceremony code.
5. TO BE ESTABLISHED: the target-path header and TLS receipts (needs a host). Who: the owner, once the host is chosen.
6. TO BE ESTABLISHED: the latest receipts of the ZAP, Nuclei and Semgrep gates. Who: an engineer.

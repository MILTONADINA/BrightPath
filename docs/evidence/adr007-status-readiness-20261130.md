# ADR-007 status readiness and signing path (read-and-record)

- Date: 2026-11-30 (CST)
- Base: dev `62479e1f99`, branch `docs/adr007-status-readiness-20261130`
- Scope: read-only. No source, ADR bytes, receipt or owner-decision file was changed. Nothing was signed, pushed or merged.
- Abbreviations: ADR = `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`; R1..R4 = `docs/product/owner-decisions/ADR007_TRUST_R{1..4}*_RECEIPT.md`; INV = `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`; OR-001 = `docs/product/owner-decisions/OWNER-RELEASE-001.md`.

## 1. Verdict

- Status: ADR-007 is `Proposed` (ADR:3) and must stay so until runtime-envelope evidence exists (INV:3909-3911). No document defines a status-change procedure that a signature alone satisfies.
- The only status gate is the runtime envelope (INV-AUTHZ-028). It is OPEN on this tree: production still refuses with `BOOT_POLICY_NOT_INSTALLED` and admission is constant-false.
- A sign command for ADR-007 status would sign a text the docs say must not change yet. The signable artifacts that exist are owner receipts (R1 to R4), and the current ADR bytes are already bound by R4.
- The R4 signing script `sign-trust-r4.sh` (in the owner's Application Support tools folder, not this repo) is stale: it expects the pre-R4 digest and a DRAFT receipt. It would refuse on this tree. Not run (see section 5).
- The readiness gate `scripts/check-release-authority-readiness.mjs` FAILS on this tree (regression, section 4, C-E1).

## 2. Conditions before ADR-007 status may change from Proposed

Status key: MET = documented and evidenced here; PARTLY = documented, partly evidenced; OPEN = not evidenced; UNCHECKED = claimed in a receipt, not re-verified here. Actor: ENG = engineering, IND = independent review, OWN-SIG = owner signature, OWN-CER = owner ceremony (hands-on key custody or live act).

| ID | Condition and source (file:line) | Status | Actor | Evidence on this tree |
|---|---|---|---|---|
| C1 | Runtime envelope with independent evidence: catalogue, boot root, selector, fence, full execution envelope and evidence suite. "ADR-007 MUST remain `Proposed`" until then (INV:3903-3911; ADR:1311-1313; R2:49-51) | OPEN | ENG, IND | P2 plan:89-97 lists refusals R1-R9 still in code; release-control-runtime.helper.ts:48 `PRODUCTION_ADMISSION_ACCEPTED = false`; boot-policy-verifier.helper.ts:102 returns `BOOT_POLICY_NOT_INSTALLED` |
| C2 | Owner TRUST-R2 acceptance of the reviewed ADR text (ADR:10-15; R1:29-30) | MET (owner) | OWN-SIG | R2 status line and binding table (R2:3, R2:15). ADR digest is superseded for this file by R4 (R4:17-19). Current sha256 of ADR = 004d69fb2fc0... equals R4:17 |
| C3 | Owner act to record the R2 review evidence (three independent reviews) (R2:23-27) | UNCHECKED | IND | Claimed in R2; the review artifacts were not re-read here |
| C4 | Root and online key custody ceremony (ADR:14-17; OR-001:56-61; BR-22 ADR:1208) | OPEN | OWN-CER | `grep -n -i "custody\|ceremony" docs/OWNER_ACTIONS.md` returns no lines. V1_PREFLIGHT_EVIDENCE.md:231 lists it as a remaining step |
| C5 | Staged deployment selector / real cohort identities (ADR:16-17; OR-001:62-67; BR-23 ADR:1209) | OPEN | OWN-CER | OR-001:65-67: "the actual ids do not exist until the first schools are onboarded" |
| C6 | Per-manifest live-activation receipt for every STAGED to ENABLED (ADR:1084-1096; OR-001:68-71) | OPEN | OWN-CER | No manifest is ENABLED; R4:24 and R2:55 grant nothing |
| C7 | First-production-exposure receipt, D10-8(b) (ADR:17-18; ADR:1089-1090) | OPEN | OWN-CER | Not present in the tree |
| C8 | PROFILE-R1 and PROFILE-R2 owner receipts (R2:58-59; ADR:1-25 "Not covered") | OPEN | OWN-SIG | V1_PREFLIGHT_EVIDENCE.md, OWNER_ACTIONS list item 3: "sign PROFILE-R2 over the rebound profile" |
| C9 | AC-012 boot-installation receipt, root key, one signature (ADR:1293-1297; BR-2, BR-3, BR-24 ADR:1210) | OPEN | OWN-SIG, OWN-CER | Needs C4 first (BR-22). P2 plan:601 marks it owner-only |
| C10 | RELEASE-AUTH-AC-012 gate: "all owner decisions at the top of this ADR have immutable decision receipts" (ADR:1084-1086; reading ADR:1104-1107) | PARTLY | OWN-SIG | Top-of-ADR decisions = TRUST-R2 (R2) and D10-1..9 (R1:22-24). The "Separately" items C4-C7 sit outside this reading, per R4:32-34. The reading is owner-visible text, not settled by a receipt about C4-C7 |
| C11 | G2.3 owner choices approved "before profile activation" (PREFLIGHT_CHECKLIST:59-60) | PARTLY | OWN-SIG | V1_PREFLIGHT_EVIDENCE.md:134 "PARTIAL". Gate is before activation, not before status |
| C12 | G2.4 signed exact-artifact profile manifest (PREFLIGHT_CHECKLIST:61-63) | OPEN | OWN-SIG, ENG | V1_PREFLIGHT_EVIDENCE.md:135 "NOT MET"; V1:231 "after key custody ceremonies, G2.3" |
| C13 | Each boot-installation and manifest receipt is per target; no receipt may reach ENABLED on staging alone (ADR:1097-1114) | MET as text | - | Text present (ADR:1104-1110). Not an enforcement claim |
| C14 | R3 practice code: independent security verification and CTO line review before merge (R3:34) | UNCHECKED | IND | Not a status condition; recorded because the practice stack is on this path |
| C15 | R4 second amendment (MFA, setup, recovery, invitation, version check) before launch (R4:53-54) | OPEN | ENG, IND, OWN-SIG | Not a status condition; launch condition |

Working reading: the status line may change only when C1 is MET. C2 is already MET. C4-C9 are ceremonies and receipts that gate activation, not the status line. The docs do not state a separate status-change signature.

## 3. Ceremony steps: what the owner does, and what a rehearsal proves

No real key was touched. No file under the owner's SSH configuration was read. The rehearsal used a throwaway ed25519 key created inside a `mktemp -d` directory (section 7, lines E6-E7).

| Step (source) | Owner does, with own hands | Rehearsal with throwaway synthetic key can prove beforehand | Cannot be proven by rehearsal |
|---|---|---|---|
| Root key generation, offline, hardware, separate backup (OR-001:56-61; BR-22) | Generate on hardware token; create backup; PIN and touch (ADR:386-392) | Signing and verification mechanics of the signed-envelope format (E6-E7) | Custody, backup, PIN/touch, offline storage |
| Online signing key, non-exportable (OR-001:56-58) | Create in KMS/HSM or token; never export | Practice stack loader refusal and acceptance with `practice-` keys (R3:19-22; practice run docs/evidence/p2-production-mode-practice-run-20261127.md) | Non-exportability, key custody |
| Install root public key and policy digest through protected path (BR-23; OR-001:60-61) | Protected installation, real target identities | Loader refuses digest or key mismatch (test in release-auth-ac-012.production-boot-wiring.spec.ts, not run here) | Real identities, protected host access |
| Sign AC-012 boot-installation receipt, single signature (BR-2, BR-3, BR-12, BR-24) | Sign on token with root key, exact statement text (ADR:391) | Receipt byte format and single-signature refusal (release-auth-ac-012.boot-receipt.spec.ts, not run here) | Real root key, owner statement check |
| Admit artifact and profile manifests as release-approver (P2 plan:604, 620) | Owner signs each manifest, plus MFA-stepped operator session (ADR:110-111) | Manifest admission against practice policy | Real artifact identity |
| Cohort identities and widening receipt (OR-001:62-67; ADR:114) | Owner records real tenant ids through authenticated operator session; root-class signature for widening | Synthetic tenant ids only | Real tenants (none onboarded) |
| Live activation receipt, STAGED to ENABLED (OR-001:68-71; ADR:582-602) | Owner-authored Verified signed commit per manifest | The same signed-commit mechanism, with the synthetic key (E6-E7) | Owner intent; GitHub Verified status of a real key |
| Promotion dev to main (OR-001:31-34) | Owner-only merge-commit PR on owner instruction | Nothing local | Everything (GitHub, owner) |
| Revocation through recovery root (OR-001:40-42; ADR:117) | Root-authorized owner document | Key-revocation spec (adr007-key-revocation.spec.ts, not run here) | Real revocation, root custody |

## 4. Engineering blockers found on this tree

| ID | Finding | Evidence | Owner |
|---|---|---|---|
| C-E1 | Readiness gate fails: the checker looks for `code: 'RELEASE_AUTHORITY_UNAVAILABLE'` inside `release-admission.guard.ts`, but commit a5c95591ae moved the code to `preprincipal-unavailable.helper.ts` (`release-admission.guard.ts:29-30`, `:170`) | check-release-authority-readiness.mjs:172, :475; a5c95591ae subject line; R2:30 says the check passed when it was signed | ENG |
| C-E2 | Runtime envelope P1-P8 not started beyond containment (P2 plan:89-99, 676) | P2 plan §1.1, §3, §5 | ENG, IND |
| C-E3 | Stale R4 signing script (section 5) | sign-trust-r4.sh:16-28 | ENG (script is outside repo; owner runs it) |

## 5. Status-change commit: files, digests, and the stale script

Current digests (sha256, this tree):

| File | sha256 now | Digest bound by |
|---|---|---|
| ADR-007-SIGNED-RELEASE-AUTHORITY.md | 004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77 | R4:17 (supersedes R2:15 0bebb15a…) |
| OWNER-RELEASE-001.md | d502f38c1a18cff0e3f7e03b098caa744090b81fbd274995bbf84328b58ead44 | R1:17, R2:16 |
| ADR007_RECEIPT_DRAFT.md | 30edf22cfba2ac71630c05f90ed7243dd9e2832d7f8eb3542ed586049337c7f0 | R1:18, R2:17 |
| ADR007_TRUST_R1_RECEIPT.md | f9bed9c04a26a7c31b8ac3096ce581be0c4c7eec80b747952d86e9ed0998dd05 | R2:18 |
| ADR007_TRUST_R2_RECEIPT.md | e038318188e49305722562f33c96acb72f0c05df3b62951fecc0351a3265b6d3 | not bound by any receipt |
| ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md | 52caea59b90ff98567881edc1df4db224c8cfe8fb25bfb191fade4bc2d67bb7b | not bound |
| ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md | 3bcbedf5c14b93e09fbb2c244f2976706d3a7a33305c61642587a9ce7fe18e57 | not bound |
| INV spec PLATFORM_INVARIANTS_SPEC.md | d547049a98fdd79d6d3785a04383c32e780eb1b288441cb82a8ed02a0e25c237 | n/a |
| V1_PREFLIGHT_EVIDENCE.md | d1e9c0dca35a5fe002168ae1793a44b8cb92bc50ee2da41d571b35672df01441 | n/a |
| OWNER_ACTIONS.md | a28a2d98c806270df0691a2a9dcfd80e626408dbccfdfb417753bc7a47a886be | n/a |

Files a status change would touch (only after C1 is MET):

| File | Change | Digest the commit must show |
|---|---|---|
| ADR-007 | status line only; ADR bytes change | old 004d69fb…; new digest recorded in the new receipt |
| New owner receipt `ADR007_TRUST_R<n>_*.md` (name checked free first) | binds new ADR digest, supersedes R4:17 for this file only, as R4:19 did for R2 | new ADR digest; R1, R2, R3, R4 digests stay unchanged |
| INV spec, INV-AUTHZ-028 | Only through the governed ratchet; the clause requires Proposed until envelope evidence exists, so the change must add the evidence condition, not weaken it | old d547049a…; new digest |
| V1_PREFLIGHT_EVIDENCE.md, OWNER_ACTIONS.md | G2.3 and status text | old d1e9c0…, a28a2d… |
| Product specification | "no profile approved" text (INV:3909-3910 requires it) | not inspected here |

The pattern to copy from R4 is: a receipt that names the exact old and new digests, a one-file supersession sentence, the owner's own signature on the commit, and an explicit "grants no authority" section.

Stale `sign-trust-r4.sh` (read only, not run):
- Line 14 hard-codes the clone `w-adr007-preprincipal-acceptance-package-1128`. The directory exists (test -d output, section 7 line E9). Its branch was not checked here.
- Line 21 `OLD_SHA=0bebb15a…`. The current ADR digest is 004d69fb…, so line 27 refuses with "already amended?".
- Line 28 requires the DRAFT status marker in the receipt's line 3. R4 line 3 no longer carries the draft marker, so line 28 also refuses.
- Lines 33-45 read `~/.ssh/*.pub` and the ssh-agent to find the key. This was not executed.
- The script's proof step verifies R2 commit `ad4df21bda`. In this clone `git log --format='%h %G?'` gives `N` for that commit and for `e66bf47819` (E4), so the Verified claim is not reproduced here.

Conclusion: a new status-change script needs new OLD/NEW digests, a new receipt state check and a new clone path. Its proof step needs GitHub's Verified view or an allowed-signers file the owner supplies.

## 6. Ordered list before any sign script can go to the owner

Hours are engineering guesses, not measurements. Sizes come from P2 plan §3 (S < 150 lines, M 150-600, L 600-1500, XL > 1500) converted at an assumed S 4h, M 12h, L 30h, XL 60h.

| # | Step | Actor | Hours (guess) | Depends on |
|---|---|---|---|---|
| 1 | Owner decides whether a status-neutral receipt is wanted, or a status change, which is blocked by C1 | OWN-SIG | 0.5 | - |
| 2 | Fix readiness gate C-E1 so it checks the moved code and passes; run it | ENG | 2 | - |
| 3 | Decide OPEN-1..OPEN-10 (P2 plan §4); owner or CTO records answers | ENG, OWN | 4-8 | - |
| 4 | Runtime envelope P1 catalogue entries (L-XL) | ENG | 40 | 3 |
| 5 | P2 allowlist source and build step (M) | ENG | 12 | 3, 4 |
| 6 | P3 pinned BFF-on environment (S-M) | ENG | 8 | 3 |
| 7 | P4 absence build (XL) | ENG | 60 | 5, 6 |
| 8 | P5 control plane and ControlAuthority (L) | ENG | 30 | 3 |
| 9 | P6 execution adapters (M-L) | ENG | 20 | 3 |
| 10 | P7 single runtime store (S-M) | ENG | 8 | 3 |
| 11 | P8 signed inputs and runbook (M) | ENG | 12 | 7, 8 |
| 12 | Practice rehearsal of the production loader on the new tree, with practice keys (rerun of the 2026-11-27 run) | ENG | 4 | 11 |
| 13 | Independent review of the envelope against INV-AUTHZ-028 (C1) | IND | 12-20 | 4-11 |
| 14 | Draft the status-change receipt, ADR status edit, INV and evidence edits, updated sign script | ENG | 6 | 13 |
| 15 | Independent review of step 14 | IND | 2 | 14 |
| 16 | Dry run of the new script in a throwaway clone, with a synthetic key, no real `~/.ssh` | ENG | 2 | 14 |
| 17 | Owner ceremonies C4, C5, C7, C8, C9 (not engineering) | OWN-CER, OWN-SIG | unsized by owner | 12-16 |

Sum of engineering steps 2-16, guess: about 210 to 250 hours, most of it steps 4-11. The envelope is the long pole, and no sign script shortens it.

## 7. Command log (this session)

Each line is the exact text the command printed. Commands were run from `/Users/milto/Projects/BrightPath-runtime/work/w-adr007-status-readiness-1130`.

- E1 `git merge-base --is-ancestor e66bf47819 HEAD && echo ANCESTOR_OK` → `ANCESTOR_OK`
- E2 `shasum -a 256 docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` → `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77  docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`
- E3 `node scripts/adr007-contract.test.mjs` → `ℹ pass 6`, `ℹ fail 0`
- E4 `git log --format='%h %G?' -1 e66bf47819` → `e66bf47819 N docs(owner): TRUST-R4: ADR-007 admits sign-in, refresh and logout before a principal exists (signed by the owner)`
- E5 `node scripts/check-release-authority-readiness.mjs` → `FAIL: ReleaseAdmissionGuard is missing fail-closed contract: code: 'RELEASE_AUTHORITY_UNAVAILABLE'`; exit code 1
- E6 throwaway rehearsal: `ssh-keygen -q -t ed25519 -N '' -f <mktemp>/synthetic_key`, then `git commit -S` in a throwaway repo under `mktemp -d`, then `git verify-commit HEAD` with an allowed-signers file → `Good "git" signature for owner with ED25519 key SHA256:<fingerprint of the throwaway key, not recorded>`
- E7 rehearsal log: `git log --format='%G?' -1` in throwaway repo → `N` before allowed-signers was configured (the git config point, not a finding about the real key)
- E8 `git log --format='%h %G?' -1 ad4df21bda` → `ad4df21bda N docs(owner): TRUST-R2 acceptance receipt for ADR-007 (signed on the owner's instruction)`
- E9 `test -d "$HOME/Projects/BrightPath-runtime/work/w-adr007-preprincipal-acceptance-package-1128"` → `PKG_CLONE_EXISTS`
- E10 `grep -n "PRODUCTION_ADMISSION_ACCEPTED" backend/src/release-control/release-control-runtime.helper.ts` → `48:export const PRODUCTION_ADMISSION_ACCEPTED = false;`
- E11 `grep -n "BOOT_POLICY_NOT_INSTALLED" backend/src/release-authority/boot-policy-verifier.helper.ts` → `102:    return { ok: false, findings: ['BOOT_POLICY_NOT_INSTALLED'] };` (first hit)
- E12 `grep -n -i "custody\|ceremony" docs/OWNER_ACTIONS.md` → no lines
- E13 `git log --oneline -3 -- scripts/check-release-authority-readiness.mjs backend/src/common/guards/release-admission.guard.ts` → `a5c95591ae fix(release-authority): the one registered 503 lives in the decorator-free helper so the session store does n`
- E14 `shasum -a 256` on R1..R4, INV, PREFLIGHT, P2 plan, V1_PREFLIGHT_EVIDENCE, OWNER_ACTIONS, OWNER-RELEASE-001, ADR007_RECEIPT_DRAFT (digests in section 5)
- E15 `git rev-parse --short HEAD` → `62479e1f99`; `git status --short | wc -l` → `0`
- Files read (not run): the ADR (ranges 1-130, 1080-1134, 1278-1322, grep for status and conditions), R1-R4, P2 plan (ranges 1-250, 250-369, 591-690), PREFLIGHT_CHECKLIST, INV-AUTHZ-028 (3897-3926), V1_PREFLIGHT_EVIDENCE G2 rows, OWNER-RELEASE-001, OWNER_ACTIONS (edge section), sign-trust-r4.sh (read only, not executed).

## 8. Not done, and why

- No backend Jest suite was run. Only the two node gates in E3 and E5 were run.
- `sign-trust-r4.sh show` was not run: its key check reads `~/.ssh/*.pub`, which this task forbids.
- Receipt R2 and R4 signatures were not verified against a real allowed-signers file; the repository does not contain one.
- The throwaway rehearsal directory was left in the system temp area; it contains only a synthetic key.

## 9. Open questions for the owner

1. Is a status-neutral receipt (ADR stays Proposed, new receipt records the current bytes) what is wanted now, or nothing until C1?
2. Should C-E1 (readiness gate) be fixed before the envelope work, since R2:30 cites the check as a passing gate?
3. Who holds the R2 review artifacts for C3? They were not re-read here.

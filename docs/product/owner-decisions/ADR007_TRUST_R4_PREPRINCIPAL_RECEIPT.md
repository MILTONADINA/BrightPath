# ADR-007 TRUST-R4 receipt: sign-in, refresh and logout before a principal exists

Status: SIGNED — TRUST-R4 ACCEPTED (pre-principal sign-in, refresh and logout; grants no authority and activates nothing)
Signer: Milton Adina (accountable owner, OWNER-DOC-001)
Signature: this file's status-changing commit, signed with the owner's registered signing key; the same commit carries the amended ADR-007 bytes named below. The owner ran the signing command themselves after being shown this text; the agent prepared the change and did not run the signing command (ADR-007: agents may draft the receipt, never sign it).
Signature date: the date of this file's status-changing commit (America/Chicago)
Provenance: on 2026-11-28 at 11:28 CST the owner wrote in chat, about the ADR answers: "for 'ADR answers' i will go with your recommendations". The CTO decided the readings under that instruction (`ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md`). A chat answer is recorded here as provenance only; it is not the signature.

The name TRUST-R4 was free: no file in the repository used it when this draft was written.

## What this receipt binds

The owner accepts, as TRUST-R4, the ADR-007 text amended by T1 to T5 of the pre-principal amendment draft (version 6), over these exact bytes:

| File | SHA-256 |
| --- | --- |
| `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` |

It supersedes, for this file only, the digest TRUST-R2 bound (`ADR007_TRUST_R2_RECEIPT.md:15`, `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`). In the words of the amended ADR (last sentence of T5): "For this file as amended to admit sign-in, refresh and logout, TRUST-R2 acceptance is the receipt `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md` together with the owner's signed commit that made that amendment, which supersedes that receipt's digest binding for this file only." The other files TRUST-R2 binds, and TRUST-R2's items 1 to 4 (TRUST-R3 included), are unchanged.

## The six readings (reasons in the answer sheet)

1. Sign-in reads only the signing-in subject's own tenant link, to bind the session; its answer carries no tenant, school or role content (sheet:9-10).
2. No manifest reaches `ENABLED` in any environment without that manifest's own written live-activation receipt; AC-012's owner decisions are TRUST-R2 and D10-1 to D10-9 (sheet:11-13).
3. One environment is one deployment target; a practice stack is one (sheet:14).
4. A cohort manifest goes `DISABLED → STAGED` only while its target's baseline is `ENABLED` (sheet:15).
5. The baseline's existing `surface_channel` field is fixed to `PORTAL`/`web-production`; no field is added (sheet:16).
6. Refresh includes no separate CSRF read; the status read runs at stage two; no new operation id (sheet:17).

## What this amendment says about the receipts behind AC-012, stated plainly

The new AC-012 text (T5) says that "all owner decisions at the top of this ADR" are TRUST-R2 acceptance and the LB-10 decisions D10-1 to D10-9, and that their receipts exist (R1 provides the LB-10 receipts, as OD:1110 records; TRUST-R2 was accepted on 2026-11-24). By signing, the owner accepts that reading: the decision gate of AC-012 is treated as already open, and what stops anything from going live is the receipt each manifest needs for its own `ENABLED` step, in every environment.

What still stops a PRODUCTION activation before the key ceremony, in text this amendment does not touch: a production boot policy is trusted only through the owner's boot-installation receipt, signed with the root key (ADR-007 "Boot-installation receipt contract", BR-3, BR-23, BR-24; "the owner's signature on the actual AC-012 boot-installation receipt ... Neither is performed here"), and the root key exists only after the custody ceremony (BR-22). AC-012's own failing observation stays: "a real target booted with a boot policy whose verifier, key, target or manifest digest differs from its receipt fails readiness". So production cannot boot ready, admit or enable anything before that ceremony and receipt, with or without this amendment (checked by the CTO on 2026-11-28 against the signed text; review 4's worst-case section was written before T5 took its final form).

## Review history, stated as it happened

- Three option-style drafts (versions 1 to 3) were each found NOT READY by an independent review (reviews 1, 2 and 3). Drafting then stopped; the readings were decided in the answer sheet; a single-path text (version 4) was written from it.
- Review 4 of version 4: NOT READY, with four wording fixes (exact sentences) and two missing decisions. The CTO decided the two (the AC-012 receipts; what "the outcome" carries); version 5 applied all six. The CTO added two fail-closed sentences that review 4 had named (a missing key; a tenant link gone at refresh).
- Check 5 of version 5 (only the changes since review 4): every fix present, T5 and the CTO's two sentences consistent with the signed text, the pasted ADR passing the ADR's contract test; NOT READY on exactly one point, with the exact sentence to add as the last sentence of T5. The CTO added that sentence verbatim (version 6). **No independent reviewer re-read the text after that last sentence was added.**
- The CTO then checked the bytes mechanically: every line the patch adds to ADR-007 is verbatim from the reviewed blocks of version 6; the amended digest equals the value above; the ADR's contract test, spec traceability and the custody-claims check pass on the patched tree.
- The automatic reviewer's answer on the pull request that carries this package is recorded there, before the signature.

## What it grants

Nothing is authorised. No key is trusted; no boot policy is installed; no manifest is admitted, staged or enabled on any target; no profile is approved; nothing is activated (RELEASE-AUTH-AC-012). ADR-007's status stays `Proposed` (INV-AUTHZ-028).

## What it costs, and what is still required before launch

- The 2026-11-27 practice run cannot be repeated as it was run: a cohort can no longer be `STAGED` on a target whose baseline is not `ENABLED`, and no practice baseline is enabled.
- Administrators and the operator can sign in but are denied every protected operation until MFA has a catalogue entry.
- Invited staff cannot set a password or accept an invitation, nobody can recover a password, and a person who fails stage two cannot end their other sessions themselves.
- Required before launch: a second amendment of ADR-007 that admits MFA verification, setup complete, recovery request and complete, invitation preview and accept and the version check, each with its LB-06 classification.
- Required before this amendment is usable: the build list (`ADR007_PREPRINCIPAL_BUILD_LIST_20261128.md`), each item with its own tests and gates, and each `ENABLED` transition with its own owner receipt.

## Records kept beside this receipt

- `ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md`: the readings and their reasons.
- `ADR007_PREPRINCIPAL_BUILD_LIST_20261128.md`: what has to be built, with the CTO's engineering choices.
- `docs/evidence/adr007-preprincipal-acceptance-package-20261128.md`: how the amended bytes were built and proven before signing.
- The amendment draft `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md` is withdrawn in the signing commit.

# ADR-007 TRUST-R4 receipt: sign-in, refresh and logout before a principal exists

Status: DRAFT — NOT SIGNED. Drafted by a worker agent for the owner. It has no effect until the owner signs it.
Signer: Milton Adina (accountable owner, OWNER-DOC-001)
Signature: pending. The owner signs by making this file's status-changing commit themselves, signed with their own registered signing key; that one commit also carries the amended ADR-007 bytes below. An agent may prepare the exact change (`ADR007_PREPRINCIPAL_ACCEPTANCE.patch` beside this file) and may never make or run the signing commit itself (ADR-007: "agents may draft the receipt, never sign it").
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

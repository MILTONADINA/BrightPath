# TRUST-R5 — Amendment 5 successor to TRUST-R4

Status: ACCEPTED BY THE OWNER 2026-12-18 CST — SIGNED (document decision only; activates nothing).

Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED. Activates nothing.

This proposed receipt supplements TRUST-R4 only for the four additional
pre-principal ids named by ADR-007 Amendment 5:

- `auth.bff.recovery_start`
- `auth.bff.recovery_complete`
- `auth.bff.setup_complete`
- `identity.principal.bind`

The original three sign-in/refresh/logout ids remain unchanged. Amendment 4's
boot-installed baseline remains exactly those three. Every additional id needs
an independently reviewed typed entry and execution adapter, the declared
credential channel, the measured MANIFEST_VERIFIER TCB digest, exact artifact
and manifest signatures, and its target-specific activation receipt. An
Amendment 5 or TRUST-R5 signature is not any of those artifacts.

Acceptance is conditional on the owner's separate acceptance of Amendment 5. It
supersedes TRUST-R4's three-only admission boundary only for these four ids; it
does not change the historical TRUST-R4 receipt or any other TRUST-R2/R3/R4
binding. It does not accept the rejected Amendment 3, system mail, MFA, legacy
setup routes or `POST /api/v1/identity/invitations/accept`.

For the first-school path, row 11 acceptance is setup/complete. In-app link
custody and SETUP-EXISTING-SUBJECT require the separate OWNER-INVITE-002
contract. Recovery mail and the unimplemented principal-bind operation remain
disabled; no signature supplies missing implementation or conformance evidence.

The signer must review Amendment 5, TRUST-R4 and OWNER-INVITE-002 together.
ACCEPT approves this bounded successor receipt design; REJECT approves nothing.
A signed design receipt never substitutes for an installed root-key-signed boot
receipt or a target-specific live-activation receipt.

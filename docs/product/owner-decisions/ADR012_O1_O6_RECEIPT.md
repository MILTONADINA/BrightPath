# ADR-012 decisions O1-O6 receipt

Status: SIGNED — ADR-012 O1-O6 CONFIRMED (decision record; ADR-012 stays Proposed; activates nothing)
Signer: Milton Adina (accountable owner, OWNER-DOC-001)
Signature: this file's introducing commit, SSH-signed with the owner's registered signing key (ED25519 SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ)
Provenance: written by `scripts/sign-owner-receipt.py` in the owner's own terminal after the owner typed the confirmation phrase; no agent ran the signing command
Signature date: 2026-12-11 CST
Reviewed source commit: e9209278551eac70ab429a038438804f9407fa77

The owner confirms ADR-012 decisions O1-O6 at their recommended defaults, as recorded in these
exact bytes (decided in chat on 2026-11-20). This does not accept ADR-012: acceptance still needs
O11 (the native threat model Accepted, F1-F15 pass, D1-D6 exist). It adds no Custody-Evidence
marker and signs no native release-profile approval.

| # | Decision | Recommended default |
| --- | --- | --- |
| O1 | Confirm or reverse the T3 residual risk, and whether option D (native BFF) follows | Confirm, conditional on provider revocation, rotation, timebox and inactivity bound being live. Keep D as the follow-on. |
| O2 | Production access-token lifetime, rotation, absolute timebox, inactivity bound | Provider default 1 h access token, rotation on, timebox and inactivity bound longer than the longest expected offline stretch for the cohort, recorded as profile evidence. |
| O3 | Per-journey RPO, loss window and offline lease length | Name them per enabled journey from low-end-device measurement; start with attendance and a lease measured in days, not hours. |
| O4 | Software-only keystore devices | Block the native profile on that device and route the user to the portal/PWA. A memory-only session with no offline store is the alternative where the profile names it. |
| O5 | One database key per device, or per principal | Per principal on profiles that enable shared devices, so A/B isolation is cryptographic. One key elsewhere. |
| O6 | Lost-device response beyond session and provider revocation | Revocation only. No remote-wipe push in V1. |

| File | SHA-256 |
| --- | --- |
| `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md` | `27859e197162e55cdae331ebe08a783965521fa0c8cd6e6019743f166580414e` |

This receipt binds only the bytes above. It grants no authority, admits or enables nothing, and changes no release profile, key, boot policy or hosting.

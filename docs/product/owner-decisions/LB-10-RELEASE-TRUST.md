# LB-10 decision packet: release trust for the controlled first-school release

- **Status:** decision packet, prepared 2026-10-07 by LANE-RELEASE. Every answer
  below is a recommendation. Nothing here is decided, approved or provisioned.
  [ADR-007](../../architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md) lists
  these as owner decisions (lines 10–13). RELEASE-AUTH-AC-012 forbids an
  `ENABLED` profile, a trusted key or a production claim until each decision
  has an immutable receipt. PRODUCT_SPEC `OWNER-RELEASE-TRUST-001` says the same:
  "No profile can be `ENABLED`."
- **Who decides:** the owner (Milton Adina). The packet is written for a solo
  developer. Where a choice needs a second human, it says so.
- **Plan context:**
  [`../RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md`](../RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md).
- **Prices:** orders of magnitude only. **The owner must verify current
  pricing and feature availability** before buying anything. None of the
  figures below is a quote.

## What stays disabled until these are decided

All of it. The production boot-policy source is `NO_TRUST_ROOT` and the
activation lock stays `LOCKED_PENDING_ADR_007_ACCEPTANCE`. No signature can
verify, no profile can be admitted or staged, and every deployed runtime,
including the 2026-11-28 staging candidate, answers 503 for every product
operation. Engineering can keep building and proving the envelope with
per-test-run keys, because BP-RELEASE-MANIFEST-001 allows isolated test
identities. Test keys can never become trusted.

Decide D10-1 through D10-4 by about 2026-11-01. That leaves time to provision
staging for 2026-11-28. D10-5 through D10-8 can follow, but they must be decided
before the first `STAGED` transition in staging.

## D10-1. Signing identities, roles and quorum

ADR-007 §2 requires action-specific signer roles and quorum rules inside the
boot policy. The proposed roles:

| Role | May sign | Never may |
| --- | --- | --- |
| `boot-root` | Boot-policy versions, key registry and revocations, recovery | Profiles or transitions |
| `release-approver` | Profile manifests (admission) and promotion intents (`DISABLED → STAGED`, `STAGED → ENABLED`, `SUSPENDED → ENABLED`) | Boot policy |
| `emergency-disable` | Only `ENABLED → SUSPENDED` and `REVOKED` transitions | Anything that enables an operation |
| `build-attester` | The artifact-manifest digest of a CI build from `main` (provenance per ADR-004) | Profiles, transitions, boot policy |

Options for `release-approver` quorum:

| Option | What it means | Consequence | Cost |
| --- | --- | --- | --- |
| **Q-A: 1-of-1 owner, with compensating controls** | Owner's key alone admits and promotes | Fast; no second person. The risk is a single compromised or mistaken key. Controls: (1) admission also requires a matching `build-attester` statement, so two independent facts are needed; (2) a mandatory observation period in `STAGED` before `ENABLED`, recorded in the profile; (3) every transition writes an append-only receipt and notifies an out-of-band channel; (4) a sunset: Q-B is required before general availability or a second school | Hardware key only |
| Q-B: 2-of-2, owner plus a named second human | Two keys held by two people | Real separation of duties. Adds latency and dependence on the second person's availability | The second person's time plus a hardware key |
| Q-C: 2-of-3, two owner tokens plus an offline recovery key | Avoids lockout | No real separation, since one person holds all keys. Better treated as a custody backup than as a quorum | Three hardware keys |

**Recommendation: Q-A**, with all four compensating controls written into the
boot policy and the profile schema, and a recorded sunset to Q-B before general
availability. Reason: BrightPath has one owner today. A fake quorum (Q-C) would
look stronger without being stronger. `boot-root` stays a separate, offline key
under every option.

## D10-2. Root and online key custody

Ed25519 signatures. Node's built-in `crypto` verifies them without new
dependencies. Private keys are never stored in the repository, an artifact, a
manifest, a log or ordinary Vercel runtime configuration (ADR-007 §2).

| Option | Fits | Consequence | Indicative cost (verify) |
| --- | --- | --- | --- |
| **K-1: hardware tokens** that produce raw Ed25519 signatures (for example a YubiKey 5 series with firmware that supports Ed25519 in its PIV applet, used through PKCS#11) | `boot-root` (offline, primary plus sealed backup in separate places), `release-approver`, `emergency-disable` | Strong and cheap. Signing is manual and needs the device present, which suits a few transitions per month. Losing both copies of `boot-root` forces a full re-key. Note: the checked-in verifier accepts raw Ed25519 over the exact manifest bytes. FIDO2-only keys (OpenSSH `ed25519-sk`, which signs a wrapped digest) would need an extra verifier format first, so do not buy FIDO2-only keys for this role | About USD 50–90 per token; 3–4 tokens |
| K-2: cloud KMS with HSM protection (for example Google Cloud KMS, which offers Ed25519 signing keys; check AWS KMS availability for Ed25519) | `build-attester`; optional `emergency-disable` reachable from a phone | Good availability and audit logs. Adds a cloud account, IAM and a billing surface, and the KMS IAM becomes part of the trust base | Usually a few USD per key per month plus per-operation fees |
| K-3: dedicated HSM cluster (for example AWS CloudHSM) | Large organizations | Strongest isolation, poor fit at this stage | Roughly USD 1,000+ per HSM per month; high availability needs two |
| K-4: encrypted software key on an offline device | Stop-gap only | Cheapest. Weak against malware and loss, and no attestation | About USD 0 |
| K-5: Vercel-managed signing keys (if the owner's plan offers them) | `build-attester` | Keeps provenance inside the deployment platform; the platform becomes part of the trust base | Unknown; verify with the plan |

**Recommendation:**

- K-1 for `boot-root`: two tokens, one primary and one sealed backup kept in a
  separate location, used only offline.
- K-1 for `release-approver` and `emergency-disable`: one token each, plus one
  spare.
- K-2 (HSM protection level) for `build-attester`, bound to CI from `main` only.

This needs GitHub Actions billing restored; until then there is no CI
attestation, so no admission. Indicative total: USD 200–400 one-off plus a few
USD per month. Reason: hardware tokens make the human roles phishing-resistant
at low cost, and CI attestation needs a machine identity that a token cannot
provide.

## D10-3. Exact staged deployment selectors and cohort

| Environment | Selector | Cohort for `STAGED` | Recommendation |
| --- | --- | --- | --- |
| Staging (2026-11-28) | Vercel project ID plus a dedicated staging environment, publication host and artifact-set digest | One internal test tenant with synthetic data and at least two sibling leaf schools, so ADR-006 isolation is exercised | Adopt |
| Production (2026-12-12) | Vercel project ID plus `production`, publication host and artifact-set digest | The first school's tenant and its leaf schools (ADR-006 pair), assigned server-side | Adopt; after the observation window, promote to a cohort-free `ENABLED` profile only while tenant creation stays disabled, so the deployment hosts no other tenant |

Consequence: previews never match a selector, so every preview stays contained.
Cost: none beyond configuration.

## D10-4. Revocation SLO and coherency

| Option | SLO | Consequence |
| --- | --- | --- |
| **R-A: no positive caching** (ADR-007 §7 default) | A committed suspension or revocation applies to every request that begins admission after the commit. In-flight exposure is bounded by each operation's declared response size and chunk interval | One indexed Postgres read per protected boundary (single-digit milliseconds in-region). Fine at first-school volume |
| R-B: bounded positive cache | At most N seconds of staleness, plus in-flight | Fewer reads, but a coherency design and its proof become new work |

**Recommendation: R-A.** It is the ADR's default, needs no extra design, and its
cost is negligible at this scale. Revisit before general availability.

## D10-5. Production-promotion authority

**Recommendation:** only `release-approver` quorum (owner under Q-A) may promote.
`STAGED → ENABLED` additionally needs the owner's written activation receipt
(D10-8) and the recorded observation evidence. CI can never promote.

## D10-6. Emergency disable and recovery authority

Options, ordered from narrow to total:

1. **Emergency suspend:** an `emergency-disable` signature moves one manifest
   `ENABLED → SUSPENDED`. It cannot enable anything (BP-RELEASE-RECOVERY-001).
2. **Profile revoke:** terminal for that manifest version. Restoring service
   needs an admitted successor manifest.
3. **Break-glass rollback:** Vercel instant rollback to any deployment built
   before the lock was opened. Every such build is fully contained, so this is a
   total shutdown that enables nothing and needs no key.

**Recommendation:** adopt all three. The owner holds the `emergency-disable`
token, and the runbook documents break-glass rollback (LB-35). A second person
can be authorized for (1) only, without any promotion right, if the owner wants
cover while unavailable.

## D10-7. Compromise policy

**Recommendation:**

- **`release-approver` or `emergency-disable` key suspected compromised:**
  emergency-suspend every profile that key signed, then deploy a boot-policy
  version signed by `boot-root` that revokes the key ID. Re-sign successor
  manifests with a new key and preserve all evidence.
- **`boot-root` suspected compromised:** break-glass rollback, then re-key from
  the sealed backup through a separately authenticated boot-policy deployment
  with an owner receipt.
- **`build-attester` compromised:** suspend admissions, rotate the KMS key and
  re-attest from a clean `main` build.

Rehearse one compromise game day before 2026-12-12 (BP-RELEASE-AC-010).

## D10-8. Live activation approval

**Recommendation:** a written owner receipt per transition to `ENABLED`. It names
the manifest digest, artifact-set digest, cohort, observation evidence and the
LB-06 approval of every enabled row. The receipt commits atomically with the
transition, and its digest is stored in the append-only transition log.

## Decision record template

For each decision, the owner records: decision ID, chosen option, date, the
exact text approved, and the signer. The record goes into the repository's owner
receipt mechanism (`docs/OWNER_ACTIONS.md` or its successor). Engineering then
encodes the public material in a boot-policy version that goes through its own
reviewed deployment.

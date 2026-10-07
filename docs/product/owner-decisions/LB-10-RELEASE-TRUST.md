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

Decide D10-1 through D10-4, and D10-9, by about 2026-11-01. That leaves time
to provision staging for 2026-11-28. AC-012 allows no `ENABLED` manifest until
every decision here has a receipt. Under D10-9's recommended route, a
publication baseline is `ENABLED` before the staged cohort, so D10-5 through
D10-8 must also be decided before staging, not after the staged window.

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
| **K-1: hardware tokens** that produce pure Ed25519 signatures (for example a YubiKey 5 series with firmware that supports Ed25519 in its PIV applet, used through PKCS#11) | `boot-root` (offline, primary plus sealed backup in separate places), `release-approver`, `emergency-disable` | Strong and cheap. Signing is manual and needs the device present, which suits a few transitions per month. Losing both copies of `boot-root` forces a full re-key. FIDO2-only keys (OpenSSH `ed25519-sk`, which signs a wrapped digest) would need an extra verifier format first, so do not buy FIDO2-only keys for this role. See "Exact signing input" below | About USD 50–90 per token; 3–4 tokens |
| K-2: cloud KMS with HSM protection (for example Google Cloud KMS, which offers Ed25519 signing keys; check AWS KMS availability for Ed25519) | `build-attester`; optional `emergency-disable` reachable from a phone | Good availability and audit logs. Adds a cloud account, IAM and a billing surface, and the KMS IAM becomes part of the trust base | Usually a few USD per key per month plus per-operation fees |
| K-3: dedicated HSM cluster (for example AWS CloudHSM) | Large organizations | Strongest isolation, poor fit at this stage | Roughly USD 1,000+ per HSM per month; high availability needs two |
| K-4: encrypted software key on an offline device | Stop-gap only | Cheapest. Weak against malware and loss, and no attestation | About USD 0 |
| K-5: Vercel-managed signing keys (if the owner's plan offers them) | `build-attester` | Keeps provenance inside the deployment platform; the platform becomes part of the trust base | Unknown; verify with the plan |

**Exact signing input.** The checked-in verifier (`manifestSigningStatement`
in `backend/src/release-authority/profile-manifest.ts`) checks pure Ed25519
over these exact bytes:

- the UTF-8 line `brightpath.release.profile-manifest-digest.v1`, then a
  newline (`\n`); then
- `sha256:` and the 64 lowercase hex digits of the SHA-256 of the exact
  manifest bytes, with no trailing newline.

The statement is always 117 bytes, whatever the manifest size; a manifest may
be up to 1 MiB. Binding the manifest therefore rests on SHA-256 collision
resistance. Signing tools must build this statement exactly. A signature over
the raw manifest bytes, or over a domain line followed by the bytes, is
refused. That was the format before review commit `0f862b846`, and nothing was
ever signed with it.

117 bytes is far below the 4,096-byte RAW message limit that the review found
in the AWS KMS documentation. Before buying anything, confirm with the vendor
that the chosen token's PIV applet, or the chosen KMS, signs pure Ed25519
(not Ed25519ph) over a 117-byte message.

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

What a manifest can bind today: Vercel environment, project ID, commit SHA and
catalogue digest, plus an optional server-owned cohort selector (cohort ID and
revision). It has **no publication-host, artifact-set-digest, surface or
channel field**. Those need a schema change, or amendments A6 (publication
context) and A7 (surface/channel).

| Environment | Selector (fields that exist today) | Cohort for `STAGED` | Recommendation |
| --- | --- | --- | --- |
| Staging (2026-11-28) | Vercel project ID plus a dedicated staging environment, bound to the exact commit and catalogue digest | One internal test tenant with synthetic data and at least two sibling leaf schools, so ADR-006 isolation is exercised | Adopt, after the staging publication baseline (D10-9) |
| Production (2026-12-12) | Vercel project ID plus `production`, bound to the exact commit and catalogue digest | The first school's tenant and its leaf schools (ADR-006 pair), assigned server-side | Adopt, after the production publication baseline (D10-9). See the promotion condition below |

**Promotion to a cohort-free `ENABLED` profile.** Such a profile applies to
every tenant in the deployment, not only the first school. Neither the manifest
nor stage one carries a tenant scope, and disabling tenant creation does not
remove tenants that already exist. Promote only with a receipted tenant census
taken at transition time. It must show that the production database holds only
the first school's tenant and its leaf schools. Otherwise keep the first school
on a `STAGED` cohort. Either way, no `TENANT` or `SCHOOL` operation runs until
stage two exists, because stage one admits only `PUBLICATION` scope.

**Surface.** Because there is no channel field, "portal-only" is a property of
the enabled operation set. The envelope cannot refuse a direct Bearer client
that the authentication guards accept (plan §5.2).

Consequence: previews never match a selector, so every preview stays contained.
Cost: none beyond configuration, plus the census receipt.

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

For the publication baseline (D10-9 option (a)), the `STAGED` step observes
nothing: nothing selects a cohort-free `STAGED` manifest, and the state machine
has no direct `DISABLED → ENABLED` edge. Its observation evidence is the local
adversarial suites for staging, and the staging run for production. Say so in
the activation receipt rather than citing an empty staged window.

## D10-6. Emergency disable and recovery authority

Options, ordered from narrow to total:

1. **Emergency suspend:** an `emergency-disable` signature moves one manifest
   `ENABLED → SUSPENDED`. It cannot enable anything (BP-RELEASE-RECOVERY-001).
2. **Profile revoke:** terminal for that manifest version. Restoring service
   needs an admitted successor manifest.
3. **Break-glass rollback (Vercel instant rollback), only to a contained
   target.** **No contained rollback target exists today.**
   `ReleaseAdmissionGuard` is absent from `origin/main` (`99a57b27b`) and
   `origin/dev` (`cc8ea7137`). Every production backend deployment built so far
   predates containment and serves the full API, so rolling back to one would
   reopen everything: the opposite of a shutdown.

   A target is contained only if its commit descends from the containment
   carrier (the first `main` commit that contains `ReleaseAdmissionGuard`) and
   does not contain the reviewed change that opens the lock. The **rollback
   floor** is the first production deployment built from such a commit.

   Rollback also does nothing for Supabase Edge functions. They deploy
   separately, and ADR-007 records their containment as `FIXED_NOT_LIVE` until
   redeployment receipts exist. A rollback to a target at or above the floor
   needs no key, but it shuts down only the backend.

**Recommendation:**

- Adopt (1) and (2) now.
- Adopt (3) only once the floor exists. When the carrier lands, LB-35's runbook
  (LANE-OPS) must record the floor's deployment ID and the commit that opens
  the lock. The owner should then delete, or block promotion of, every earlier
  production deployment, so that a hurried rollback cannot select one.
- Until the floor exists, use (1). No profile can be enabled until the
  envelope's lock opens, and that reviewed change cannot land on `main` before
  the guard does.
- The owner holds the `emergency-disable` token. A second person can be
  authorized for (1) only, without any promotion right, if the owner wants
  cover while unavailable.

## D10-7. Compromise policy

**Recommendation:**

- **`release-approver` or `emergency-disable` key suspected compromised:**
  emergency-suspend every profile that key signed, then deploy a boot-policy
  version signed by `boot-root` that revokes the key ID. Re-sign successor
  manifests with a new key and preserve all evidence.
- **`boot-root` suspected compromised:** emergency-suspend every `ENABLED`
  profile with the separate `emergency-disable` key. If a rollback target at or
  above the recorded floor exists (D10-6), break-glass rollback to it; never
  roll back below the floor. Then re-key from the sealed backup through a
  separately authenticated boot-policy deployment with an owner receipt.
- **`build-attester` compromised:** suspend admissions, rotate the KMS key and
  re-attest from a clean `main` build.

Rehearse one compromise game day before 2026-12-12 (BP-RELEASE-AC-010).

## D10-8. Live activation approval

**Recommendation:** a written owner receipt per transition to `ENABLED`. It
names:

- the manifest digest;
- the artifact-set digest, or the commit and catalogue digest until the
  artifact manifest exists;
- the cohort, or "cohort-free" with the tenant census of D10-3;
- the observation evidence; and
- the LB-06 approval of every enabled row.

The receipt commits atomically with the transition, and its digest is stored in
the append-only transition log.

## D10-9. Publication baseline route (new, from review)

**Question.** How does pre-authentication traffic get a selectable profile?
Stage one selects with no cohort (ADR-007 §6: pre-auth traffic uses its
publication context, and the manifest has no publication field). A `STAGED`
cohort manifest is therefore never selected for pre-authentication traffic.
With only a `STAGED` manifest live, every request is refused
(`NO_SELECTABLE_PROFILE`). That includes all 17 `PUBLIC` handlers (version
check, username lookup, passkey authentication) and the D3-SESSION BFF login
once it exists. The cohort cannot sign in, and a staging rehearsal exercises no
journey.

| Option | What it means | Consequence | Cost |
| --- | --- | --- | --- |
| **(a) Cohort-free `ENABLED` publication baseline first** | An owner-approved baseline per environment that enables only `PUBLICATION`-scope operations (the sign-in and version-check set LB-05 names). It is `ENABLED` before any cohort is `STAGED`. The staged cohort's manifest must also list those operations, because manifests are complete profiles and are never merged | Works under ADR-007 as written and with the current selector. AC-012 then requires every LB-10 receipt before staging, which moves D10-5 and D10-8 ahead of the staged window. The baseline is public to every tenant, but stage one admits only `PUBLICATION` scope until stage two exists, so it opens no tenant data | Owner time for earlier receipts; no extra engineering |
| (b) Publication-context selector | Add a publication host or channel selector to the manifest, so a staged profile can bind pre-authentication traffic for a host | Lets the cohort use a host-scoped staged profile without an early `ENABLED` baseline. Needs amendment A6 at 2026-11-15, a schema change, a trusted host source and its AC-004 tests | About 2–4 engineer-days (medium), plus the amendment decision |

**Recommendation: (a).** It is the only route the current selector supports.
It matches what stage one can admit, since stage one admits only `PUBLICATION`
scope until stage two exists. It needs no amendment. The `PUBLICATION` set is
pending LB-05 and the D3-SESSION BFF endpoints.

**What stays disabled until decided:** every deployed runtime keeps the 503.
Without (a) or (b), a staged cohort cannot sign in, so the staging date cannot
be met.

## Decision record template

For each decision, the owner records: decision ID, chosen option, date, the
exact text approved, and the signer. The record goes into the repository's owner
receipt mechanism (`docs/OWNER_ACTIONS.md` or its successor). Engineering then
encodes the public material in a boot-policy version that goes through its own
reviewed deployment.

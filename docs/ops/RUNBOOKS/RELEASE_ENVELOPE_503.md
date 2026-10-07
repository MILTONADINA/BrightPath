# Runbook: `503 RELEASE_AUTHORITY_UNAVAILABLE`

| | |
| --- | --- |
| Severity | Not a fault while the release is contained (planned). SEV1 if an **activated** operation is denied for staff in school hours |
| Alerts | A03 (the expected contained state must not alert), A15 (activation change), A04 (version drift) |
| Governing text | `INV-AUTHZ-028`, ADR-007 (Proposed), `docs/product/RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md` and `owner-decisions/LB-10-RELEASE-TRUST.md` on `origin/feature/release-authority`, `backend/src/common/guards/release-admission.guard.ts` |
| Last proven | not yet; the first rehearsal is the staging activation (about 2026-11-28) |

> The operator tooling for activation, suspension and reading the activation
> record is **not built yet** (LANE-RELEASE "NEXT" rows). This runbook states what
> is true today, what the design says will be true, and marks the difference.
> Where it says "tooling", read "the tool to be delivered by LB-09/LB-10".

## What the response is

Every denied request returns the same body, whatever the reason:

```json
{"statusCode":503,"error":"Service Unavailable","code":"RELEASE_AUTHORITY_UNAVAILABLE",
 "message":"This BrightPath release is not authorized to serve product traffic."}
```

The reason is **not** in the response. Only two handlers are exempt, both
tenant-data-free probes: `GET /api/v1/health` and `GET /api/v1/health/detailed`.

## Is it expected? (decide by phase)

| Phase | State of the world | Expected answer for a product route |
| --- | --- | --- |
| **Today and until activation** | The guard is the first global guard; the envelope's activation lock is a reviewed source constant; no manifest; no trust root. Any deployed runtime (`NODE_ENV=production`, `VERCEL=1` or any `VERCEL_ENV`), including every preview, is contained | **503 for every product route, by design.** Not a bug, not fixable by configuration |
| After the publication baseline is enabled (route (a) of LB-10 D10-9) | The cohort-free baseline admits only `PUBLICATION`-scope operations (sign-in set, version check) | Sign-in works; every tenant- or school-scoped operation still 503 until stage two exists and the cohort is staged |
| Cohort staged or enabled | The first school's operations are admitted for its tenant | 200 for enabled operations; 503 for the rest |
| A staged window is live | Discovery (`GET /api/v1/release/discovery`) answers 503 while any manifest is `STAGED`; the client must degrade without hiding sign-in | expected |

The readiness probe says the same thing: `checks.releaseAuthority` is `down` on
every deployed runtime today (a static function of the environment, gap G2), so
`/health/detailed` is HTTP 503 `degraded` in a healthy contained release. Alert
rule A03 must treat that exact shape as expected.

## When it is not expected

Something is wrong when an operation the active profile enables is denied, or
when the denial begins after a change. In the order the design makes them likely
(the typed reasons are `ReleaseDenialReason` in
`backend/src/release-authority/release-envelope.types.ts` on
`origin/feature/release-authority`; the mapping from
suspect to reason name below is this lane's reading of those names and of the
plan, to be confirmed the first time the tooling can print the reason):

| Suspect | Reasons that produce it | Question to ask | Remedy |
| --- | --- | --- | --- |
| **A redeploy of a different commit.** A manifest binds the exact commit SHA, the catalogue digest, the Vercel environment and the project id (LB-10 D10-3). A new build matches no signed manifest | `NO_SELECTABLE_PROFILE`, `OPERATION_NOT_CATALOGUED`, `DEPLOYMENT_IDENTITY_UNAVAILABLE` | Did `/health/detailed` `version` change since the last good day? | Not a rollback problem and not an env fix: a new manifest for the new commit must be admitted and activated (a signing ceremony), or the deployment of the previously enabled commit must be restored **and** its manifest still `ENABLED`. This is why a hotfix adds signing latency to the recovery time; keep the signing token within reach (`OPERATIONAL_READINESS.md` section 5) |
| An activation transition happened (suspend, revoke, supersede) | `OPERATION_NOT_ENABLED`, `NO_SELECTABLE_PROFILE`, `AMBIGUOUS_PROFILE`, `FENCE_STALE` | Is there a receipted transition in the out-of-band log (alert A15)? | If it was intended, the system is doing its job. If not, treat as a key or process incident (LB-10 D10-7) |
| The boot policy or a key is invalid, expired or revoked | `TRUST_ROOT_UNAVAILABLE`, `TRUST_ROOT_INVALID` | Was a boot-policy version deployed or a key revoked? | Deploy the correct boot-policy version through its own reviewed route |
| The durable store is unreachable | `CONTROL_PLANE_UNAVAILABLE`, `FENCE_STALE`, `RELEASE_SOURCE_FAILED` | Is the database up? | `DATABASE_DOWN.md`; the envelope fails closed by design |
| A route outside the catalogue | `OPERATION_NOT_CATALOGUED`, `CATALOGUE_CORRUPT` | Was a new route added since the manifest? | The catalogue must be regenerated and the manifest re-admitted; a gate (`[59]` on that branch) should have stopped the build |
| Principal scope not yet supported | `REQUIRES_PRINCIPAL_SCOPE` | Is the operation tenant- or school-scoped before stage two exists? | Expected until stage two lands |
| A preview or staging URL | any | Does the manifest select this project id and environment? | Previews never match a selector; use the staging project of `STAGING_ENVIRONMENT.md` |

What is visible **today**: the status, the body above, the request id, and, only
for an *unexpected failure* inside the evaluation, one Vercel log line
`Release admission failed (<ErrorName>); refusing`. A routine denial writes no
log line, so the log cannot tell you why; that is gap G2. Until the tooling
exists, diagnose by change history (deployments, environment, manifest
transitions) and by comparing `/health/detailed` `version` with the commit named
in the active manifest.

## What never to do

- Do not look for an environment variable that opens the guard. There is none:
  "no single person or variable can open a deployed runtime by configuration."
- Do not edit or bypass `ReleaseAdmissionGuard`, mark routes as probes, or
  disable the guard to "get the school working". A change that opens the lock is
  a reviewed source change gated by accepted ADR-007 and owner receipts.
- Do not roll back to a deployment **below the rollback floor** to escape a 503:
  it serves the whole unreviewed API (`BACKEND_5XX.md`).

## Actions

1. **Contained and expected:** nothing; confirm A03 ignores it, the school knows
   product use has not started, and the marketing contact form is paused or
   pointed at an email address (the form's `POST /contact` also answers 503 once
   the guard is live).
2. **Unexpected denial in school hours:** SEV1. Tell the school; paper fallback;
   check the change history; if a manifest or key problem, call the backup
   contact if a second signature is required; restore service by re-enabling the
   correct manifest (tooling) or by deploying the commit that has one.
3. **Suspected exposure** (the opposite problem, an operation that should be
   denied is served): suspend the profile with the emergency-disable key, or
   roll back to a contained deployment at or above the floor; revoke sessions.
   Containment first (`OPERATIONAL_READINESS.md` X1).

## Verify

An enabled operation answers 200 for a staff account and a non-enabled one still
answers the registered 503; `/health/detailed` `version` equals the manifest's
commit; A15 shows the transition you made with its receipt.

## Evidence to keep

Request ids and times of a denied and an admitted request; the deployment and
manifest identifiers; the transition receipts; the owner approval for any
re-enable.

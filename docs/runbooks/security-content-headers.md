# Runbook: input, output and response-header security (feature 79)

Owner: platform security owner (the release owner until a named security owner
is recorded). Spec: `features/feature-79-security-content-headers.md`.

This runbook covers the signals that the feature 79 controls emit, what each
one means and what to do. It does not change the release status: under
BP-GLOBAL-AC-013 the register cells `BP_GLOBAL_AC_001..012` of
BP-BLUEPRINT-0422-001, 0423-001 and 0424-001 stay `PENDING` until the LB-06
review replaces each with `APPLIES` or `N/A:<decision-receipt-ref>` (FR-017).
No row of this feature may be reported RELEASE-READY before then.

## Signals

Every signal is a structured log line with a correlation id and no payload
(`backend/src/common/security-content/security-content.signals.ts`).

| Signal | Emitted by | Meaning | Action |
|---|---|---|---|
| `input.rejected` | `AuthorityFieldGuard` | A body carried an authority or prototype-pollution field; the request was refused with `SECURITY.FIELD.NOT_ALLOWED` before any domain logic. | A burst from one principal is probing: check the throttler and the auth log for that principal. A steady rate from one route after a release means a client still sends a server-derived field: fix the client, never add an exemption without review. |
| `input.payload_too_large` | body-cap middleware | A JSON or urlencoded body exceeded its route cap (default 1 MB, O-79-6); answered 413 before parsing finished. | If a legitimate route needs more, add a justified entry to `ROUTE_BODY_CAP_OVERRIDES` through review. |
| `file.rejected` | `admitUploadOrThrow` | An upload's detected type (magic bytes) was an executable, script-capable markup, unknown, or disagreed with its label; refused with 415 and nothing was stored. | Repeated executable rejections from one tenant: treat as a security event. A legitimate type being refused: extend the detected-type table through review (feature 73 owns quarantine and scan). |
| `file.quarantined` | reserved for feature 73 | Quarantine store and scanner adapter are not wired yet. | None until feature 73 ships. |
| `redirect.refused` | `RedirectAllowlistService` | A return target was not on the exact allowlist; answered `SECURITY.REDIRECT.NOT_ALLOWED`. | Phishing attempts show many refusals for look-alike hosts. A new legitimate destination needs a two-person reviewed `redirect_allowlist` row. |
| `header.policy.evidence.captured` | `ResponsePolicyEvidenceService` | A deployed response conformed to the header policy. | None. |
| `header.policy.failed` | `ResponsePolicyEvidenceService` | A deployed response broke the header policy (broad origin, missing `no-store`, empty header, HSTS preload before LB-29, ...). | Block the release; fix the single authoritative header source for that surface and recapture. |

## Capturing deployed-response evidence (FR-011)

1. Write a plan file naming the exact deployed artifact id, environment, the
   surface's first-party origins and one URL for each kind: `success`,
   `client_error`, `server_error`, `static_asset` and `service_worker` (the
   API surface needs only the first three).
2. Run `cd backend && npx ts-node scripts/capture-response-policy-evidence.ts plan.json`.
3. Add `--record` to append each response (digest and verdict only) to
   `response_policy_evidence`. It needs the database connection of the target
   environment and `https` targets.
   A run on your own machine names `"environment": "local"` and loopback URLs
   only (`http://127.0.0.1:...`); the command is
   `cd backend && npx ts-node scripts/capture-response-policy-evidence.ts plan.json --record`. A
   `local` row never satisfies a deployed environment's verdict. No URL may
   carry credentials, a query string or a fragment. The release verdict (`artifactPasses`) then
   reads those rows. A failed row stays: fix the header source, redeploy and
   capture the new artifact id.
4. Exit code 0 means every required kind was captured and passed (with
   `--record`, also that every recorded row passed); 1 means a policy failure or
   a missing kind; 2 means the capture itself failed.
5. Record the report with the release evidence (feature 80 binds it to the
   signed artifact).

## Mutation proof (AC-012)

The controlling checks are proved by mutation in their specs: adding a broad
origin or removing `no-store` makes the capture fail
(`fr-011-response-policy-evidence.spec.ts`), a mislabeled executable is refused
(`fr-004-detected-file-type.spec.ts`), an unlisted `Prisma.raw` call fails
`fr-003-raw-sql-allowlist.spec.ts`, and new unbounded DTO fields or raw body
bindings fail the inventory ratchet (`fr-001-route-inventory.spec.ts`).

# OWNER-ARTIFACT-001 — The exact artifact set for the controlled release

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-ARTIFACT-001`; `BP-RELEASE-ARTIFACT-001`; census LB-35 |
| Accountable | Technical, release and security owners within the approved scope (the owner) |
| Status | OPEN; needed before the launch candidate |
| Unblocks | Any `RELEASE-READY` artifact claim; the release runbook (LB-35) |

## Question

Which exact artifacts make up the controlled release, how are they built and
traced, in what order do they deploy, and what is the last known good set for
rollback?

## Proposed artifact set

- Backend and portal Vercel deployments built from **one** commit; the
  generated OpenAPI document and TypeScript client from that commit.
- The ordered migration set from `supabase/migrations/`, including the BFF
  session migration (`20260906020000`) and the file-lifecycle migration
  (`20260929120000`), applied before deploy.
- Vercel configuration (`vercel.json`, `apps/portal/vercel.json`,
  `backend/vercel.json` with its crons) and Supabase settings receipts: Data API
  off, Realtime off, sign-ups off, buckets private (`docs/OWNER_ACTIONS.md`).
- The contained Edge functions (each answers 503) as a containment artifact.
- The signed profile manifest once ADR-007 exists ([LB-10](LB-10-RELEASE-TRUST.md)).
- Marketing as a separate artifact outside the product operation set; native
  apps `N/A` with a decision receipt.
- An SBOM from the lockfiles and build receipts for each member.

## Options

| Option | Consequence |
| --- | --- |
| **A. Same-commit backend and portal through Vercel's Git integration from `main`** | The existing deployment model; one identity per release. Rollback promotes the last known good deployment and then reconciles crons, because Vercel rollback does not update crons (ADR-002 `HOST-AC-005`) |
| B. Manual CLI deployments | Easy to deploy mismatched backend and portal versions |

Migrations are forward-only, so rollback after a migration is forward recovery
or a rehearsed restore (LB-32). The first merge of this carrier to `main` lands
the release guard, after which production answers 503 on product routes until
LB-09; treat that merge as a planned cutover step in LB-35.

## Recommendation

**Option A**, with build receipts from CI once GitHub Actions billing is fixed,
or retained local reproducible-build receipts until then.

## Until decided

No `RELEASE-READY` artifact claim (`OWNER-ARTIFACT-001`).

## How to answer

"Artifacts: Option A."

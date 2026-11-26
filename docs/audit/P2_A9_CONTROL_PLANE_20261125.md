# P2-A9 — control-plane catalogue bindings: what the governing documents actually say

| Field | Value |
| --- | --- |
| Finding | `docs/audit/P2_ABSENCE_MEASUREMENT_20261125.md` §6 P2-A9 |
| Date | 2026-11-25 |
| Scope | Decision record only. No source, catalogue, OpenAPI or generated file changed. |
| Outcome | **No rebind.** ADR-007 and `OWNER-RELEASE-001` are silent on every `release.control.*` id and on every `/api/v1/release-control/*` route, and they name no route at all for the ADR-007 control-plane ids; a one-to-one rebind of the five ids onto the five `/api/v1/release-authority/*` routes is not derivable from either document and would contradict both ADR-007 D-CP-6 and the fr-007 unique-binding invariant. |

## 1. The question

P2-A9 asks which transport ADR-007 and `OWNER-RELEASE-001` name for the five
`release.control.*` catalogue operations, and it authorises exactly two
outcomes: rebind if those documents name the `/release-authority` transport,
otherwise change nothing and record the finding here.

Measured starting state (`docs/audit/P2_ABSENCE_MEASUREMENT_20261125.md:540-548`):

> **P2-A9 (high). The catalogue's control-plane entries point at the legacy
> controller, and the ADR-007 control-plane transport is uncatalogued.** The five
> `release.control.*` ids bind `/api/v1/release-control/*`
> (`backend/src/release-control/release-control.controller.ts:58`); the five
> registered `/api/v1/release-authority/*` routes
> (`backend/src/release-authority/release-authority-control.controller.ts:59`) are
> all in the extra set (`RELEASE_AUTHORITY_REGISTERED=5 IN_EXTRA=5`).

The five catalogue ids and their current bindings
(`backend/src/release-catalogue/release-catalogue.entries.ts:612-757`):

| catalogue_operation_id | binding |
| --- | --- |
| `release.control.admit_manifest` | `POST /api/v1/release-control/admissions` |
| `release.control.activate_manifest` | `POST /api/v1/release-control/activations` |
| `release.control.rollback_manifest` | `POST /api/v1/release-control/rollbacks` |
| `release.control.emergency_disable` | `POST /api/v1/release-control/emergency-disable` |
| `release.control.list_receipts` | `GET /api/v1/release-control/receipts` |

The five registered `/api/v1/release-authority/*` handlers
(`backend/src/release-authority/release-authority-control.controller.ts:64-149`):
`POST manifests/admit-artifact`, `POST manifests/admit-profile`,
`POST manifests/transitions`, `POST manifests/recover`,
`GET intents/:intentId`.

## 2. What the two controlling documents say

### 2.1 ADR-007 names a *proposed* control-plane id vocabulary, not a route binding

ADR-007 §"Control-plane operation contract (proposed 2026-11-22)" opens
(`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:90-95`):

> Status: Proposed; this section is not an owner receipt. AC-012 remains open and
> TRUST-R1 is ratified (RC-8). The table is a proposed closed semantic catalogue,
> not evidence of implemented endpoints or approval to install a boot policy.
> The identifiers below are the one exact closed list bound in the boot policy
> (A §2, D-CP-1); no other spelling, alias or additional id may be bound, and
> `CONTROL_PLANE_LIST_NOT_EXACT` refuses any deviation.

Its ids are `control-plane:release-authority.{admit-artifact, admit-profile,
transition, change-cohort, revoke-key, recover, lookup}`
(`ADR-007-SIGNED-RELEASE-AUTHORITY.md:110-119` and the code constant
`backend/src/release-authority/release-authority.types.ts:36-46`). The only two
rows in that table that spell a route are the two probes:
`` | `backend:GET /api/v1/health` | `` and
`` | `backend:GET /api/v1/health/detailed` | ``. No row, and no other passage of
the ADR, states an HTTP route for `admit-artifact`, `admit-profile`,
`transition`, `change-cohort`, `revoke-key`, `recover` or `lookup`.

The same section ends (`ADR-007-SIGNED-RELEASE-AUTHORITY.md:171-173`):

> Root registration, boot policy replacement, key rotation/custody and dev-to-main
> promotion stay protected owner deployment acts, not runtime exemptions. This
> documentation changes no backend constant and does not bypass today's
> health-only refusal.

So the ADR defines a semantic list to be installed later in a boot-policy
version, and explicitly disclaims that the table is "evidence of implemented
endpoints". It does not name a transport for the catalogue's `release.control.*`
ids; it names a different id vocabulary (`control-plane:release-authority.*`)
whose spelling the ADR says is closed ("no other spelling, alias").

### 2.2 The owner decision names no transport at all

`docs/product/owner-decisions/OWNER-RELEASE-001.md` answers signing identities,
promotion authority, emergency disable, compromise policy, revocation SLO,
custody, cohort and live activation. It contains no route, no controller and no
`release.control` id. Its only transport-adjacent sentence is the host-neutrality
rule (`OWNER-RELEASE-001.md:18-21`):

> Every answer below is host-neutral: wherever ADR-007
> says "Vercel project/environment identity", read "the exact deployment-target
> identity (Vercel project/environment, or the self-hosted instance identity under
> ADR-009)".

### 2.3 Textual silence, measured

```
$ grep -c -iE 'release[-.]control' docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md
0
$ grep -c -iE 'release[-.]control' docs/product/owner-decisions/OWNER-RELEASE-001.md
0
$ grep -c 'release-authority' docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md
19
```

Neither document mentions the legacy surface or the five catalogue ids. The
`release-authority` string appears 19 times in ADR-007, but only inside the
proposed operation-id namespace and the §2/§6/§7 prose about the release
authority mechanism — never as an HTTP path.

Because both sources are silent on the question, the task's second branch
applies: change nothing, record the finding.

## 3. Why a rebind is not merely unstated but not derivable

A rebind would have to map five ids onto five routes one-to-one. Four facts make
that impossible without inventing policy:

1. **No route serves `emergency_disable` on its own.** ADR-007 places the two
   stop edges inside the single `transition` operation
   (`ADR-007-SIGNED-RELEASE-AUTHORITY.md:112`: "the owner's T4 emergency-disable
   signer for `STAGED → DISABLED`, `ENABLED → SUSPENDED`, `→ REVOKED` and cohort
   removal"). `ReleaseAuthorityControlController` exposes only
   `POST manifests/transitions`; there is no `emergency-disable` handler. Binding
   `release.control.emergency_disable` and `release.control.activate_manifest` to
   the same `POST manifests/transitions` string would break the fr-007 invariant
   that bindings are unique
   (`backend/src/release-catalogue/release-catalogue-fr-007.spec.ts:131-133`:
   `expect(new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding)).size).toBe(RELEASE_CATALOGUE_ENTRIES.length)`),
   and naming any other route would invent one.
2. **`list_receipts` contradicts the ADR's read scope.** ADR-007 D-CP-6
   (`ADR-007-SIGNED-RELEASE-AUTHORITY.md:216-219`) says: "Detailed readiness and
   `lookup` are operator-only. `lookup` returns only intents created by the same
   principal, unless a separately authorized recovery operator is named in the
   admitted manifest. There is no audit browsing endpoint." The catalogue entry is
   a listing operation (`release-catalogue.entries.ts:733-757`, "reconcile
   release-control intents whose response was lost") with
   `boot_route_kind: 'RECONCILIATION'`; `GET /api/v1/release-authority/intents/:intentId`
   is a single-intent, same-principal read. Rebinding one to the other would
   re-point an id at a route with different scope and effect semantics.
3. **Input semantics are not identical, so they are not aliases.** ADR-007 §3
   (`ADR-007-SIGNED-RELEASE-AUTHORITY.md:474-476`) permits one node to enumerate
   several bindings "only when their authentication, scope, canonical input and
   effect semantics are identical." The legacy handler accepts
   `ReleaseControlAdmitManifestDto` on a BFF capability gate
   (`backend/src/release-control/release-control.controller.ts:71`,
   `:119-128`), while `admit-artifact`/`admit-profile` accept `ControlAdmissionDto`
   — `intent_id`, `actor_ref` and a signed `document` whose digest must equal the
   one bound to the operator session
   (`backend/src/release-authority/release-authority-control.dto.ts:64-72`).
   Different canonical input, different authentication path.
4. **Rebinding would orphan the legacy routes instead of governing them.** The
   legacy controller stays registered
   (`backend/src/release-control/release-control.module.ts:12`), so re-pointing
   the catalogue would leave five registered `/api/v1/release-control/*` routes
   uncatalogued and give the five ids bindings whose documented purpose and
   acceptance criteria (`BP-RELEASE-TCB-001`, `BP-RELEASE-AC-007`,
   `BP-BLUEPRINT-0020-R01-AC-001`) they no longer describe. The measured absence
   would move, not close.

## 4. Consequence and the decision that is actually missing

No file under `backend/src/release-catalogue/**`, `backend/src/common/**`,
`packages/shared/**`, `backend/openapi.json` or the generated catalogue changed.
The P2-A9 gap therefore stands exactly as measured: the catalogue cannot admit
or exclude `/api/v1/release-authority/*`.

Closing it needs a decision this task is not authorised to take, namely one of:

- a decision that names the route binding for each ADR-007 control-plane id —
  including how `emergency_disable` and `list_receipts` are represented when
  D-CP-6 forbids an audit-browsing endpoint and the stop edges share
  `transition`; or
- a decision that the legacy `/api/v1/release-control/*` surface is retired
  (LB-06-F15 build-time absence), so its five ids may be removed rather than
  re-pointed.

Either decision is owner/CTO policy under ADR-007's own status: the ADR is
Proposed and its control-plane contract "is not an owner receipt"
(`ADR-007-SIGNED-RELEASE-AUTHORITY.md:90-92`). No agent session can supply it.

`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` and
`docs/product/owner-decisions/OWNER-RELEASE-001.md` were read and not edited.

## 5. Checks run for this record

```
$ node scripts/generate-operation-catalogue.mjs --check
sha256:36183f2d1d927328cad7a7185e80b8c84af726e9cadb66ee95816a7418f1c8da count=3296 unclassified=67 check
EXIT=0
$ cd backend && npx jest --maxWorkers=3 src/release-catalogue/release-catalogue-fr-007.spec.ts
Test Suites: 1 passed, 1 total
Tests:       6 passed, 6 total
```

Both confirm the unchanged baseline: the generated catalogue is fresh at this
commit and the fr-007 pinned id→binding map still matches the entries exactly.

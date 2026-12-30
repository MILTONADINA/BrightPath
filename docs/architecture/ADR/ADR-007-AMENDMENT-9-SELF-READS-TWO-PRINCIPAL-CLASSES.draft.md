# ADR-007 Amendment 9 — A principal's own shell reads, for two principal classes

Status: DRAFT, PROVISIONAL: decided for dev by the CTO session, supervisor ruling 2026-12-23; the owner confirms before main

This draft activates nothing. It signs no manifest, adds nothing to a release list, the
requirement register or a release profile, and installs no new authority. Ledger BM-026: the
release list, the register and the acceptance of this amendment are the owner's and block main.
It is numbered 9 because Amendment 8 is the operator product-elevation draft.

## Problem

The portal cannot start without two reads: the caller's own profile
(`GET /api/v1/users/me/profile`) and the caller's own capability projection
(`GET /api/v1/me/capabilities`, feature 41 FR-009). Both were uncatalogued, so a
release-restricted runtime answered 404 `RELEASE.OPERATION.DISABLED` and every protected page
showed "Unable to verify account setup".

Each read serves two classes of principal:

| Class | Carries | Scope the release authority can select |
| --- | --- | --- |
| School principal | a tenant and a school | that school's signed profile |
| Platform operator | no tenant (feature 30: never issued inside a school) | none: no tenant profile exists for it |

A catalogue entry has one `scope_kind` and one exact binding, so one entry cannot describe both
classes truthfully. The catalogue owner passes of 2026-12-21 and 2026-12-22 left the capability
read unlisted for this reason and for its missing paging mode.

## Decided

### A9-A: the school principal (built, admits nothing by itself)

| Field | Own profile | Own capabilities |
| --- | --- | --- |
| Catalogue id | `identity.self.profile.read` | `identity.self.capabilities.read` |
| Class, scope, authentication | `BUSINESS_HTTP`, `TENANT_SCHOOL`, `USER` | the same |
| Effect | none | none |
| Gates | session, own principal, manifest admission | the same |
| Requirement cited | `BP-RELEASE-OPERATIONS-001` (the catalogue-closure row) | the same |

- The subject and the tenant come from the session. No query, body or header value selects
  another.
- The profile read writes nothing; a person with no row gets 404 `NOT_FOUND` (feature 21).
- The capability answer states `pagination: LIVE_KEYSET`: live grants paged by unique operation
  id, at most 100 items. `SNAPSHOT` and `STATIC_BOUNDED` would be untrue, since a grant can be
  revoked between pages.
- Admission is unchanged: a release-restricted runtime refuses both until a signed manifest
  admits the exact operation id.

### A9-B: the platform operator (proposed, not built)

A tenantless caller of these two bindings resolves no execution identity today
(`release-authority-execution-registry.helper.ts`, a principal without a tenant), so a release
runtime refuses it. That stays so until this part is accepted.

Proposed: one separate exact-tuple platform adapter per binding, in the manner of the
first-school platform execution adapter, which:

- applies only to a principal with no tenant that holds a live PLATFORM role grant;
- resolves the deployment's own `PUBLICATION` profile, and requires that profile to name the
  exact operation id;
- answers only the caller's own row and, for capabilities, only the platform-operator
  vocabulary that profile publishes (the service's existing platform branch);
- never reads a tenant or school row, and accepts no requested target.

No second catalogue entry, no wildcard and no role label grants anything here.

## Rejected

- A boot or probe exemption. The rules served without a manifest are for probes, the trusted
  computing base, operator-local policy and reconciliation. A principal read is none of them,
  and an exemption would skip the emergency disable and the catalogue.
- One entry with `TENANT` or `PUBLICATION` scope for both classes. A school manifest would not
  match it, and a publication profile would turn a person's own read into a cohort-free one.
- Listing the ids under an existing list-A requirement. That would add them to the release list,
  which is the owner's act.

## Verification

- `catalogue-shell-own.http.spec.ts`: in a release-restricted runtime both reads answer the
  session's own subject under an admitting signed profile, 503 without the operation, 503 for
  a manifest of another scope, 401 without a session.
- `release-artifact-http-revocation.test.mjs`: the built artifact mounts both and refuses them
  with no installed boot policy.
- The tenancy rows `SELF_PROFILE` and `SELF_CAPABILITIES`.
- Not proven: a deployed release build in a browser; anything of A9-B.

## Containment

Remove the operation id from the signed manifest, or use the emergency disable. Either refuses
the read; neither touches data, since both reads are effect-free.

## Owner acts before main

1. Confirm the two operation ids for the first release and add them to the release list.
2. Accept or change A9-A and A9-B, and sign.

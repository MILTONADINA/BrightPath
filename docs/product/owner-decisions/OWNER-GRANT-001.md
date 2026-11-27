# OWNER-GRANT-001 — Role-to-capability catalogue for the first school

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-GRANT-001`; profile rows 13-14 and list B `BP-GRANT-NARROW-001`; census LB-20 and LB-21 |
| Accountable | Product, security and domain owners (the owner, with the school for separation of duties) |
| Status | DECIDED 2026-11-17: Option A |
| Unblocks | Grant issue and revocation (LB-20); the authorization and isolation evidence (LB-21) |

## Question

Which roles exist for the first school, which capabilities does each grant,
who may grant them, and which duties must stay separate?

## Facts

- A role's title or rank never creates authority; capabilities are per
  operation, scope and purpose (`docs/architecture/RBAC.md`; gate `[37]`).
- `POST /user-roles` needs a pending schema change
  (`docs/OWNER_PENDING_MIGRATIONS.md`, per the census).
- The portal carries many more roles and route sections than this cohort needs;
  every extra role is extra authorization surface to prove.

## Options

| Option | Consequence |
| --- | --- |
| **A. Five roles mapped to profile list A** | Platform operator (BrightPath only); school administrator; teacher (assigned cohorts only); finance preparer; finance approver. Optional exam officer if the school's policy has one. Administrators grant teacher and finance roles; a second administrator is granted only by the operator. Preparer and approver of the same financial transition are different people (exact rules from LB-07). Revocation takes effect at the next protected boundary (`BP-REVOCATION-001`); appeals go to the principal outside the system |
| B. Reuse the full existing role catalogue | More surface to test in LB-21 and more navigation to hide in LB-12 |

`BP-GRANT-NARROW-001` stays disabled in both: narrowing is revoke plus re-issue,
which keeps the history either way.

## Recommendation

**Option A.** It is the smallest set that covers every list A operation with
separation of duties, and it keeps LB-21's isolation proof bounded.

## Until decided

Role labels create no authority, and grant operations stay disabled
(`OWNER-GRANT-001`).

## How to answer

"Grants: Option A" (name the exam-officer role if the school uses one).

## Decision

**Option A**, decided 2026-11-17 by Claude (CTO) under explicit owner delegation in chat ("for the 2 things waiting on me, you can actually do them"), following this record's recommendation. Five roles: platform operator (BrightPath only), school administrator, teacher (assigned cohorts only), finance preparer, finance approver. No exam-officer role until a school policy names one. Administrators grant teacher and finance roles; a second administrator is granted only by the platform operator. Preparer and approver of the same financial transition are different people (exact rules from LB-07). Revocation takes effect at the next protected boundary (BP-REVOCATION-001). BP-GRANT-NARROW-001 stays disabled.

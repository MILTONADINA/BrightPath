# LB-04 — First school, jurisdiction, topology and actors

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-04; `PRODUCT_SPEC.md` row `OWNER-TOPOLOGY-001` |
| Accountable | Product and technical owners, with the school's leadership agreeing |
| Status | OPEN |
| Unblocks | School policy (LB-07), the legal matrix (LB-08), domain and email (LB-29), locale, timezone and currency, provider choices, tenant provisioning (LB-19) and the profile's cohort fields |
| Needed by | Now. Every school-specific lane waits on it |

## Question

Which school is first, in which country, as what institution type and topology,
and which people in it use BrightPath during the controlled release?

## Options

| Option | Consequence | Cost and date effect |
| --- | --- | --- |
| **A. One standalone primary or secondary school, staff-only** | One tenant, one ADR-006 group root and one leaf. Administrators, teachers and finance staff only. No parent, student or applicant logins | Smallest identity and legal surface. Fits the draft profile as written |
| B. As A, plus parent/guardian access | Adds guardian identity binding, custody and safeguarding restrictions, consent and disclosure of minors' data to the release | Heavier LB-08 review and extra guardian ceremonies in LB-16; moves the date later by an amount counsel and the school set |
| C. A school network (several schools, one owner) | Sibling leaf scopes in production, one policy set per school, cross-school authorization evidence on real data | Several policy sets and a larger review; not a first cohort |

## Recommendation

**Option A.** It keeps children's own access and guardian identity, the largest
legal and safeguarding risks, out of the first release. One school means one
policy set (LB-07) and one jurisdiction (LB-08). Isolation is still proved with
two tenants and two sibling leaves in test (`BP-AUTHORITY-AC-002`).

## With the answer, please send

- School legal name, country and city; institution type; approximate learner
  and staff counts.
- Principal's name and work email (the bootstrap owner invitation).
- School timezone, local currency, administration language and term dates.
- Who supports the school (today: the owner) and during which hours.

## Until decided

No production cohort is activated (`OWNER-TOPOLOGY-001`). LB-07, LB-08 and
LB-29 cannot finish, and the draft profile's cohort fields stay blank.
Engineering continues against test tenants.

## Evidence

- `PRODUCT_SPEC.md` section 11, row `OWNER-TOPOLOGY-001`; `BP-AUTHORITY-AC-002`.
- `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md` (group root and
  one leaf per school).
- Owner mandate record of 2026-10-07: "Engage legal/DPO and name the first
  school" is an owner-only action.

## How to answer

"First school: _name_, _country_, _type_; Option A" (or B or C), plus the
details above.

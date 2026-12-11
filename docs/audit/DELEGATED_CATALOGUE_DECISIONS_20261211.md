# Delegated catalogue decisions, 2026-12-11 (FIRST_SCHOOL_PORTAL_V1)

**Status: DELEGATED DECISION, NOT OWNER-SIGNED.** The owner did not review
this text. Nothing here signs, approves or changes PROFILE-R2, the product
requirement register, the release profile or any ADR. It records which
first-school operations were catalogued, or kept out, on a delegated decision
and why, so the owner can confirm or reverse each one.

## Delegation

On 2026-12-11 the owner delegated the open catalogue rows in the owner's own
words: "Make those decisions, that's rhe whole point of having you" (06:40:22
UTC), and, for signatures: "For signatures tell it to give the link to run so
that I sign" (06:41:23 UTC). The decisions below were made under that
delegation, the same way the row 55 decisions were recorded on 2026-11-25
(`docs/product/receipts/profile-r1/ERRATA-2026-11-25.md`, "Delegated
decisions (second delegation)"). Signature items are prepared for the owner,
never signed for the owner.

Listing is not enabling: a catalogue entry only lets a release-restricted
runtime serve a route when the active signed manifest admits its exact
operation id. The catalogue rules still hold: one binding per entry (OPEN-1),
each entry names exactly one row (corrected OPEN-2), and a route is listed only
when its handler predicates the session tenant and one school (or, for the
caller's own sessions, the caller and the session tenant).

## Decisions and their state

| Row | Requirement | Decision | State on this branch |
|---|---|---|---|
| 9 | `BP-SESSION-REVOKE-001` | The caller's own revoke-all and own revoke-one go in. Revoking another user's sessions waits until that handler is shown to hold to the tenant-and-one-school rule. | Not listed: the code contradicts the decision (item 3 below). Out as well: `GET /api/v1/auth/web-session/sessions`, `POST /api/v1/security/sessions/:userId/revoke-all`. |
| 20 | `BP-ASSESSMENT-POLICY-001` | The academic-publication policy (draft and sign) is the first-school assessment policy; the other policy store stays out. | **Not listed: the code contradicts the catalogue rule.** See "Code that contradicts a decision". |
| 21 | `BP-ENROLMENT-CREATE-001` | The prerequisites (enrolment prerequisites and prerequisite policies) belong to row 21. | Listed: `enrolment.prerequisite.authorize`. **The two prerequisite-policy writes are not listed: the code contradicts the catalogue rule.** |
| 23 | `BP-ATTENDANCE-POLICY-001` | The policy list and current reads get entries. | Listed: `attendance.policy.list`, `attendance.policy.current`. |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | Capture is part of the row 26 commit; no entry. OPEN-3 is closed this way. | No entry, by decision. |
| 27 | `BP-ATTENDANCE-CORRECT-001` | The committed-register read gets an entry. | Listed: `attendance.commit.read`. |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | Served by the configured-session reads (list, one session, roster). The two projection reads stay out until they move to capabilities. | Listed: `attendance.session.list`, `attendance.session.read`, `attendance.session.roster`. |
| 50 | `BP-LEARNER-ONBOARD-001` | In the first release; catalogued under this delegated decision, as row 55 was. PROFILE-R2 stays unsigned. | See the learner onboarding section. |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | Same as row 50. | See the learner onboarding section. |
| 4 | `BP-PRINCIPAL-BIND-001` | In the first release. Needs an ADR-007 amendment that opens the pre-principal class to exactly the routes of rows 4, 6 and 11. | No entry until the owner signs the amendment draft `docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md`. |
| 6 | `BP-IDENTITY-RECOVERY-001` | Same as row 4. | Same as row 4. |
| 11 | `BP-INVITATION-ACCEPT-001` | Same as row 4. | Same as row 4. |
| 2 | `BP-TENANT-PROVISION-001` | Operator-only, outside the school release. Becomes a control-plane entry after PR #870 merges. | No entry now. |
| 3 | `BP-TENANT-RESTRICT-001` | Operator-only. Provisioning is the activation; a provisioned school that is not active is a defect to report. | No entry now. |
| 46 | `BP-OPS-SIGNAL-001` | Operator-only, outside the school release. | No entry now. |
| 41 | `BP-AUDIT-SEARCH-001` | The school-scoped read gets a school-capability guard and an entry; the tenant-wide read stays out. | Needs a code change (the guard); no entry on this branch. |
| 43 | `BP-REPORT-VIEW-001` | School administrators only, their own school only. Stays out until the read carries a school predicate and the capability source returns grants. | No entry now. |
| 45 | `BP-AUDIT-WRITE-001` | Split the operator lane off first, then add a school-scoped entry. Follows PR #871. | No entry now. |

## Code that contradicts a decision

These are reported instead of forced. Each needs a code change before the
decided routes can be listed honestly.

1. **Row 20, academic-publication policy draft and sign carry no intent id.**
   `backend/src/academic-publication/dto/academic-publication-policy.dto.ts:5`
   (`AcademicPublicationPolicyDraftDto`) has no `intent_id`, and
   `backend/src/academic-publication/academic-publication-policy.service.ts:72`
   (`draft`) writes version latest+1 on every call, so a retried draft makes a
   second version. `sign` (`:102`, compare-and-set at `:134-135`) is safe to
   repeat but has no intent id either. The catalogue rejects any effectful
   entry without `INTENT_ID` idempotency
   (`backend/src/common/release-operation-catalogue.helper.ts:246`), so the
   two writes cannot be listed until they take an intent id with replay.
2. **Row 21, prerequisite-policy writes are gated by role labels.**
   `backend/src/enrolment-create/enrolment-policy.controller.ts:41`
   (`@UseGuards(SupabaseGuard, RolesGuard)`) and `:46`, `:72`
   (`@Roles(...ENROLMENT_POLICY_WRITE_ROLES)`, which is ADMIN and PRINCIPAL in
   `enrolment-policy-helper.ts:12`). Role labels never create authority, so
   these two writes cannot be listed until they move to `SchoolCapabilityGuard`
   with `ENROLMENT_CREATE_CAPABILITY`. Until then a release runtime can
   authorize a prerequisite only against a policy published outside the
   release fence.
3. **Row 9, the caller's own session revoke reads no current grant.**
   `backend/src/auth/web-native-credentials.controller.ts:61`
   (`@UseGuards(SupabaseGuard)`) is the only guard on `revoke-all` (`:100`)
   and `:ref/revoke` (`:122`). `BP-SESSION-REVOKE-001` is a list A
   requirement, and the V1 effect fence
   (`backend/src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts:440`) requires
   every list A effect route to read current grants through one of its
   `CURRENT_GRANT_GUARDS` (`:224`). Listing the two routes fails that fence.
   Exempting them would weaken a security check, which needs a reviewed
   clause, not a delegated catalogue decision. Either the owner rules that
   revoking one's own sessions is exempt (it arguably should work even when
   every grant is gone), with the clause and the exemption in one change, or
   the controller gains a current-grant guard. The routes stay unlisted until
   then.

## Learner onboarding (rows 50 and 51): stopped, needs the owner

The decision puts rows 50 and 51 in the first release, catalogued under this
delegated decision as row 55 was. **No entry was added.** Row 55 had no gate
of its own; rows 50 and 51 do.
`backend/src/release-catalogue/release-catalogue-rows-views.repo-contract.test.ts`
(gate 84) asserts that no catalogue entry names either row "while unsigned and
unclassified". It holds two facts, and a delegated decision legitimately
changes neither:

1. PROFILE-R2 (`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`)
   reads `Status: DRAFT — NOT SIGNED`. Only the owner's own signed commit
   changes it.
2. Both register rows (`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`) are
   `FULL_SCOPE_PROPOSAL_UNAPPROVED`, `PENDING_INDEPENDENT_SEMANTIC_REVIEW`, with
   13 cells `PENDING`. Classifying them needs the independent semantic review,
   which a delegated decision is not.

Loosening that assertion to accept this record would remove the refusal the
gate exists for, so the work stops here. The rows can be listed once the owner
signs PROFILE-R2 and the two register rows are classified.

## Rows 4, 6 and 11: drafted for the owner's signature

`docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md`
names exactly four `PRE_PRINCIPAL` operations: recovery start and complete
(row 6), setup complete (row 11, the invitation acceptance ceremony; the
`identity/invitations/accept` route does not become pre-principal) and the
principal binding (row 4). It adopts Amendment 3's rules for the first three.
No entry is added before the owner signs. Row 4's handler
(`backend/src/identity/identity-account.controller.ts:61`) always refuses and
has no implementation while `DECISION::BP-PRINCIPAL-BIND-001` is open, so it
needs building after the signature too.

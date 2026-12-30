VERDICT_AFFECTED: rows 50 (BP-LEARNER-ONBOARD-001), 51 (BP-LEARNER-ONBOARD-BATCH-001) and 55 (BP-ENROLMENT-BATCH-001); NO_VERDICT_AFFECTED for the other 52 list-A rows.

# Independent amendment delta review, 2026-11-28

This review covers f968c0a7c5 → 9768cb38d2 and the follow-ups through
372d98c83c, the HEAD read at the start of this worker session. The reviewer is
this Hermes worker, job codex-r2-delta-review-2, not an author of the reviewed
amendments. The brief, previous delta review, receipt draft, full semantic
file diffs, follow-up diffs and `git log --oneline origin/dev..HEAD` were read.
The log contains twelve commits. No signature, product approval, register
settlement, activation, graph admission or code-convergence verdict is made.
Only this review document is changed.

Vocabulary follows PROFILE_R2_DELTA_REVIEW_20261128.md: VERDICT_AFFECTED
includes a classified cell whose deciding basis changes, even when the stored
reconciliation verdict does not. Adding an exact-ID own acceptance is not
wording only. DEFINED below means testable text exists, not that implementation
passes it, that a fit classification is complete, or that a register cell is
settled. The six cells requiring independent reclassification in receipt §8.5
remain open; this is a delta review, not a replacement blind classification.

## 1. Reproduced bound digests

For each table row below I ran both
`git show f968c0a7c5:<path> | shasum -a 256` and
`git show 9768cb38d2:<path> | shasum -a 256` (with pipefail). All sixteen
results reproduce the brief. A separate parser recomputed all 23 receipt §5
pins at their specified refs: `Receipt pins checked: 23; mismatches: 0`.
The eight set-bound paths also remain unchanged through the reviewed HEAD.
No digest mismatch is a finding.

| Input / exact path | Old SHA-256 | New SHA-256 |
| --- | --- | --- |
| R1 `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `356a3f2f3081b3181da3cb84294d95f83bfb7e0cc205f63edb51801fea4381ce` | `13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786` |
| R2 `docs/product/PRODUCT_SPEC.md` | `24f25601c80f164f2039bd74666a9de8e8528b2a90ffd21d52d53bc249938c2a` | `1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb` |
| R3 `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `da27cf792f323aceb218a38803a88fbd5cf01f2bb135971d04548d0643ccdc87` | `1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9` |
| R4 `docs/architecture/BLUEPRINT_RECONCILIATION.json` | `79a750831b06f6bf757d4b6ef427a97d150dfb013737610edfac9dc7c8d25bb2` | `7cb012e534150b9593083ea6456b684537abbbea222574c414754809b10bdb03` |
| Output `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `ed5292d6ee6c14318c90f5d3bcd1f10232c98a80d394bdac9094493c175abed9` | `6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f` |
| Output `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `20578947ab431498776aa73fb04622fdc052aef6149b8d2626f405d76049efcb` | `09dd280be1470d15cb0b4e17e59b6358d95796815347f5eb745d904ff0c887e7` |
| Tool `docs/product/release-profiles/k14-tools/reconcile.py` | `59ebb8142dcc732982205dc214457ac0441a98c0a813c8c40b0f3a3ae787cc43` | `c04033919a2082a880283752c4c8f1398844a8a98b13af244914ca81753c1382` |
| Catalogue `backend/src/release-catalogue/release-catalogue.entries.ts` | `1cd5a8b2a3fc0aa85bf8613c75bc67d4f41c8d35639152973ab0d549cd4ff969` | `0c4c5361a11a725691be85233dc093dd1590158f38c9197a176e480100c4cbbd` |

Line references below use the new bytes unless explicitly marked old. P is
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`; S is
`docs/product/PRODUCT_SPEC.md`; R is
`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`; C is
`docs/audit/RECLASS_COMPARISON_20261128.md`; F96 is
`features/feature-96-workflow-identity-enrolment.md`; D is
`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`; M/J are the
reconciliation MD/JSON in the digest table. These abbreviations identify exact
files, not independent sources of authority.

## 2. R1 profile: every changed entry and row decision

No entry was added or removed. The six changes are:

1. Actor-table P:43: changed actor/outcome specification, not mere wording.
   It adds “end a departing staff member's sessions at staff exit (row 9)”.
2. P:62-64: factual/count correction, not a new disposition. It now says
   “The register holds 617” and “rows 48 to 51 and 55, and the other 612 stay
   disabled”. A CSV parse and join to all 55 list-A IDs independently returned
   FULL_SCOPE=617, enabled rows 48,49,50,51,55, disabled=612.
3. Row 9 P:96: changed actor/outcome specification implementing Q1, including
   the bare-endpoint limitation. NO_VERDICT_AFFECTED: C:285-287 already says
   “the cell stays PARTIAL [`online_only`, `absence_test`, `scope_gap`]”.
   C:316-317 records that resolved cell and ACCEPT_WITH_CHANGES. This amendment
   does not clear its list dependency or add evidence of operational admission.
4. Row 50 P:137: changed requirement, explicitly removes membership creation.
   “Learner-only: it creates no membership” is a material narrowing, implementing
   O-3 in `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md:13`:
   “Learner-only onboarding rows, plus a separate enrolment batch row.”
5. Row 51 P:138: changed requirement, explicitly learner-only and no membership,
   with the same O-3 basis. The size, validation, restart and per-item outcomes
   are retained, not removed.
6. Row 55 P:142: wording/factual correction only: “its register row carries all
   13 global acceptance cells `PENDING`” replaces the false no-register/no-cells
   sentence. R:790 proves that exact ID and thirteen PENDING values. This hunk
   alone is NO_VERDICT_AFFECTED; it does not settle or erase the classifications.

For profile-only changes, rows 50 and 51 remain ACCEPT_WITH_CHANGES (M:83-84).
Their AC-001..012 APPLIES values survive: an authorized learner create still
has normal/boundary input (S:796-797), tenant/school/actor isolation (S:798),
intent/retry safety (S:799), degraded/durable outcomes (S:800), minimum personal
data (S:802), web accessibility and locale fixtures (S:803-804), persistence/
rollback, operational signals and mutation evidence (S:805-807). No new global
criterion or N/A is created by deleting membership. AC-006 APPLIES remains a
safe value for the permitted school-local date of birth when LB-08 requires
it (S:1036); however A2:72/101 and B:76/101's period/membership rationale cannot
be copied as if membership were still an onboarding effect. Re-scope that
rationale to the learner-only fields. AC-013 is discussed under R2 below.
Thus these profile narrowings do not themselves change the 24 APPLIES values;
the combined R1/R2 decision for rows 50/51 is VERDICT_AFFECTED because their own
acceptance definitions and the Q3 basis change, not because membership has
somehow been proved absent in code.

Rows 48 and 49: NO_VERDICT_AFFECTED. They were already list-A rows (P:135-136),
and M:81-82 still says “NO_FIRST_VERDICT | ACCEPT”. The count correction does
not promote another row. D3's old quotation of “All 614” is obsolete, but its
conclusion survives: BP-SESSION-LIST-001 is FULL_SCOPE in R:642 and is not any
of the five exceptions. P:63-64 therefore still leaves it among the 612
disabled rows. No list acceptance becomes satisfied.

Rows 1-8, 10-47 and 52-54: NO_VERDICT_AFFECTED by R1. Their entries did not
change; the actor-table addition points specifically to row 9 and no new
operation or actor grant is created. Row 55's combined decision becomes
VERDICT_AFFECTED only through R2's added exact-ID acceptance, below.

### Row 9 code check, not an inference from Q1

`backend/src/security/principal-session-revoke.controller.ts:45-46` uses
“@UseGuards(SupabaseGuard, SchoolCapabilityGuard)” and
“@SchoolCapability(SESSION_REVOKE_CAPABILITY)”. Its method at :59-67 takes
only the request and UUID target; no body/reason is accepted. It forwards the
server-derived organizationScope, defaulting to no schools. In
`backend/src/security/security-write.service.ts:108-114`, signOutAll resolves
its target and then returns exactly
“return revokeAllUserSessions(this.prisma, userId, { tenantId });”. There is
no audit write in that method. `security-user-tenant.helper.ts:46-56` selects
“where: { id: targetUserId, tenant_id: tenantId }” and calls
“assertScopeCoversOrganization”. This is capability plus scoped target
checking, not permission conferred by the administrator label.

The stated staff-exit reason/audit source exists:
`backend/src/staff/staff-offboarding.helper.ts:75-79` declares “reason: string”,
:139 forwards “reason: request.reason”, and :370-382 calls writeEmploymentAudit
for “action: 'employment.exit.fence'”. This supports the amended bare-endpoint
disclaimer. There is an important limit to the table's shorthand:
:323-330 says a school-scoped actor cannot end sessions another school's
surviving grant relies on, and actually revokes only under
“if (globallyDisabled || scope.tenantWide)”. Neither P:43 nor Q1 is proof that
every school-scoped staff exit unconditionally ends every session. Retain
that qualification when presenting what the owner accepts. No new revocation
implementation or reason/audit enforcement was delivered by this amendment.

## 3. R2 PRODUCT_SPEC: all additions and deciding source quotations

There are no removed or modified existing entries. There are four added
requirement clauses and four added own acceptances (three table rows plus the
separate control requirement/acceptance passages). Each is a substantive
requirement/acceptance addition, not wording only. R2 touches rows 50,51,55
directly and journeys 5,7,8 and the logout portion of 9 through a control.

### Row 50: VERDICT_AFFECTED

S:1036 adds BP-LEARNER-ONBOARD-001 / BP-LEARNER-ONBOARD-AC-001, including
“without creating a membership” and “after success the learner has no
membership until `BP-ENROLMENT-CREATE-001` creates one”. R:791 names precisely
“BP-LEARNER-ONBOARD-001,BP-LEARNER-ONBOARD-AC-001,NONE” and cites LB-06-F01.
That decision (`OWNER_DECISIONS_2026-10-07.md:713`) says “a single-record row”
and “the school administrator as the only actor, entered by typing or pasting
rows in a portal screen; no file reaches the server”, plus “minimum data only”.
F96:58 corroborates “minimum data only (name, school learner number, period,
cohort, status; date of birth or sex only if the LB-08 matrix requires them)”
and “MUST NOT import history ... guardian or payer data, logins”. O-3:13
chooses the split; it removes period/cohort membership from this single-row
projection, not the privacy restrictions. These sources support the clause;
F96 alone would not define a single-record acceptance.

Own AC: C:324's UNDEFINED is no longer factually current. New definition
status is DEFINED, exact-ID bound, implementation satisfaction NOT PROVEN.
It is not a FIT or satisfied declaration. The single-entry path actually
calls commitOnboarding (`backend/src/learner-onboard/learner-onboard.service.ts:172`),
whose helper :95 says “const membership = await tx.enrolment_memberships.create({”.
That effect contradicts the new negative requirement; see finding F2.
AC-013: C:303-308's missing-clause condition is removed, but the resolved
BLOCKED proposal stays BLOCKED pending independent reclassification, as
D:320-323 explicitly requires. R:791's thirteen canonical cells stay PENDING.
The stored row verdict stays ACCEPT_WITH_CHANGES (M:83).

No duplicate key is silently decided for the single-record acceptance.
F96:53 scopes “school learner number as the unique key” to “A batch”; the
LB-06-F01 :713 constraint uses “validation pass”, “per item” and “batch intent
id”. It does not plainly resolve the single-record case. The code comment
`learner-onboard.helper.ts:115` calls the number “the unique key”, but code
cannot supply the missing product decision. The brief's single-record
owner question remains open, and is not disclosed in D's owner block.

### Row 51: VERDICT_AFFECTED

S:1037 adds BP-LEARNER-ONBOARD-BATCH-001 / BP-LEARNER-ONBOARD-BATCH-AC-001.
It says “1,500 items are accepted and 1,501 are refused before any effect”,
“a no-effect validation pass reports duplicates and format errors per item”,
“a restart with the same `intent_id` re-applies no committed item”, and
“no membership is created and no file is accepted”. R:792 names that exact
pair and parent BP-BLUEPRINT-0472-001 and cites F96. Sources:

- F96:53: “one stable identity per learner item (item id plus the school
  learner number as the unique key; a name-only match MUST NOT merge)” and
  the five outcome states reproduced by S:1037.
- F96:54: “MUST NOT be reported as committed unless every item is `committed`”.
- F96:56: “a no-effect validation pass reports duplicates and format errors per
  item” and “committed items are never re-applied”.
- F96:58: “MUST NOT accept a file”; :119: “1,501 is refused by the DTO before
  any effect”.
- O-3:13: “Learner-only onboarding rows, plus a separate enrolment batch row”.

F96:53's older composite “and then the membership” cannot override O-3's
specific split. S:1037 is its learner-only projection, not a new permission
to combine both effects. The three new rows also follow S:817-824's rule:
“one independently deniable actor/outcome boundary” and no parent-AC blanket
applicability.

Own AC definition status changes from Q2's exact-ID NOT SATISFIED condition
(C:288-302,327) to DEFINED in PRODUCT_SPEC. Q2's necessary condition is met;
this does not establish full satisfaction, fit, implementation or admission.
AC-013 remains BLOCKED pending reclassification, for the same reason as row
50. All 13 register values remain PENDING; M:84's ACCEPT_WITH_CHANGES stays.
The AC-001..012 APPLIES values survive with learner-only evidence scope.

### Row 55: VERDICT_AFFECTED

S:1038 adds BP-ENROLMENT-BATCH-001 / BP-ENROLMENT-BATCH-AC-001 and says
“each item yields one membership or a typed refusal under
`BP-ENROLMENT-CREATE-AC-001`”, records its policy version/reason, is restartable,
“creates no learner record”, and runs while onboarding batch is denied.
R:790 names that exact pair and parent BP-ENROLMENT-CREATE-001, citing O-3
and F96. O-3:13 supplies “a separate enrolment batch row”; P:142 supplies
“already-onboarded learners into one period and cohort ... at most 1,500
items”. F96:55 requires a capacity, policy or period change to be evaluated
“per item at its commit” and “MUST NOT alter other items”; F96:54 and :56
supply aggregate honesty and restart semantics. S:1035 already specifies
“one membership or a typed refusal without orphan records”. Together these
support the added acceptance, without authorizing learner creation or
borrowing row 51's ID.

Own AC changes from C:321 UNDEFINED to DEFINED exact-ID text; satisfaction
and independent fit classification remain NOT PROVEN. AC-013's old
missing-clause basis (C:226-230) is removed, but its BLOCKED proposal remains
until independently reclassified. The twelve APPLIES global values in
C:318-319 are unaffected; R:790 retains all thirteen PENDING values. The
K14 subject's proposed third-row ID is still not this assigned ID (M:85).
Do not claim that the regenerated table supplies a new exact-ID row-55 verdict.
Parent BP-ENROLMENT-CREATE-001 stays REJECT in M:49, so D:326-327 remains a
substantive unresolved prerequisite, not merely a missing owner signature.

### Added pre-principal control: no existing list-A cell is reclassified

S:577-591 adds BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 and S:714-723 adds
BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001. The deciding ADR passage is
`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:772-778`:

> A response of any of the three carries nothing beyond an opaque per-account
> subject reference, the CSRF token and the outcome; it carries no tenant, school
> or role content. The outcome is only whether the step succeeded or its typed
> refusal; the session's assurance level, a must-change-password flag and an
> MFA-required flag are not part of it, and a raw account identifier is never
> returned. The subject reference is derived with a server-held key. If the key
> is absent, sign-in and refresh are refused; a key is never generated at boot.

ADR :603-605 states “A transition of the `PUBLICATION` baseline to `ENABLED`
is refused until the artifact set it binds serves the response rule for
sign-in, refresh and logout stated in §7 (the subject-reference rule included).”
S:579-589 and :714-723 reproduce those constraints, including logout's
nothing-beyond wording, absence of assurance/password/MFA flags and absent-key
refusal. This is a supported explicit acceptance obligation, not a product
choice granting more response content. It is not an assertion that every
other §7 constraint is captured by this one AC (for example :779-782's key
custody/rotation requirements remain binding in the ADR).

NO_VERDICT_AFFECTED for existing rows 5,7,8,9 by this addition: P:92,94-96's
journeys acquire an explicit control/evidence obligation, but no old classified
cell, row verdict or list-A text is replaced. NO_VERDICT_AFFECTED also for the
other 51 rows by this particular addition. The new control's own thirteen
PENDING cells do need classification; preserving old cells is not reviewing
those new cells. ADR :748-753 names exactly three IDs and says a catalogue
scope_kind or decorator never admits an operation on its own. R:793 is a
CONTROL_PREREQUISITE, not a 56th enabled outcome; D:20 says “approves nothing,
enables nothing and confers no authority”. S:768-769 requires control
satisfaction by dependents; the new text grants and admits nothing by itself.

## 4. R3 register: appended control, not a settled disposition

Classification: one added entry at R:793, no removal and no change to any
existing row. It has the exact new requirement/AC pair, parent
BP-RELEASE-TCB-001, PILOT_TEMPLATE_UNAPPROVED, CONTROL_PREREQUISITE,
INDEPENDENT_RISK_DERIVED_PENDING_RECONCILIATION,
PENDING_INDEPENDENT_SEMANTIC_REVIEW, and thirteen PENDING cells. It touches
none of the 55 outcome entries: NO_VERDICT_AFFECTED for each existing row.
Its dependent journeys are 5,7,8 and logout in 9 as above. Classification of
its own new applicability cells is still missing, not automatically inherited
from its parent.

Source class is supported by S:770-774: “`INDEPENDENT...` records a risk/outcome
derived without pretending that Blueprint stated it”. This requirement
projects the signed ADR rather than claiming Blueprint origin. No suffix rule
in those definitions mandates PENDING_OWNER_ADR for an already signed ADR;
PENDING_RECONCILIATION is conservative, not an approval. The pilot-template
control profile is consistent with its parent/control role, confers no
activation, does not enter the atomic partition and leaves FULL_SCOPE=617.
The independently recounted pilot-template atomic total is 142: P:57-58's
141 partition is pre-existing historical debt, not created by this new control.

The control does not join the K14 reconciliation subject: reconcile.py:165,
:188 derives controls from the K14 record, not every live register control.
M:20 remains “Controls: 29 in subject”. A new register row outside that
subject is not independently classified merely because --check succeeds.
This omission must be addressed explicitly before claiming a complete R2
control classification; see F1.

## 5. R4 manifest and its dependent pins

Compared every JSON leaf, not just the one-line textual diff. Both sides
have 37,205 leaves, no added/removed paths, and exactly 1,536 changed values:
767 requirement sha256 pins, 767 acceptance sha256 pins, one architecture
decision sha256 pin, and manifest_id. No requirement ID, acceptance ID,
statement, disposition, candidate membership or outcome changed. The new
manifest_id is 41ca583d117d53272a7b100aec493b55c798fa12f12d773172c33da479937908.
Classification: pin-only metadata changes, no substantive entries added or
removed. NO_VERDICT_AFFECTED for all 55 rows. Deciding source locations are
`docs/architecture/BLUEPRINT_RECONCILIATION.json:1` (all leaves) and
reconcile.py:131-134: R4 is hashed as an input, not used to reclassify cells.
The structure command independently returned status=COMPLETE, candidates=767,
unclassified=0; that is manifest structure, not approval of R:793.

Additional changed pin-carrier inputs were checked in full (digest table in
Appendix A):

- bp-trace/01.md through 26.md: exactly 405 replacements of the old S digest
  with the new S digest. A whole-byte replacement equality assertion for
  each file ruled out any other changed entry. Wording/status/membership
  changes: none. NO_VERDICT_AFFECTED for every row.
- BLUEPRINT_TRACEABILITY_WORKING.json and BLUEPRINT_REQUIREMENT_DECISIONS.json:
  one source_bindings sha256 substitution each, identical leaf paths and all
  other values unchanged. NO_VERDICT_AFFECTED for every row.
- BLUEPRINT_RECONCILIATION_TASKS.json: not solely pins. Besides four source
  pin/manifest values, BP-RECON-001 gains one requirement ID and one acceptance
  ID. New file :37 adds “BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001”; :69 adds
  “BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001”. These are added review-allocation
  entries, not a disposition. :74 states “it is not a semantic disposition,
  product approval, or release profile.” NO_VERDICT_AFFECTED for all 55 rows;
  it allocates work on the new control, and does not complete that work.
  The brief :39-40's blanket “only carry pins ... not row content” is therefore
  imprecise for this file, even though no outcome verdict changes.

## 6. Reconciliation JSON, MD and tool

Classification of the whole output diff:

- Four input SHA changes in each output: pin metadata only.
- Two row group-label corrections, 26 cell group-label corrections, 26
  register_current corrections NOT IN REGISTER → PENDING and 26 reasons
  naming later-added register rows in J:1426-1462,6490-6775: reporting/status
  corrections, not substantive classification changes.
- A-8 and the MD count/one-sided-proposal sentences now distinguish 26 live
  register cells from 13 absent proposed-third-row cells: factual wording.
- No added/removed rows or cells. JSON counts, controls, the 346 cells[] and
  cells_outside_pending_universe are value-identical across the two commits.
  All first/K14/reconciled verdict values and per-cell K14/status/reconciled
  values are unchanged, including the 26 onboarding cells.

For rows 50 and 51, NO_VERDICT_AFFECTED by these outputs: M:83-84 still has
“ACCEPT_WITH_CHANGES | NO_FIRST_VERDICT | ACCEPT_WITH_CHANGES”; J's onboarding
cells still say “status”: “K14_ONLY_NEW_ROW” and “reconciled”: “PENDING”.
For every other row, NO_VERDICT_AFFECTED by these outputs. The historical
cells_not_in_register key is retained, but its now-accurate content and
M:22's “26 now in the register, 13 not in the register” remove R3-D1's false
label without pretending to expand the 346-cell universe.

Tool classification: changed reporting/derivation/check behavior, no product
requirement or disposition added. reconcile.py:65-94 derives/checks membership
against the live register, :181-184 derives onboarding/proposed labels,
:268-283 derives register_current/reasons, and :631-647 derives A-8. The
--check path :811-826 additionally inspects stored outputs and fails stale
labels. No row-verdict rule or cell-reconciliation rule changed.

Fresh execution:

- `python3 docs/product/release-profiles/k14-tools/reconcile.py --check`:
  `CHECK OK`, exit 0 in the clone.
- A scratch copy outside the clone held only the eleven required files; its
  git-show lookup used the clone's absolute GIT_DIR. Initial --check:
  `scratch clean check: exit=0 expected=0`.
- Replaced only that copy's regenerated MD with
  `git show f968c0a7c5:docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`.
  The expected failure included
  `STALE REGISTER LABEL: MD row BP-LEARNER-ONBOARD-001: 'added_onboarding (not in register)', but the register has the row`
  and its row-51 counterpart, then `CHECK DRIFT` and
  `stale regenerated MD mutation: exit=1 expected=1`.
- Copied the current MD back only inside scratch: `CHECK OK` and
  `scratch restored check: exit=0 expected=0`.
- Compared the eleven clone inputs to their HEAD blobs:
  `Clone reviewed inputs unchanged: 11/11`. Nothing was reverted/restored in
  the clone. Scratch is retained at
  `/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/r2-delta-review-lu8xdtal`.

This proves the requested output-staleness failure, not a mutation of an
application admission guard or canonical backend coverage proof.

## 7. Catalogue entries and follow-up inputs

The catalogue diff adds one constant/comment and appends that acceptance to
exactly three acceptance_ids arrays: login (:481-484), refresh (:538-541) and
logout (:568-571). It changes acceptance mappings, not wording alone.
The prior generic AC and BP-RELEASE-TCB-001 requirement_id are retained;
no catalogue entry is added or removed. Journeys 5,7,8 and logout in 9 are
touched; NO_VERDICT_AFFECTED for their existing classified cells and for the
other 51 rows. This is new control traceability, not discharge of the control.

A single-valued requirement_id is sufficient to carry this added acceptance
without a schema change, but only with an independently reviewed admission
contract that actually requires it. `release-authority.types.ts:117-121`
defines RequirementEvidenceBinding with catalogue_operation_id, requirement_id,
acceptance_id and evidence_digest; :146 and :168 hold arrays of that type.
`profile-evidence-admission.helper.ts:176-186` checks every required binding
for each enabled operation by “canonicalJson(v) === canonicalJson(binding)”;
:190-198 rejects unrecognized/substituted tuples. It is not keyed solely on
requirement_id. A parent-TCB binding can therefore distinguish the new
acceptance and its exact evidence digest. However no code here derives the
contract from acceptance_ids. Without that reviewed tuple, appending an AC
to the catalogue alone does not enforce its evidence. The brief's conditional
explanation is supported; it must not become a claim of automatic admission
protection or of a completed contract.

Follow-up hashes below were reproduced by `git show e250e4926b:<path> |
shasum -a 256` and `git show HEAD:<path> | shasum -a 256`. The new file is
absent at the old ref (checked as absence, not hashed as empty bytes).

| Path | Old SHA-256 | New SHA-256 |
| --- | --- | --- |
| `backend/src/common/full-platform-coverage-register.fixture.ts` | `3a43ab79bdbab8f9e9f2e8a0a3fd3c33d8e340604c333ae3f7f9d890166bfac1` | `f1703feab086d805f4e46f91d113d345662685534c42c73996f0e678f4166aef` |
| `apps/portal/src/pages/platform/coverage-census/CoverageCensusPage.test.tsx` | `542f14f3f4a0bd67fe97c989ac2519e2932ee3b5e82dc0e069e11e7e1acaa132` | `8c27121c4f02b68d1d528f14b301c6e0d8fa309ea5b243c236a4cc0a54acef93` |
| `backend/src/release-catalogue/release-catalogue-rows-views.repo-contract.test.ts` | `7422955bba58834ae26927cc40cb59ae8f48b8cb6a0ce6d533f96361811e6120` | `a8f532f6eaa1c010a8bd409949a286a4d1215a3a39b0b7af0d30a6da90c2a4ea` |
| `backend/src/common/full-platform-coverage-register.repo-contract.test.ts` | absent | `faa7613f0fadf3406ef6716df29dcf657a99b73cfe50b609443aef7a8debc5e1` |

Every changed follow-up entry:

- Fixture: one source-pin replacement plus one added BP-RELEASE family outcome
  for the new control. Family state LATER_TRANCHE unchanged; no removals or
  list-A state/disposition changes. All 55: NO_VERDICT_AFFECTED.
- Portal test: one display-mock string replacement. No product or acceptance
  status change. All 55: NO_VERDICT_AFFECTED.
- Rows/views test: existing register-ID assertions retained through a helper
  rewrite; obsolete assertions of absent Product AC text replaced by exact
  single-definition/register-ID assertions; added assertions for disposition,
  thirteen PENDING cells, unsigned receipt/unapproved profile, and direct
  no-catalogue-entry checks on each requirement and AC. These are changed/added
  test expectations, not product dispositions. Rows 50/51:
  NO_VERDICT_AFFECTED by tests; the underlying S additions are substantive as
  already classified above. Other 53 rows: NO_VERDICT_AFFECTED. The test pins
  unsigned status intentionally and will require governed reconsideration
  after signing; do not remove that refusal merely to accommodate a signature.
- New register contract test: added two assertions deriving the source digest
  and the ordered family/outcome projection from the CSV. All 55:
  NO_VERDICT_AFFECTED. It does not derive family approval/state.

Fresh diagnostic execution, backend working directory, with
`NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules`:
`pnpm exec jest -c jest.repo-contract.config.js src/common/full-platform-coverage-register.repo-contract.test.ts src/release-catalogue/release-catalogue-rows-views.repo-contract.test.ts --maxWorkers=3`
returned `Test Suites: 2 passed, 2 total` and `Tests:       10 passed, 10 total`.
This is host repo-contract evidence, not canonical backend implementation,
release or typecheck proof. The earlier worker's larger test claims were not
adopted as results of this session.

## 8. Owner dispositions and receipt support

Rows 16 and 17: NO_VERDICT_AFFECTED. D:62-64 says “signing this receipt does
not decide them unless the owner writes a value in the owner block”. D:66-108
lists AC-005/006 separately for each row; D:349-350's entries are blank.
R:5-6 actually retain two PENDING cells each and eleven APPLIES. Feature 24
:350 states “The cell values come only from the second blind independent
review ... reconciled with the first, then the owner's receipts” and “Stays
open, owner-only”. The amendment lists proposals and owner acts; it does not
disposition either row. The unchanged M:44-45 ACCEPT row verdicts are not
owner settlement of those four cells.

The draft's “would be accepting” list is supportable as design confirmation,
not a claim of working release authority: D:20-23,251-272 and P:3-8 expressly
withhold enablement. Item 4 is supported by Q1 and the bare-endpoint disclaimer,
subject to the school-scope session limit above. Item 7 correctly describes
Q2's historical condition, but its fulfillment now needs the independent
reclassification acknowledged in §8.5. D §3's “Own AC UNDEFINED” at :182 and
conditional wording at :180-181 should be harmonized with :116-118's now-has-
text descriptions before asking the owner to confirm the current state.

The new response requirement/AC and catalogue binding are mentioned in the
update and §5/§5's following paragraph, but the plain acceptance list and
§8 do not tell the owner that the new control has thirteen unclassified cells
outside the K14 subject, nor that catalogue acceptance_ids alone do not create
an admission-contract binding. The single-record duplicate-key question and
its current membership-producing implementation are also absent there.
BP-RECON-001's added review allocation is a real added entry, not just a
pin refresh. These are disclosures to correct, not permission for this
reviewer to amend the receipt, choose a duplicate key or implement a fix.

## 9. Findings by severity

F1 — HIGH, unresolved control-classification coverage / signature-readiness
claim. R:793 adds thirteen PENDING cells, while reconcile.py:165,188 and
M:20,108 do not include this new control as a subject. D §8.5 lists only the
six row-50/51/55 cells, not this new control. S:768-769 and F96:93 prohibit
citing a PENDING control as satisfied by dependents. The delta is source-
supported but no classification/settlement of those cells is supplied. Add
explicit independent control classification/traceability to the readiness
work; do not inherit the parent or read CHECK OK as that work. This is an
activation/control-coverage blocker, not a claim that the draft already
activated anything.

F2 — MEDIUM, undisclosed design/implementation divergence on row 50. S:1036
says “without creating a membership”; the live source commitOnboarding writes
`tx.enrolment_memberships.create` at learner-onboard-write.helper.ts:95 after
being called by learner-onboard.service.ts:172. The brief :314-317 discloses
this, but D's plain acceptance/readiness lists do not. The existing code is
not proof of the amended own AC; the implementation must be split/verified
through its authorized lane before use. This source review is not an executed
learner-onboarding behavior test.

F3 — MEDIUM, receipt readiness/status reconciliation remains unfinished.
D:328-334's item 8 is now stale: both pins and the new family outcome were
fixed by follow-ups, with two selected repo-contract suites passing here.
D:320-323's six independent cell reclassifications remain explicitly open;
D:326-327's row-55 parent REJECT remains true (M:49). D:182's own-AC UNDEFINED
is stale against S:1038. Updating the document is engineering/review work,
not an owner signature. A review of changed bytes alone cannot clear these.

F4 — MEDIUM, scope qualification in the row-9 acceptance explanation. The
amended P:43,96 and D:35-39 describe the school/tenant administrator's staff-
exit path; source :323-330 restricts actual session termination to
globallyDisabled or tenantWide because school-scoped exits can leave a
sibling-school grant. The bare endpoint disclaimer is accurate, but neither
Q1 nor the table is evidence for unconditional session termination on every
school-scoped exit. Preserve that condition in owner-facing wording and
future row-9 proofs. Existing PARTIAL/scope_gap remains; no actor label
creates a new grant or clears it.

F5 — LOW, omitted single-record duplicate-key decision. F96:53 and LB-06-F01
:713 are batch-worded; S:1036 supplies no duplicate rule and current code
chooses one. The brief's explicit owner question is still unanswered, not
resolved by the requirement addition. Record the owner interpretation before
claiming complete single-entry acceptance coverage.

F6 — LOW, brief's pin-only description omits added task entries.
BLUEPRINT_RECONCILIATION_TASKS.json:37,69 adds the new requirement/AC to
BP-RECON-001, not just source pins. :74 limits it to review allocation.
No existing outcome verdict changes, but it is an added entry and must not
be summarized as a pure digest substitution.

Pre-existing P:57-58's 141-versus-142 atomic partition count is confirmed,
not introduced by this amendment. No digest mismatch was found. No finding
here authorizes lowering a gate, settling a cell or editing signed inputs.

## 10. Complete row-decision coverage

| Rows | Combined decision | Deciding basis |
| --- | --- | --- |
| 50 | VERDICT_AFFECTED | S:1036 adds the exact own AC; C:324 UNDEFINED is obsolete; Q3 basis changes, canonical cells remain PENDING |
| 51 | VERDICT_AFFECTED | S:1037 meets Q2's missing-own-ID condition; C:327's absence-based condition changes; AC-013 remains BLOCKED pending reclassification |
| 55 | VERDICT_AFFECTED | S:1038 changes C:321 UNDEFINED; missing-clause basis removed, parent REJECT and canonical PENDING cells unchanged |
| 5, 7, 8, 9 | NO_VERDICT_AFFECTED | S:577-591,714-723 adds a separate control; C:316-317 retains row-9 PARTIAL/ACCEPT_WITH_CHANGES; no old classified cell reclassified |
| 16, 17 | NO_VERDICT_AFFECTED | R:5-6 still PENDING 005/006; D:62-64 requires owner entries, D:349-350 blank |
| 48, 49 | NO_VERDICT_AFFECTED | P:63-64 corrects count; M:81-82 unchanged ACCEPT |
| 1-4, 6, 10-15, 18-47, 52-54 | NO_VERDICT_AFFECTED | No outcome text or classified values changed; R4/pin carriers contain no semantic edits to them |

These disjoint sets cover all 55 rows. Stored reconciliation verdicts do not
change for any row; the affected result is about three own-acceptance cells
and their missing-clause classification basis, not automatic promotion of a
stored verdict. R3 adds thirteen new control cells outside those 55 outcomes.

## Appendix A. Dependent pin-carrier reproduced digests

Each pair was independently reproduced with the same two `git show <commit>:<path>
| shasum -a 256` commands as §1. Paths 01-26 below are under
`docs/architecture/bp-trace/`. Classification and per-row decisions are in §5.

| Path | Old SHA-256 | New SHA-256 |
| --- | --- | --- |
| `docs/architecture/BLUEPRINT_TRACEABILITY_WORKING.json` | `cda40b05d02ba10372b844f73d0c3a29113620c0d69e992080569e5d8650dbb4` | `656e0d419ca32f4b354b257d714b62ea07b92d2b69dadfd0ec10bc7cbde9a7e5` |
| `docs/product/BLUEPRINT_REQUIREMENT_DECISIONS.json` | `f979ea24b5c43eb07201f73b54e8e4809a618e0f381430fc31adebcd1e0ae14f` | `64383bf04ea7957349d564b9119ae74107f7935931a63fe6c8619a6c354432fe` |
| `docs/product/BLUEPRINT_RECONCILIATION_TASKS.json` | `2d6b1ac2111550ca46c52025f9e58dbe272a7683f56a051e99a30e3e35fe77e2` | `6f77c931990e362fabdc7dcbcec39929568923c8a452556fa3876b26d50f6a41` |
| `01.md` | `a3af19e8ee46bdf587707202a6e5e30bf56b6cf48dd500af0f22b2b4b32918f5` | `118cae80496b6db927e940b1f017db8e42a461787dda87dc1e4e0cca8b03b672` |
| `02.md` | `8c77b422b86f14af3ef8c31aeb173961b722ab515c1f9d0c247f85aabcdab370` | `7798aee95ed02c9dbcd52031812648b9e204280d73c1aed152fa03895f84dc4d` |
| `03.md` | `3a89c24e5e0cba7f038a705837c392c60521b5a6d8ced773373b9bdcb9710284` | `639dae214f08475095eb3a999159a7a15b9a00c63455f9bb099288aa81caf7b0` |
| `04.md` | `e32d7d87e182a1b0ca68860f72530d0d1477f87d5ac67ff6faa5a4aa67df8d7c` | `776c6e54ca5ed5f65d46f65ee0cbc6845539a689b05245e6ba7719fae9e5d1d7` |
| `05.md` | `fd8cb3e258a32e36a75c134c43e2bd5aed82ba9fbc7cf21fbfd58505d32d0e6e` | `618cc6ea10ecb74210c58c64ad23443d03f6c4f60719e2c7b16fe1433c1eac2d` |
| `06.md` | `fbaab5464df240c7a58d2365f7edf0c20907d9d8fd8cfda8ac8a788cb562d5b3` | `8d28b34a3dfa0962b009ba4b665e6ef503bb802667d4666150c4d73a31042d15` |
| `07.md` | `febc0ebc21f32560207d7ab0fac85758596dfa3a0bbf0c5e96a1d4aa7bc0bbc9` | `9b951e12da1f411a30fa5097057ed45da3927e400eafaa91f3520ba5e9796b4f` |
| `08.md` | `5a9edf86acaf9cfd553ffb7c68b89cf8f4f7325885c73f26bfa48671c3a2d1a2` | `fa31fb1aa74a2440cbdc86857b0040a2f9e4e2713ab843115f6b209cc13715f5` |
| `09.md` | `9d1855ae1c48de743cd33ad8757061ad3cbef8c4769486f370878a6f82320da4` | `c9c47ce4199bf134ff2ddc1249b11c3dd16a85731e96aff53e6d79057af89018` |
| `10.md` | `d14910cb54dd8c95963dafd56804d1639b766b58f097326b8c599f7cc6fef983` | `9539ab6638f69100acf6aac143df60b46f6c66ad986e89eb5b92b3e8ae2172f3` |
| `11.md` | `ee486570687c374e349b9ab24b6ef89a9b1e2c168588db2020f70515fd58aafd` | `1a119242d21b58674cdd52934c7488e77f9c4f69ebd312c905313fe977714cd4` |
| `12.md` | `932314600ef0f0617cbfe931be0bd239b17cf2ac0bc22e75472acc602a752072` | `6d6b8d518a9a58fc016d61142a3acbe375310fcca3068fa1533e75947a5575f7` |
| `13.md` | `2a0d9484fedd6fa73d8a6ea6476cf8a425cdd79ce7180446b1e3009a147ba765` | `19992ce9a708562c2f7a46ca0383a1aaefac15a1f1c57a446dfa6e0cde3bda12` |
| `14.md` | `6a14f993dcb5e9f189f53209c628bc34289d87e50d1ea60e862b5588ad341af6` | `af19131fe2d260f7498300763b75df5838c5c6bf377cb2deba21f721f363c7a7` |
| `15.md` | `ea75923e5891f8eadb9f22c80cfdc1eafb311b5a9c6cc501a76c56978b33a744` | `955d5155a0216cde5f4acce3bf292cc875f54c8b5690b33ae956cbc83dfa973c` |
| `16.md` | `1ad727fa67c2818699c68cabfde3b2f17bd9f5b926c335f6802a1e9990f616ba` | `2c5ff41c72a6424cd5351fe492321b156f46b5568e9dad52d91c1fa03f4ffa3d` |
| `17.md` | `4d719541d64d37785bf7b83f7fc16708782cf38d705b2ba9cbc3b14480a978b8` | `9201032724c228eb1b9ee8d2bae5643b47fc4eea354bfc3f789d982cf75a904e` |
| `18.md` | `ae8fd6e3f904a8b424d7a10a4cfc8c4dded628c01ba386d44f78af542cce6dbf` | `d28576eb6e4b96c12f8dc512e41896af5f58547a5861fa6d22be9ede179113fa` |
| `19.md` | `e363d11d268b9c5873855397afba6281ba22a2214ff5b039cfd60dbbe9836c41` | `ea59eedda09089c259e36ee88d22c8b8e333a5e4df5569f7f8f691d00c032c48` |
| `20.md` | `85ccb283b3bc6335771f4ce9bac5ab4fad4ffc7432cf8543997798b12c93d29f` | `15a258554381558147ea82e38a07cf68e523369afe040f74f079874e6e493bb8` |
| `21.md` | `f27b6778eb933223028b8d94e93218ef4755a00d4bcb3a45e9cb2e35f03c029c` | `ca7d8bcdfddc6f7e6cb64e02b067cb589d07ae1f29357b841abf20ea66880c94` |
| `22.md` | `57336d56777ac50b6d9187c3cac5d7790dc70c972f35d109b32e7d2cd9b8588a` | `5fe59120a56085a290a384a18fd5ab38799439e4a3caf148c7c2bb4e6b63c560` |
| `23.md` | `6d20dbccf44d4cd8b753ecf491e6fbaa38ab520aa3a4c64738b9f67d612ceadd` | `8e56529b6d1ab99f58df503a0e85b4bf059cf853ce53156bae97b4be89d8a63a` |
| `24.md` | `4a7b1d1073f70a0d1efa567928b42816dc9f990854664e5a890699cd9f371598` | `2ecc58fa3ed8f6e67cf19f9c5254c21c647909cf2d828a85a1d4e94345b49721` |
| `25.md` | `0df470016d68a84ebec802fb323bfdb7ef62aa904864f97aa6273a0197c562d4` | `d35b7a33c2c42cfa5925bfaf40396dad0cd879a87a6ec028797eb520178c258f` |
| `26.md` | `29b26709f1e292d3a7a799dec1caad70657e92aaadac87aba7355b2afed0ee82` | `a9eeb02a8f27e14d2158b663e9f808687aae91d5c6bc9b5298e2c1dbd9aa0028` |

## Closing answer

No: the receipt draft's §8 list is not now empty except for the owner's own
acts. This document supplies the requested independent delta coverage of the
amendment bytes and the tool passes with an expected stale-output failure,
but §8.5's six reclassifications and §8.7's rejected-parent prerequisite remain;
the new control's thirteen cells need explicit independent classification,
and the draft needs its follow-up status and acceptance-definition descriptions
reconciled. The row-50 implementation divergence and row-9 school-scope limit
must not be presented as implemented acceptance, and the single-record key
question is still an owner interpretation. Rows 16/17's four dispositions,
ratification/confirmation choices and signature remain the owner's acts.
Neither this review nor CHECK OK substitutes for those acts, admission-contract
evidence, or a signature.

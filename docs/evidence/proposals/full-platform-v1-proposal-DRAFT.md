# DRAFT proposal for the owner: a FULL_PLATFORM_V1 release profile

> **Status: DRAFT, PROVISIONAL, unapproved and unsigned. For the owner.** This
> document is a proposal and is not a release profile. It confers no authority,
> admits, enables and activates nothing and is not a release manifest. It
> assigns no `catalogue_operation_id`. It becomes a release profile only if the
> owner decides so. Every value below is a term to be decided, not an offer to
> any school and not public wording. It raises no ceiling for public claims
> under INV-TRUTH-028.

| Field | Value |
| --- | --- |
| Proposed profile ID | `FULL_PLATFORM_V1` |
| Status | DRAFT, PROVISIONAL, unapproved |
| For | The owner |
| Activation state | `NOT_LISTED` |
| Signature | NONE |
| Posture | Proposed full-platform release in which a school signs itself up, after the orders of 2026-12-22 |
| Surface | Not decided by this draft. Nothing here enables the native profile |
| Relationship to `FIRST_SCHOOL_PORTAL_V1` | Separate document. It changes no row, state or claim of that draft |
| Scope of this proposal | The whole of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`: section 4 states the commercial, trial and payment rows and the rows they depend on, one by one; section 5 gives every other row one disabled default |

No earlier full-platform profile file was found in this repository when this
text was first drafted, so it is written as a new draft. It is kept with the
evidence, outside `docs/product`, because an agent may not edit a release
profile.

## 1. Sources

| Source | Record | Authority |
| --- | --- | --- |
| S-OC001 | Decision `OWNER-COMMERCIAL-001` in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, ratified by `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07_RATIFICATION_RECEIPT.md` | Owner-ratified on 2026-12-11. It governs the first school and public pricing |
| S-SPEC | `features/feature-36-tenancy-lifecycle.md` and `features/feature-93-workflow-account-release-recovery.md` | Draft specifications, not signed by the owner |
| S-ORDER-1222 | `origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-platform-payments-r11/bld-platform-payments-r11-1222.md`, section "The target these jobs build" | Orders of 2026-12-22: a direction, not a signature. No record of them was found under `docs/product` |
| S-CTO-1223 | `origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/lead-build-billing-provisional-rules.md` | CTO decision under the owner's delegation of 2026-12-23, not an owner signature. The unmerged billing branch still words these rules as provisional |

## 2. Reading this draft

A `PROPOSED` row is one the orders need. It stays disabled until the owner signs
a profile, the row's register cells are dispositioned and signed operation
admission exists. A `NOT_ADDRESSED` row is one this draft proposes nothing for,
because the orders are silent on it or reach it only through "all modules" and
"every module"; it stays disabled. What those words cover is question Q-13, and
this draft admits no operation.

## 3. Trial and payment terms

| Term | Proposed value | Source | Rows |
| --- | --- | --- | --- |
| T-01 | A school signs itself up: a person registers, confirms their email and adds their school | S-ORDER-1222 | `BP-TENANT-PROVISION-001`, `BP-PRINCIPAL-BIND-001` |
| T-02 | Free trial of 30 days by the server clock from the moment the school opens; the length is versioned data beside the price list | S-ORDER-1222 | `BP-SAAS-TRIAL-001` |
| T-03 | The school opens at once, with every module and no payment details asked | S-ORDER-1222 | `BP-SAAS-TRIAL-001`, `BP-TENANT-PROVISION-001` |
| T-04 | During the trial the school sees the days left and the exact price for its active students and country; in-app reminders at 7, 3 and 1 days (by email once sending is on) | S-ORDER-1222 | `BP-SAAS-TRIAL-001`, `BP-SAAS-CATALOG-001`, `BP-COMMS-PROVIDER-CHANNEL-001` |
| T-05 | A school may pay early; its paid period then starts when the trial ends | S-ORDER-1222 | `BP-SAAS-ACTIVATE-001`, `BP-SAAS-RENEW-001` |
| T-06 | Trial end without payment: read-only with export, nothing deleted | S-ORDER-1222 | `BP-SAAS-PAST-DUE-001`, `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001` |
| T-07 | A payment the server verified with the provider reopens the school at once; a browser redirect never does | S-ORDER-1222 | `BP-SAAS-REACTIVATE-001`, `BP-PAYMENT-CALLBACK-001` |
| T-08 | One trial per school and per verified owner email; a second trial needs an operator's recorded decision | S-ORDER-1222 | `BP-SAAS-TRIAL-001` |
| T-09 | The SMS allowance in the trial is capped and held as data; the orders state no amount | S-ORDER-1222 | `BP-SAAS-TRIAL-001`, `BP-COMMS-PROVIDER-CHANNEL-001` |
| T-10 | Price basis: per active student, prepaid, all modules, no setup fee, SMS at cost | S-ORDER-1222 | `BP-SAAS-CATALOG-001`, `BP-COMMS-PROVIDER-CHANNEL-001` |
| T-11 | Kenya: KES 100 per term, minimum KES 7,500 per term | S-ORDER-1222 | `BP-SAAS-CATALOG-001` |
| T-12 | Rest of Africa: USD 0.80 per term, minimum USD 60 per term | S-ORDER-1222 | `BP-SAAS-CATALOG-001` |
| T-13 | Everywhere else: USD 2 per month, minimum USD 100 per month | S-ORDER-1222 | `BP-SAAS-CATALOG-001` |
| T-14 | Region follows the school's country through a versioned region map; a published price version is never edited, and a new one applies from a school's next billing period; a tax field exists and no rate is assumed | S-ORDER-1222 | `BP-SAAS-CATALOG-001`, `BP-SAAS-RENEW-001` |
| T-15 | Active students are counted from the enrolment store; added students are charged from the next period | S-ORDER-1222 | `BP-SAAS-RENEW-001` |
| T-16 | A missed renewal gives reminders and 14 days of full access, then read-only with export; data is never deleted for non-payment | S-ORDER-1222 | `BP-SAAS-PAST-DUE-001` |
| T-17 | Payments are idempotent, reconciled and audited | S-ORDER-1222 | `BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-RECONCILE-001`, `BP-PAYMENT-SETTLE-001` |
| T-18 | Provider candidates: M-Pesa for Kenya, Stripe cards elsewhere, behind one interface; with no key the feature refuses | S-ORDER-1222 | `BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-CALLBACK-001` |
| T-19 | A school's fee collection from parents stays separate from what the school pays BrightPath | S-ORDER-1222 | `BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-SETTLE-001` |
| T-20 | A term-billed school whose trial ends inside a term is billed for the rest of that term, pro rata by days | S-CTO-1223 | `BP-SAAS-RENEW-001` |
| T-21 | Preparing an early payment locks the learner count and price only when it is paid | S-CTO-1223 | `BP-SAAS-RENEW-001` |
| T-22 | Each school of a tenant is billed on its own period | S-CTO-1223 | `BP-SAAS-RENEW-001` |
| T-23 | The paid-until date never moves back | S-CTO-1223 | `BP-SAAS-RENEW-001` |
| T-24 | A lapsed trial school that pays the current period regains access at once | S-CTO-1223 | `BP-SAAS-REACTIVATE-001` |

## 4. Requirement rows

"Code on this base" names related code that exists at this revision. It is not
evidence that the term is built, proved or enabled. The price-list,
billing-period and platform-payment builds are on unmerged branches and are not
counted.

| Row | Draft state | Proposed outcome | Owner questions | Code on this base |
| --- | --- | --- | --- | --- |
| `BP-SAAS-CATALOG-001` | PROPOSED | One versioned price list with the region map, trial length and SMS cap | Q-1, Q-8, Q-13 | `backend/src/tenancy-lifecycle/commercial-offer.service.ts` presents offers; it holds no price list |
| `BP-SAAS-TRIAL-001` | PROPOSED | One trial per school and verified owner email, per T-02 to T-09 | Q-1, Q-2, Q-13 | `backend/src/tenancy-lifecycle/tenant-trial.service.ts` starts a trial by operator action; `backend/src/common/guards/subscription.guard.ts` does not read that trial record |
| `BP-SAAS-ACTIVATE-001` | PROPOSED | Activate from the approved terms and a server-verified payment | Q-1, Q-12 | `backend/src/tenancy-lifecycle/subscription-activation.service.ts` |
| `BP-SAAS-RENEW-001` | PROPOSED | One period per school with a frozen count and price, per T-05, T-14, T-15 and T-20 to T-23 | Q-7, Q-8 | `backend/src/subscriptions/lifecycle/saas-renewal.service.ts`; no per-school billing period |
| `BP-SAAS-PAST-DUE-001` | PROPOSED | Reminders, 14 days of full access, then read-only with export | Q-3, Q-4 | `backend/src/subscriptions/lifecycle/saas-past-due.service.ts`; the guard answers 402 to an expired subscription |
| `BP-SAAS-REACTIVATE-001` | PROPOSED | A verified payment reopens the school | Q-7, Q-9 | `backend/src/subscriptions/lifecycle/saas-reactivation.service.ts` |
| `BP-SAAS-SUSPEND-001` | NOT_ADDRESSED | None proposed | — | `backend/src/tenancy-lifecycle/entitlement-suspension.service.ts` |
| `BP-SAAS-CANCEL-001` | NOT_ADDRESSED | None proposed | — | `backend/src/subscriptions/lifecycle/saas-cancellation.service.ts` |
| `BP-TENANT-PROVISION-001` | PROPOSED | A verified sign-up opens one tenant and school | Q-2, Q-5, Q-10, Q-12 | `backend/src/domain-persistence/tenant-provisioning-aggregate.helper.ts`; `backend/src/auth/signup-intents.controller.ts` only resends and reads a sign-up intent |
| `BP-TENANT-RESTRICT-001` | NOT_ADDRESSED | None proposed; a billing read-only standing is not an operator restriction | — | `backend/src/tenancy-lifecycle/tenant-restriction.service.ts` |
| `BP-TENANT-CANCEL-001` | NOT_ADDRESSED | None proposed | — | `backend/src/tenancy-lifecycle/tenant-cancellation.service.ts` |
| `BP-TENANT-ARCHIVE-001` | NOT_ADDRESSED | None proposed | — | none cited |
| `BP-TENANT-DELETE-001` | NOT_ADDRESSED | None proposed; non-payment deletes nothing | — | none cited |
| `BP-TENANT-SLUG-CLAIM-001` | NOT_ADDRESSED | None proposed | — | none cited |
| `BP-TENANT-DOMAIN-VERIFY-001` | NOT_ADDRESSED | None proposed | — | none cited |
| `BP-TENANT-CONFIG-VERSION-001` | NOT_ADDRESSED | None proposed; control prerequisite | — | none cited |
| `BP-PAYMENT-INITIATE-001` | PROPOSED | A school starts a payment to BrightPath against a server-held quote | Q-6, Q-11 | none cited for platform collection |
| `BP-PAYMENT-CALLBACK-001` | PROPOSED | Authenticated provider callback; replay changes nothing | Q-6, Q-11 | none cited for platform collection |
| `BP-PAYMENT-RECONCILE-001` | PROPOSED | Resolve an indeterminate platform payment without a second charge | Q-6 | `backend/src/subscriptions/lifecycle/saas-collection.service.ts` reconciles a tenant subscription's collection intent from recorded evidence; no provider adapter is cited |
| `BP-PAYMENT-SETTLE-001` | PROPOSED | One settlement fact per verified platform payment | Q-6 | none cited for platform collection |
| `BP-PAYMENT-ALLOCATE-001` | NOT_ADDRESSED | None proposed | — | none cited |
| `BP-PAYMENT-REFUND-001` | NOT_ADDRESSED | None proposed | — | none cited |
| `BP-PAYMENT-REVERSAL-001` | NOT_ADDRESSED | None proposed | — | none cited |
| `BP-PAYMENT-DISPUTE-001` | NOT_ADDRESSED | None proposed | — | none cited |
| `BP-PAYMENT-ACCESSIBLE-UX-001` | NOT_ADDRESSED | None proposed; control prerequisite | — | none cited |
| `BP-PRINCIPAL-BIND-001` | PROPOSED | Bind the registrant's verified email identity to one principal | Q-5 | none cited |
| `BP-EXPORT-GENERATE-001` | PROPOSED | A read-only school can still produce its export | Q-4 | `backend/src/export/cohort-export-generation.service.ts` covers cohort exports only |
| `BP-EXPORT-RETRIEVE-001` | PROPOSED | A read-only school can still retrieve its export | Q-4 | `backend/src/export/cohort-export-retrieval.service.ts` covers cohort exports only |
| `BP-COMMS-PROVIDER-CHANNEL-001` | PROPOSED | A provider channel for the capped trial SMS allowance and SMS at cost, and for email reminders once sending is on; sending stays off before launch | Q-8 | none cited |

## 5. Every other register row

A register row that section 4 does not list has the default below, so the
register is partitioned with no row left without a state. This includes every
module the orders speak of: none of them is admitted by this draft, and which
rows "every module" covers is question Q-13.

| Field | Value |
| --- | --- |
| Default state | `NOT_ADDRESSED` |
| Applies to | Every register row that section 4 does not list |
| Effect | Stays disabled |

## 6. Owner questions

Until a question is answered, the more restrictive record stands: nothing is
enabled, nothing is charged and nobody is admitted.

| Question | What must be decided | Rows |
| --- | --- | --- |
| Q-1 | `OWNER-COMMERCIAL-001` (S-OC001) sets a no-charge first school with no public price, free tier or trial. The orders set a 30-day trial and a price list. Does the proposed profile amend that decision for self-signed-up schools, and from when may public pages state a price? | `BP-SAAS-CATALOG-001`, `BP-SAAS-TRIAL-001`, `BP-SAAS-ACTIVATE-001` |
| Q-2 | Feature 36 FR-012 says a trial needs an approved commercial offer and a client plan request alone cannot start it. The orders start a trial when a school signs itself up. Who approves the standing offer, and is a verified sign-up the event that starts the trial? | `BP-SAAS-TRIAL-001`, `BP-TENANT-PROVISION-001` |
| Q-3 | Feature 93 FR-009 requires a versioned owner-approved past-due policy and says elapsed time alone cannot enter past-due. The orders fix 14 days by the server clock. Approve a policy version, or amend FR-009? | `BP-SAAS-PAST-DUE-001` |
| Q-4 | The subscription guard answers 402 to an expired subscription. The orders require read-only with export. Which operations count as reading and exporting, and are the export rows enabled for that standing? | `BP-SAAS-PAST-DUE-001`, `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001` |
| Q-5 | No register row covers public self-service sign-up, email confirmation or the one-trial-per-email rule. Add rows, or widen the provisioning and principal rows? | `BP-TENANT-PROVISION-001`, `BP-PRINCIPAL-BIND-001` |
| Q-6 | Do the `BP-PAYMENT-*` rows cover a school paying BrightPath as well as fee collection from parents, or does platform collection need rows of its own? | `BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-CALLBACK-001`, `BP-PAYMENT-RECONCILE-001`, `BP-PAYMENT-SETTLE-001` |
| Q-7 | The five rules T-20 to T-24 were decided under delegation. Confirm or change each | `BP-SAAS-RENEW-001`, `BP-SAAS-REACTIVATE-001` |
| Q-8 | The orders leave out the trial SMS allowance, whose term calendar defines a billing term, the legal invoice series, any tax rate and which SMS and email providers to use | `BP-SAAS-CATALOG-001`, `BP-SAAS-RENEW-001`, `BP-COMMS-PROVIDER-CHANNEL-001` |
| Q-9 | The orders reopen a school at once on a verified payment. Feature 93 FR-013 requires eligibility to be re-evaluated first. Which blockers still apply to a lapsed school that has paid? | `BP-SAAS-REACTIVATE-001` |
| Q-10 | Which countries may sign up? `CLAUDE.md` rule 7 requires a profile to name its subset, and legal, privacy and hosting preconditions are per country | `BP-TENANT-PROVISION-001` |
| Q-11 | Approve the provider candidates, their accounts and their terms | `BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-CALLBACK-001` |
| Q-12 | A roadmap item words it as "a school opens only on a payment the server verified"; the orders open a school at once on a trial. Confirm that the payment condition applies to reopening and to the paid period, not to first opening | `BP-SAAS-ACTIVATE-001`, `BP-TENANT-PROVISION-001` |
| Q-13 | The orders open a school with "every module" and price "all modules". Which register rows and operations does that include for a trial and for a paid school? | `BP-SAAS-CATALOG-001`, `BP-SAAS-TRIAL-001` |

## 7. Before this can be signed

1. The owner answers Q-1 to Q-13.
2. The orders of 2026-12-22 are recorded in a signed decision record.
3. Every row Q-13 brings in moves from the section 5 default into section 4, and
   each proposed row's global acceptance cells are dispositioned
   (BP-GLOBAL-AC-013).
4. An independent reviewer reviews the subset.
5. Signed operation admission under ADR-007 exists for every enabled row.

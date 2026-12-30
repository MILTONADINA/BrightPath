# Rows BP-GLOBAL-AC-008 (FR-007) and BP-RELEASE-AC-001 (FR-005), 2026-11-29

Note: the job prompt names `.claude/skills/row-proof/SKILL.md`; that file does not exist in this
checkout (`.claude/skills` has no row-proof directory). The form was taken from the
existing credited rows (spec 18 FR-007, spec 23 FR-006) and the NOT_PROVEN convention in
`docs/evidence/rows-e-own-feature-20261127.md`.

## Feature 24 FR-007 (BP-GLOBAL-AC-008)

Screens (feature 24 Screen Requirements, real pages under
`apps/portal/src/pages/settings/locale-policy/`): LevelStructuresPage, SubjectVersionsPage,
LocalePolicyPage, PrivacyRightsConsolePage, SafeguardingDomainsPage.

Before: the portal test covered three of the five screens and the backend title said NOT_PROVEN.

- Portal: `LocalePolicy.FR-007.every-screen.test.tsx` (new, 21 cases; titles start
  `BP-GLOBAL-AC-008 FR-007`): loading, error with request reference, denied and offline (no request
  made) for level structure, subjects and locale settings; empty states; create-form keyboard
  order and names; privacy requests empty, loading, receipt, error, denied, offline, keyboard
  lookup; safeguarding denied plus five separate empty areas and offline. axe on empty/ready.
  `LocalePolicy.FR-007.test.tsx` (existing, 8 cases) stays.
- Backend: `backend/src/locale-policy/feature-24-fr-007-screen-contract.spec.ts`, title no longer
  NOT_PROVEN.
- Safeguarding makes no request by design (page comment, O-24-5), so loading and error are
  unreachable there; it renders denied, empty and offline.

## Feature 22 FR-007 (BP-GLOBAL-AC-008)

Screens (real pages under `apps/portal/src/pages/learner-membership/`): LearnerProgressionPanel,
ProgressionBatchListPage, ProgressionBatchApplyPage, ProgressionReentryPage,
ProgressionBatchDetailPage, TransferSagaListPage, TransferSagaDetailPage,
TransferHandoverPacketPage (TransferInAdmissionPanel renders inside the transfer detail page).

- Portal, existing and re-run: `FR-007.learner-membership-screen-states.test.tsx` and
  `BP-GLOBAL-AC-008.FR-007.proof.test.tsx` (panel, batch detail outcome, saga, handover).
- Portal, new: `BP-GLOBAL-AC-008.FR-007.every-screen.test.tsx` (34 cases): for seven screens,
  loading status, error with request id and retry, denied with no retry, offline banner with no
  request, empty message with axe where the screen has a list or form; transfer filter keyboard
  reach; handover form controls all named and reached by Tab.
- Backend: `backend/src/learner-membership/proof/feature-22-fr-007-screen-contract.spec.ts`,
  title no longer NOT_PROVEN.
- Not separately tested: the transfer-in admission form inside the transfer detail page (no
  state of its own beyond the shared failure view).

## Feature 21 FR-007 (BP-GLOBAL-AC-008)

Screens (real components under `apps/portal/src/components/identity/`, pages under
`apps/portal/src/pages/identity/`): InviteStaffForm, AcceptInvitationView, AccountContactView,
ContextPicker, LearnerRelationshipsPanel.

- Portal, existing and re-run: `identity-FR-007.test.tsx` (axe in every state, whole names,
  one generic refusal, keyboard-only journeys, 48 px targets, MUI-only static check). Its
  titles do not carry the row id.
- Portal, new: `identity-BP-GLOBAL-AC-008.FR-007.states.test.tsx` (23 cases, titles start
  `BP-GLOBAL-AC-008 FR-007`): for invite staff, context picker and learner relationships, each of
  loading, empty, error (with request id), offline, denied (no retry) and conflict asserts its
  own message text; offline on account contact and accept invitation; generic refusal and
  unavailable text; invite-staff controls named and reached by Tab; context picker buttons named.
- Backend: `backend/src/identity/identity-feature-21-fr-007-screen-contract.spec.ts`, title no
  longer NOT_PROVEN.
- Guardian/payer self-view (spec table row "later profiles"): no screen exists for it in the
  identity routes (`apps/portal/src/routes/identity.routes.tsx` comment: self-view out of
  scope, O-21-3, LB-08); the parent learner list is feature-owned elsewhere and is not claimed here.

## Feature 19 FR-007 (BP-GLOBAL-AC-008)

Screens (real pages under `apps/portal/src/pages/finance/collection/`, routed in
`apps/portal/src/routes/finance.routes.tsx`): FeeDraftsPage, FeeItemsPage, ObligationIssuePage,
SettlementAllocationPage, ProviderOperationsPage (with RefundPanel and DisputePanel),
ReversalsPage.

- Portal, existing and re-run: `FeeDraftsPage.fr-007.test.tsx` (all states and keyboard),
  `ProviderPanels.fr-007.test.tsx` (refund and dispute panels), `collection-a11y.fr-007.test.tsx`
  (axe). Titles do not carry the row id.
- Portal, new: `BP-GLOBAL-AC-008.FR-007.every-screen.test.tsx` (30 cases): for fee items, issue
  invoices, apply payment, provider operations and reverse payment, a named busy loading status,
  error with request reference and retry, denied and disabled with no retry, offline banner,
  empty message where the screen has a list; fee-item action keyboard reach and offline
  disabling; reversal form controls and queue decision buttons named and reached by Tab.
- Backend: `backend/src/finance-collection/proof/feature-19-fr-007-screen-contract.spec.ts`,
  title no longer NOT_PROVEN.
- The "Payer view (later profile)" row has its own indicator component
  (`PaymentStatusIndicator.tsx`, tested in `PaymentStatusIndicator.fr-021.test.tsx`); it is not
  a routed screen and its states are not re-proved here.

## Feature 24 FR-005 (BP-RELEASE-AC-001)

The id belongs to this feature: `features/feature-24-locale-policy.md:77` lists FR-005
(BP-RELEASE-AC-001) and its Release Status table (line 746) leaves
BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 "disabled (no reachable success path, BP-RELEASE-AC-001)"; the
other four requirements have applicability cells 005..006 PENDING, and `operationAdmitted` in
`backend/src/locale-policy/locale-policy-operations.catalogue.ts:167` admits only when every
criterion is APPLIES, so none is admitted.

The row names routes, navigation and jobs. Before: the backend test proved routes and jobs
through the real guard and carried NOT_PROVEN because navigation was not asserted
(`docs/evidence/rows-e-own-feature-20261127.md` line 87).

- Backend: `backend/src/locale-policy/feature-24-fr-005-release-gate.spec.ts`, title no longer
  NOT_PROVEN; real `LocalePolicyAdmissionGuard` on all 14 routes, role label, client flags, env
  flag, and no cron job.
- Portal (navigation half, new):
  `apps/portal/src/components/navigation/capability-projection/BP-RELEASE-AC-001.FR-005.feature-24-navigation.test.ts`
  (3 cases): the real role menu builders offer no `/settings/locale-policy` entry with every
  route allowed; the real `filterNavigation` and `routeAdmittedByGrant` show none of the five
  feature paths unless the server admitted the bound operation; the settings root, privacy and
  safeguarding screens have no binding.
- Mutations: admission guard `if (id && operationAdmitted(id))` -> `if (id)`: `Tests: 1 failed, 1
  total`; restored `Tests: 1 passed, 1 total`. Navigation bindings gain
  `'/settings/locale-policy/privacy-rights': 'BP-RIGHTS-INTAKE-001'`: portal `Tests  1 failed | 2
  passed (3)`; restored `Tests  3 passed (3)`.
- Remark, not changed here: the level-structure and subjects screens are bound to
  BP-ACADEMIC-LEVEL-001 / -SUBJECT-001 in `navOperationBindings.ts:116-117`, so they appear as soon
  as the server admits those operations; the backend refuses them today.

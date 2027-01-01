# Cloud builder: the missing code of these roadmap items
BASE branch: feature/q-land-group3-0101. Deliver branch: feature/cloud-b0101-nw-13. Commit and push after each item; no pull request.
Earlier work: the base already holds most of these items' code; check first that a listed part is still missing, and build only that. Billing finish and institution finish are built by others (feature/cloud-b0101-billing-finish, feature/cloud-b0101-institution-finish).
Rules: spec in features/ first. No edits to gates, checkers, allowlists, baselines or CI; no weakened test; no applicability cell set to APPLIES; a new operation cites its own pending id and is on no release list. A part that needs an owner, a live account or a key: build up to it, switched off, and name it. The repository is public: no secret or personal data anywhere.
Report file: docs/evidence/cloud-tasks/report-b0101-nw-13.md, one line per item: done or what is left, with the test result and commit.

## J181 — [needs_architecture] Supply the governed alumni_field_visibility_grants lifecycle
- missing: No graduate screen calls PUT/DELETE alumni/me grants or visibility (alumni-self-consent.controller.ts) for field visibility: apps/portal/src/pages/alumni/self/* and lib/api/alumni-self.ts are absent at both commits (on feature/build-alumni-visibility-screens-20261230@0608feb8f5)
- missing: backend self read alumni-self-visibility.controller.ts/.service.ts is also absent at both commits (same branch)

## J182 — [needs_architecture] Supply the governed alumni_purpose_grants lifecycle
- missing: No graduate screen calls PUT/DELETE alumni/me grants or visibility (alumni-self-consent.controller.ts) for purpose: apps/portal/src/pages/alumni/self/* and lib/api/alumni-self.ts are absent at both commits (on feature/build-alumni-visibility-screens-20261230@0608feb8f5)
- missing: backend self read alumni-self-visibility.controller.ts/.service.ts is also absent at both commits (same branch)

## J192 — [needs_architecture] Supply the governed lms_video_provider_profiles lifecycle
- missing: CataloguePublicationService has no route for this family (platform.module.ts:127; only webhook_event_types calls it): add draft/publish routes and screen for lms_video_provider_profiles
- missing: No approver family or holder for lms_video_provider_profiles (catalogue-named-review.helper.ts:17)

## J193 — [needs_architecture] Supply the governed exchange_connections lifecycle
- missing: CataloguePublicationService has no route for this family (platform.module.ts:127; only webhook_event_types calls it): add draft/review/publish routes and screen for exchange_connections (unjoined work on feature/cloud-b1229-b3-export-exchange-finish)
- missing: No platform reviewer source for exchange_connections: PLATFORM_OPERATOR_FAMILIES lists only webhook_event_types (catalogue-named-review.helper.ts:23)

## J194 — [needs_architecture] Supply the governed exchange_schema_versions lifecycle
- missing: CataloguePublicationService has no route for this family (platform.module.ts:127; only webhook_event_types calls it): add draft/review/publish routes and screen for exchange_schema_versions (unjoined work on feature/cloud-b1229-b3-export-exchange-finish)
- missing: No platform reviewer source for exchange_schema_versions: PLATFORM_OPERATOR_FAMILIES lists only webhook_event_types (catalogue-named-review.helper.ts:23)

## J195 — [needs_architecture] Supply the governed identifier_mappings lifecycle
- missing: CataloguePublicationService has no route for this family (platform.module.ts:127; only webhook_event_types calls it): add draft/publish routes and screen for identifier_mappings (approver family exists; a mapping needs a published J193 connection)

## J199 — [needs_architecture] Supply the governed redirect_allowlist lifecycle
- missing: No HTTP controller for the redirect allowlist lifecycle (redirect-allowlist-lifecycle.module.ts:15 has providers only)
- missing: PLATFORM_OPERATORS bound to REFUSING_PLATFORM_OPERATORS (redirect-allowlist-lifecycle.module.ts:16)
- missing: No portal screen, route or menu entry (unjoined work on feature/cloud-b0101-j199-redirects; no redirect-allowlist path in apps/portal/src/routes/platform.routes.tsx)

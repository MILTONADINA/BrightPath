# b1231 finish: every API call of the platform-admin and audit-search screens has a row and a door

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev` as it is when you start. Deliver ONE new branch `feature/cloud-b1231-screens-platform`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-screens-platform-report.json` (verdict DONE or PARTIAL, head, per screen done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## The demand
Every call a screen below makes has a truthful release-catalogue row (its own pending id, on NO release list, never a borrowed registered id) and a stored-grant door with a real-chain test that admits and refuses, OR the call is removed from the screen. Reads too. Your catalogue rows go in your OWN new fragment file under backend/src/release-catalogue/fragments/.
Work only on screens of UNFINISHED roadmap items (roadmap/ says which are under 100). Shared-layout calls (one import reached by many screens) are not yours: name them in the report.
Platform duties are stored grants to platform operators (dev's binding), never the PLATFORM_ADMIN role label. Sibling lanes own J199 redirect allow-list, J056/J076/J082 status reads and J116/J139 national results: add rows and doors, not those features.

## Gaps of the unfinished items here
- P5-45: Platform admin and coverage routes still need the PLATFORM_ADMIN role label that no product path writes; the commercial-platform build has no pushed branch.
- J023: [12-30 01:43 checked] operator screen with tenant picker, menu entry; also a signed roster on the host
- J056: "[00:54] screen says ""not available"": needs an admitted backend operation plus portal wiring: platform telemetry producer (GET /platform/performance)"
- J076: "[00:54] screen says ""not available"": needs an admitted backend operation plus portal wiring: payment status lookup with initiation identity reconciliation"
- J138: Source routes and publication writer off dev; platform review holder PROVISIONAL. Portal screen not written on any branch checked.
- J139: Writer and routes exist, but no platform operator authority is bound, so it refuses everyone (ACCEPT only for ancestor fd5bb9a436). Portal screen not written on any branch checked.
- J140: [checked on dev e2c85bb443] Publishing screen: apps/portal/src/pages/platform/operation-evidence/operation-evidence-api.ts:45 only reads; nothing calls audit/operation-evidence/publications (operation-evidence-publications.controller.ts:49).
- J199: Routes and rows exist, but the platform operator port refuses until bound.

## The calls (screen, component, binding, call sites), measured on 3afe834ce8; check each on your base
```
/admin/audit-search	AuditSearch	GET /api/v1/audit/search	lib/api/tenant-isolation-audit.ts:105
/admin/audit-search	AuditSearch	POST /api/v1/audit/search/snapshots	lib/api/tenant-isolation-audit.ts:122
/platform-admin	PlatformAdminDashboard	GET /api/v1/platform/dashboard/payment-issues	lib/api/platform/revenue.ts:120
/platform-admin	PlatformAdminDashboard	GET /api/v1/platform/dashboard/tenants	lib/api/platform/revenue.ts:113
/platform-admin	PlatformAdminDashboard	GET /api/v1/platform/quota-breaches	lib/api/platform/dashboard.ts:199
/platform-admin	PlatformAdminDashboard	GET /api/v1/platform/system/health	lib/api/platform/core.ts:169
/platform-admin/audit-logs/control-plane	OperatorControlPlaneAuditSearch	GET /api/v1/audit/search	lib/api/tenant-isolation-audit.ts:105
/platform-admin/audit-logs/control-plane	OperatorControlPlaneAuditSearch	POST /api/v1/audit/search/snapshots	lib/api/tenant-isolation-audit.ts:122
/platform-admin/dashboard	PlatformAdminDashboard	GET /api/v1/platform/dashboard/payment-issues	lib/api/platform/revenue.ts:120
/platform-admin/dashboard	PlatformAdminDashboard	GET /api/v1/platform/dashboard/tenants	lib/api/platform/revenue.ts:113
/platform-admin/dashboard	PlatformAdminDashboard	GET /api/v1/platform/quota-breaches	lib/api/platform/dashboard.ts:199
/platform-admin/dashboard	PlatformAdminDashboard	GET /api/v1/platform/system/health	lib/api/platform/core.ts:169
/platform-admin/platform-grants	PlatformGrantsPage	POST /api/v1/access/role-grants/platform	pages/platform/platform-grants/platform-grants-api.ts:29
/platform-admin/platform-grants	PlatformGrantsPage	POST /api/v1/access/role-grants/platform/:id/revocations	pages/platform/platform-grants/platform-grants-api.ts:29
/platform-admin/subscriptions	Subscriptions	GET /api/v1/platform/subscriptions/summary	lib/api/platform/subscription-summary.ts:22
/platform-admin/tenants	Tenants	DELETE /api/v1/platform/tenants/:id	hooks/useTenants.ts:164
/platform-admin/tenants	Tenants	GET /api/v1/platform/tenants	lib/api/platform/tenant-pages.ts:9
/platform-admin/tenants	Tenants	PATCH /api/v1/platform/tenants/:id	hooks/useTenants.ts:127
/platform-admin/tenants	Tenants	POST /api/v1/auth/permissions/check	lib/authorization/checkPermissions.ts:24
/platform-admin/tenants	Tenants	POST /api/v1/platform/tenants	hooks/useTenants.ts:83
/platform-admin/tenants	Tenants	POST /api/v1/security/events	lib/audit/auditLogger.ts:60
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	GET /api/v1/platform/commercial-offers	pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:229
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	GET /api/v1/platform/tenants/:id	pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage.tsx:55
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	GET /api/v1/platform/tenants/:tenantId/deletion-plans/:planId	pages/tenancy-lifecycle/platform/DeletionPlanViewer.tsx:82
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	GET /api/v1/platform/tenants/:tenantId/lifecycle	pages/tenancy-lifecycle/platform/LifecycleTimelineList.tsx:63
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	GET /api/v1/platform/tenants/analytics-comparison	pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage.tsx:55
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	GET /api/v1/platform/tenants/counts-by-level	pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage.tsx:55
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	GET /api/v1/platform/tenants/provision/:intentId	pages/tenancy-lifecycle/platform/LifecycleTimelineList.tsx:63, pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:247
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	POST /api/v1/platform/tenants/:tenantId/cancellations	pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:83
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	POST /api/v1/platform/tenants/:tenantId/deletion-plans	pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:83
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions	pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:83
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions/:suspensionId/lift	pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:83
/platform-admin/tenants/:id/lifecycle	PlatformTenantLifecycle	POST /api/v1/platform/tenants/:tenantId/trials	pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:83
/platform-admin/tenants/:id/restriction	PlatformTenantRestriction	GET /api/v1/platform/tenants/:id	pages/tenancy-lifecycle/PlatformTenantRestrictionPage.tsx:62
/platform-admin/tenants/:id/restriction	PlatformTenantRestriction	GET /api/v1/platform/tenants/analytics-comparison	pages/tenancy-lifecycle/PlatformTenantRestrictionPage.tsx:62
/platform-admin/tenants/:id/restriction	PlatformTenantRestriction	GET /api/v1/platform/tenants/counts-by-level	pages/tenancy-lifecycle/PlatformTenantRestrictionPage.tsx:62
/platform-admin/tenants/provisioning	TenantProvisioningStatus	DELETE /api/v1/organization/billing/payment-methods/:id	lib/api/tenant/billing.ts:103
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/auth/context	lib/api/tenant/plans.ts:177
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/billing/plans/:planId/tier	lib/api/plans.ts:175
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/classes	hooks/useAcademicData/class-sections.ts:17
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/communications/recipients/:type	lib/api/communication/extended-messaging.ts:39
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/departments	lib/api/staff/departments.ts:90
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/entitlements	lib/api/tenant/plans.ts:67
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/entitlements/plans	lib/api/plans.ts:104, lib/api/plans.ts:130, lib/api/tenant/plans.ts:72
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/entitlements/plans/:planId/features	lib/api/plans.ts:137
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/entitlements/subscription	lib/api/tenant/plans.ts:57, lib/entitlements/planService.ts:72
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/entitlements/tenant/:tenantId	lib/entitlements/entitlementsService.ts:45
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/feature-flags	lib/api/tenant/plans.ts:119, lib/api/tenant/plans.ts:145
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/hod/capabilities	lib/api/hod/department.ts:108
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/notifications	lib/api/notifications.ts:114
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/notifications/unread-count	lib/api/notifications.ts:129
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/billing/invoices	lib/api/tenant/billing.ts:60
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/billing/invoices/:id/download	lib/api/tenant/billing.ts:65
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/billing/payment-methods	lib/api/tenant/billing.ts:88
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/config	lib/api/tenant/plans.ts:94
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/config/detailed	lib/api/tenant/plans.ts:185
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/country-preset	lib/api/tenant/billing.ts:152
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/country-presets	lib/api/tenant/billing.ts:197
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/dunning-settings	lib/api/tenant/dunning.ts:23
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/locales	lib/api/tenant/locale-preferences.ts:44
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/tier	lib/api/tenant/plans.ts:262
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/tier/details	lib/api/tenant/plans.ts:267
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/translations	lib/api/tenant/billing.ts:218
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/usage	lib/api/tenant/billing.ts:30
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/organization/usage/current	lib/api/tenant/billing.ts:37
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/owner/principal-transfer-requests	lib/api/tenant/transfer-requests.ts:35
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/platform/plans	lib/api/tenant/plans.ts:230
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/platform/tenants/:id/analytics	lib/api/platform-tenant-lifecycle.ts:150
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/platform/tenants/:id/principal-user	lib/api/platform-tenant-lifecycle.ts:150
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/platform/tenants/:tenantId/lifecycle	lib/api/platform-tenant-lifecycle.ts:150
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/platform/tenants/:tenantId/subscription	lib/api/platform-tenant-lifecycle.ts:150
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/platform/tenants/provision/:intentId	lib/api/platform-tenant-lifecycle.ts:150
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/platform/transfer-requests	lib/api/tenant/transfer-requests.ts:20
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/users/:id/locale-preference	lib/api/tenant/locale-preferences.ts:51
/platform-admin/tenants/provisioning	TenantProvisioningStatus	GET /api/v1/users/accessibility	lib/api/accessibility-preferences.ts:19
/platform-admin/tenants/provisioning	TenantProvisioningStatus	PATCH /api/v1/organization/feature-flags/:key	lib/api/tenant/plans.ts:128, lib/api/tenant/plans.ts:154
/platform-admin/tenants/provisioning	TenantProvisioningStatus	PATCH /api/v1/organization/translations/:id	lib/api/tenant/billing.ts:235
/platform-admin/tenants/provisioning	TenantProvisioningStatus	PATCH /api/v1/users/:id/locale-preference	lib/api/tenant/locale-preferences.ts:67
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/auth/permissions/check	lib/authorization/checkPermissions.ts:24
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/communications	lib/api/communication/extended-messaging.ts:27
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/communications/:id/send	lib/api/communication/extended-messaging.ts:57
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/communications/recipients	lib/api/communication/extended-messaging.ts:52
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/entitlements/denial	lib/entitlements/entitlementsService.ts:94
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/:tenantId/config	lib/api/tenant/plans.ts:102
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/billing/payment-methods	lib/api/tenant/billing.ts:95
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/billing/payment-methods/:id/set-default	lib/api/tenant/billing.ts:107
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/feature-flags	lib/api/tenant/plans.ts:160
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/plan/cancel	lib/api/tenant/billing.ts:130
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/plan/downgrade	lib/api/tenant/billing.ts:126
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/plan/upgrade	lib/api/plans.ts:189, lib/api/tenant/billing.ts:122
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/transfer-requests/:id/cancel	lib/api/tenant/transfer-requests.ts:49
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/transfer-requests/:id/decide	lib/api/tenant/transfer-requests.ts:57
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/organization/translations	lib/api/tenant/billing.ts:227
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/owner/principal-transfer-requests	lib/api/tenant/transfer-requests.ts:45
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/security/events	lib/audit/auditLogger.ts:60
/platform-admin/tenants/provisioning	TenantProvisioningStatus	POST /api/v1/users/accessibility	lib/api/accessibility-preferences.ts:26
/platform-admin/tenants/provisioning	TenantProvisioningStatus	PUT /api/v1/organization/dunning-settings	lib/api/tenant/dunning.ts:33
```

No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.


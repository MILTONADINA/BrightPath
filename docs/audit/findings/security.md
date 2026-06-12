# Re-Audit Findings: authZ / IDOR / tenant-isolation (post-hardening)

> Branch audit/launch-final. Read-only re-audit AFTER the launch-final hardening
> (docs/audit/FINDINGS_REGISTER.md) and the 2026-06-12 refinement pass
> (docs/audit/SECURITY_HARDENING_2026-06-12.md). Only GENUINELY NEW evidence-backed
> issues are listed; previously-CLOSED items are excluded. verification-gatekeeper
> re-verifies; nothing here is marked resolved.

| id | severity | owasp_or_asvs | file:line | title | confidence |
|----|----------|---------------|-----------|-------|-----------|
| SEC-RA-01 | MEDIUM | A01:2021 CWE-639 BOLA / ASVS 4.2.1 | backend/src/security/security-sessions.service.ts:45-57 | Cross-tenant forced-logout: POST /security/sessions/:userId/terminate-others not tenant-scoped | confirmed |
| SEC-RA-02 | LOW | A01:2021 CWE-639 horizontal IDOR / ASVS 4.2.1 | backend/src/exams-messages/message-opt-ins.service.ts:43-85 | Same-tenant peer IDOR: messages/opt-ins/:userId reads/writes any peer messaging consent | confirmed |

---

## SEC-RA-01  Cross-tenant forced-logout via un-scoped session termination

- severity: MEDIUM
- owasp_or_asvs: OWASP A01:2021 Broken Access Control / CWE-639 BOLA / ASVS 4.2.1
- file:line: backend/src/security/security-sessions.service.ts:45-57 ; reached from
  backend/src/security/security.controller.ts:56-67 (POST sessions/:userId/terminate-others,
  @Roles ADMIN/PRINCIPAL/OWNER) via security.service.ts:24-29
- evidence_command: read security-sessions.service.ts lines 45-57 + security.controller.ts lines 56-67
- evidence_output:
    async executeTerminateAllOtherSessions(userId, currentSessionId) {
      return this.prisma.user_sessions.updateMany({
        where: { user_id: userId, id: { not: currentSessionId }, is_active: true },
        data: { is_active: false, ended_at: new Date() },
      });   // NO tenant check, NO same-tenant assertion
    }
    @Post(sessions/:userId/terminate-others)  // @Roles ADMIN/PRINCIPAL/OWNER
    terminateOthers(@Param userId, @Body dto) => executeTerminateAllOtherSessions(userId, dto.currentSessionId)
- root_cause: SecurityController.terminateOthers passes a path-supplied :userId straight to
  executeTerminateAllOtherSessions, which filters user_sessions by user_id ONLY. user_sessions has no
  tenant_id, and unlike every sibling :userId session route in this module (executeFetchUserSessions
  lines 13-21; getSessionDetails security-settings.service.ts:132-145; deleteSessions/signOutAll
  security-write.service.ts:82-97) it never does profiles.findFirst({ id: userId, tenant_id: callerTenant }).
  SecurityController also does NOT apply SameTenantUserGuard (only SecurityMfaController does,
  security-mfa.controller.ts:37). An ADMIN/PRINCIPAL/OWNER in tenant A can pass a victim UUID in tenant B
  and force-terminate ALL of that victim other active sessions (targeted cross-tenant forced logout / DoS).
  The role is per-tenant, so any privileged user of any tenant can do this to any user platform-wide.
  Same class fixed in SecurityWriteService.assertSameTenant and the six MFA routes
  (SECURITY_HARDENING_2026-06-12 #3/escalation); this terminate-others mutation was missed (scoping is on
  the FETCH path, not on this mutation).
- proposed_fix: Before the updateMany, assert the target shares the caller tenant: (a) apply
  SameTenantUserGuard to SecurityController (already provided by security.module.ts), or (b) thread
  callerTenantId into executeTerminateAllOtherSessions and gate on
  profiles.findFirst({ id: userId, tenant_id: callerTenantId }) returning a row (404 on miss). Regression
  spec: admin in tenant A -> terminate-others on a tenant-B userId => 404 and tenant-B sessions stay active.
  Outside backend/src/auth/** (guarded zone); fix lives in the security module.

## SEC-RA-02  Same-tenant peer IDOR on messaging opt-ins

- severity: LOW
- owasp_or_asvs: OWASP A01:2021 Broken Access Control / CWE-639 horizontal IDOR / ASVS 4.2.1
- file:line: backend/src/exams-messages/message-opt-ins.service.ts:43-85 ; reached from
  backend/src/exams-messages/message-prefs.controller.ts:57-82 (GET/POST messages/opt-ins/:userId,
  controller-level @SkipRoles)
- evidence_command: read message-opt-ins.service.ts lines 43-85 + message-prefs.controller.ts lines 57-82
- evidence_output:
    @Get(opt-ins/:userId) listOptIns(@Param userId, @CurrentUser user) {
      return this.optIns.list(user.sub, userId);   // path userId NOT compared to user.sub
    }
    async list(callerId, targetUserId) {
      const tenantId = await this.resolveTenant(callerId);   // caller tenant
      return this.prisma.message_opt_ins.findMany({ where: { tenant_id: tenantId, user_id: targetUserId } });
    }
- root_cause: The route is @SkipRoles (auth-only); the comment claims self-service, but :userId is a free
  path param never checked against user.sub. The service tenant-scopes (caller tenant) but applies no
  ownership/role check, so any authenticated user can READ or UPSERT the SMS/WhatsApp/push consent of ANY
  other user in the same tenant by supplying that user UUID. Tenant isolation holds (cross-tenant rows are
  unreachable, row key uses the caller tenant), so impact is bounded to within-tenant horizontal access.
  The portal only sends profile.id (self, apps/portal/src/lib/api/messages.ts:162), so first-party UI never
  exercises it, but any direct API caller can. @SkipRoles non-self-id pattern applied to a same-tenant peer.
- proposed_fix: Ignore the path param and key on user.sub (route is documented self-service), or require
  targetUserId == callerId (403/404 otherwise), or gate the non-self case behind an admin role + same-tenant
  assertion. Add a spec asserting a peer UUID returns 403/404 and does not mutate their opt-ins.

## Scope coverage (no new finding; confirmed safe this pass)

- users-admin :id/roles + :id/max-role-level (@SkipRoles): UsersRolesService.scopedWhere scopes non-self ids to caller tenant.
- conversations/* + messages/* (@SkipRoles): verifyParticipant / assertOwnConversationMessage are participant + tenant scoped.
- notifications/*, notifications/sent, notification preferences: recipient_id user.sub + tenant scoped.
- organization/:tenantId/config (GET/POST, @SkipRoles): service rejects tenantId != resolvedCallerTenant.
- entitlements/tenant/:tenantId (@SkipRoles): explicit req.user.tenant_id != tenantId -> 403.
- organization/schools/:schoolId/parents (@SkipRoles): school resolved within caller tenant first.
- security/sessions/:userId GET, security-onprem sessions/:userId/details, security-write sessions/:userId/*: assert same-tenant via profiles.findFirst.
- feature-flags/:key/override body tenant_id: RolesGuard getSuppliedTenantId spoof-check rejects body tenant_id != JWT tenant (fail-closed).
- it-support, leave/*, consents, gdpr/me/*, search, offline (lms), settings/integrations: JWT-derived tenant/self.

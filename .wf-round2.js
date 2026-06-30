export const meta = {
  name: 'fix-crawl-round2-endpoints',
  description: 'Build ~22 missing endpoints + fix ~5 param-400s + align revenue shapes from the broad-role production-readiness crawl, with tests',
  phases: [{ title: 'Build', detail: 'one agent per module cluster' }],
}
const BACKEND = '/Users/milto/Projects/BrightPath/backend'
const PORTAL = '/Users/milto/Projects/BrightPath/apps/portal'
const SCHEMA = { type: 'object', properties: {
  cluster: { type: 'string' }, built: { type: 'array', items: { type: 'string' } },
  filesChanged: { type: 'array', items: { type: 'string' } }, testsGreen: { type: 'boolean' }, notes: { type: 'string' },
}, required: ['cluster', 'built', 'testsGreen'] }

const COMMON = [
  'BrightPath NestJS backend at ' + BACKEND + ' (global prefix /api/v1), Prisma + remote Supabase, runs on http://localhost:3000. Portal at ' + PORTAL + '.',
  'For each endpoint: GREP the portal (' + PORTAL + '/src/lib/api and src/hooks) for the path to get the EXACT request params + TypeScript return type, and match it.',
  'Resolve tenant_id from the JWT (req.user.sub -> profiles.tenant_id), NEVER from body/params.',
  'Check ' + BACKEND + '/prisma/schema.prisma for real tables/columns — query real data where it exists, return well-formed empty/default of the expected shape otherwise. Do NOT invent tables or migrations, and do NOT reference columns that are not in the DB (verify against schema.prisma).',
  'Guard with the module existing guards/roles (look at a sibling controller).',
  'CONSTRAINTS (branch must pass ALL CI, no skips): coverage gate 99% stmts/funcs/lines + 80% branch GLOBAL — write thorough .spec.ts (controller + service) for everything you add, mocking PrismaService, covering success + empty/no-tenant branches. god-files: services <=200 lines, controllers <=150 (raw wc -l) — split into sibling files if needed.',
  'Lint: run npx eslint <files> --fix then ensure npm run lint:ci is clean for your files. tsc: npx tsc --noEmit -p tsconfig.build.json with no new errors.',
  'VERIFY before returning: cd ' + BACKEND + ' && npx jest <your module path> and confirm green.',
].join('\n')

const CLUSTERS = {
  principal: COMMON + '\n\nBuild a NEW principal feature (src/principal/) — the principal dashboard calls these, all 404 now: GET /principal/recipient-counts, GET /principal/approvals/counts, GET /principal/approvals/assessments/count, GET /principal/approvals/expenses/count, GET /principal/approvals/leave-requests/count, GET /principal/system-alerts, GET /principal/orphaned-hods. Match the portal expected shapes. Data: pending assessments (assessments status pending/submitted), expense/expense_claims pending, leave_requests pending, hod_assignments orphaned (reuse staff-hod logic), recipient counts from profiles/students/staff by role, system alerts (no table -> []). Register the module in src/app.module.ts.',
  teacher: COMMON + '\n\nBuild teacher-surface endpoints (404 now): GET /teacher/:teacherId/assignment-stats, GET /teacher/subjects, GET /grades/teacher/:teacherId/assessment-stats, GET /grades/teacher/:teacherId/class-performance. Add to existing src/teacher and src/grades modules (sibling controllers if god-file limits would break). Data: assignments/timetable_entries for a teacher, subjects taught, assessments+grades aggregates per teacher/class. teacherId may be a staff id or profile id — check how the portal supplies it and resolve (staff.profile_id <-> profiles.id). Return empty when no data.',
  messaging: COMMON + '\n\nBuild messaging/notification endpoints (404 now): GET /conversations/parent-teacher, GET /conversations/parent-teacher/unread-count, GET /communication/templates, GET /notifications/sent. Add to existing communication/messages/notifications modules. Data: conversations/messages tables (check schema for conversations, messages, message_threads), communication_templates table if present (else []), notifications where sender = caller for /sent. Match portal shapes exactly.',
  organization: COMMON + '\n\nBuild organization endpoints (404 now): GET /organization/config/detailed (detailed tenant config — extend the existing /organization/:id/config), GET /organization/translations with a language query string (i18n overrides; the portal currently passes a tenant id in the language param — accept a language query and return a key/value translation map, {} when none), GET /organization/schools/:schoolId/parents (parents/guardians for a school). Add to src/organization. Data: tenants.settings json for config, a translations/i18n table if present (else {}), guardians joined to students for a school.',
  'security-staff': COMMON + '\n\nBuild (404 now): GET /security/session-settings (tenant session/security policy — may overlap existing /security/settings; return the session-policy subset the portal expects), GET /security/sessions/:sessionId/details (one user_sessions row; note user_sessions has started_at NOT created_at), GET /staff/by-user/:userId (staff record for an auth user id — staff.profile_id == userId). Add to src/security and src/staff. Return 404/empty appropriately for missing rows.',
  owner: COMMON + '\n\nFIX: GET /owner/context returns 404 for the demo admin though OwnerController @Get(context) exists. Investigate src/owner/owner.controller.ts + service — it likely throws NotFound when the owner has no organization/owner-org row. The portal fetchOwnerContext expects a context object (or graceful null). Make it return a well-formed context (org/tenant/role summary) derived from profiles.organization_id/tenant_id instead of 404. Keep @Roles(OWNER). Add/adjust tests. Also check /organization/schools-with-counts for the same issue.',
  params: COMMON + '\n\nFIX these 400/param mismatches (endpoints exist but reject the portal params): GET /api/v1/attendance/records?class_id=..&date=.. (read the AttendanceRecords query DTO vs portal call; reconcile param names/format e.g. classSectionId/startDate), GET /api/v1/calendar/events (reconcile params), GET /api/v1/timetables/entries (reconcile), GET /api/v1/admin/tables/tenants (verify the AdminTablesService allowlist + params accept tenants). For each: fix whichever side is wrong (prefer making the portal call match the DTO, or relax the DTO if the portal contract is canonical) and add/adjust a test. Portal files under ' + PORTAL + '/src/lib/api.',
  'revenue-shape': COMMON + '\n\nFIX data-shape mismatch on /platform-admin/revenue. The backend src/platform/platform-revenue*.service.ts returns fields that do NOT match the page (src/pages/platform/PlatformRevenueDashboard.tsx, RevenueChartsSection.tsx): top-tenants page reads tenant.{id,name,country,level,monthlyRevenue} but backend returns {tenant_name,revenue,plan,...}; by-plan page reads plan.{name,count,revenue}; by-country page reads c.{country,count,revenue}. Fix the BACKEND services to emit the field names the page expects (read the page components for exact interfaces). Update the platform-revenue specs to assert corrected shapes. The page already guards toLocaleString with ?? 0 (do not undo); data must now actually populate.',
}

phase('Build')
const results = await parallel(Object.entries(CLUSTERS).map(([k, prompt]) => () =>
  agent(prompt + '\n\nReturn cluster=' + k + ', built (METHOD /path — source), filesChanged, testsGreen, notes.', { label: 'r2:' + k, phase: 'Build', schema: SCHEMA, agentType: 'general-purpose' })
))
const flat = results.filter(Boolean)
const built = flat.flatMap((r) => r.built || [])
log('Round 2: ' + built.length + ' endpoints built/fixed; ' + flat.filter((r) => r.testsGreen).length + '/' + Object.keys(CLUSTERS).length + ' clusters green')
return { count: built.length, clusters: flat }

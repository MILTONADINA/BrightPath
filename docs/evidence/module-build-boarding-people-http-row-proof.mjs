// Local transport/persistence evidence only. No dotenv, external listener or hosted provider.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { open, ids, source, approvers } from './module-build-boarding-people-row-support.mjs';
const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { Test } = require('@nestjs/testing');
const { ValidationPipe, Logger } = require('@nestjs/common');
const request = require('supertest');
const { SupabaseGuard } = source('auth/supabase.guard.ts');
const { RolesGuard } = source('auth/roles.guard.ts');
const { ResponseInterceptor } = source('common/interceptors/response.interceptor.ts');
const { ReleaseOperationGuard } = source('common/guards/release-operation.guard.ts');
const { ReleaseDisableStateService } = source('release-control/release-disable-state.service.ts');
const { ReleaseCatalogueAdmissionService } = source('release-catalogue/release-catalogue-admission.service.ts');
const { ReleaseCatalogueGateService } = source('release-catalogue/release-catalogue-gate.service.ts');
const { RELEASE_CATALOGUE_ENTRIES_TOKEN } = source('release-catalogue/release-catalogue.tokens.ts');
const { RELEASE_CATALOGUE_ENTRIES } = source('release-catalogue/release-catalogue.entries.ts');
const { PrismaService } = source('prisma/prisma.service.ts');
const { AssignmentHistoryService } = source('boarding/assignment-history.service.ts');
const { BoardingWelfareAssignmentsService } = source('boarding/boarding-welfare-assignments.service.ts');
const { BoardingPlacementAssignmentsService } = source('boarding/boarding-placement-assignments.service.ts');
const { HrStaffAssignmentsService } = source('staff/hr-staff-assignments.service.ts');
const { BoardingWelfareAssignmentsController } = source('boarding/boarding-welfare-assignments.controller.ts');
const { BoardingPlacementAssignmentsController } = source('boarding/boarding-placement-assignments.controller.ts');
const { HrStaffAssignmentsController } = source('staff/hr-staff-assignments.controller.ts');
const f = await open();
let app;
const savedEnvironment = process.env.NODE_ENV;
const ref = (n) => `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
try {
  process.env.NODE_ENV = 'test';
  Logger.overrideLogger(false);
  assert.deepEqual((await f.db.query('SHOW timezone')).rows, [{ TimeZone: 'UTC' }]);
  await f.db.query(`INSERT INTO public.hr_employments
    (id, tenant_id, organization_id, staff_id, status, effective_from, current_version, intent_id, created_by)
    VALUES ($1, $2, $3, $4, 'active', '2026-01-01', 1, $5, $6)`,
    [ref(1), ids.tenant, ids.school, ids.staff, ref(10), ids.actor]);
  await f.db.query(`INSERT INTO public.departments (id, tenant_id, organization_id, school_id, name, is_active)
    VALUES ($1, $2, $3, $3, 'Proof department', true)`, [ref(2), ids.tenant, ids.school]);
  await f.db.query(`INSERT INTO public.staff_departments (tenant_id, staff_id, department_id, joined_at)
    VALUES ($1, $2, $3, '2026-01-01')`, [ids.tenant, ids.staff, ref(2)]);
  let named = false;
  let actor = ids.actor;
  let tenant = ids.tenant;
  const port = { isNamedApprover: (...args) => named ? approvers.isNamedApprover(...args) : Promise.resolve(false) };
  const module = await Test.createTestingModule({
    controllers: [BoardingWelfareAssignmentsController, BoardingPlacementAssignmentsController, HrStaffAssignmentsController],
    providers: [
      { provide: PrismaService, useValue: f.prisma },
      ...[BoardingWelfareAssignmentsService, BoardingPlacementAssignmentsService, HrStaffAssignmentsService, AssignmentHistoryService].map(service => ({
        provide: service, useValue: new service(f.prisma, port),
      })),
      ReleaseCatalogueGateService, ReleaseOperationGuard,
      { provide: RELEASE_CATALOGUE_ENTRIES_TOKEN, useValue: RELEASE_CATALOGUE_ENTRIES },
      { provide: ReleaseCatalogueAdmissionService, useValue: { admittedOperationIds: () => Promise.resolve(new Set()) } },
      { provide: ReleaseDisableStateService, useValue: { isDisabled: () => Promise.resolve(false), isDisabledFresh: () => Promise.resolve(false) } },
    ],
  }).overrideGuard(SupabaseGuard).useValue({ canActivate(context) {
    const req = context.switchToHttp().getRequest();
    req.user = { sub: actor, tenant_id: tenant };
    req.organizationScope = { tenantWide: false, organizationIds: [ids.school] };
    return true;
  } }).overrideGuard(RolesGuard).useValue({ canActivate: () => true }).compile();
  app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalGuards(module.get(ReleaseOperationGuard));
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  app.useGlobalInterceptors(new ResponseInterceptor());
  await app.init();
  const cases = [
    { id: 'J122', path: 'boarding', name: 'welfare', table: 'boarding_welfare_assignments', family: 'boarding.welfare.assignments', capability: 'WELFARE_READ' },
    { id: 'J123', path: 'boarding', name: 'placement', table: 'boarding_placement_assignments', family: 'boarding.placement.assignments', capability: 'BOARDING_PLACE' },
    { id: 'J164', path: 'staff', name: 'hr', table: 'hr_staff_assignments', family: 'employment.assignments' },
  ];
  for (const item of cases) {
    const path = `/api/v1/${item.path}/schools/${ids.school}/${item.name}-assignments`;
    const body = {
      action: 'ISSUE', intent_id: ref(100), reason: 'School recorded duty',
      evidence_ref: 'paper-1', evidence_provenance: 'School recorded nomination', effective_from: '2026-01-01',
      ...(item.name === 'hr' ? { employment_id: ref(1), kind: 'department', target_id: ref(2) }
        : { dormitory_id: ids.dorm, staff_user_id: ids.subject, capability: item.capability }),
    };
    named = false;
    const missing = await request(app.getHttpServer()).post(`${path}/decisions`).send(body).expect(403);
    assert.equal(missing.body.error.code, 'ASSIGNMENT_NAMED_APPROVER_REQUIRED');
    const listed = item.family.replace(/\.assignments$/, '_assignments').replace('employment_assignments', 'employment.assignments');
    assert.deepEqual(missing.body.error.details, { family: listed, next_action: 'INVITE_AND_NAME_APPROVER' });
    named = true;
    actor = ids.subject;
    const self = await request(app.getHttpServer()).post(`${path}/decisions`).send(body).expect(403);
    assert.equal(self.body.error.code, 'ASSIGNMENT_SELF_APPROVAL_REFUSED');
    actor = ids.actor;
    const issued = await request(app.getHttpServer()).post(`${path}/decisions`).send(body).expect(201);
    assert.deepEqual(Object.keys(issued.body.data), ['id']);
    const firstId = issued.body.data.id;
    const retained = (await f.db.query(`SELECT decision_request FROM public.${item.table} WHERE id=$1`, [firstId])).rows[0];
    assert.equal(retained.decision_request.effective_from, '2026-01-01T00:00:00.000Z');
    assert.equal(retained.decision_request.actor_id, ids.actor);
    assert.equal(retained.decision_request.evidence_ref, body.evidence_ref);
    const replay = await request(app.getHttpServer()).post(`${path}/decisions`).send(body).expect(201);
    assert.equal(replay.body.data.id, firstId);
    const corrected = await request(app.getHttpServer()).post(`${path}/decisions`).send({
      ...body, action: 'CORRECT', intent_id: ref(101), prior_id: firstId, effective_from: '2026-06-01',
    }).expect(201);
    await request(app.getHttpServer()).post(`${path}/decisions`).send({
      ...body, action: 'REVOKE', intent_id: ref(102), prior_id: corrected.body.data.id, effective_from: '2026-07-01',
    }).expect(201);
    const list = await request(app.getHttpServer()).get(`${path}?limit=1`).expect(200);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.meta.hasMore, true);
    const final = await request(app.getHttpServer()).get(`${path}?limit=1&after=${list.body.meta.nextCursor}`).expect(200);
    assert.equal(final.body.data.length, 1);
    assert.equal(final.body.meta.hasMore, false);
    assert.equal(new Set([list.body.data[0].id, final.body.data[0].id]).size, 2);
    const history = [...list.body.data, ...final.body.data];
    const original = history.find(row => row.id === firstId);
    assert.equal(original.ending_at, '2026-06-01T00:00:00.000Z');
    assert.equal(history.find(row => row.id === corrected.body.data.id).ending_at, '2026-07-01T00:00:00.000Z');
    assert.ok(!JSON.stringify(history).includes('paper-1'));
    assert.equal(original.effective_from, '2026-01-01T00:00:00.000Z');
    if (item.name === 'hr') assert.equal(original.target_id, ref(2));
    else assert.equal(original.staff_user_id, ids.subject);
    await request(app.getHttpServer()).get(`${path}?limit=101`).expect(400);
    await request(app.getHttpServer()).post(`${path}/decisions`).send({ ...body, tenant_id: ref(9) }).expect(400);
    tenant = ref(9);
    const foreign = await request(app.getHttpServer()).get(path).expect(404);
    assert.equal(foreign.body.data, null);
    await request(app.getHttpServer()).post(`${path}/decisions`).send(body).expect(404);
    tenant = ids.tenant;
    await request(app.getHttpServer()).get(path.replace(ids.school, ref(9))).expect(404);
    process.env.NODE_ENV = 'production';
    for (const method of ['get', 'post']) {
      const refused = await request(app.getHttpServer())[method](method === 'post' ? `${path}/decisions` : path)
        .send(method === 'post' ? body : undefined).expect(404);
      assert.equal(refused.body.error.code, 'RELEASE.OPERATION.DISABLED');
    }
    process.env.NODE_ENV = 'test';
    assert.deepEqual((await f.db.query(`SELECT decision_request FROM public.${item.table} WHERE id=$1`, [firstId])).rows[0], retained);
    console.log(`${item.id} HTTP_REAL_PRISMA_PGLITE issue=retained replay=stable correction=appended revoke=appended list=keyset tenant-school=isolated prompt=actionable release=refused`);
  }
  const job = await request(app.getHttpServer()).post(`/api/v1/staff/schools/${ids.school}/hr-assignments/decisions`)
    .send({ action: 'ISSUE', intent_id: ref(103), reason: 'Recorded duty', evidence_ref: 'paper-1', evidence_provenance: 'School recorded',
      effective_from: '2026-01-01', employment_id: ref(1), kind: 'job', target_id: ref(2) }).expect(404);
  assert.equal(job.body.error.code, 'HR_ASSIGNMENT_TARGET_NOT_AVAILABLE');
  const counts = await f.db.query(`SELECT
    (SELECT count(*)::int FROM public.boarding_welfare_assignments) AS welfare,
    (SELECT count(*)::int FROM public.boarding_placement_assignments) AS placement,
    (SELECT count(*)::int FROM public.hr_staff_assignments) AS hr,
    (SELECT count(*)::int FROM public.audit_logs WHERE action LIKE 'boarding.%.assignment.%' OR action LIKE 'employment.assignment.%') AS audits,
    (SELECT count(*)::int FROM public.user_roles) AS grants`);
  assert.deepEqual(counts.rows, [{ welfare: 2, placement: 2, hr: 2, audits: 9, grants: 0 }]);
  console.log('R3 HTTP_PERSISTENCE welfare=2 placement=2 hr=2 audits=9 grants=0 job=refused');
  console.log('R3 HARNESS timezone=UTC date_roundtrip=exact');
} finally {
  if (savedEnvironment === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = savedEnvironment;
  if (app) await app.close();
  await f.close();
}

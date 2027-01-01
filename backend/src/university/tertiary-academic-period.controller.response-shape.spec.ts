import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryAcademicPeriodController } from './tertiary-academic-period.controller';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const PERIOD = '2026-main';

const version = (intent: string, base: number, withBreak: boolean) => ({
  intent_id: intent,
  organization_id: SCHOOL,
  period_key: PERIOD,
  base_version: base,
  model: 'semester' as const,
  timezone: 'Africa/Lagos',
  start_date: '2026-09-01',
  end_date: '2026-12-10',
  registration_start: '2026-08-10',
  registration_end: '2026-08-28',
  add_drop_end: '2026-09-20',
  ...(withBreak
    ? { mid_break_start: '2026-10-12', mid_break_end: '2026-10-16' }
    : {}),
  exam_start: '2026-12-14',
  exam_end: '2026-12-18',
  result_publication_date: '2026-12-22',
  effective_from: base === 0 ? '2026-09-01' : '2026-10-01',
});

const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(TertiaryAcademicPeriodController, handler, body);

/** INV-CONTRACT-023: the period write and reads publish their result and `toPeriodVersion`. */
describe('INV-CONTRACT-023 tertiary academic period responses match their published DTOs', () => {
  it('createVersion (applied, replayed), listVersions and effectiveOn, with and without a break', async () => {
    const draft = (base: number) => {
      const body = version(`p-${base + 1}`, base, base === 0);
      return {
        ...body,
        id: body.intent_id,
        created_at: new Date(2026, 0, base + 1),
        published: false,
        tenant_id: TENANT,
        author_id: 'author',
        payload: JSON.stringify(body),
      };
    };
    const drafts = [draft(0)];
    const grant = {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: 'user-1',
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      effective_from: new Date(0),
      effective_to: null,
      purposes: [],
      mfa_condition: 'NONE',
    };
    const controller = await tertiaryShapeController(
      TertiaryAcademicPeriodController,
      [UniversityAcademicPeriodService, UniversityAcademicPeriodReadService],
      {
        organizations: [
          {
            id: SCHOOL,
            tenant_id: TENANT,
            type: 'school',
            is_active: true,
            schools: { tenant_id: TENANT, is_active: true },
          },
        ],
        profiles: [
          {
            id: 'user-1',
            tenant_id: TENANT,
            status: 'active',
            archived_at: null,
          },
        ],
        access_grants: [
          { ...grant, id: 'staff', role: 'teacher' },
          {
            ...grant,
            id: 'grant',
            role: null,
            delegable: false,
            operations: ['tertiary.academic_period.publish'],
          },
        ],
        academic_years: [
          {
            tenant_id: TENANT,
            id: 'year',
            start_date: new Date('2026-01-01'),
            end_date: new Date('2026-12-31'),
          },
        ],
        tertiary_period_drafts: drafts,
      },
    );
    const req = {
      ...universityTestRequest(TENANT, 'user-1', 'registrar', null),
      organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
    };
    // The second factor is read from this session inside the write.
    Object.assign(req.user!, { sessionId: 'session-1' });
    const proof = {
      kind: 'request',
      subjectId: 'user-1',
      tenantId: TENANT,
      leafSchoolId: SCHOOL,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: 'aal2' as const,
      revoked: false,
      capabilities: new Set<string>(),
      takenAt: new Date().toISOString(),
      mfa: { sessionProven: true },
    };
    attachSnapshot(req, proof);
    const v1 = await controller.createVersion(version('p-1', 0, true), req);
    drafts.push(draft(1));
    const replay = await controller.createVersion(version('p-1', 0, true), req);
    const v2 = await controller.createVersion(version('p-2', 1, false), req);
    expect([v1.status, replay.status, v2.version]).toEqual([
      'applied',
      'replayed',
      2,
    ]);
    for (const body of [v1, replay, v2]) {
      expect(shape('createVersion', body)).toEqual([]);
    }
    const query = { organization_id: SCHOOL, on: '2026-11-01' };
    const page = await controller.listVersions(PERIOD, query, req);
    const list = page.items;
    expect(shape('listVersions', page)).toEqual([]);
    expect(list).toHaveLength(2);
    expect(Array.isArray(page.items)).toBe(true);
    for (const item of list) {
      expect(shape('listVersions', { ...page, items: [item] })).toEqual([]);
    }
    const effective = await controller.effectiveOn(PERIOD, query, req);
    expect(effective.midBreakStart).toBeUndefined();
    expect(shape('effectiveOn', effective)).toEqual([]);
    expect(shape('effectiveOn', list[0])).toEqual([]);
  });
});

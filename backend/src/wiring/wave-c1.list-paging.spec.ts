/**
 * INV-VERIFY-202: each of the five wave c1 list reads states LIVE_KEYSET, pages
 * by id and returns at most 100. Every case runs the real controller and
 * service over a client that records the query it is given.
 */
import { ValidationPipe } from '@nestjs/common';
import { AlumniWirePrerequisitesController } from '../alumni-outcomes/alumni-wire-prerequisites.controller';
import { AlumniWirePrerequisitesService } from '../alumni-outcomes/alumni-wire-prerequisites.service';
import { AlumniWirePrerequisiteListQueryDto } from '../alumni-outcomes/dto/alumni-outcomes-wire-prerequisite.dto';
import { AlumniCostApprovalController } from '../alumni/governed-policies/cost-approval.controller';
import { AlumniDirectoryDisclosurePolicyController } from '../alumni/governed-policies/directory-disclosure-policy.controller';
import { PolicyListQueryDto } from '../alumni/governed-policies/governed-policy.dto';
import { REFUSED_ALUMNI_POLICY_PORTS } from '../alumni/governed-policies/governed-policy.ports';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { TvetGovernedProducersService } from '../tvet/competency/tvet-governed-producers.service';
import { TvetGovernedQueryDto } from '../tvet/dto/tvet-governed-records.dto';
import { TvetAssessorQualificationController } from '../tvet/tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from '../tvet/tvet-placement-record.controller';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1001);
const SCHOOL = id(1002);
const PERSON = id(1003);
const AFTER = id(0);
/** One more than a full page, so the cap and the next cursor both show. */
const ROWS = Array.from({ length: 101 }, (_, i) => ({ id: id(i + 1) }));

const organizations = {
  findFirst: jest.fn(() => Promise.resolve({ id: SCHOOL })),
};
const request = {
  user: { sub: PERSON, tenant_id: TENANT, roles: ['admin'] },
  organizationScope: {
    tenantId: TENANT,
    actorId: PERSON,
    tenantWide: true,
    organizationIds: [],
    schoolIds: [],
  },
};
/** A role row with no school: the TVET resolver reads it as tenant wide. */
const tvetRequest = {
  ...request,
  authorizedRoleRows: [{ role: 'admin', organization_id: null }],
} as AuthenticatedRequest;

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const refusesPageOf101 = (metatype: new () => object) =>
  expect(
    pipe.transform(
      { organization_id: SCHOOL, limit: '101' },
      { type: 'query', metatype },
    ),
  ).rejects.toMatchObject({ status: 400 });

describe.each([
  ['assessor qualification requests', TvetAssessorQualificationController],
  ['placement record requests', TvetPlacementRecordController],
])('INV-VERIFY-202 %s list', (_name, Controller) => {
  it('states LIVE_KEYSET and pages by id, at most 100', async () => {
    const queryRaw = jest.fn((query: { sql: string; values: unknown[] }) => {
      void query;
      return Promise.resolve(ROWS.map((row) => ({ ...row })));
    });
    const tx = { $queryRaw: queryRaw };
    const controller = new Controller(
      new TvetGovernedProducersService(
        prismaClientDouble({
          organizations,
          $transaction: jest.fn((work: (held: typeof tx) => unknown) =>
            Promise.resolve(work(tx)),
          ),
        }),
      ),
    );
    const page = await controller.list(
      { organization_id: SCHOOL, own: 'true', limit: 100, after_id: AFTER },
      tvetRequest,
    );
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(page.data).toHaveLength(100);
    expect(page.next_cursor).toBe(id(100));
    const [query] = queryRaw.mock.calls[0];
    expect(query.sql).toMatch(/s\.id>\?::uuid\)\s+ORDER BY s\.id ASC LIMIT \?/);
    expect(query.values).toContain(AFTER);
    expect(query.values.at(-1)).toBe(101);
  });

  it('refuses a page larger than 100', () =>
    refusesPageOf101(TvetGovernedQueryDto));
});

describe.each([
  ['directory disclosure policies', AlumniDirectoryDisclosurePolicyController],
  ['cost owner approvals', AlumniCostApprovalController],
])('INV-VERIFY-202 %s list', (_name, Controller) => {
  it('states LIVE_KEYSET and pages by id, at most 100', async () => {
    const findMany = jest.fn((query: object) => {
      void query;
      return Promise.resolve(
        ROWS.map((row) => ({ ...row, created_at: new Date(), payload: {} })),
      );
    });
    const controller = new Controller(
      prismaClientDouble({ alumni_governed_policy_receipts: { findMany } }),
      prismaClientDouble({ audit_logs: {} }),
      {
        ...REFUSED_ALUMNI_POLICY_PORTS,
        admitted: () => Promise.resolve(true),
        canPreparePolicy: () => Promise.resolve(true),
        actingOrganizationId: () => Promise.resolve(SCHOOL),
      },
    );
    const page = await controller.list(request, { limit: 100, after: AFTER });
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(page.data).toHaveLength(100);
    expect(page.nextCursor).toBe(id(100));
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { gt: AFTER } }),
        orderBy: { id: 'asc' },
        take: 101,
      }),
    );
  });

  it('refuses a page larger than 100', () =>
    refusesPageOf101(PolicyListQueryDto));
});

describe('INV-VERIFY-202 wire prerequisites list', () => {
  it('states LIVE_KEYSET and pages by id, at most 100', async () => {
    const findMany = jest.fn((query: { orderBy?: unknown }) =>
      Promise.resolve(
        query.orderBy && 'id' in (query.orderBy as object)
          ? ROWS.map((row) => ({
              ...row,
              subject_key: 'GB:GBP',
              payload: null,
              expires_at: new Date('2099-01-01'),
              supersedes_submission_id: null,
              policy_version_ref: 'policy',
              reason: 'reason',
              submitted_by: PERSON,
            }))
          : [],
      ),
    );
    const controller = new AlumniWirePrerequisitesController(
      new AlumniWirePrerequisitesService(
        prismaClientDouble({
          organizations,
          alumni_evidence_submissions: { findMany },
          alumni_evidence_publications: {
            findMany: jest.fn(() => Promise.resolve([])),
          },
        }),
        undefined,
        { isAdmitted: () => Promise.resolve(true) },
      ),
    );
    const page = await controller.list(
      { organization_id: SCHOOL, limit: 100, after: AFTER },
      request,
    );
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(page.data).toHaveLength(100);
    expect(page.next_cursor).toBe(id(100));
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { gt: AFTER } }),
        orderBy: { id: 'asc' },
        take: 101,
      }),
    );
  });

  it('refuses a page larger than 100', () =>
    refusesPageOf101(AlumniWirePrerequisiteListQueryDto));
});

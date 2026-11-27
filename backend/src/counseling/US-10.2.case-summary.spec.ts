import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { HttpException, RequestMethod } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseSummaryController } from './counseling-case-summary.controller';
import { CounselingCaseSummaryService } from './counseling-case-summary.service';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  COUNSELING_OPERATION_KEY,
  CounselingProfileGuard,
  ENABLED_COUNSELING_OPERATIONS,
} from './counseling-profile.guard';
import { CounselingModule } from './counseling.module';

/**
 * US-10.2 (BP-COUNSEL-CASE-NOTE-AC-001): "authorized professionals see only
 * assigned minimum case data". GET /counseling/cases/{caseId}.
 */
const TENANT = '10000000-0000-4000-8000-0000000000a1';
const SCHOOL = '20000000-0000-4000-8000-0000000000d1';
const CASE_ID = '6b0d0c2e-0000-4000-8000-0000000000e2';
const REFERRAL_ID = '6b0d0c2e-0000-4000-8000-0000000000e1';
const COUNSELLOR = '30000000-0000-4000-8000-0000000000a3';
const CASE_READ = 'counseling.case.read';

const counsellor: CounselingActor = { tenantId: TENANT, actorId: COUNSELLOR };

interface Options {
  caseExists?: boolean;
  capabilities?: string[];
  assigned?: boolean;
  /** The row is gone by the time the scoped read runs. */
  vanishes?: boolean;
}

function harness(options: Options = {}) {
  const granted = new Set(options.capabilities ?? [CASE_READ]);
  const stored = {
    id: CASE_ID,
    organization_id: SCHOOL,
    referral_id: REFERRAL_ID,
    lifecycle_state: 'open',
    // Columns a careless projection would leak; the select must never ask for them.
    intent_id: 'intent',
    request_digest: 'digest',
  };
  const pick = (select: Record<string, boolean>) =>
    Object.fromEntries(
      Object.keys(select).map((key) => [
        key,
        (stored as Record<string, unknown>)[key],
      ]),
    );
  let reads = 0;
  const casesFindFirst = jest.fn(
    (args: { where: unknown; select: Record<string, boolean> }) => {
      reads += 1;
      if (options.caseExists === false) return Promise.resolve(null);
      if (options.vanishes && reads > 1) return Promise.resolve(null);
      return Promise.resolve(pick(args.select));
    },
  );
  const assignmentFindFirst = jest.fn(() =>
    Promise.resolve(options.assigned === false ? null : { id: 'assignment' }),
  );
  const prisma = {
    counseling_cases: { findFirst: casesFindFirst },
    counseling_case_assignments: { findFirst: assignmentFindFirst },
  };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn(() => Promise.resolve()),
  };
  const capability = {
    has: jest.fn(
      (_tenant: string, _school: string, _actor: string, id: string) =>
        Promise.resolve(granted.has(id)),
    ),
  };
  const service = new CounselingCaseSummaryService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as CounselingCapabilityService,
  );
  return { service, audit, capability, casesFindFirst, assignmentFindFirst };
}

async function refusal(run: Promise<unknown>): Promise<unknown> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    const http = error as HttpException;
    expect(http.getStatus()).toBe(404);
    return http.getResponse();
  }
  throw new Error('expected a refusal');
}

describe('US-10.2 case summary read', () => {
  it('returns id, referral id and state only to an assigned professional holding counseling.case.read', async () => {
    const { service, capability } = harness();
    const summary = await service.readSummary(counsellor, CASE_ID);
    expect(summary).toEqual({
      id: CASE_ID,
      referral_id: REFERRAL_ID,
      state: 'open',
    });
    expect(capability.has).toHaveBeenCalledWith(
      TENANT,
      SCHOOL,
      COUNSELLOR,
      CASE_READ,
    );
  });

  it('selects no note, plan, risk, learner or digest column', async () => {
    const { service, casesFindFirst } = harness();
    await service.readSummary(counsellor, CASE_ID);
    const scoped = casesFindFirst.mock.calls[1][0];
    expect(Object.keys(scoped.select).sort()).toEqual([
      'id',
      'lifecycle_state',
      'referral_id',
    ]);
  });

  it('keeps the tenant, school and case predicates on the read (Prisma bypasses RLS)', async () => {
    const { service, casesFindFirst, assignmentFindFirst } = harness();
    await service.readSummary(counsellor, CASE_ID);
    expect(casesFindFirst.mock.calls[1][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      id: CASE_ID,
    });
    expect(assignmentFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          case_id: CASE_ID,
          professional_principal_id: COUNSELLOR,
          effective_to: null,
        },
      }),
    );
  });

  it('refuses an unassigned professional, a caller without the capability, an absent case and a vanished row with one identical 404', async () => {
    const bodies = await Promise.all(
      [
        harness({ assigned: false }),
        harness({ capabilities: [] }),
        harness({ capabilities: ['counseling.note.read'] }),
        harness({ caseExists: false }),
        harness({ vanishes: true }),
      ].map(({ service }) => refusal(service.readSummary(counsellor, CASE_ID))),
    );
    expect(Array.from(bodies).length).toBeGreaterThan(0);
    for (const body of bodies) {
      expect(body).toEqual({
        statusCode: 404,
        error: 'Not Found',
        code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
        message: 'Counseling case not found.',
      });
      expect(JSON.stringify(body)).not.toContain(CASE_ID);
    }
  });

  it('never reads an assignment for a caller without the capability', async () => {
    const { service, assignmentFindFirst } = harness({ capabilities: [] });
    await refusal(service.readSummary(counsellor, CASE_ID));
    expect(assignmentFindFirst).not.toHaveBeenCalled();
  });

  it('audits the read with scope and operation only', async () => {
    const { service, audit } = harness();
    await service.readSummary(counsellor, CASE_ID);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledWith({
      tenantId: TENANT,
      userId: COUNSELLOR,
      action: 'READ',
      resourceType: 'CounselingCase',
      changes: {
        scope: 'case.summary',
        operation: 'counseling.case.read',
        category: 'case',
        purpose: 'counseling.case.read',
      },
    });
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('audits a refusal with scope and operation only, and releases nothing when the read audit fails', async () => {
    const denied = harness({ assigned: false });
    await refusal(denied.service.readSummary(counsellor, CASE_ID));
    expect(denied.audit.log).toHaveBeenCalledWith({
      tenantId: TENANT,
      userId: COUNSELLOR,
      action: 'READ',
      resourceType: 'CounselingCase',
      changes: {
        scope: 'case_denied',
        operation: 'counseling.case.read',
        category: 'case',
        purpose: 'counseling.case.read',
      },
    });
    expect(denied.audit.logAwait).not.toHaveBeenCalled();

    const failing = harness();
    failing.audit.logAwait.mockRejectedValueOnce(new Error('audit down'));
    await expect(
      failing.service.readSummary(counsellor, CASE_ID),
    ).rejects.toThrow('audit down');
  });
});

describe('US-10.2 case summary route', () => {
  const proto = CounselingCaseSummaryController.prototype;
  const handler = proto.readSummary;

  it('is GET /counseling/cases/:caseId', () => {
    expect(Reflect.getMetadata('path', CounselingCaseSummaryController)).toBe(
      'counseling/cases/:caseId',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata('path', handler)).toBe('/');
  });

  it('is authenticated and profile-gated, declares no role list and takes no intent', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, CounselingCaseSummaryController),
    ).toEqual([SupabaseGuard, CounselingProfileGuard, RolesGuard]);
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
    const own = (Reflect.getMetadata(GUARDS_METADATA, handler) ??
      []) as unknown[];
    expect(own).not.toContain(CounselingIdempotencyGuard);
  });

  it('declares an operation the release profile does not admit (FR-009)', () => {
    const operation = Reflect.getMetadata(
      COUNSELING_OPERATION_KEY,
      CounselingCaseSummaryController,
    ) as string;
    expect(operation).toBe('counseling.case-summary');
    expect(ENABLED_COUNSELING_OPERATIONS.has(operation)).toBe(false);
  });

  it('is registered in the counseling module', () => {
    expect(Reflect.getMetadata('controllers', CounselingModule)).toContain(
      CounselingCaseSummaryController,
    );
    expect(Reflect.getMetadata('providers', CounselingModule)).toContain(
      CounselingCaseSummaryService,
    );
  });
});

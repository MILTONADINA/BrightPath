import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { RequestEvidenceDto } from './dto/request-evidence.dto';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';
import { outboxDelegate } from './testing/admissions-outbox-test-double';

// BP-ADMISSION-SCHOOL-SCOPE (FR-018, ADR-006). Drives the real evidence-request
// controller and service. The school is never taken from the body as authority:
// the caller's own user_roles rows decide which schools they may act in, and a
// foreign school, a foreign tenant, a non-admissions role and an unknown id all
// answer the same RESOURCE.NOT_FOUND body.

const TENANT = '10000000-0000-0000-0000-00000000f018';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000f019';
const SCHOOL_A = '20000000-0000-0000-0000-00000000f018';
const SCHOOL_B = '20000000-0000-0000-0000-00000000f019';
const APPLICATION_A = '30000000-0000-0000-0000-00000000f018';
const APPLICATION_B = '30000000-0000-0000-0000-00000000f019';
const POLICY_A = '40000000-0000-0000-0000-00000000f018';
const POLICY_B = '40000000-0000-0000-0000-00000000f019';
const ACTOR = '50000000-0000-0000-0000-00000000f018';
const UNKNOWN_APPLICATION = '30000000-0000-0000-0000-00000000ffff';

type Row = Record<string, unknown>;

interface Authority {
  role: string;
  organization_id: string | null;
  tenant_id?: string;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function createDouble(authority: Authority[]) {
  const tables: Record<string, Row[]> = {
    admission_applications: [
      {
        id: APPLICATION_A,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        state: 'SUBMITTED',
        version: 1,
      },
      {
        id: APPLICATION_B,
        tenant_id: TENANT,
        organization_id: SCHOOL_B,
        state: 'SUBMITTED',
        version: 1,
      },
    ],
    admission_policy_versions: [
      {
        id: POLICY_A,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 1,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE'],
        deadline_policy_ref: 'DEADLINE-POLICY-A',
      },
      {
        id: POLICY_B,
        tenant_id: TENANT,
        organization_id: SCHOOL_B,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 1,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE'],
        deadline_policy_ref: 'DEADLINE-POLICY-B',
      },
    ],
    admission_evidence_requests: [],
  };
  const delegate = (name: string) => ({
    findFirst: async (args: { where?: Row }) =>
      tables[name].find((row) => matches(row, args.where)) ?? null,
    create: async (args: { data: Row }) => {
      const row: Row = { id: `req-${tables[name].length + 1}`, ...args.data };
      tables[name].push(row);
      return row;
    },
  });
  const prisma = {
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(
      TENANT,
      authority.map((row) => ({
        role: row.role,
        organization_id: row.organization_id,
      })),
    ),
    admission_applications: delegate('admission_applications'),
    admission_policy_versions: delegate('admission_policy_versions'),
    admission_evidence_requests: delegate('admission_evidence_requests'),
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
      fn(prisma),
  };
  return { prisma, tables };
}

function dto(organizationId: string, intent: string): RequestEvidenceDto {
  return Object.assign(new RequestEvidenceDto(), {
    intent_id: intent,
    organization_id: organizationId,
    purpose: 'BIRTH_CERTIFICATE',
  });
}

function requestAs(tenantId: string): Request {
  return { user: { sub: ACTOR, tenant_id: tenantId } } as Request;
}

async function buildController(authority: Authority[]) {
  const double = createDouble(authority);
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsEvidenceController],
    providers: [
      AdmissionsEvidenceRequestService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      {
        provide: AuditService,
        useValue: { logAwait: jest.fn().mockResolvedValue(undefined) },
      },
    ],
  }).compile();
  return { controller: moduleRef.get(AdmissionsEvidenceController), double };
}

async function denial(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a denial');
}

describe('BP-ADMISSION-SCHOOL-SCOPE (FR-018)', () => {
  it('serves a registrar scoped to school A for school A', async () => {
    const { controller, double } = await buildController([
      { role: UserRole.REGISTRAR, organization_id: SCHOOL_A },
    ]);

    const result = await controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION_A,
      dto(SCHOOL_A, 'intent-fr018-own-school'),
    );

    expect(result).toMatchObject({ application_id: APPLICATION_A });
    expect(double.tables.admission_evidence_requests).toHaveLength(1);
  });

  it('answers a foreign school with the same body as an unknown id', async () => {
    const { controller, double } = await buildController([
      { role: UserRole.REGISTRAR, organization_id: SCHOOL_A },
    ]);

    const foreign = await denial(
      controller.requestEvidence(
        requestAs(TENANT),
        APPLICATION_B,
        dto(SCHOOL_B, 'intent-fr018-foreign-school'),
      ),
    );
    const unknown = await denial(
      controller.requestEvidence(
        requestAs(TENANT),
        UNKNOWN_APPLICATION,
        dto(SCHOOL_A, 'intent-fr018-unknown-id'),
      ),
    );

    expect(foreign.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(foreign.message).toBe(unknown.message);
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
  });

  it('never lets the body organization_id widen authority', async () => {
    const { controller, double } = await buildController([
      { role: UserRole.REGISTRAR, organization_id: SCHOOL_A },
    ]);

    const attempt = await denial(
      controller.requestEvidence(
        requestAs(TENANT),
        APPLICATION_B,
        dto(SCHOOL_A, 'intent-fr018-body-claims-own-school'),
      ),
    );

    expect(attempt.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
  });

  it('gives a foreign tenant the same not-found body', async () => {
    const { controller, double } = await buildController([
      {
        role: UserRole.REGISTRAR,
        organization_id: SCHOOL_A,
        tenant_id: OTHER_TENANT,
      },
    ]);

    const attempt = await denial(
      controller.requestEvidence(
        requestAs(OTHER_TENANT),
        APPLICATION_A,
        dto(SCHOOL_A, 'intent-fr018-foreign-tenant'),
      ),
    );

    expect(attempt.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
  });

  it('refuses a school-scoped role that does not authorize admissions', async () => {
    const { controller, double } = await buildController([
      { role: UserRole.TEACHER, organization_id: SCHOOL_A },
    ]);

    const attempt = await denial(
      controller.requestEvidence(
        requestAs(TENANT),
        APPLICATION_A,
        dto(SCHOOL_A, 'intent-fr018-teacher-role'),
      ),
    );

    expect(attempt.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
  });

  it('serves a tenant-wide admissions registrar for any school in the tenant', async () => {
    const { controller } = await buildController([
      { role: UserRole.REGISTRAR, organization_id: null },
    ]);

    const result = await controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION_B,
      dto(SCHOOL_B, 'intent-fr018-tenant-wide'),
    );

    expect(result).toMatchObject({ application_id: APPLICATION_B });
  });
});

import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import {
  ADMISSIONS_CAPABILITIES,
  AdmissionsCapability,
} from '../common/capabilities/admissions.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { RequestEvidenceDto } from './dto/request-evidence.dto';

// BP-ADMISSION-SCHOOL-SCOPE (FR-018) + OWNER-GRANT-001. Admissions operations are
// gated by one capability each, never by a role label. With no grant source bound
// (the production default) every capability refuses with the same not-found body;
// a grant of one capability authorizes only that operation.

const TENANT = '10000000-0000-0000-0000-00000000c018';
const SCHOOL = '20000000-0000-0000-0000-00000000c018';
const APPLICATION = '30000000-0000-0000-0000-00000000c018';
const POLICY = '40000000-0000-0000-0000-00000000c018';
const ACTOR = '50000000-0000-0000-0000-00000000c018';

type Row = Record<string, unknown>;

function createPrisma() {
  const evidence: Row[] = [];
  const reads: Row = {
    admission_applications: {
      id: APPLICATION,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      state: 'SUBMITTED',
      version: 1,
    },
    admission_policy_versions: {
      id: POLICY,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_kind: 'EVIDENCE_CRITERIA',
      version: 1,
      allowed_evidence_purposes: ['BIRTH_CERTIFICATE'],
      deadline_policy_ref: 'DEADLINE-POLICY-C',
    },
  };
  const prisma = {
    admission_outbox: outboxDelegate(),
    // An ADMIN role row exists, which must not authorize anything by itself.
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.ADMIN, organization_id: null },
    ]),
    admission_applications: {
      findFirst: async () => reads.admission_applications,
    },
    admission_policy_versions: {
      findFirst: async () => reads.admission_policy_versions,
    },
    admission_evidence_requests: {
      findFirst: async () => null,
      create: async (args: { data: Row }) => {
        const row = { id: `req-${evidence.length + 1}`, ...args.data };
        evidence.push(row);
        return row;
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
      fn(prisma),
  };
  return { prisma, evidence };
}

function dto(intent: string): RequestEvidenceDto {
  return Object.assign(new RequestEvidenceDto(), {
    intent_id: intent,
    organization_id: SCHOOL,
    purpose: 'BIRTH_CERTIFICATE',
  });
}

const REQUEST = { user: { sub: ACTOR, tenant_id: TENANT } } as Request;

async function denial(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a denial');
}

async function buildWithGrants(only: readonly AdmissionsCapability[]) {
  const { prisma, evidence } = createPrisma();
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsEvidenceController],
    providers: [
      AdmissionsEvidenceRequestService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: prisma },
      { provide: AuditService, useValue: { logAwait: jest.fn() } },
      ...admissionsScopeProviders(prisma, only),
    ],
  }).compile();
  return { controller: moduleRef.get(AdmissionsEvidenceController), evidence };
}

describe('BP-ADMISSION-SCHOOL-SCOPE capability grants (FR-018, OWNER-GRANT-001)', () => {
  it('denies every admissions capability while no grant source is bound', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AdmissionsCapabilityGrantsModule],
    }).compile();
    const scope = moduleRef.get(AdmissionsSchoolScope);

    expect(Array.from(ADMISSIONS_CAPABILITIES).length).toBeGreaterThan(0);
    for (const capability of ADMISSIONS_CAPABILITIES) {
      const error = await denial(
        scope.assert(TENANT, ACTOR, SCHOOL, capability, 'Not found.'),
      );
      expect(error.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    }
  });

  it('refuses the real evidence route by default even for an ADMIN role row', async () => {
    const { prisma, evidence } = createPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [AdmissionsCapabilityGrantsModule],
      controllers: [AdmissionsEvidenceController],
      providers: [
        AdmissionsEvidenceRequestService,
        AdmissionsReleaseGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { logAwait: jest.fn() } },
      ],
    }).compile();

    const error = await denial(
      moduleRef
        .get(AdmissionsEvidenceController)
        .requestEvidence(REQUEST, APPLICATION, dto('intent-cap-default-deny')),
    );

    expect(error.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(evidence).toHaveLength(0);
  });

  it('does not let a review grant request evidence (separate capabilities)', async () => {
    const { controller, evidence } = await buildWithGrants([
      'admissions.review',
    ]);

    const error = await denial(
      controller.requestEvidence(
        REQUEST,
        APPLICATION,
        dto('intent-cap-review-only'),
      ),
    );

    expect(error.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(evidence).toHaveLength(0);
  });

  it('serves the evidence route for exactly the evidence-request grant', async () => {
    const { controller, evidence } = await buildWithGrants([
      'admissions.evidence_request',
    ]);

    const result = await controller.requestEvidence(
      REQUEST,
      APPLICATION,
      dto('intent-cap-evidence-granted'),
    );

    expect(result).toMatchObject({ application_id: APPLICATION });
    expect(evidence).toHaveLength(1);
  });
});

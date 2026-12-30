import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { CreatePurposeGrantDto } from './dto/university-research-drafts.dto';
import {
  dataGrantRow,
  fakeResearchPrisma,
  issueCapability,
  projectRow,
  type FakeResearchPrisma,
} from './research-grant-fake-prisma.spec-helper';

/**
 * Feature 77 FR-024 (follow-up V2-5): every research data grant expires.
 * Least privilege: "examiners and external reviewers receive purpose-scoped,
 * expiring access only". valid_to is mandatory on issue, at the DTO and again
 * in the service, and a stored row without one satisfies no purpose check.
 * No maximum lifetime is set (open question for the academic board, LB-07).
 */
const TENANT = 'tenant-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const ISSUER = 'user-issuer';
const HOLDER = 'user-holder';
const ISSUER_CTX = universityTestContext(TENANT, ISSUER, 'registrar', ORG);
const HOLDER_CTX = universityTestContext(TENANT, HOLDER, 'lecturer', ORG);
const BODY = {
  intent_id: '00000000-0000-4000-8000-000000000001',
  holder_user_id: '22222222-2222-4222-8222-222222222222',
  purpose: 'participant_data',
};

describe('FR-024 V2-5 every research data grant expires', () => {
  let db: FakeResearchPrisma;
  let service: UniversityResearchGrantsService;

  beforeEach(async () => {
    db = fakeResearchPrisma();
    db.research_projects.rows.push(projectRow(PROJECT, TENANT, ORG));
    db.research_capability_grants.rows.push(
      issueCapability(TENANT, ORG, ISSUER),
    );
    db.user_roles.rows.push({
      id: 'r-1',
      user_id: HOLDER,
      tenant_id: TENANT,
      organization_id: ORG,
      role: 'lecturer',
    });
    const module = await Test.createTestingModule({
      providers: [
        UniversityResearchGrantsService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: db },
      ],
    }).compile();
    service = module.get(UniversityResearchGrantsService);
  });

  it('FR-024 the request body without valid_to fails validation (400)', async () => {
    const errors = await validate(plainToInstance(CreatePurposeGrantDto, BODY));
    expect(errors.map((e) => e.property)).toEqual(['valid_to']);
  });

  it('FR-024 the request body with a future valid_to passes validation', async () => {
    const errors = await validate(
      plainToInstance(CreatePurposeGrantDto, {
        ...BODY,
        valid_to: '2099-01-01T00:00:00.000Z',
      }),
    );
    expect(errors).toEqual([]);
  });

  it('FR-024 the service refuses a grant without valid_to and writes nothing', async () => {
    const error = await service
      .createGrant(ISSUER_CTX, PROJECT, {
        intent_id: BODY.intent_id,
        holder_user_id: HOLDER,
        purpose: 'participant_data',
      } as never)
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_INTERVAL_INVALID,
    );
    expect(db.research_data_grants.rows).toHaveLength(0);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('FR-024 the stored grant always carries the issuer-set valid_to', async () => {
    const validTo = new Date(Date.now() + 3_600_000).toISOString();
    const grant = await service.createGrant(ISSUER_CTX, PROJECT, {
      intent_id: BODY.intent_id,
      holder_user_id: HOLDER,
      purpose: 'participant_data',
      valid_to: validTo,
    });
    expect((grant.valid_to as Date).toISOString()).toBe(validTo);
    expect(
      db.audit_logs.rows.find((r) => r.action === 'research.grant.created'),
    ).toMatchObject({
      changes: { purpose: 'participant_data', expires: true },
    });
  });

  it('FR-024 a stored row without valid_to satisfies no purpose check', async () => {
    db.research_data_grants.rows.push(
      dataGrantRow({
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        holder_user_id: HOLDER,
        valid_to: null,
      }),
    );
    const error = await service.participantDataAccess(HOLDER_CTX, PROJECT).then(
      () => null,
      (e: unknown) => e,
    );
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
    );
  });
});

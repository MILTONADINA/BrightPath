// Row BP-ATTENDANCE-POLICY-001 (FR-011; ADR-006 role scope; PR #550 finding 1).
// The school a policy draft, publish or read acts in is the school the ROUTE-AUTHORIZING
// role rows cover, never the profile school alone. A profile school outside the
// authorized schools is refused, and a caller whose role covers several schools with
// no profile school is refused rather than guessed.
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { AttendancePolicyService } from './attendance-policy.service';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  AttendancePolicyConfigurationDto,
  CreatePolicyDraftDto,
} from './dto/attendance-policy.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const SCHOOL_B = '23232323-2323-4232-8232-232323232323';
const SCHOOL_C = '24242424-2424-4242-8242-242424242424';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const VERSION = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';

const config = plainToInstance(AttendancePolicyConfigurationDto, {
  sessions: [{ id: 'morning' }],
  statuses: ['PRESENT', 'ABSENT'],
});
const draft = Object.assign(new CreatePolicyDraftDto(), {
  intent_id: INTENT,
  configuration: config,
});

const scopeOf = (...organizationIds: string[]): ActorOrganizationScope => ({
  tenantWide: false,
  organizationIds,
});

const profileAt = (organizationId: string | null) => ({
  tenant_id: TENANT,
  organization_id: organizationId,
  school_id: null,
});

describe('BP-ATTENDANCE-POLICY-001 role-bound school scope', () => {
  let service: AttendancePolicyService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    organizations: { findMany: jest.fn() },
    attendance_policy_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    $executeRaw: jest.fn(),
    // Feature 94: publish and its TransitionRecord share one transaction.
    transition_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'transition-record-1' }),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendancePolicyService,
        { provide: PrismaService, useValue: prisma },
        WorkflowTransitionService,
      ],
    }).compile();
    prisma.$transaction.mockImplementation(
      (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma),
    );
    service = module.get(AttendancePolicyService);
    prisma.attendance_policy_versions.findFirst.mockResolvedValue(null);
    prisma.attendance_policy_versions.findMany.mockResolvedValue([]);
    prisma.attendance_policy_versions.create.mockResolvedValue({
      id: VERSION,
      version_no: 1,
      status: 'draft',
      configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] },
      published_by: null,
      published_at: null,
      created_at: new Date('2026-11-10T06:00:00Z'),
      draft_intent_id: INTENT,
      publish_intent_id: null,
    });
  });

  it('refuses a draft for the profile school when the route role covers only another school', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profileAt(SCHOOL_A));

    await expect(
      service.createDraft(ACTOR, TENANT, scopeOf(SCHOOL_B), draft),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_policy_versions.create).not.toHaveBeenCalled();
  });

  it('refuses to publish school A policy with a role that covers only school B', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profileAt(SCHOOL_A));

    await expect(
      service.publish(ACTOR, TENANT, scopeOf(SCHOOL_B), VERSION, {
        intent_id: INTENT,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.attendance_policy_versions.findFirst).not.toHaveBeenCalled();
  });

  it('refuses the current policy and the version list for a role without the profile school', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profileAt(SCHOOL_A));

    await expect(
      service.current(ACTOR, TENANT, scopeOf(SCHOOL_B)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.list(ACTOR, TENANT, scopeOf(SCHOOL_B), {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_policy_versions.findFirst).not.toHaveBeenCalled();
    expect(prisma.attendance_policy_versions.findMany).not.toHaveBeenCalled();
  });

  it('refuses when the role covers several schools and the profile names none', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profileAt(null));

    await expect(
      service.createDraft(ACTOR, TENANT, scopeOf(SCHOOL_B, SCHOOL_C), draft),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_policy_versions.create).not.toHaveBeenCalled();
  });

  it('drafts in the profile school when the role row also covers it', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profileAt(SCHOOL_A));

    await service.createDraft(
      ACTOR,
      TENANT,
      scopeOf(SCHOOL_A, SCHOOL_B),
      draft,
    );

    expect(
      prisma.attendance_policy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL_A });
  });

  it('drafts in the single role school when the profile names no school', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profileAt(null));

    await service.createDraft(ACTOR, TENANT, scopeOf(SCHOOL_B), draft);

    expect(
      prisma.attendance_policy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL_B });
  });
});

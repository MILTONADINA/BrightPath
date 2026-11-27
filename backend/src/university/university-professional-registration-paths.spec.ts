// Spec: features/feature-62-institution-model.md FR-019 (BP-PROFESSIONAL-REGISTRATION-PREPARE-001).
// Exercises the service as it would behave once the profile row is admitted;
// production keeps it disabled (O-62-5), so the flag is overridden for this file only.
jest.mock(
  '../common/capabilities/institution-model-tertiary.capabilities',
  () => ({
    ...jest.requireActual(
      '../common/capabilities/institution-model-tertiary.capabilities',
    ),
    PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED: true,
  }),
);

import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityProfessionalRegistrationService } from './university-professional-registration.service';
import { PREPARATION_ONLY_LABEL } from './dto/university-professional-registration.dto';
import {
  LEARNER,
  SCHOOL_A,
  TENANT,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const ctx = tertiaryContext([SCHOOL_A]);
const checklist = {
  checklistVersionRef: 'chk-v1',
  items: [
    {
      itemKey: 'degree',
      label: 'Degree',
      evidenceKind: 'qualification' as const,
      requiresVerified: true,
    },
  ],
};
const authority = () => ({
  checklist: jest.fn().mockResolvedValue(checklist),
  preparerKind: jest
    .fn()
    .mockResolvedValue({ kind: 'learner', delegationRef: null }),
  verify: jest.fn().mockResolvedValue({
    state: 'verified',
    sourceRef: 's',
    verifiedAt: new Date(),
    expiresAt: null,
  }),
});
const caseDto = {
  organization_id: SCHOOL_A,
  intent_id: intent(20),
  learner_student_id: LEARNER,
  regulator_ref: 'reg',
  jurisdiction_code: 'GH',
  route_ref: 'route',
};
const evidenceDto = {
  intent_id: intent(21),
  checklist_item_id: 'i1',
  evidence_source: 'institution_record',
  evidence_ref: 'rec-1',
};
const openCase = (over: Record<string, unknown> = {}) => ({
  id: intent(11),
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  stable_id: intent(12),
  version_no: 1,
  supersedes_id: null,
  learner_student_id: LEARNER,
  prepared_by: 'x',
  preparer_kind: 'learner',
  delegation_ref: null,
  regulator_ref: 'reg',
  jurisdiction_code: 'GH',
  route_ref: 'route',
  checklist_version_ref: 'chk-v1',
  state: 'open',
  stale_reason: null,
  stale_at: null,
  intent_id: intent(1),
  intent_digest: 'd',
  created_at: new Date('2026-11-01T00:00:00Z'),
  ...over,
});
const P2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 't',
  });

function setup(auth = authority()) {
  const prisma = tertiaryPrisma();
  prisma.students.findFirst.mockResolvedValue({ id: LEARNER });
  prisma.registration_preparation_cases.create.mockImplementation(({ data }) =>
    Promise.resolve({
      id: intent(30),
      state: 'open',
      stale_reason: null,
      stale_at: null,
      created_at: new Date(),
      ...data,
    }),
  );
  prisma.registration_evidence_bindings.create.mockImplementation(({ data }) =>
    Promise.resolve({ id: 'b9', created_at: new Date(), ...data }),
  );
  const service = new UniversityProfessionalRegistrationService(
    prisma as unknown as PrismaService,
    allowAllGrants(),
    auth,
  );
  return { prisma, service, auth };
}

describe('FR-019 registration case creation paths', () => {
  it('refuses a learner outside the tenant and leaf', async () => {
    const { prisma, service } = setup();
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.createCase(ctx, caseDto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(prisma.registration_preparation_cases.create).not.toHaveBeenCalled();
  });

  it('refuses a reused intent with different content', async () => {
    const { prisma, service } = setup();
    prisma.registration_preparation_cases.findFirst.mockResolvedValueOnce(
      openCase({ intent_digest: 'other' }),
    );
    await expectCode(
      service.createCase(ctx, caseDto),
      'TERTIARY.INTENT.CONFLICT',
    );
    expect(prisma.registration_preparation_cases.create).not.toHaveBeenCalled();
  });

  it('supersedes the current case of the same learner and marks it stale', async () => {
    const { prisma, service } = setup();
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce(openCase()) // base
      .mockResolvedValueOnce(null); // successor
    const view = await service.createCase(ctx, {
      ...caseDto,
      supersedes_case_id: intent(11),
    });
    expect(view).toMatchObject({
      version_no: 2,
      label: PREPARATION_ONLY_LABEL,
    });
    expect(prisma.registration_preparation_cases.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        stable_id: intent(12),
        supersedes_id: intent(11),
        version_no: 2,
      }),
    });
    expect(
      prisma.registration_preparation_cases.updateMany,
    ).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: intent(11), state: 'open' }),
      data: expect.objectContaining({
        state: 'stale',
        stale_reason: 'superseded',
      }),
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'registration.case.superseded' }),
    });
  });

  it('refuses superseding a case of another learner, or a base that does not exist', async () => {
    const { prisma, service } = setup();
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(openCase({ learner_student_id: 'other-learner' }))
      .mockResolvedValueOnce(null);
    await expectCode(
      service.createCase(ctx, { ...caseDto, supersedes_case_id: intent(11) }),
      'TERTIARY.VERSION.CONFLICT',
    );
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(
      service.createCase(ctx, { ...caseDto, supersedes_case_id: intent(11) }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.registration_preparation_cases.create).not.toHaveBeenCalled();
  });

  it('maps a concurrent write to a version conflict and rethrows other failures', async () => {
    const { prisma, service } = setup();
    prisma.$transaction.mockRejectedValueOnce(P2002());
    await expectCode(
      service.createCase(ctx, caseDto),
      'TERTIARY.VERSION.CONFLICT',
    );
    const boom = new Error('down');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(service.createCase(ctx, caseDto)).rejects.toBe(boom);
  });
});

describe('FR-019 evidence binding and readiness paths', () => {
  const inScope = (prisma: ReturnType<typeof tertiaryPrisma>) =>
    prisma.registration_preparation_cases.findFirst.mockResolvedValueOnce({
      organization_id: SCHOOL_A,
    });

  it('an unknown or out-of-scope case is not found before any write', async () => {
    const { prisma, service } = setup();
    prisma.registration_preparation_cases.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.bindEvidence(ctx, intent(11), evidenceDto),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.registration_evidence_bindings.create).not.toHaveBeenCalled();
  });

  it('replays a committed binding and refuses a reused intent with other content', async () => {
    const { prisma, service } = setup();
    inScope(prisma);
    prisma.registration_evidence_bindings.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(openCase())
      .mockResolvedValueOnce(null);
    prisma.registration_checklist_items.findFirst.mockResolvedValue({
      id: 'i1',
    });
    const first = await service.bindEvidence(ctx, intent(11), evidenceDto);
    expect(first).toMatchObject({ verification_state: 'verified' });
    const stored =
      prisma.registration_evidence_bindings.create.mock.calls[0][0].data;

    inScope(prisma);
    prisma.registration_evidence_bindings.findFirst.mockResolvedValueOnce({
      id: 'b9',
      created_at: new Date(),
      ...stored,
    });
    await expect(
      service.bindEvidence(ctx, intent(11), evidenceDto),
    ).resolves.toEqual(first);

    inScope(prisma);
    prisma.registration_evidence_bindings.findFirst.mockResolvedValueOnce({
      ...stored,
      intent_digest: 'other',
    });
    await expectCode(
      service.bindEvidence(ctx, intent(11), evidenceDto),
      'TERTIARY.INTENT.CONFLICT',
    );
    expect(prisma.registration_evidence_bindings.create).toHaveBeenCalledTimes(
      1,
    );
  });

  it('refuses an item outside the case, and an unnamed second binding', async () => {
    const { prisma, service } = setup();
    inScope(prisma);
    prisma.registration_evidence_bindings.findFirst.mockResolvedValueOnce(null);
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(openCase())
      .mockResolvedValueOnce(null);
    prisma.registration_checklist_items.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.bindEvidence(ctx, intent(11), evidenceDto),
    ).rejects.toBeInstanceOf(NotFoundException);

    inScope(prisma);
    prisma.registration_evidence_bindings.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'b1' });
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(openCase())
      .mockResolvedValueOnce(null);
    prisma.registration_checklist_items.findFirst.mockResolvedValueOnce({
      id: 'i1',
    });
    await expectCode(
      service.bindEvidence(ctx, intent(11), evidenceDto),
      'TERTIARY.VERSION.CONFLICT',
    );
    expect(prisma.registration_evidence_bindings.create).not.toHaveBeenCalled();
  });

  it('maps a concurrent binding to a version conflict and rethrows other failures', async () => {
    const { prisma, service } = setup();
    inScope(prisma);
    prisma.$transaction.mockRejectedValueOnce(P2002());
    await expectCode(
      service.bindEvidence(ctx, intent(11), evidenceDto),
      'TERTIARY.VERSION.CONFLICT',
    );
    inScope(prisma);
    const boom = new Error('down');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(
      service.bindEvidence(ctx, intent(11), evidenceDto),
    ).rejects.toBe(boom);
  });

  it('readiness reads within the leaf and stays labelled preparation-only when the checklist source fails', async () => {
    const { prisma, service, auth } = setup();
    inScope(prisma);
    prisma.registration_preparation_cases.findFirstOrThrow.mockResolvedValue(
      openCase(),
    );
    prisma.registration_checklist_items.findMany.mockResolvedValue([
      {
        id: 'i1',
        item_key: 'degree',
        item_label: 'Degree',
        requires_verified: true,
        sort_order: 0,
      },
    ]);
    prisma.registration_evidence_bindings.findMany.mockResolvedValue([]);
    auth.checklist.mockRejectedValueOnce(new Error('regulator source down'));
    const view = await service.readiness(ctx, intent(11));
    expect(
      prisma.registration_preparation_cases.findFirstOrThrow,
    ).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, organization_id: SCHOOL_A, id: intent(11) },
    });
    expect(prisma.registration_checklist_items.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          case_id: intent(11),
        },
      }),
    );
    expect(view).toMatchObject({
      current_checklist_version_ref: null,
      preparation_ready: false,
      stale: true,
      stale_reason: 'checklist_changed',
      submitted_to_regulator: false,
      label: PREPARATION_ONLY_LABEL,
      items: [
        expect.objectContaining({
          item_key: 'degree',
          state: 'missing',
          satisfied: false,
        }),
      ],
    });
  });
});

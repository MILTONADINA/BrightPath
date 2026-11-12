// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-001 (BP-BLUEPRINT-0493-AC-001).
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { UserRole } from '../auth/roles.decorator';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RecordOutcomeApprovalDto } from './dto/institution-model.dto';
import {
  buildInstitutionModel,
  OTHER_SCHOOL,
  req,
  SCHOOL,
  TENANT,
} from './institution-model.spec-fixture';

const registration = (
  intent: string,
  overrides: Partial<RecordOutcomeApprovalDto> = {},
): RecordOutcomeApprovalDto => ({
  organization_id: SCHOOL,
  intent_id: intent,
  outcome: 'registration',
  scope: 'outcome',
  status: 'approved',
  ...overrides,
});

const INTENT_1 = '81000000-0000-4000-8000-000000000001';
const INTENT_2 = '81000000-0000-4000-8000-000000000002';
const INTENT_3 = '81000000-0000-4000-8000-000000000003';

describe('FR-001 per-outcome approval separation', () => {
  it('BP-BLUEPRINT-0493-AC-001: approving registration does not approve research, transcript, exams or TVET', async () => {
    const model = buildInstitutionModel();
    const ctx = {
      tenantId: TENANT,
      userId: '44444444-4444-4444-8444-444444444444',
      organizationId: SCHOOL,
    };
    await model.approvals.recordApproval(ctx, registration(INTENT_1));

    await expect(
      model.approvals.accessFor(ctx, 'registration'),
    ).resolves.toMatchObject({
      allowed: true,
      refusal: null,
    });
    for (const outcome of [
      'research',
      'transcript',
      'exams',
      'tvet_competency',
    ] as const) {
      await expect(
        model.approvals.accessFor(ctx, outcome),
      ).resolves.toMatchObject({
        allowed: false,
        refusal: 'outcome_not_approved',
      });
    }
  });

  it('BP-BLUEPRINT-0493-AC-001: a family-scoped approval is refused as inheritance, never an approval', async () => {
    const model = buildInstitutionModel();
    const ctx = {
      tenantId: TENANT,
      userId: '44444444-4444-4444-8444-444444444444',
      organizationId: SCHOOL,
    };
    await model.approvals.recordApproval(
      ctx,
      registration(INTENT_1, { outcome: 'research', scope: 'family' }),
    );

    await expect(
      model.approvals.accessFor(ctx, 'research'),
    ).resolves.toMatchObject({
      allowed: false,
      refusal: 'family_inheritance_refused',
    });
    await expect(
      model.approvals.accessFor(ctx, 'registration'),
    ).resolves.toMatchObject({
      allowed: false,
      refusal: 'family_inheritance_refused',
    });
  });

  it('BP-BLUEPRINT-0493-AC-001: a later revocation of the exact outcome removes its access', async () => {
    const model = buildInstitutionModel();
    const ctx = {
      tenantId: TENANT,
      userId: '44444444-4444-4444-8444-444444444444',
      organizationId: SCHOOL,
    };
    await model.approvals.recordApproval(ctx, registration(INTENT_1));
    await model.approvals.recordApproval(
      ctx,
      registration(INTENT_2, { status: 'revoked' }),
    );

    await expect(
      model.approvals.accessFor(ctx, 'registration'),
    ).resolves.toMatchObject({
      allowed: false,
      refusal: 'outcome_not_approved',
    });
  });

  it('BP-BLUEPRINT-0493-AC-001: an approval recorded for one school grants nothing to another school', async () => {
    const model = buildInstitutionModel();
    const ctx = {
      tenantId: TENANT,
      userId: '44444444-4444-4444-8444-444444444444',
      organizationId: SCHOOL,
    };
    await model.approvals.recordApproval(ctx, registration(INTENT_1));

    const otherCtx = { ...ctx, organizationId: OTHER_SCHOOL };
    await expect(
      model.approvals.accessFor(otherCtx, 'registration'),
    ).resolves.toMatchObject({
      allowed: false,
      refusal: 'outcome_not_approved',
    });
  });

  it('BP-BLUEPRINT-0493-AC-001: the same intent with a different decision is a conflict, not a second row', async () => {
    const model = buildInstitutionModel();
    const ctx = {
      tenantId: TENANT,
      userId: '44444444-4444-4444-8444-444444444444',
      organizationId: SCHOOL,
    };
    const first = await model.approvals.recordApproval(
      ctx,
      registration(INTENT_1),
    );
    const replay = await model.approvals.recordApproval(
      ctx,
      registration(INTENT_1),
    );
    expect(replay.id).toBe(first.id);

    await expect(
      model.approvals.recordApproval(
        ctx,
        registration(INTENT_1, { status: 'revoked' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(model.rowsOf('institution_outcome_approvals')).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0493-AC-001: the controller route rejects an unknown outcome with 400 and returns a verdict otherwise', async () => {
    const model = buildInstitutionModel();
    const query = { organization_id: SCHOOL };
    expect(() =>
      model.controller.outcomeAccess(req, 'law_degree', query),
    ).toThrow(BadRequestException);
    await expect(
      model.controller.outcomeAccess(req, 'registration', query),
    ).resolves.toMatchObject({ outcome: 'registration', allowed: false });
  });

  it('BP-BLUEPRINT-0493-AC-001: a DTO outside the approved outcome list is rejected before the service', async () => {
    const errors = await validate(
      plainToInstance(RecordOutcomeApprovalDto, {
        organization_id: SCHOOL,
        intent_id: INTENT_3,
        outcome: 'law_degree',
        scope: 'outcome',
        status: 'approved',
      }),
    );
    expect(errors.map((e) => e.property)).toContain('outcome');
  });

  it('BP-BLUEPRINT-0493-AC-001: a school-scoped role for another school cannot approve here', async () => {
    const model = buildInstitutionModel({
      roles: [{ role: UserRole.PRINCIPAL, organization_id: OTHER_SCHOOL }],
    });
    const ctx = {
      tenantId: TENANT,
      userId: '44444444-4444-4444-8444-444444444444',
      organizationId: SCHOOL,
    };
    await expect(
      model.approvals.recordApproval(ctx, registration(INTENT_1)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(model.rowsOf('institution_outcome_approvals')).toHaveLength(0);
  });
});

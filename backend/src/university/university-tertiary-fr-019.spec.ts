// Spec: features/feature-62-institution-model.md FR-019 (BP-PROFESSIONAL-REGISTRATION-PREPARE-001)
// and decision O-62-5 (the row stays disabled until a named regulator checklist exists).
import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import { PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED } from '../common/capabilities/institution-model-tertiary.capabilities';
import {
  assertRegistrationPreparationEnabled,
  deriveVerification,
  readinessProjection,
} from './university-registration-readiness.helper';
import { UniversityProfessionalRegistrationService } from './university-professional-registration.service';
import {
  InstitutionModelRegistrationEvidenceDto,
  PREPARATION_ONLY_LABEL,
} from './dto/university-professional-registration.dto';
import { NoRegistrationPreparationAuthority } from './university-tertiary-ports';
import {
  LEARNER,
  SCHOOL_A,
  TENANT,
  ACTOR,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const scope = {
  tenantId: TENANT,
  organizationId: SCHOOL_A,
  actorId: ACTOR,
  operation: 'registration_preparation.write' as const,
};
const NOW = new Date('2026-11-12T10:00:00Z');

const caseRow = (overrides = {}) => ({
  id: intent(5001),
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  stable_id: intent(5002),
  version_no: 1,
  supersedes_id: null,
  learner_student_id: LEARNER,
  prepared_by: ACTOR,
  preparer_kind: 'learner',
  delegation_ref: null,
  regulator_ref: 'reg-x',
  jurisdiction_code: 'GH',
  route_ref: 'route-1',
  checklist_version_ref: 'checklist-v4',
  state: 'open',
  stale_reason: null,
  stale_at: null,
  intent_id: intent(1),
  intent_digest: 'd',
  created_at: NOW,
  ...overrides,
});
const items = [
  {
    id: 'i1',
    item_key: 'degree',
    item_label: 'Degree',
    requires_verified: true,
    sort_order: 0,
  },
  {
    id: 'i2',
    item_key: 'placement',
    item_label: 'Placement',
    requires_verified: true,
    sort_order: 1,
  },
];
const checklist = { checklistVersionRef: 'checklist-v4', items: [] };

describe('FR-019 registration preparation is not registration', () => {
  it('O-62-5: the profile row is disabled and every operation answers the disabled response first', async () => {
    expect(PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED).toBe(false);
    expect(() => assertRegistrationPreparationEnabled()).toThrow();
    const prisma = tertiaryPrisma();
    const service = new UniversityProfessionalRegistrationService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      new NoRegistrationPreparationAuthority(),
    );
    const ctx = tertiaryContext([SCHOOL_A]);
    await expectCode(
      service.readiness(ctx, intent(5001)),
      'RELEASE.OPERATION.DISABLED',
    );
    await expectCode(
      service.createCase(ctx, {
        organization_id: SCHOOL_A,
        intent_id: intent(1),
        learner_student_id: LEARNER,
        regulator_ref: 'r',
        jurisdiction_code: 'GH',
        route_ref: 'x',
      }),
      'RELEASE.OPERATION.DISABLED',
    );
    expect(
      prisma.registration_preparation_cases.findFirst,
    ).not.toHaveBeenCalled();
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });

  it('the client cannot assert a verification state', async () => {
    const dto = plainToInstance(InstitutionModelRegistrationEvidenceDto, {
      intent_id: intent(2),
      checklist_item_id: intent(3),
      evidence_source: 'uploaded_document',
      evidence_ref: 'file-1',
      verification_state: 'verified',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('verification_state');
  });

  it('an uploaded certificate or elapsed placement dates stay unverified, even if a verifier says otherwise', async () => {
    const verifier = {
      ...new NoRegistrationPreparationAuthority(),
      verify: jest
        .fn()
        .mockResolvedValue({
          state: 'verified',
          sourceRef: 's',
          verifiedAt: NOW,
          expiresAt: null,
        }),
    };
    for (const source of ['uploaded_document', 'placement_dates'])
      expect(
        (
          await deriveVerification(
            verifier as never,
            scope,
            LEARNER,
            source,
            'ref',
            NOW,
          )
        ).state,
      ).toBe('unverified');
    expect(verifier.verify).not.toHaveBeenCalled();
  });

  it('a verified institution record past its expiry is expired; a verification without provenance is unverified', async () => {
    const expired = {
      verify: jest
        .fn()
        .mockResolvedValue({
          state: 'verified',
          sourceRef: 's',
          verifiedAt: NOW,
          expiresAt: new Date('2026-01-01'),
        }),
    };
    expect(
      (
        await deriveVerification(
          expired as never,
          scope,
          LEARNER,
          'institution_record',
          'ref',
          NOW,
        )
      ).state,
    ).toBe('expired');
    const noSource = {
      verify: jest
        .fn()
        .mockResolvedValue({
          state: 'verified',
          sourceRef: null,
          verifiedAt: null,
          expiresAt: null,
        }),
    };
    expect(
      (
        await deriveVerification(
          noSource as never,
          scope,
          LEARNER,
          'institution_record',
          'ref',
          NOW,
        )
      ).state,
    ).toBe('unverified');
  });

  it('pending, expired, disputed and unverified evidence never satisfy a required verified item', () => {
    for (const state of ['pending', 'expired', 'disputed', 'unverified']) {
      const projection = readinessProjection(
        caseRow(),
        items,
        [
          {
            id: 'b1',
            checklist_item_id: 'i1',
            verification_state: 'verified',
            expires_at: null,
            supersedes_id: null,
          },
          {
            id: 'b2',
            checklist_item_id: 'i2',
            verification_state: state,
            expires_at: null,
            supersedes_id: null,
          },
        ],
        checklist,
        NOW,
      );
      expect(projection.preparation_ready).toBe(false);
      expect(projection.items[1]).toMatchObject({ state, satisfied: false });
    }
  });

  it('a complete case yields only a labelled preparation result naming its checklist version', () => {
    const projection = readinessProjection(
      caseRow(),
      items,
      [
        {
          id: 'b1',
          checklist_item_id: 'i1',
          verification_state: 'verified',
          expires_at: null,
          supersedes_id: null,
        },
        {
          id: 'b2',
          checklist_item_id: 'i2',
          verification_state: 'verified',
          expires_at: null,
          supersedes_id: null,
        },
      ],
      checklist,
      NOW,
    );
    expect(projection).toMatchObject({
      label: PREPARATION_ONLY_LABEL,
      preparation_ready: true,
      submitted_to_regulator: false,
      checklist_version_ref: 'checklist-v4',
      current_checklist_version_ref: 'checklist-v4',
      stale: false,
    });
    expect(
      Object.keys(projection).filter((k) =>
        /licen|eligib|registered|registration_status/i.test(k),
      ),
    ).toEqual([]);
  });

  it('a changed checklist, a corrected case or a missing checklist marks readiness stale and not ready', () => {
    const bindings = [
      {
        id: 'b1',
        checklist_item_id: 'i1',
        verification_state: 'verified',
        expires_at: null,
        supersedes_id: null,
      },
      {
        id: 'b2',
        checklist_item_id: 'i2',
        verification_state: 'verified',
        expires_at: null,
        supersedes_id: null,
      },
    ];
    expect(
      readinessProjection(
        caseRow(),
        items,
        bindings,
        { checklistVersionRef: 'checklist-v5', items: [] },
        NOW,
      ),
    ).toMatchObject({
      stale: true,
      stale_reason: 'checklist_changed',
      preparation_ready: false,
    });
    expect(
      readinessProjection(
        caseRow({ state: 'stale', stale_reason: 'evidence_corrected' }),
        items,
        bindings,
        checklist,
        NOW,
      ),
    ).toMatchObject({
      stale: true,
      stale_reason: 'evidence_corrected',
      preparation_ready: false,
    });
    expect(
      readinessProjection(caseRow(), items, bindings, null, NOW)
        .preparation_ready,
    ).toBe(false);
  });

  it('a superseded (corrected) binding no longer counts; the correction is the current state', () => {
    const projection = readinessProjection(
      caseRow(),
      items,
      [
        {
          id: 'b3',
          checklist_item_id: 'i1',
          verification_state: 'disputed',
          expires_at: null,
          supersedes_id: 'b1',
        },
        {
          id: 'b1',
          checklist_item_id: 'i1',
          verification_state: 'verified',
          expires_at: null,
          supersedes_id: null,
        },
      ],
      checklist,
      NOW,
    );
    expect(projection.items[0]).toMatchObject({
      binding_id: 'b3',
      state: 'disputed',
      satisfied: false,
    });
  });

  it('the default authority refuses a preparer (another learner or a revoked delegation is never assumed)', async () => {
    const authority = new NoRegistrationPreparationAuthority();
    await expect(authority.preparerKind()).resolves.toBeNull();
    const { requirePreparer } =
      await import('./university-registration-readiness.helper');
    await expect(
      requirePreparer(authority, scope, LEARNER),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

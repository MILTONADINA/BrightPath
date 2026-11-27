// Spec: features/feature-62-institution-model.md FR-019
// (BP-PROFESSIONAL-REGISTRATION-PREPARE-001), Test Coverage Map row D3, and
// decision O-62-5 (the profile row stays disabled until a named regulator
// checklist exists). Written, not run (owner order 2026-11-10).
import type { PrismaService } from '../prisma/prisma.service';
import { PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED } from '../common/capabilities/institution-model-tertiary.capabilities';
import {
  assertRegistrationPreparationEnabled,
  deriveVerification,
  readinessProjection,
} from './university-registration-readiness.helper';
import { UniversityProfessionalRegistrationService } from './university-professional-registration.service';
import { PREPARATION_ONLY_LABEL } from './dto/university-professional-registration.dto';
import { NoRegistrationPreparationAuthority } from './university-tertiary-ports';
import {
  ACTOR,
  LEARNER,
  SCHOOL_A,
  TENANT,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const NOW = new Date('2026-11-12T10:00:00Z');
const scope = {
  tenantId: TENANT,
  organizationId: SCHOOL_A,
  actorId: ACTOR,
  operation: 'registration_preparation.write' as const,
};

const caseRow = (overrides: Record<string, unknown> = {}) => ({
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
  regulator_ref: 'regulator-x',
  jurisdiction_code: 'GH',
  route_ref: 'route-1',
  checklist_version_ref: 'checklist-v4',
  state: 'open',
  stale_reason: null,
  stale_at: null,
  intent_id: intent(1),
  intent_digest: 'digest',
  created_at: NOW,
  ...overrides,
});

const items = [
  {
    id: 'i1',
    item_key: 'qualification',
    item_label: 'Qualification',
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
const binding = (
  id: string,
  item: string,
  state: string,
  supersedes: string | null = null,
) => ({
  id,
  checklist_item_id: item,
  verification_state: state,
  expires_at: null,
  supersedes_id: supersedes,
});

describe('BP-PROFESSIONAL-REGISTRATION-PREPARE-001', () => {
  it('BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence', async () => {
    // O-62-5: disabled first, before any domain read or leaf resolution.
    expect(PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED).toBe(false);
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
      service.bindEvidence(ctx, intent(5001), {
        intent_id: intent(2),
        checklist_item_id: intent(3),
        evidence_source: 'institution_record',
        evidence_ref: 'record-1',
      }),
      'RELEASE.OPERATION.DISABLED',
    );
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
    expect(
      prisma.registration_preparation_cases.findFirst,
    ).not.toHaveBeenCalled();
    expect(prisma.registration_evidence_bindings.create).not.toHaveBeenCalled();
    expect(() => assertRegistrationPreparationEnabled(true)).not.toThrow();

    // A complete permitted case yields ONLY a labelled preparation result
    // naming the checklist version; it never submits or claims a status.
    const ready = readinessProjection(
      caseRow(),
      items,
      [binding('b1', 'i1', 'verified'), binding('b2', 'i2', 'verified')],
      checklist,
      NOW,
    );
    expect(ready).toMatchObject({
      label: PREPARATION_ONLY_LABEL,
      preparation_ready: true,
      submitted_to_regulator: false,
      checklist_version_ref: 'checklist-v4',
      regulator_ref: 'regulator-x',
      jurisdiction_code: 'GH',
      route_ref: 'route-1',
    });
    expect(
      Object.keys(ready).filter((k) =>
        /licen|eligib|registered|registration_status|submission_id/i.test(k),
      ),
    ).toEqual([]);

    // Pending, expired, disputed or unverified evidence never satisfies a
    // required verified item.
    for (const state of ['pending', 'expired', 'disputed', 'unverified']) {
      const projection = readinessProjection(
        caseRow(),
        items,
        [binding('b1', 'i1', 'verified'), binding('b2', 'i2', state)],
        checklist,
        NOW,
      );
      expect(projection.preparation_ready).toBe(false);
      expect(projection.items[1]).toMatchObject({ state, satisfied: false });
    }

    // An uploaded certificate or elapsed placement dates never become verified,
    // even when a verifier answers 'verified'.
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
    for (const source of ['uploaded_document', 'placement_dates']) {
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
    }
    expect(verifier.verify).not.toHaveBeenCalled();

    // A changed checklist or a corrected case marks readiness stale; a
    // correction supersedes the prior binding, which then no longer counts.
    const bindings = [
      binding('b1', 'i1', 'verified'),
      binding('b2', 'i2', 'verified'),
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
    const corrected = readinessProjection(
      caseRow(),
      items,
      [
        binding('b3', 'i1', 'disputed', 'b1'),
        binding('b1', 'i1', 'verified'),
        binding('b2', 'i2', 'verified'),
      ],
      checklist,
      NOW,
    );
    expect(corrected.items[0]).toMatchObject({
      binding_id: 'b3',
      satisfied: false,
    });
    expect(corrected.preparation_ready).toBe(false);
  });
});

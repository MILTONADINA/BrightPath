import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { UnprocessableEntityException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';
import { ConductGateError } from './conduct-errors';
import { ConductIntakeService } from './conduct-intake.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { buildIntakeProvenance } from './conduct-intake-provenance.policy';
import { triageIntake } from './conduct-intake-triage.policy';
import { assertInvestigationPreconditions } from './conduct-investigation-gate';

/**
 * Feature 60 proof rows FR-001, FR-004 and FR-009. Each test runs the real
 * service, policy or gate; only the Prisma boundary is a stub.
 */
const TENANT = '00000000-0000-4000-8000-00000000000a';
const ACTOR = '11111111-1111-4111-8111-111111111111';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';
const NARRATIVE = '  Learner pushed a peer during the break.\nWitness: A.  ';

const dto = (over: Partial<CreateConductAllegationDto> = {}) =>
  Object.assign(new CreateConductAllegationDto(), {
    intent_id: INTENT,
    student_id: STUDENT,
    incident_type: 'fighting',
    severity: 'major',
    narrative: NARRATIVE,
    occurred_at: '2026-11-09T13:15:00+02:00',
    reported_at: '2026-11-09T15:00:00Z',
    school_time_zone: 'Africa/Nairobi',
    vocabulary_version: 'vocab-2026.1',
    policy_version: 'conduct-policy-7',
    reporter_contact_permitted: true,
    immediate_danger: false,
    ...over,
  });

function build(over: { existing?: unknown; triage?: string } = {}) {
  const created: Record<string, any> = {};
  const tx = {
    behavior_incidents: {
      create: jest.fn(async (a: any) => {
        created.incident = a.data;
        return { id: 'incident-1' };
      }),
    },
    conduct_allegations: {
      create: jest.fn(async (a: any) => {
        created.allegation = a.data;
        return {
          id: 'allegation-1',
          learner_status: a.data.learner_status,
          triage_status: a.data.triage_status,
          request_digest: a.data.request_digest,
        };
      }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn(async () => ({ id: 'audit-1' })) },
  };
  const prisma = {
    students: {
      findFirst: jest.fn(async () => ({
        id: STUDENT,
        organization_id: SCHOOL,
      })),
    },
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'teacher', organization_id: SCHOOL },
      ]),
    },
    conduct_allegations: {
      findFirst: jest.fn(async () => over.existing ?? null),
    },
    $transaction: jest.fn(async (fn: (c: unknown) => unknown) => fn(tx)),
  };
  const service = new ConductIntakeService(prisma as unknown as PrismaService);
  return { service, prisma, tx, created };
}

describe('feature 60 intake proofs', () => {
  it('BP-BLUEPRINT-0734-001 FR-001: intake stores an allegation with the reporter narrative verbatim and no finding, sanction or guilt', async () => {
    const { service, created } = build();
    const result = await service.recordAllegation(TENANT, ACTOR, dto());

    expect(result.learner_status).toBe('allegation');
    expect(created.incident.status).toBe('allegation');
    expect(created.allegation.learner_status).toBe('allegation');
    expect(created.allegation.narrative).toBe(NARRATIVE);
    expect(created.incident.description).toBe(NARRATIVE);
    for (const forbidden of ['finding', 'sanction', 'guilt', 'decision']) {
      expect(created.allegation).not.toHaveProperty(forbidden);
      expect(created.incident).not.toHaveProperty(forbidden);
    }
    expect(JSON.stringify(result)).not.toContain('Learner pushed');
  });

  it('BP-BLUEPRINT-0734-001 FR-001: triage and assignment fields never move the learner status off allegation, even in an emergency', async () => {
    const { service, created } = build();
    const result = await service.recordAllegation(
      TENANT,
      ACTOR,
      dto({ immediate_danger: true }),
    );
    expect(result.triage_status).toBe('emergency_escalation');
    expect(result.learner_status).toBe('allegation');
    expect(created.allegation.learner_status).toBe('allegation');
    expect(triageIntake({ immediateDanger: true })).toEqual({
      triageStatus: 'emergency_escalation',
      manualResponseRequired: true,
    });
  });

  it('BP-BLUEPRINT-0737-001 FR-004: provenance keeps only permitted contact, narrative, instants with the school zone, vocabulary and policy version', () => {
    const provenance = buildIntakeProvenance({
      reporterUserId: ACTOR,
      reporterContactPermitted: false,
      narrative: NARRATIVE,
      occurredAt: '2026-11-09T13:15:00+02:00',
      reportedAt: '2026-11-09T15:00:00Z',
      schoolTimeZone: 'Africa/Nairobi',
      vocabularyVersion: 'vocab-2026.1',
      policyVersion: 'conduct-policy-7',
    });
    expect(provenance).toEqual({
      reporterUserId: ACTOR,
      reporterContactPermitted: false,
      narrative: NARRATIVE,
      occurredAtInstant: '2026-11-09T11:15:00.000Z',
      reportedAtInstant: '2026-11-09T15:00:00.000Z',
      schoolTimeZone: 'Africa/Nairobi',
      vocabularyVersion: 'vocab-2026.1',
      policyVersion: 'conduct-policy-7',
      learnerStatus: 'allegation',
      triage: 'pending',
    });
  });

  it('BP-BLUEPRINT-0737-001 FR-004: a criminal or external-outcome label is refused at intake and nothing is written', async () => {
    for (const label of ['criminal', 'Police', 'external_outcome']) {
      const { service, prisma } = build();
      const failure = await service
        .recordAllegation(TENANT, ACTOR, dto({ label } as never))
        .catch((e: unknown) => e);
      expect(failure).toBeInstanceOf(UnprocessableEntityException);
      expect((failure as UnprocessableEntityException).getResponse()).toEqual(
        expect.objectContaining({ code: 'LABEL_DENIED' }),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0737-001 FR-004: external referral is its own operation needing a current referral authority', () => {
    const base = {
      reporterUserId: ACTOR,
      reporterContactPermitted: true,
      narrative: 'n',
      occurredAt: '2026-11-09T10:00:00Z',
      reportedAt: '2026-11-09T11:00:00Z',
      schoolTimeZone: 'Africa/Nairobi',
      vocabularyVersion: 'v',
      policyVersion: 'p',
    };
    const codeOf = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return (e as ConductGateError).code;
      }
      return undefined;
    };
    expect(
      codeOf(() =>
        buildIntakeProvenance({ ...base, externalReferralRequested: true }),
      ),
    ).toBe('EXTERNAL_REFERRAL_UNAUTHORIZED');
    expect(
      codeOf(() =>
        buildIntakeProvenance({
          ...base,
          label: 'criminal',
          referralAuthorityCurrent: true,
        }),
      ),
    ).toBeUndefined();
    expect(
      codeOf(() =>
        buildIntakeProvenance({
          ...base,
          occurredAt: '2026-11-09T12:00:00Z',
        }),
      ),
    ).toBe('INVALID_INSTANT');
    expect(
      codeOf(() =>
        buildIntakeProvenance({ ...base, schoolTimeZone: 'Mars/X' }),
      ),
    ).toBe('INVALID_TIME_ZONE');
    expect(
      codeOf(() => buildIntakeProvenance({ ...base, policyVersion: ' ' })),
    ).toBe('MISSING_PROVENANCE');
  });

  it('BP-BLUEPRINT-0742-001 FR-009: replaying the same intent returns the one stored intake and writes nothing', async () => {
    const body = dto();
    const existing = {
      id: 'allegation-1',
      learner_status: 'allegation',
      triage_status: 'screened',
      request_digest: intakeRequestDigest({ ...body, actor_id: ACTOR }),
    };
    const { service, prisma } = build({ existing });
    const first = await service.recordAllegation(TENANT, ACTOR, body);
    const second = await service.recordAllegation(TENANT, ACTOR, body);

    expect(first).toEqual(second);
    expect(first.replayed).toBe(true);
    expect(first.allegation_id).toBe('allegation-1');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.conduct_allegations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, intent_id: INTENT },
      }),
    );
  });

  it('BP-BLUEPRINT-0742-001 FR-009: intake runs minimum safety triage and flags manual or emergency escalation', async () => {
    const calm = await build().service.recordAllegation(TENANT, ACTOR, dto());
    expect(calm).toMatchObject({
      triage_status: 'screened',
      manual_response_required: false,
    });
    const urgent = await build().service.recordAllegation(
      TENANT,
      ACTOR,
      dto({ immediate_danger: true }),
    );
    expect(urgent).toMatchObject({
      triage_status: 'emergency_escalation',
      manual_response_required: true,
      learner_status: 'allegation',
    });
  });

  it('BP-BLUEPRINT-0742-001 FR-009: an investigator assignment is refused without recorded triage, and without a current policy version', async () => {
    const allegation = jest.fn();
    const policy = jest.fn();
    const prisma = {
      conduct_allegations: { findFirst: allegation },
      conduct_policy_versions: { findFirst: policy },
    } as unknown as PrismaService;
    const NOW = new Date('2026-11-12T08:00:00Z');

    allegation.mockResolvedValue(null);
    const noTriage = await assertInvestigationPreconditions(
      prisma,
      TENANT,
      SCHOOL,
      'incident-1',
      NOW,
    ).catch((e: unknown) => e);
    expect(noTriage).toBeInstanceOf(DomainException);
    expect(
      JSON.stringify((noTriage as DomainException).getResponse()),
    ).toContain(ErrorCode.CONDUCT_INVESTIGATION_TRIAGE_REQUIRED);
    expect(policy).not.toHaveBeenCalled();
    expect(allegation.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      behavior_incident_id: 'incident-1',
    });

    allegation.mockResolvedValue({ id: 'allegation-1' });
    policy.mockResolvedValue(null);
    await expect(
      assertInvestigationPreconditions(
        prisma,
        TENANT,
        SCHOOL,
        'incident-1',
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});

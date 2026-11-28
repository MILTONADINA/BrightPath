import { Prisma } from '@prisma/client';
import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalEncounterCreateService } from './clinical-encounter-create.service';
import {
  ENCOUNTER_CREATE_OPERATION,
  ENCOUNTER_CREATED_REASON,
  UnconfiguredClinicalEncounterCreate,
  encounterCreateDigest,
  listClinicalEncounters,
} from './clinical.helper';
import type { ClinicalCreateEncounterDto } from './dto/clinical.dto';

/**
 * FR-002 (BP-HEALTH-ENCOUNTER-001): record a scoped clinical encounter under
 * professional authority and the lawful consent/assent policy; one encounter
 * identity across duplicate creation; attributable history; a general
 * projection never reads diagnoses or clinical free text.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const POLICY = '77777777-7777-4777-8777-777777777777';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const DIAGNOSIS = 'DIAGNOSIS-SENTINEL-acute-otitis';
const NOTES = 'FREE-TEXT-SENTINEL-notes';

const dto = (over: Partial<ClinicalCreateEncounterDto> = {}) =>
  ({
    intent_id: INTENT,
    learner_id: LEARNER,
    complaint: 'COMPLAINT-SENTINEL',
    visit_date: '2026-11-12',
    visit_time: '14:30',
    diagnosis: DIAGNOSIS,
    notes: NOTES,
    ...over,
  }) as ClinicalCreateEncounterDto;

const encounterRow = (over: Record<string, unknown> = {}) => ({
  id: ENCOUNTER,
  tenant_id: TENANT,
  student_id: LEARNER,
  organization_id: SCHOOL_A,
  version_no: 1,
  visit_date: new Date('2026-11-12T00:00:00Z'),
  visit_time: new Date('1970-01-01T14:30:00Z'),
  complaint: 'COMPLAINT-SENTINEL',
  diagnosis: null,
  treatment: null,
  prescription: null,
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: ACTOR,
  notes: NOTES,
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-11-12T14:31:00Z'),
  updated_at: new Date('2026-11-12T14:31:00Z'),
  consent_policy_version_id: POLICY,
  ...over,
});

function makePrisma(over: { prior?: unknown; policy?: unknown } = {}) {
  const tx = {
    clinic_visits: {
      create: jest.fn(async () => encounterRow()),
      findMany: jest.fn(async () => [encounterRow()]),
    },
    clinic_visit_items: {
      updateMany: jest.fn(async () => ({ count: 0 })),
      create: jest.fn(async () => ({})),
      findMany: jest.fn(async () => [
        { visit_id: ENCOUNTER, kind: 'diagnosis', content: DIAGNOSIS },
      ]),
    },
    clinic_visit_versions: { create: jest.fn(async () => ({})) },
    clinic_visit_intents: { create: jest.fn(async () => ({})) },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    students: {
      findFirst: jest.fn(async () => ({
        id: LEARNER,
        organization_id: SCHOOL_A,
      })),
    },
    clinic_visit_intents: {
      findFirst: jest.fn(async () => over.prior ?? null),
    },
    clinical_consent_policy_versions: {
      findFirst: jest.fn(async () =>
        'policy' in over ? over.policy : { id: POLICY, version_no: 1 },
      ),
    },
    clinic_visits: { findFirst: jest.fn(async () => encounterRow()) },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, tx };
}

const allowAll = () => ({
  hasEncounterCreateAuthority: jest.fn(async () => true),
  assentForEncounter: jest.fn(async () => true),
});

const serviceOf = (prisma: unknown, port = allowAll()) =>
  new ClinicalEncounterCreateService(prisma as PrismaService, port);

const codeOf = (err: unknown) =>
  (err as HttpException).getResponse() as { code?: string };

const digestFor = (d: ClinicalCreateEncounterDto) =>
  encounterCreateDigest(
    {
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      actorId: ACTOR,
      intentId: d.intent_id,
    },
    LEARNER,
    d,
  );

describe('FR-002 clinical encounter create (BP-HEALTH-ENCOUNTER-001)', () => {
  it('records version 1, the intent row and the audit fact in one transaction', async () => {
    const { prisma, tx } = makePrisma();
    const out = await serviceOf(prisma).create(TENANT, ACTOR, SCOPE_A, dto());

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.clinic_visits.create).toHaveBeenCalledTimes(1);
    const data = (tx.clinic_visits.create.mock.calls[0] as unknown[])[0] as {
      data: Record<string, unknown>;
    };
    expect(data.data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      student_id: LEARNER,
      version_no: 1,
      attended_by: ACTOR,
      consent_policy_version_id: POLICY,
    });
    // Diagnosis is a restricted item, never a column on the encounter row.
    expect(data.data).not.toHaveProperty('diagnosis');
    expect(tx.clinic_visit_items.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        kind: 'diagnosis',
      }),
    });
    expect(tx.clinic_visit_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version_no: 1,
        base_version_no: null,
        actor_id: ACTOR,
        reason: ENCOUNTER_CREATED_REASON,
        intent_id: INTENT,
        consent_policy_version_id: POLICY,
      }),
    });
    expect(tx.clinic_visit_intents.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        operation: ENCOUNTER_CREATE_OPERATION,
        intent_id: INTENT,
        effect_digest: digestFor(dto()),
      }),
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(out).toMatchObject({
      id: ENCOUNTER,
      version_no: 1,
      replayed: false,
    });
  });

  it('keeps one encounter identity when the same intent is replayed', async () => {
    const prior = {
      organization_id: SCHOOL_A,
      visit_id: ENCOUNTER,
      operation: ENCOUNTER_CREATE_OPERATION,
      actor_id: ACTOR,
      effect_digest: digestFor(dto()),
    };
    const { prisma, tx } = makePrisma({ prior });
    const out = await serviceOf(prisma).create(TENANT, ACTOR, SCOPE_A, dto());

    expect(out).toMatchObject({ id: ENCOUNTER, replayed: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.clinic_visits.create).not.toHaveBeenCalled();
    expect(prisma.clinic_visits.findFirst).toHaveBeenCalledWith({
      where: {
        id: ENCOUNTER,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        student_id: LEARNER,
        restricted_at: null,
      },
    });
  });

  it('refuses the same intent with different content as a 409 conflict', async () => {
    const prior = {
      organization_id: SCHOOL_A,
      visit_id: ENCOUNTER,
      operation: ENCOUNTER_CREATE_OPERATION,
      actor_id: ACTOR,
      effect_digest: digestFor(dto({ complaint: 'something else' })),
    };
    const { prisma, tx } = makePrisma({ prior });
    const err = await serviceOf(prisma)
      .create(TENANT, ACTOR, SCOPE_A, dto())
      .catch((e: unknown) => e);

    expect((err as HttpException).getStatus()).toBe(409);
    expect(codeOf(err).code).toBe(ErrorCode.CLINICAL_INTENT_CONFLICT);
    expect(tx.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('refuses a legacy clinic-visit intent reused for an encounter create', async () => {
    const prior = {
      organization_id: SCHOOL_A,
      visit_id: ENCOUNTER,
      operation: 'create',
      actor_id: ACTOR,
      effect_digest: digestFor(dto()),
    };
    const { prisma } = makePrisma({ prior });
    const err = await serviceOf(prisma)
      .create(TENANT, ACTOR, SCOPE_A, dto())
      .catch((e: unknown) => e);
    expect(codeOf(err).code).toBe(ErrorCode.CLINICAL_INTENT_CONFLICT);
  });

  it('answers 422 and writes nothing without a published consent policy', async () => {
    const { prisma, tx } = makePrisma({ policy: null });
    const err = await serviceOf(prisma)
      .create(TENANT, ACTOR, SCOPE_A, dto())
      .catch((e: unknown) => e);

    expect((err as HttpException).getStatus()).toBe(422);
    expect(codeOf(err).code).toBe(ErrorCode.CLINICAL_CONSENT_POLICY_MISSING);
    expect(tx.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('answers 422 and writes nothing when learner assent is not recorded', async () => {
    const { prisma, tx } = makePrisma();
    const port = allowAll();
    port.assentForEncounter.mockResolvedValue(false);
    const err = await serviceOf(prisma, port)
      .create(TENANT, ACTOR, SCOPE_A, dto())
      .catch((e: unknown) => e);

    expect((err as HttpException).getStatus()).toBe(422);
    expect(codeOf(err).code).toBe(ErrorCode.CLINICAL_ASSENT_MISSING);
    expect(port.assentForEncounter).toHaveBeenCalledWith({
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      actorId: ACTOR,
      learnerId: LEARNER,
    });
    expect(tx.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('denies by default: the shipped port grants no encounter authority', async () => {
    const { prisma, tx } = makePrisma();
    const err = await new ClinicalEncounterCreateService(
      prisma as unknown as PrismaService,
      new UnconfiguredClinicalEncounterCreate(),
    )
      .create(TENANT, ACTOR, SCOPE_A, dto())
      .catch((e: unknown) => e);

    expect((err as HttpException).getStatus()).toBe(403);
    expect(prisma.clinic_visit_intents.findFirst).not.toHaveBeenCalled();
    expect(tx.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('returns the winner of a lost intent race as the replay', async () => {
    const { prisma } = makePrisma();
    const winner = {
      organization_id: SCHOOL_A,
      visit_id: ENCOUNTER,
      operation: ENCOUNTER_CREATE_OPERATION,
      actor_id: ACTOR,
      effect_digest: digestFor(dto()),
    };
    prisma.clinic_visit_intents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner as never);
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const out = await serviceOf(prisma).create(TENANT, ACTOR, SCOPE_A, dto());
    expect(out).toMatchObject({ id: ENCOUNTER, replayed: true });
  });

  it('a general projection reads no diagnosis or clinical free text', async () => {
    const { prisma } = makePrisma();
    const purposes = {
      readGrant: jest.fn(async () => ({ clinicalContentRead: false })),
    };
    const page = await listClinicalEncounters(
      prisma as unknown as PrismaService,
      purposes,
      { tenantId: TENANT, actorId: ACTOR, scope: SCOPE_A },
      { learner_id: LEARNER, purpose: 'CLINICAL_CARE' },
    );
    const body = JSON.stringify(page);
    expect(page.projection).toBe('general');
    expect(page.data[0].clinical).toBeNull();
    expect(body).not.toContain(DIAGNOSIS);
    expect(body).not.toContain(NOTES);
    expect(body).not.toContain('COMPLAINT-SENTINEL');
  });

  it('BP-HEALTH-ENCOUNTER-001 refuses to record an encounter without a published consent policy', async () => {
    const { prisma, tx } = makePrisma({ policy: null });
    const err = await serviceOf(prisma)
      .create(TENANT, ACTOR, SCOPE_A, dto())
      .catch((e: unknown) => e);
    expect((err as HttpException).getStatus()).toBe(422);
    expect(codeOf(err).code).toBe(ErrorCode.CLINICAL_CONSENT_POLICY_MISSING);
    expect(tx.clinic_visits.create).not.toHaveBeenCalled();
  });
});

// Feature 64 requirement BP-BLUEPRINT-0653-001 (publish to a server-derived audience), proven
// row by row through the real publication service/helpers; only Prisma is a boundary mock.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import { LmsAssignmentPublicationService } from './lms-assignment-publication.service';
import {
  deliveryEffectKey,
  dispatchExternalDelivery,
  enqueueExternalDeliveries,
} from './lms-assignment-notification.helper';
import { LmsAssignmentJourneyPublishDto } from '../dto/lms-assignment-journey.dto';
import {
  ASSIGNMENT,
  CLASS,
  INTENT,
  LEARNER,
  ORG,
  OTHER_ORG,
  PUBLICATION,
  STUDENT,
  TEACHER,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

const mockGrant = { held: true };
jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        mockGrant.held
          ? new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY))
          : new Set(),
    };
  },
);

const LEARNER_2 = '00000000-0000-4000-8000-0000000000e2';
const STUDENT_2 = '00000000-0000-4000-8000-0000000000e1';

afterEach(() => {
  mockGrant.held = true;
});

function setup(
  roster = [
    { id: STUDENT, profile_id: LEARNER },
    { id: STUDENT_2, profile_id: LEARNER_2 },
  ],
) {
  const prisma = journeyPrismaMock();
  const tx = journeyPrismaMock();
  withAssignment(prisma, { due_date: new Date('2026-12-01T10:00:00Z') });
  withStaffAssignment(prisma);
  prisma.students.findMany.mockResolvedValue(roster);
  tx.assignment_versions.create.mockResolvedValue({ id: VERSION });
  tx.assignment_publications.create.mockResolvedValue({ id: PUBLICATION });
  prisma.$transaction.mockImplementation((fn: (c: unknown) => unknown) =>
    fn(tx),
  );
  return {
    prisma,
    tx,
    service: new LmsAssignmentPublicationService(asPrisma(prisma)),
  };
}

const publishDto = { intent_id: INTENT, version: 0 };

describe('BP-BLUEPRINT-0653-001 publication', () => {
  it('BP-BLUEPRINT-0653-001 FR-001: the version is an immutable snapshot and the audience comes from the leaf-scoped roster, never the client', async () => {
    const { prisma, tx, service } = setup();
    const out = await service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto);
    expect(out.body).toEqual({
      publicationId: PUBLICATION,
      version: 1,
      audienceCount: 2,
    });
    const version = tx.assignment_versions.create.mock.calls[0][0].data;
    expect(version).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
      class_id: CLASS,
      version_no: 1,
      title: 'Essay',
      instructions: 'Write an essay',
      due_at: new Date('2026-12-01T10:00:00Z'),
      resource_refs: [],
    });
    expect(version.max_score).toEqual(new Prisma.Decimal(20));
    const audience = tx.assignment_audience_members.createMany.mock.calls[0][0]
      .data as Array<Record<string, unknown>>;
    expect(audience.map((a) => a.student_id)).toEqual([STUDENT, STUDENT_2]);
    expect(audience.map((a) => a.recipient_principal_id)).toEqual([
      LEARNER,
      LEARNER_2,
    ]);
    expect(
      audience.every(
        (a) =>
          a.tenant_id === TENANT &&
          a.organization_id === ORG &&
          a.version_id === VERSION,
      ),
    ).toBe(true);
    // The roster read is the only audience source and is predicated on tenant, leaf and class.
    const where = prisma.students.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
      profile_id: { not: null },
    });
    expect(where.student_enrollments.some.class_sections.is).toMatchObject({
      tenant_id: TENANT,
      class_id: CLASS,
    });
  });

  it('BP-BLUEPRINT-0653-001 FR-001: a client-supplied recipient list is rejected and the caller needs a current staff assignment', async () => {
    const dto = plainToInstance(LmsAssignmentJourneyPublishDto, {
      ...publishDto,
      recipients: [LEARNER_2],
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual(['recipients']);
    // No current assignment: 404 before any roster read or write.
    const { prisma, service } = setup();
    prisma.class_subjects.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto)),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(prisma.students.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    // A same-tenant assignment whose class sits in another leaf is still bound to that leaf's roster.
    const other = setup();
    withAssignment(other.prisma, { org: OTHER_ORG });
    other.prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs' });
    other.prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: ORG },
    ]);
    await other.service
      .publish(TENANT, TEACHER, ASSIGNMENT, publishDto)
      .catch(() => undefined);
    expect(
      other.prisma.class_subjects.findFirst.mock.calls[0][0].where
        .class_sections.is.classes.is.organization_id,
    ).toBe(OTHER_ORG);
  });

  it('BP-BLUEPRINT-0653-001 FR-001: a caller without the publish capability or an empty roster publishes nothing', async () => {
    mockGrant.held = false;
    const denied = setup();
    expect(
      await codeOf(
        denied.service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto),
      ),
    ).toBe('LMS.ASSIGNMENT.CAPABILITY_REQUIRED');
    expect(denied.prisma.$transaction).not.toHaveBeenCalled();
    mockGrant.held = true;
    const empty = setup([]);
    expect(
      await codeOf(
        empty.service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto),
      ),
    ).toBe('LMS.ASSIGNMENT.AUDIENCE_EMPTY');
    expect(empty.prisma.$transaction).not.toHaveBeenCalled();
    expect(empty.tx.assignment_publications.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0653-001 FR-002: version, publication, audience and one in-app delivery per recipient are written only inside the transaction', async () => {
    const { prisma, tx, service } = setup();
    await service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto);
    const deliveries = tx.assignment_deliveries.createMany.mock.calls[0][0]
      .data as Array<Record<string, unknown>>;
    expect(deliveries).toHaveLength(2);
    expect(deliveries.map((d) => d.idempotency_key)).toEqual([
      deliveryEffectKey(PUBLICATION, LEARNER, 'IN_APP'),
      deliveryEffectKey(PUBLICATION, LEARNER_2, 'IN_APP'),
    ]);
    expect(
      deliveries.every(
        (d) => d.channel === 'IN_APP' && d.organization_id === ORG,
      ),
    ).toBe(true);
    for (const model of [
      'assignment_versions',
      'assignment_publications',
      'assignment_audience_members',
      'assignment_deliveries',
      'audit_logs',
    ] as const) {
      const outer = prisma[model];
      expect(outer.create).not.toHaveBeenCalled();
      expect(outer.createMany).not.toHaveBeenCalled();
    }
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0653-001 FR-002: a failure while writing deliveries aborts the publish with no external effect and no outside-transaction write', async () => {
    const { prisma, tx, service } = setup();
    tx.assignment_deliveries.createMany.mockRejectedValue(
      new Error('delivery write failed'),
    );
    await expect(
      service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto),
    ).rejects.toThrow('delivery write failed');
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
    expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0653-001 FR-003: external effects are keyed by publication, recipient and channel and a repeated enqueue creates the same keys', async () => {
    const prisma = journeyPrismaMock();
    prisma.assignment_deliveries.createMany.mockResolvedValue({ count: 4 });
    const ref = {
      tenantId: TENANT,
      organizationId: ORG,
      publicationId: PUBLICATION,
    };
    await enqueueExternalDeliveries(
      asPrisma(prisma),
      ref,
      [LEARNER, LEARNER_2],
      ['EMAIL', 'SMS'],
    );
    await enqueueExternalDeliveries(
      asPrisma(prisma),
      ref,
      [LEARNER, LEARNER_2],
      ['EMAIL', 'SMS'],
    );
    const [first, second] =
      prisma.assignment_deliveries.createMany.mock.calls.map((c) => c[0]);
    const keys = (first.data as Array<{ idempotency_key: string }>).map(
      (d) => d.idempotency_key,
    );
    expect(new Set(keys).size).toBe(4);
    expect(second.data).toEqual(first.data);
    expect(second.skipDuplicates).toBe(true);
    expect(keys).toContain(deliveryEffectKey(PUBLICATION, LEARNER_2, 'SMS'));
    expect(deliveryEffectKey('other-publication', LEARNER, 'EMAIL')).not.toBe(
      deliveryEffectKey(PUBLICATION, LEARNER, 'EMAIL'),
    );
  });

  it('BP-BLUEPRINT-0653-001 FR-003: a lost provider response leaves the delivery INDETERMINATE and the retry reuses the same key without touching the publication', async () => {
    const prisma = journeyPrismaMock();
    const ref = {
      tenantId: TENANT,
      organizationId: ORG,
      publicationId: PUBLICATION,
    };
    const row = {
      id: 'd1',
      recipient_principal_id: LEARNER,
      channel: 'EMAIL' as const,
      idempotency_key: deliveryEffectKey(PUBLICATION, LEARNER, 'EMAIL'),
    };
    const adapter = {
      send: jest
        .fn()
        .mockRejectedValueOnce(new Error('response lost'))
        .mockResolvedValueOnce({ outcome: 'ACCEPTED', providerRef: 'p-1' }),
    };
    expect(
      await dispatchExternalDelivery(asPrisma(prisma), adapter, ref, row),
    ).toBe('INDETERMINATE');
    expect(
      await dispatchExternalDelivery(asPrisma(prisma), adapter, ref, row),
    ).toBe('PROVIDER_ACCEPTED');
    expect(adapter.send.mock.calls.map((c) => c[0].idempotencyKey)).toEqual([
      row.idempotency_key,
      row.idempotency_key,
    ]);
    const [lost, accepted] =
      prisma.assignment_deliveries.updateMany.mock.calls.map((c) => c[0]);
    expect(lost.data.state).toBe('INDETERMINATE');
    expect(accepted.data).toMatchObject({
      state: 'PROVIDER_ACCEPTED',
      provider_ref: 'p-1',
    });
    expect(lost.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      publication_id: PUBLICATION,
      state: { in: ['PENDING', 'INDETERMINATE'] },
    });
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0653-001 FR-003: no provider is enabled by default, so a publish enqueues no external effect, and a retried intent returns the same publication', async () => {
    const { prisma, tx, service } = setup();
    const first = await service.publish(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      publishDto,
    );
    expect(first.replayed).toBe(false);
    expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();
    const stored = tx.assignment_publications.create.mock.calls[0][0].data;
    prisma.assignment_publications.findFirst.mockResolvedValue({
      id: PUBLICATION,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
      version_id: VERSION,
      audience_count: 2,
      effect_digest: stored.effect_digest,
    });
    prisma.assignment_versions.findFirst.mockResolvedValue({ version_no: 1 });
    const again = await service.publish(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      publishDto,
    );
    expect(again).toEqual({
      replayed: true,
      body: { publicationId: PUBLICATION, version: 1, audienceCount: 2 },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0653-001 FR-013: every publish read and write predicates tenant and school leaf', async () => {
    const { prisma, tx, service } = setup();
    await service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto);
    expect(
      prisma.lms_assignments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: ASSIGNMENT, tenant_id: TENANT });
    expect(
      prisma.assignment_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
    });
    expect(
      prisma.class_subjects.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, teacher_id: TEACHER });
    for (const model of [
      'assignment_versions',
      'assignment_publications',
    ] as const) {
      expect(tx[model].create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        assignment_id: ASSIGNMENT,
      });
    }
    for (const model of [
      'assignment_audience_members',
      'assignment_deliveries',
    ] as const) {
      for (const row of tx[model].createMany.mock.calls[0][0].data as Array<
        Record<string, unknown>
      >) {
        expect(row).toMatchObject({
          tenant_id: TENANT,
          organization_id: ORG,
          publication_id: PUBLICATION,
        });
      }
    }
    expect(tx.lms_assignments.updateMany.mock.calls[0][0].where).toEqual({
      id: ASSIGNMENT,
      tenant_id: TENANT,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
    });
  });

  it('BP-BLUEPRINT-0653-001 FR-014: the publish DTO requires a uuid intent and a non-negative integer base version, and delivery lists are capped at 100', async () => {
    const bad = await validate(
      plainToInstance(LmsAssignmentJourneyPublishDto, {
        intent_id: 'nope',
        version: -1,
      }),
    );
    expect(bad.map((e) => e.property).sort()).toEqual(['intent_id', 'version']);
    expect(
      await validate(
        plainToInstance(LmsAssignmentJourneyPublishDto, publishDto),
      ),
    ).toEqual([]);
    const { prisma, service } = setup();
    prisma.assignment_publications.findFirst.mockResolvedValue({
      id: PUBLICATION,
    });
    prisma.assignment_deliveries.findMany.mockResolvedValue([]);
    await service.listDeliveries(TENANT, TEACHER, ASSIGNMENT, PUBLICATION, {
      limit: 5000,
    });
    const args = prisma.assignment_deliveries.findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      publication_id: PUBLICATION,
    });
  });

  it('BP-BLUEPRINT-0653-001 FR-014: the publish route is idempotent through the Idempotency-Key header or an intent-derived key', async () => {
    const { tx, service } = setup();
    await service.publish(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      publishDto,
      'client-key-12345',
    );
    expect(
      tx.assignment_publications.create.mock.calls[0][0].data.idempotency_key,
    ).toBe('client-key-12345');
    const derived = setup();
    await derived.service.publish(TENANT, TEACHER, ASSIGNMENT, publishDto);
    expect(
      derived.tx.assignment_publications.create.mock.calls[0][0].data
        .idempotency_key,
    ).toBe(`intent:${INTENT}`);
    // OpenAPI/DTO metadata is proven in lms-assignment-journey-proof-http.spec.ts.
  });
});

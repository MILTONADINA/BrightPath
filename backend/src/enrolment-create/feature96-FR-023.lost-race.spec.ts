/**
 * Feature 96 FR-023: a membership create whose attempts ran out answers 409
 * with nothing written, unless the winner of the race was this very intent,
 * whose result is then returned.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { EnrolmentCreateService } from './enrolment-create.service';
import { enrolmentRequestDigest } from './enrolment-create-helper';
import * as grants from './enrolment-grant-scope.helper';

const dto = {
  organization_id: randomUUID(),
  learner_id: randomUUID(),
  cohort_version_id: randomUUID(),
  effective_from: '2026-01-05',
  prerequisite_record_id: randomUUID(),
  intent_id: randomUUID(),
};

const conflict = () =>
  new Prisma.PrismaClientKnownRequestError('write conflict', {
    code: 'P2034',
    clientVersion: 'test',
  });

function serviceWith(winner: Record<string, unknown> | null) {
  const prisma = {
    $transaction: jest.fn().mockRejectedValue(conflict()),
    enrolment_memberships: {
      findFirst: jest.fn().mockResolvedValue(winner),
    },
  };
  return {
    prisma,
    service: new EnrolmentCreateService(prisma as never),
  };
}

describe('BP-ENROLMENT-CREATE-001 FR-023: a lost race', () => {
  const tenantId = randomUUID();
  beforeAll(() => {
    jest.spyOn(grants, 'enrolmentGrantScope').mockResolvedValue({
      tenantWide: false,
      organizationIds: [dto.organization_id],
    });
  });
  afterAll(() => jest.restoreAllMocks());

  it('runs SERIALIZABLE three times, then answers 409 with nothing written', async () => {
    const { prisma, service } = serviceWith(null);
    await expect(
      service.create(tenantId, randomUUID(), dto),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
    for (const [, options] of prisma.$transaction.mock.calls) {
      expect(options).toEqual({ isolationLevel: 'Serializable' });
    }
  });

  it('returns the winner of its own intent', async () => {
    const winner = {
      id: randomUUID(),
      learner_id: dto.learner_id,
      effective_from: new Date('2026-01-05T00:00:00Z'),
      created_at: new Date(),
      request_digest: enrolmentRequestDigest(dto),
    };
    const { service } = serviceWith(winner);
    await expect(
      service.create(tenantId, randomUUID(), dto),
    ).resolves.toMatchObject({ learner_id: dto.learner_id });
  });

  it('refuses an intent the winner used for a different request', async () => {
    const { service } = serviceWith({ request_digest: 'x'.repeat(64) });
    await expect(
      service.create(tenantId, randomUUID(), dto),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_INTENT_REUSED' },
    });
  });
});

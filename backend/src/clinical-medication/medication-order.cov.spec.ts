import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ClinicalMedicationOrderService } from './medication-order.service';
import { RecordMedicationOrderDto } from './dto/record-medication-order.dto';
import type { PrismaService } from '../prisma/prisma.service';

const SCOPE = { tenantWide: false, organizationIds: ['school-a'] };
const dto = Object.assign(new RecordMedicationOrderDto(), {
  learner_id: 'stu-a',
  intent_id: '11111111-1111-4111-8111-111111111111',
  medication_ref: 'med-1',
  dose_instruction_ref: 'dose-1',
  safety_review_ref: 'safety-1',
});

function build(createError: unknown) {
  const prisma = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'stu-a', organization_id: 'school-a' }),
    },
    clinical_medication_orders: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockRejectedValue(createError),
    },
  };
  const service = new ClinicalMedicationOrderService(
    prisma as unknown as PrismaService,
    { prescriberHasAuthority: jest.fn().mockResolvedValue(true) },
  );
  return { prisma, service };
}

describe('ClinicalMedicationOrderService unique-key race', () => {
  it('maps a P2002 lost race to an intent conflict', async () => {
    const err = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const { service, prisma } = build(err);
    await expect(
      service.record('tenant-1', 'doc-1', SCOPE, dto),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1' }),
      }),
    );
  });

  it('rethrows any other create failure unchanged', async () => {
    const boom = new Error('connection reset');
    const { service } = build(boom);
    await expect(service.record('tenant-1', 'doc-1', SCOPE, dto)).rejects.toBe(
      boom,
    );
    const other = new Prisma.PrismaClientKnownRequestError('fk', {
      code: 'P2003',
      clientVersion: 'x',
    });
    await expect(
      build(other).service.record('tenant-1', 'doc-1', SCOPE, dto),
    ).rejects.toBe(other);
  });
});

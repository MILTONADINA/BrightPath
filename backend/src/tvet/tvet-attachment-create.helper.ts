import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { resolveAttachmentCreateData } from './tvet-attachments.helpers';

type CreateData = Awaited<ReturnType<typeof resolveAttachmentCreateData>>;

export function createIndustryAttachmentOnce(
  prisma: PrismaService,
  createData: CreateData,
) {
  return withNaturalKeyLock(
    prisma,
    'industry-attachment',
    [
      createData.tenant_id,
      createData.enrollment_id,
      createData.company_name,
      createData.start_date,
    ],
    async (tx) => {
      const existing = await tx.industry_attachments.findFirst({
        where: {
          tenant_id: createData.tenant_id,
          enrollment_id: createData.enrollment_id,
          company_name: createData.company_name,
          start_date: createData.start_date,
          status: { notIn: ['completed', 'rejected', 'cancelled'] },
        },
      });
      if (existing) return existing;
      return tx.industry_attachments.create({ data: createData });
    },
  );
}

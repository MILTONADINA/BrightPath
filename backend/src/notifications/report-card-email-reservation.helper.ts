import { Prisma } from '@prisma/client';
import { beforeWrite } from '../common/errors/before-write.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';

type Reservation = {
  tenantId: string;
  studentId: string;
  termId: string;
  recipientEmail: string;
  recipientName: string;
  sentBy: string;
};

/** Reserve one delivery attempt before rendering or sending its attachment. */
export function reserveReportCardEmail(
  prisma: PrismaService,
  input: Reservation,
  /** Runs after the lock, before anything is read or written. */
  stillAllowed: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  return withNaturalKeyLock(
    prisma,
    'report-card-email',
    [input.tenantId, input.studentId, input.termId, input.recipientEmail],
    async (tx: Prisma.TransactionClient) => {
      await beforeWrite(() => stillAllowed(tx));
      const prior = await tx.report_card_email_log.findFirst({
        where: {
          tenant_id: input.tenantId,
          student_id: input.studentId,
          term_id: input.termId,
          recipient_email: input.recipientEmail,
          status: { in: ['queued', 'sent'] },
          created_at: { gte: new Date(Date.now() - 5 * 60 * 1000) },
        },
        orderBy: { created_at: 'desc' },
        select: { id: true, status: true },
      });
      if (prior) return { log: prior, reserved: false as const };
      const log = await tx.report_card_email_log.create({
        data: {
          tenant_id: input.tenantId,
          student_id: input.studentId,
          term_id: input.termId,
          recipient_email: input.recipientEmail,
          recipient_name: input.recipientName,
          status: 'queued',
          sent_by: input.sentBy,
        },
      });
      return { log, reserved: true as const };
    },
  );
}

import { ConflictException } from '@nestjs/common';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';

interface NotificationTemplateWrite {
  name: string;
  subject: string | null;
  body: string;
  channel: string;
}

/** Database-serialized, notification-namespace-only template upsert. */
export function writeNotificationTemplate(
  prisma: PrismaService,
  tenantId: string,
  input: NotificationTemplateWrite,
) {
  const name = input.name.trim();
  return withNaturalKeyLock(
    prisma,
    'notification-template',
    [tenantId, name.toLowerCase()],
    async (tx) => {
      const existing = await tx.message_templates.findFirst({
        where: {
          tenant_id: tenantId,
          category: 'notification',
          name: exactInsensitive(name),
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      const data = {
        subject: input.subject,
        body: sanitizeStoredRichContent(input.body),
        channel: [input.channel],
        category: 'notification',
        updated_at: new Date(),
      };
      if (!existing) {
        return tx.message_templates.create({
          data: { tenant_id: tenantId, name, ...data },
        });
      }
      const updated = await tx.message_templates.updateMany({
        where: {
          id: existing.id,
          tenant_id: tenantId,
          category: 'notification',
        },
        data,
      });
      if (updated.count !== 1) {
        throw new ConflictException('Template changed during save');
      }
      const row = await tx.message_templates.findFirst({
        where: {
          id: existing.id,
          tenant_id: tenantId,
          category: 'notification',
        },
      });
      if (!row) throw new ConflictException('Template changed during save');
      return row;
    },
  );
}

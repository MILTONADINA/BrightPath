import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { CreateSchoolGroupDto } from './dto/create-school-group.dto';
import { lockCurrentOwner } from './owner-lifecycle.helper';
import {
  lifecycleRequestDigest,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';

// PROVISIONAL: groups are administrative roots directly in the tenant, never
// children of a school. The audit fact binds the intent under the same lock.
export function createSchoolGroup(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  dto: CreateSchoolGroupDto,
) {
  const intent = dto.intent_id.toLowerCase();
  const digest = lifecycleRequestDigest('GROUP_CREATE', {
    tenantId,
    actorUserId,
    name: dto.name,
  });
  return withNaturalKeyLock(
    prisma,
    'school-group',
    [tenantId, intent],
    async (tx) => {
      const prior = await beforeWrite(async () => {
        await lockCurrentOwner(tx, tenantId, actorUserId);
        const row = await tx.audit_logs.findFirst({
          where: {
            tenant_id: tenantId,
            action: 'GROUP_CREATE',
            resource_type: 'organization',
            changes: { path: ['intent_id'], equals: intent },
          },
          select: { resource_id: true, changes: true, user_id: true },
        });
        if (!row) return null;
        if (
          row.user_id !== actorUserId ||
          !row.resource_id ||
          !row.changes ||
          typeof row.changes !== 'object' ||
          Array.isArray(row.changes) ||
          row.changes.request_digest !== digest
        ) {
          throw new DomainException(
            ErrorCode.LIFECYCLE_INTENT_CONFLICT,
            'Group intent already used',
          );
        }
        return { id: row.resource_id };
      });
      if (prior) return prior;
      const group = await tx.organizations.create({
        data: {
          tenant_id: tenantId,
          type: 'group',
          parent_organization_id: null,
          name: dto.name.trim(),
          is_active: true,
        },
        select: { id: true },
      });
      await writeLifecycleAudit(tx, {
        tenantId,
        actorUserId,
        action: 'GROUP_CREATE',
        resourceType: 'organization',
        resourceId: group.id,
        changes: { intent_id: intent, request_digest: digest },
      });
      return group;
    },
  );
}

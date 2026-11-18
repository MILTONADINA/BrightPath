import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { BULK_IMPORT_AUTHORIZING_ROLES } from '../onboarding/inviter-authorizing-roles';
import { PrismaService } from '../prisma/prisma.service';
import type { BulkImportRequestDto } from './dto/bulk-import.dto';
import { validateAndPrepareBulkImport } from './bulk-import-validation.helper';
import { operationalSchoolWhere } from '../common/operational-school-scope.helper';

const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;

export function assertBulkImportRequestSize(dto: BulkImportRequestDto): void {
  if (Buffer.byteLength(JSON.stringify(dto), 'utf8') > MAX_PAYLOAD_BYTES) {
    throw new BadRequestException('Import payload exceeds the 2 MiB API limit');
  }
}

export async function prepareBulkImport(
  prisma: PrismaService,
  dto: BulkImportRequestDto,
  tenantId: string,
  actorId: string,
  scope: ActorOrganizationScope,
) {
  assertBulkImportRequestSize(dto);
  if (!tenantId || !actorId) {
    throw new ForbiddenException('Import tenant and actor are required');
  }
  if (dto.entityType === 'staff' && dto.rows.length > 100) {
    throw new BadRequestException('Staff imports are limited to 100 rows');
  }
  assertScopeCoversOrganization(scope, dto.organizationId, 'that organization');
  const organization = await prisma.organizations.findFirst({
    where: operationalSchoolWhere(tenantId, dto.organizationId),
    select: { id: true },
  });
  if (!organization) {
    throw new NotFoundException('Active operational school not found');
  }
  const result = validateAndPrepareBulkImport(
    dto,
    await resolveTenantLocalDate(prisma, tenantId),
  );
  const roles =
    dto.entityType === 'students'
      ? ['student']
      : [
          ...new Set(
            result.prepared
              .map((row) => (row.data as { role?: string }).role)
              .filter((role): role is string => Boolean(role)),
          ),
        ];
  for (const role of roles) {
    await assertInviterCanGrant(
      prisma,
      tenantId,
      actorId,
      role,
      dto.organizationId,
      BULK_IMPORT_AUTHORIZING_ROLES,
    );
  }
  return result;
}

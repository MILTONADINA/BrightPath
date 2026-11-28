import { PrismaService } from '../prisma/prisma.service';
import { operationalSchoolExists } from '../common/operational-school-scope.helper';
import { webhookNotFound } from './integrations-webhooks.helper';

/** Moved unchanged from IntegrationsWebhooksService (receiver only). */
export async function assertWebhookSchool(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  if (!(await operationalSchoolExists(prisma, tenantId, organizationId))) {
    throw webhookNotFound();
  }
}

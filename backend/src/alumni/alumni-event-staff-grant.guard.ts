import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { hasCapability } from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  notFound,
  resolveStaffActor,
} from './alumni-onboarding-events-contribution.helper';

/**
 * OP-DEDUP-FU-ALUMNI-GRANT: the removed feature 48 publish handler required
 * the `alumni.event.publish` staff grant from the deny-by-default resolver.
 * Both handlers publish into `alumni_event_publications`, so the survivor
 * enforces it too. The school is derived from the tenant-scoped event record,
 * never from the body or query; an unknown or foreign event answers 404.
 */
@Injectable()
export class AlumniEventPublishGrantGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<RoleScopedRequest & { params?: Record<string, string> }>();
    const tenantId = req.user?.tenant_id;
    const eventId = req.params?.id;
    if (!tenantId || !eventId) throw notFound();
    const event = await this.prisma.alumni_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!event?.organization_id) throw notFound();
    const actor = await resolveStaffActor(
      req,
      event.organization_id,
      this.grants,
    );
    if (!hasCapability(actor.capabilities, 'alumni.event.publish')) {
      throw new DomainException(
        ErrorCode.ALUMNI_CAPABILITY_MISSING,
        'Missing alumni.event.publish.',
      );
    }
    return true;
  }
}

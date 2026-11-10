import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LeafScope } from './activities-facts.port';
import { resolveLeafScope } from './activities-leaf.helper';

/** Controller-side resolver: tenant from the verified token, leaf from the actor's school capability. */
@Injectable()
export class ActivitiesLeafScopeService {
  constructor(private readonly prisma: PrismaService) {}

  resolve(tenantId: string, actorUserId: string): Promise<LeafScope> {
    return resolveLeafScope(this.prisma, tenantId, actorUserId);
  }
}

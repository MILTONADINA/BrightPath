import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { securityGrantSchool } from './security-grant-school.helper';
import {
  resolveSecurityActor,
  type SecurityActor,
} from './security-operations.helper';

/**
 * Resolves the verified principal to its tenant and ADR-006 leaf school for
 * every feature-33 request (live re-check: a principal moved out of the school
 * or tenant loses the scope on the very next call).
 */
@Injectable()
export class SecurityActorService {
  constructor(private readonly prisma: PrismaService) {}

  resolve(
    user: { sub?: string; tenant_id?: string } | undefined,
  ): Promise<SecurityActor> {
    return resolveSecurityActor(this.prisma, user, (tenantId, userId, chosen) =>
      securityGrantSchool(this.prisma, tenantId, userId, chosen),
    );
  }
}

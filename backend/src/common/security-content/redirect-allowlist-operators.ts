import { Injectable } from '@nestjs/common';
import { holdsLivePlatformOperator } from '../../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  PlatformOperatorPort,
  PlatformRecordFamily,
} from './governed-record.helper';

/**
 * Feature 33 FR-032 (J199): the platform operator port bound to the existing
 * live platform-operator grant (INV-AUTHZ-044): a tenant-less account with a
 * live PLATFORM grant, read on every call. Draft and approve are the same
 * grant; the drafter is refused at publication (self-approval).
 */
@Injectable()
export class OperatorGrantPlatformOperators implements PlatformOperatorPort {
  constructor(private readonly prisma: PrismaService) {}

  mayDraft(_family: PlatformRecordFamily, personId: string): Promise<boolean> {
    return holdsLivePlatformOperator(this.prisma, personId);
  }

  mayApprove(
    _family: PlatformRecordFamily,
    personId: string,
  ): Promise<boolean> {
    return holdsLivePlatformOperator(this.prisma, personId);
  }
}

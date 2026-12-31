import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  TERTIARY_ATTENDANCE_OPERATION_KEY,
  TertiaryAttendanceAdmissionService,
  type TertiaryAttendanceOperationMetadata,
} from './tertiary-attendance-admission.service';
import { heldTertiaryAttendance } from './tertiary-attendance-held.helper';

/**
 * Runs after SupabaseGuard + RolesGuard and BEFORE the ValidationPipe, so a
 * disabled operation answers one denial before any DTO validation, domain read
 * or store call. The stored grant decides (feature 30 FR-072), never the role
 * RolesGuard let through; the request leaves with exactly the schools and ids
 * held, which the services check again. A step-up refusal is thrown here,
 * before any idempotency claim. A route with no declared operation is refused.
 */
@Injectable()
export class TertiaryAttendanceAdmissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly admission: TertiaryAttendanceAdmissionService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const meta =
      this.reflector.getAllAndOverride<TertiaryAttendanceOperationMetadata>(
        TERTIARY_ATTENDANCE_OPERATION_KEY,
        [context.getHandler(), context.getClass()],
      );
    const operation: string = meta?.operation ?? 'undeclared';
    this.admission.assertEnabled(operation, meta?.method);
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const rows = await heldTertiaryAttendance(this.prisma, request, operation);
    if (rows.length === 0) this.admission.denyGrant(operation);
    request.authorizedRoleRows = rows;
    request.authorizedRoles = [...new Set(rows.map((row) => row.role))];
    request.organizationScope = {
      tenantWide: false,
      organizationIds: [...new Set(rows.map((row) => row.organization_id!))],
    };
    return true;
  }
}

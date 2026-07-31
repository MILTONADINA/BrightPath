import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertActivePrincipalMember } from '../common/principal-transfer-member.guard';

@Injectable()
export class PlatformTransfersService {
  private readonly logger = new Logger(PlatformTransfersService.name);

  constructor(private prisma: PrismaService) {}

  async getTransferRequests() {
    const requests = await this.prisma.principal_transfer_requests.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        tenants: { select: { name: true } },
        users_principal_transfer_requests_from_principal_idTousers: {
          select: { email: true },
        },
        users_principal_transfer_requests_to_principal_idTousers: {
          select: { email: true },
        },
      },
      take: 100,
    });

    const profileResults = await this.prisma.profiles.findMany({
      where: {
        id: {
          in: [
            ...requests.map((r) => r.from_principal_id),
            ...requests.map((r) => r.to_principal_id),
          ],
        },
      },
      select: { id: true, full_name: true, email: true },
      take: 200,
    });

    const profileMap = new Map(profileResults.map((p) => [p.id, p]));

    return requests.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      tenant_name: r.tenants?.name || 'Unknown',
      from_principal_id: r.from_principal_id,
      to_principal_id: r.to_principal_id,
      from_principal: profileMap.get(r.from_principal_id) || {
        full_name: 'Unknown',
        email:
          r.users_principal_transfer_requests_from_principal_idTousers?.email ||
          '',
      },
      to_principal: profileMap.get(r.to_principal_id) || {
        full_name: 'Unknown',
        email:
          r.users_principal_transfer_requests_to_principal_idTousers?.email ||
          '',
      },
      reason: r.reason,
      effective_date: r.effective_date,
      status: r.status,
      approved_by: r.approved_by,
      approved_at: r.approved_at,
      created_at: r.created_at,
    }));
  }

  async reviewTransferRequest(
    requestId: string,
    action: 'approve' | 'reject',
    reviewerId: string,
    _rejectionReason?: string,
  ) {
    const request = await this.prisma.principal_transfer_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Transfer request not found');
    }

    if (request.status !== 'pending') {
      throw new BadRequestException(
        'Transfer request has already been reviewed',
      );
    }

    const newStatus = action === 'approve' ? 'approved' : 'rejected';

    // On approval, confirm the source user actually holds a principal role at
    // this tenant before swapping it — otherwise the "transfer" silently just
    // grants the target a principal role with no basis.
    if (action === 'approve') {
      const sourceRole = await this.prisma.user_roles.findFirst({
        where: {
          user_id: request.from_principal_id,
          role: { contains: 'principal' },
          tenant_id: request.tenant_id,
        },
        select: { id: true },
      });
      if (!sourceRole) {
        throw new BadRequestException(
          'Source user is not currently a principal of this tenant',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      // TOCTOU: the pending check above is advisory. Guard the flip atomically
      // — updateMany where status:'pending'. count===0 => a concurrent review
      // already claimed it between read and write -> 409, BEFORE the role swap
      // (no double-review racing the role swap).
      const claim = await tx.principal_transfer_requests.updateMany({
        where: { id: requestId, status: 'pending' },
        data: {
          status: newStatus,
          approved_by: reviewerId,
          approved_at: new Date(),
        },
      });
      if (claim.count === 0) {
        throw new ConflictException(
          'Transfer request has already been reviewed',
        );
      }

      if (action === 'approve') {
        await assertActivePrincipalMember(
          tx,
          request.tenant_id,
          request.to_principal_id,
          'Target',
        );
        await tx.user_roles.deleteMany({
          where: {
            user_id: request.from_principal_id,
            role: { contains: 'principal' },
            tenant_id: request.tenant_id,
          },
        });

        await tx.user_roles.create({
          data: {
            user_id: request.to_principal_id,
            role: 'principal',
            tenant_id: request.tenant_id,
          },
        });

        try {
          await tx.$executeRaw`
            INSERT INTO role_assignment_audit (tenant_id, user_id, role, action, granted_by, reason)
            VALUES (
              ${request.tenant_id}::uuid,
              ${request.to_principal_id}::uuid,
              'principal',
              'granted',
              ${reviewerId}::uuid,
              ${`Principal transfer approved: ${request.reason}`}
            )
          `;
        } catch (e) {
          this.logger.warn('Failed to record audit log', e);
        }
      }
    });

    return {
      success: true,
      status: newStatus,
      message:
        action === 'approve'
          ? 'Transfer approved - principal role has been transferred'
          : 'Transfer rejected',
    };
  }
}

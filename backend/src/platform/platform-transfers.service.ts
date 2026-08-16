import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { decidePrincipalTransfer } from '../organization/principal-transfer-transition.helper';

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

    const newStatus = await decidePrincipalTransfer(
      this.prisma,
      request,
      reviewerId,
      action === 'approve',
    );

    return {
      success: true,
      status: newStatus,
      message:
        action === 'approve' && newStatus === 'scheduled'
          ? 'Transfer approved and scheduled for its effective date'
          : action === 'approve'
            ? 'Transfer approved - principal role has been transferred'
          : 'Transfer rejected',
    };
  }
}

import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { decidePrincipalTransfer } from '../organization/principal-transfer-transition.helper';
import { TransferRequestStatusFilter } from './dto/transfer-requests-query.dto';
import { listPlatformTransferRequests } from './platform-transfer-list.helper';
import { PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

@Injectable()
export class PlatformTransfersService {
  constructor(private prisma: PrismaService) {}

  getTransferRequests(
    limit?: number,
    after?: string,
    status?: TransferRequestStatusFilter,
  ) {
    return listPlatformTransferRequests(this.prisma, limit, after, status);
  }

  async reviewTransferRequest(
    requestId: string,
    tenantId: string,
    action: 'approve' | 'reject',
    reviewerId: string,
    _rejectionReason?: string,
  ) {
    // The request row is tenant-owned; the platform admin names the tenant and
    // the lookup is predicated on { id, tenant_id } so a request belonging to
    // another tenant answers 404 rather than revealing it exists.
    const request = await this.prisma.principal_transfer_requests.findUnique({
      where: { id: requestId, tenant_id: tenantId },
      omit: PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT,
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

import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { AddRecipientsDto } from './dto/communications.dto';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import { auditComm, commTenantOrThrow } from './comm-admin.access';

export function attachCommunicationRecipients(
  recipients: CommunicationsRecipientsService,
  audit: AuditService,
  req: Request,
  dto: AddRecipientsDto,
) {
  const tenantId = commTenantOrThrow(req);
  auditComm(
    audit,
    req,
    'UPDATE',
    'Communication',
    'recipients',
    dto.communicationId,
  );
  return recipients.attach(tenantId, dto.communicationId, dto.recipients);
}

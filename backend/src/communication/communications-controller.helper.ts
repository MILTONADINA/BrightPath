import { AuditService } from '../audit/audit.service';
import { AddRecipientsDto } from './dto/communications.dto';
import type { SendEmailDto } from './dto/communications.dto';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import { EmailService } from './email/email.service';
import { relayCommunicationEmail } from './communications-email-relay.helper';
import { auditComm, commTenantOrThrow } from './comm-admin.access';
import {
  communicationActorFromRequest,
  type CommunicationActorContext,
  type CommunicationScopedRequest,
} from './communication-actor-scope.helper';

export function actorFor(
  req: CommunicationScopedRequest,
): CommunicationActorContext {
  return communicationActorFromRequest(req);
}

export function attachCommunicationRecipients(
  recipients: CommunicationsRecipientsService,
  audit: AuditService,
  req: CommunicationScopedRequest,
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
  return recipients.attach(
    tenantId,
    dto.communicationId,
    dto.recipients,
    communicationActorFromRequest(req),
  );
}

export async function sendEmail(
  recipients: CommunicationsRecipientsService,
  email: EmailService,
  audit: AuditService,
  req: CommunicationScopedRequest,
  dto: SendEmailDto,
) {
  const tenantId = commTenantOrThrow(req);
  const actor = communicationActorFromRequest(req);
  const recipientEmail = await recipients.resolveAuthorizedEmail(
    tenantId,
    {
      recipient_id: dto.recipient_id,
      recipient_type: dto.recipient_type,
    },
    actor,
  );
  auditComm(audit, req, 'CREATE', 'Email', 'relay');
  return relayCommunicationEmail(email, recipientEmail, dto);
}

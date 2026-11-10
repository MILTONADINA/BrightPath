import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttestLogbookEntryDto } from './dto/logbook-attest.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { attestLogbookEntry } from './tvet-logbook-attest.helper';

/** feature-92 FR-007: attributable attestation of an exact log entry version. */
@Injectable()
export class TvetLogbookAttestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  attest(
    entryId: string,
    ctx: AttachmentOwnershipContext,
    input: AttestLogbookEntryDto,
  ) {
    return attestLogbookEntry(this.prisma, this.audit, {
      entryId,
      tenantId: ctx.tenantId,
      ctx,
      input,
    });
  }
}

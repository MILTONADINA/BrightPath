import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AttachLogbookEvidenceDto,
  CorrectLogbookEntryDto,
} from './dto/logbook-evidence.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { correctLogbookEntry } from './tvet-logbook-correct.helper';
import { attachLogbookEvidence } from './tvet-logbook-evidence.helper';

/** feature-92 FR-008: quarantined log evidence and superseding corrections. */
@Injectable()
export class TvetLogbookEvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  attachEvidence(
    entryId: string,
    ctx: AttachmentOwnershipContext,
    input: AttachLogbookEvidenceDto,
  ) {
    return attachLogbookEvidence(this.prisma, this.audit, {
      entryId,
      ctx,
      input,
    });
  }

  correct(
    entryId: string,
    ctx: AttachmentOwnershipContext,
    input: CorrectLogbookEntryDto,
  ) {
    return correctLogbookEntry(this.prisma, this.audit, {
      entryId,
      ctx,
      input,
    });
  }
}

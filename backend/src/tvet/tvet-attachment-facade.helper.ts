import {
  AttachmentCreateInput,
  AttachmentOwnershipContext,
} from './tvet-attachments.helpers';
import {
  AttachmentUpdateInput,
  TvetAttachmentsService,
} from './tvet-attachments.service';
import {
  AddLogbookEntryInput,
  TvetLogbookService,
  UpdateLogbookEntryInput,
} from './tvet-logbook.service';
import { TvetOrganizationCaller } from './tvet-organization-scope.helper';
import { ApproveAttachmentDto } from './dto/approve-attachment.dto';
import { StartAttachmentDto } from './dto/placement-plan.dto';

/** Attachment/logbook delegation extracted from TvetService's public facade. */
export class TvetAttachmentFacadeHelper {
  constructor(
    protected readonly attachments: TvetAttachmentsService,
    protected readonly logbook: TvetLogbookService,
  ) {}

  createAttachment(
    data: AttachmentCreateInput,
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.createAttachment(data, caller);
  }

  findAttachments(
    tenantId: string,
    filters?: {
      studentId?: string;
      status?: string;
      supervisorId?: string;
      upcoming?: boolean;
      ongoing?: boolean;
    },
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.findAttachments(tenantId, filters, caller);
  }

  findAttachmentById(
    id: string,
    tenantId: string,
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.findAttachmentById(id, tenantId, caller);
  }

  updateAttachment(
    id: string,
    tenantId: string,
    data: AttachmentUpdateInput,
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.updateAttachment(id, tenantId, data, caller);
  }

  approveAttachment(
    id: string,
    tenantId: string,
    approverId: string,
    input: ApproveAttachmentDto,
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.approveAttachment(
      id,
      tenantId,
      approverId,
      input,
      caller,
    );
  }

  startAttachment(
    id: string,
    tenantId: string,
    actorId: string,
    input: StartAttachmentDto,
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.startAttachment(
      id,
      tenantId,
      actorId,
      input,
      caller,
    );
  }

  completeAttachment(
    id: string,
    tenantId: string,
    evaluationScore: number,
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.completeAttachment(
      id,
      tenantId,
      evaluationScore,
      caller,
    );
  }

  gradeAttachment(
    id: string,
    tenantId: string,
    scores: {
      industry_supervisor_score: number;
      institution_assessor_score: number;
    },
    caller?: TvetOrganizationCaller,
  ) {
    return this.attachments.gradeAttachment(id, tenantId, scores, caller);
  }

  addLogbookEntry(
    data: AddLogbookEntryInput,
    owner: AttachmentOwnershipContext,
  ) {
    return this.logbook.addLogbookEntry(data, owner);
  }

  findLogbookEntries(
    attachmentId: string,
    owner: AttachmentOwnershipContext | string = '',
  ) {
    return this.logbook.findLogbookEntries(attachmentId, owner);
  }

  updateLogbookEntry(
    id: string,
    data: UpdateLogbookEntryInput,
    owner: AttachmentOwnershipContext,
  ) {
    return this.logbook.updateLogbookEntry(id, data, owner);
  }

  approveLogbookEntry(
    id: string,
    approverId: string,
    owner: AttachmentOwnershipContext | string,
  ) {
    return this.logbook.approveLogbookEntry(id, approverId, owner);
  }
}

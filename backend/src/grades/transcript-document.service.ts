import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { GradesTranscriptService } from './grades-transcript.service';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { MinimizedTranscriptDto } from './dto/transcript-issuer.dto';
import { TranscriptReadinessService } from './transcript-readiness.service';
import {
  TranscriptIssuerSchemaService,
  requireValidSchema,
} from './transcript-issuer-schema.service';
import {
  minimizeTranscriptDocument,
  TranscriptMinimizationError,
} from './transcript-minimization.helper';

/**
 * FR-011 / US-90.6: issues the transcript document for one issuer. The data is
 * read from the grade record; the document carries only the fields the issuer's
 * approved schema allows. No approved schema means no document.
 */
@Injectable()
export class TranscriptDocumentService {
  constructor(
    private readonly transcripts: GradesTranscriptService,
    private readonly schemas: TranscriptIssuerSchemaService,
    private readonly audit: AuditService,
    private readonly readiness: TranscriptReadinessService,
  ) {}

  async issueMinimizedDocument(
    tenantId: string,
    caller: GradeReadCaller,
    dto: MinimizedTranscriptDto,
  ) {
    // FR-001: every authority an official transcript needs, checked before any read.
    await this.readiness.assertReady(
      tenantId,
      'official_transcript',
      dto.issuer_id,
    );
    const schema = requireValidSchema(
      await this.schemas.findLatestApproved(tenantId, dto.issuer_id),
    );
    const transcript = await this.transcripts.generateTranscript(
      dto.student_id,
      tenantId,
      caller,
    );
    const minimized = minimizeOrRefuse({
      source: buildTranscriptSource(transcript),
      approvedSchema: schema,
      requestedFields: dto.requested_fields,
    });
    await this.audit.logAwait({
      tenantId,
      userId: caller.userId,
      action: 'READ',
      resourceType: 'TranscriptDocument',
      resourceId: dto.student_id,
      changes: {
        issuer_id: schema.issuer_id,
        schema_version: schema.schema_version,
        omitted_fields: minimized.omitted_fields,
      },
    });
    return {
      issuer_id: schema.issuer_id,
      schema_version: schema.schema_version,
      document: minimized.document,
      omitted_fields: minimized.omitted_fields,
    };
  }
}

/** Minimize, mapping a helper refusal (no schema, bad allowlist) to a coded 422. */
function minimizeOrRefuse(
  input: Parameters<typeof minimizeTranscriptDocument>[0],
): ReturnType<typeof minimizeTranscriptDocument> {
  try {
    return minimizeTranscriptDocument(input);
  } catch (error) {
    if (error instanceof TranscriptMinimizationError) {
      throw new UnprocessableEntityException({
        code: error.code,
        message: error.message,
      });
    }
    throw error;
  }
}

/**
 * The fields the grade record can supply. Fields with no source here (for example
 * cumulative_gpa, credits_earned, completion_status, programme_name) are absent, so
 * minimization cannot emit them even when an approved schema allows them.
 */
function buildTranscriptSource(transcript: {
  student: { first_name: string; last_name: string; admission_number: string };
  generatedAt: Date;
  history: unknown;
}): Record<string, unknown> {
  return {
    learner_name:
      `${transcript.student.first_name} ${transcript.student.last_name}`.trim(),
    student_number: transcript.student.admission_number,
    courses: transcript.history,
    issue_date: transcript.generatedAt.toISOString(),
  };
}

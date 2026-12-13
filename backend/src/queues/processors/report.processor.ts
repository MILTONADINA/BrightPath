import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { isProfileAdmitted } from '../job-gate.helper';
import { QUEUE_NAMES } from '../queue.constants';
import { assertReportExportAdmitted } from '../report-export-policy.helper';
import { SIGNED_URL_MAX_TTL_SECONDS } from '../../storage/signed-url-lifetime.helper';
import { QueueJob } from './queue-job.interface';
import { ReportCardsService } from '../../academic/report-cards/report-cards.service';
import { createClient } from '@supabase/supabase-js';
import {
  ReportDeliveryFile,
  ReportDeliveryResult,
} from '../report-delivery-result';

/** Job data types for type safety */
interface GenerateReportCardData {
  studentId: string;
  termId: string;
  tenantId: string;
}

interface GenerateBulkReportsData {
  classId: string;
  termId: string;
  tenantId: string;
}

/** Legacy signing remains bounded even behind the closed export policy. */
const REPORT_CARD_URL_TTL_SECONDS = SIGNED_URL_MAX_TTL_SECONDS;

/**
 * Report Queue Processor
 * Handles report card generation; uploads to Supabase Storage for
 * web-accessible URLs. Invoked by JobDrainService with a job shim
 * `{ name, data }` for each drained `job_queue` row of queue 'report'.
 */
@Injectable()
export class ReportProcessor {
  private readonly logger = new Logger(ReportProcessor.name);
  private readonly supabase: ReturnType<typeof createClient> | null = null;

  constructor(private readonly reportCardsService: ReportCardsService) {
    // Initialize Supabase client for storage
    const supabaseUrl =
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && supabaseKey) {
      this.supabase = createClient(supabaseUrl, supabaseKey);
    } else {
      this.logger.warn(
        'Supabase credentials not configured - reports will be saved locally',
      );
    }
  }

  async process(job: QueueJob): Promise<unknown> {
    assertReportExportAdmitted();
    // OWNER-EXPORT-001: a report job mints a signed URL for a generated
    // document, an export path that the restricted profile does not admit.
    // The drain gate refuses it upstream; refuse here too, before any read.
    if (!isProfileAdmitted(QUEUE_NAMES.REPORT)) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not enabled.',
      );
    }
    this.logger.log(`Processing report job ${String(job.id)}: ${job.name}`);

    try {
      switch (job.name) {
        case 'generate-report-card':
          return await this.generateReportCard(
            job.data as GenerateReportCardData,
          );
        case 'generate-bulk-reports':
          return await this.generateBulkReports(
            job.data as GenerateBulkReportsData,
          );
        default:
          throw new InternalServerErrorException(
            `Unknown job type: ${job.name}`,
          );
      }
    } catch (error) {
      this.logger.error(`Report job ${String(job.id)} failed:`, error);
      throw error;
    }
  }

  private async generateReportCard(
    data: GenerateReportCardData,
  ): Promise<ReportDeliveryResult> {
    this.logger.log(`Generating report card for student ${data.studentId}`);

    const pdfBuffer = await this.reportCardsService.generateReportCard(
      data.studentId,
      data.termId,
      data.tenantId,
    );

    // DETERMINISTIC key (no Date.now()): a retried job re-uploads the SAME
    // path, so upsert:true overwrites in place instead of orphaning a fresh
    // timestamped PII PDF in the private bucket on every retry.
    const filename = `${data.tenantId}/${data.termId}/${data.studentId}.pdf`;

    // Upload to Supabase Storage if available
    if (this.supabase) {
      const { error } = await this.supabase.storage
        .from('report-cards')
        .upload(filename, pdfBuffer, {
          contentType: 'application/pdf',
          upsert: true,
        });

      if (error) {
        // INV-SEC-005: the provider error can name the stored object path, and
        // its text is internal. Log a fixed signal and answer a fixed message.
        this.logger.error('Report card storage upload failed');
        throw new InternalServerErrorException('Storage upload failed');
      }

      // R80 SEC: report cards contain a named student's full marks (PII). Mint a
      // time-limited SIGNED url instead of getPublicUrl so the link is not a
      // permanent, enumerable, world-readable URL — and keeps working once the
      // 'report-cards' bucket is made PRIVATE (owner action). Mirrors R71 files.
      assertReportExportAdmitted();
      const { data: urlData, error: signError } = await this.supabase.storage
        .from('report-cards')
        .createSignedUrl(filename, REPORT_CARD_URL_TTL_SECONDS, {
          download: true,
        });

      // R76: a failed sign previously fell through to pdfUrl='' — the job
      // COMPLETED with a dead download link and was never retried. Throw so the
      // idempotent job (upsert:true upload) retries with backoff, exactly like
      // the upload-error branch above.
      if (signError || !urlData?.signedUrl) {
        this.logger.error(
          'Failed to sign report-card URL:',
          signError ?? 'no signedUrl returned',
        );
        throw new InternalServerErrorException(
          `Report-card URL signing failed: ${signError?.message ?? 'no signedUrl'}`,
        );
      }

      const pdfUrl = urlData.signedUrl;
      this.logger.log(`Report card uploaded: ${filename}`);

      return {
        count: 1,
        urls: [pdfUrl],
        files: [
          {
            studentId: data.studentId,
            storagePath: filename,
            downloadUrl: pdfUrl,
          },
        ],
        pdfUrl,
      };
    } else {
      // Fallback to local storage (for development without Supabase)
      const fs = await import('fs');
      const path = await import('path');

      const uploadsDir = path.join(process.cwd(), 'uploads', 'reports');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const localFilename = `${data.tenantId}-${data.studentId}-${data.termId}.pdf`;
      const filePath = path.join(uploadsDir, localFilename);
      fs.writeFileSync(filePath, pdfBuffer);

      // Return API endpoint URL for local downloads
      const pdfUrl = `/api/reports/download/${localFilename}`;
      this.logger.log(`Report card saved locally: ${pdfUrl}`);

      return {
        count: 1,
        urls: [pdfUrl],
        files: [
          {
            studentId: data.studentId,
            storagePath: localFilename,
            downloadUrl: pdfUrl,
          },
        ],
        pdfUrl,
      };
    }
  }

  private async generateBulkReports(
    data: GenerateBulkReportsData,
  ): Promise<ReportDeliveryResult> {
    this.logger.log(`Generating bulk reports for class ${data.classId}`);

    const results = await this.reportCardsService.generateBulkReportCards(
      data.classId,
      data.termId,
      data.tenantId,
    );

    const urls: string[] = [];
    const files: ReportDeliveryFile[] = [];
    const failedStudentIds: string[] = [];
    let savedCount = 0;

    for (const res of results) {
      // DETERMINISTIC key (no Date.now()): on the JobDrainService retry that a
      // per-student failure triggers below, each student re-uploads the SAME
      // path so upsert:true overwrites — no orphaned report-card PII PDFs
      // accumulate in the private bucket across retries.
      const filename = `${data.tenantId}/${data.termId}/${res.studentId}.pdf`;

      if (this.supabase) {
        const { error } = await this.supabase.storage
          .from('report-cards')
          .upload(filename, res.pdfBuffer, {
            contentType: 'application/pdf',
            upsert: true,
          });

        if (!error) {
          assertReportExportAdmitted();
          // R80 SEC: signed url, not getPublicUrl (PII — see the single path).
          const { data: urlData, error: signError } =
            await this.supabase.storage
              .from('report-cards')
              .createSignedUrl(filename, REPORT_CARD_URL_TTL_SECONDS, {
                download: true,
              });
          if (signError || !urlData?.signedUrl) {
            this.logger.error(
              `Failed to sign report URL for student ${res.studentId}:`,
              signError ?? 'no signedUrl returned',
            );
            throw new InternalServerErrorException(
              `Report-card URL signing failed for student ${res.studentId}: ` +
                `${signError?.message ?? 'no signedUrl'}`,
            );
          }
          urls.push(urlData.signedUrl);
          files.push({
            studentId: res.studentId,
            storagePath: filename,
            downloadUrl: urlData.signedUrl,
          });
          savedCount++;
        } else {
          // R11-09: record the per-student loss; do NOT mark it saved. A failed
          // upload must surface so the job is failed + retried (with backoff),
          // mirroring the single-report path — not silently logged-and-dropped.
          this.logger.error(
            `Failed to upload report for student ${res.studentId}:`,
            error,
          );
          failedStudentIds.push(res.studentId);
        }
      } else {
        // Fallback to local storage. fs.writeFileSync throws on failure, which
        // already propagates and fails the job — keep the same contract here.
        const fs = await import('fs');
        const path = await import('path');

        const uploadsDir = path.join(process.cwd(), 'uploads', 'reports');
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
        }

        const localFilename = `${data.tenantId}-${res.studentId}-${data.termId}.pdf`;
        const filePath = path.join(uploadsDir, localFilename);
        fs.writeFileSync(filePath, res.pdfBuffer);
        const downloadUrl = `/api/reports/download/${localFilename}`;
        urls.push(downloadUrl);
        files.push({
          studentId: res.studentId,
          storagePath: localFilename,
          downloadUrl,
        });
        savedCount++;
      }
    }

    this.logger.log(
      `Generated ${savedCount}/${results.length} report cards` +
        (failedStudentIds.length
          ? ` (${failedStudentIds.length} upload failures)`
          : ''),
    );

    // R11-09: a delivery loss must fail the job (uploads are idempotent via
    // upsert:true, so the backoff retry re-uploads cleanly). Throwing here lets
    // JobDrainService.handleFailure() reschedule/record the failure instead of
    // markCompleted() flipping the row to 'completed' with data silently lost.
    if (failedStudentIds.length > 0) {
      throw new InternalServerErrorException(
        `Bulk report generation: ${failedStudentIds.length}/${results.length} ` +
          `storage uploads failed (students: ${failedStudentIds.join(', ')})`,
      );
    }

    return { count: savedCount, urls, files };
  }
}

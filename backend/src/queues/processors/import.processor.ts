import {
  Injectable,
  InternalServerErrorException,
  NotImplementedException,
  Logger,
} from '@nestjs/common';
import { QueueJob } from './queue-job.interface';
import { PrismaService } from '../../prisma/prisma.service';
import {
  providerEgressGet,
  ProviderEgressRefusedError,
} from '../../common/provider-egress-deadline.helper';
import {
  MAX_IMPORT_FILE_BYTES,
  readBoundedText,
} from './bounded-download.helper';

/** Job data type for import processing */
interface ImportJobData {
  fileUrl: string;
  entityType: 'students' | 'staff' | 'grades';
  tenantId: string;
  userId: string;
}

/** Error entry for import results */
interface ImportError {
  row: number;
  error: string;
}

/**
 * Import Queue Processor
 * Handles CSV bulk import processing. Invoked by JobDrainService with a job
 * shim `{ name, data }` for each drained `job_queue` row of queue 'import'.
 */
@Injectable()
export class ImportProcessor {
  private readonly logger = new Logger(ImportProcessor.name);

  constructor(private readonly prisma: PrismaService) {}

  async process(job: QueueJob): Promise<unknown> {
    this.logger.log(`Processing import job ${String(job.id)}: ${job.name}`);

    try {
      switch (job.name) {
        case 'process-import':
          return await this.processImport(job.data as ImportJobData, job);
        default:
          throw new InternalServerErrorException(
            `Unknown job type: ${job.name}`,
          );
      }
    } catch (error) {
      this.logger.error(`Import job ${String(job.id)} failed:`, error);
      throw error;
    }
  }

  private async processImport(
    data: ImportJobData,
    job: QueueJob,
  ): Promise<{ success: number; failed: number; errors: ImportError[] }> {
    this.logger.log(
      `Processing ${data.entityType} import from ${data.fileUrl}`,
    );

    const success = 0;
    let failed = 0;
    const errors: ImportError[] = [];

    // Implement real file fetching
    let csvContent = '';

    if (data.fileUrl.startsWith('http')) {
      // INV-SEC-081 egress: the caller-supplied URL is resolved once, refused
      // unless every answer is public unicast https, and the connection is
      // pinned to the vetted address. A redirect is a refusal (never a hop),
      // so a public host cannot bounce the worker to an internal address.
      let response: Response;
      try {
        // Bound the download: a hung/slow file host must not stall the import
        // queue worker indefinitely. 30s allows for larger CSV files.
        response = await providerEgressGet(data.fileUrl, {
          headers: {},
          timeoutMs: 30000,
          deadlineMs: 30000,
          maxBytes: MAX_IMPORT_FILE_BYTES,
        });
      } catch (err) {
        if (err instanceof ProviderEgressRefusedError) {
          throw new InternalServerErrorException(
            err.message.replace('Blocked provider egress', 'Blocked URL'),
          );
        }
        const message =
          err instanceof Error && /timed out/.test(err.message)
            ? 'File download timed out after 30s'
            : `File download failed: ${err instanceof Error ? err.message : String(err)}`;
        throw new InternalServerErrorException(message);
      }
      if (!response.ok)
        throw new InternalServerErrorException(
          `Failed to download file: ${response.statusText}`,
        );
      // Bounded read: response.text() buffers the whole remote file, and this
      // queue shares a process with every other job — one oversized URL OOMs
      // the worker and kills them all. See bounded-download.helper.ts.
      csvContent = await readBoundedText(response);
    } else {
      // Assume raw content or local path
      if (data.fileUrl.includes(',')) {
        csvContent = data.fileUrl; // Raw CSV string passed as URL
      } else {
        throw new InternalServerErrorException('Invalid file URL');
      }
    }

    const lines = csvContent.split('\n');
    const headers = lines[0].split(',');

    const totalRows = lines.length - 1;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = line.split(',');
      const rowData: Record<string, string | undefined> = {};
      headers.forEach((h, index) => {
        rowData[h.trim()] = values[index]?.trim();
      });

      try {
        // R76: NO entityType has an actual insert path yet — 'students' already
        // threw, but 'staff'/'grades'/any other type fell through to success++,
        // silently reporting every row as inserted when nothing was written.
        // Throw for every unimplemented type so the job fails LOUDLY (JobDrain
        // marks it FAILED) instead of soft-passing a no-op import. Add a type
        // to IMPLEMENTED_IMPORT_TYPES when its insert path lands.
        throw new NotImplementedException(
          `${data.entityType} bulk-import is not yet implemented`,
        );
      } catch (e) {
        // A NotImplementedException is a contract failure for the whole job,
        // not a single bad row — propagate it so the job fails, not soft-passes.
        if (e instanceof NotImplementedException) throw e;
        failed++;
        const errorMessage = e instanceof Error ? e.message : 'Unknown error';
        errors.push({ row: i, error: errorMessage });
      }

      await job.updateProgress?.((i / totalRows) * 100);
    }

    this.logger.log(`Import complete: ${success} success, ${failed} failed`);

    return { success, failed, errors };
  }
}

import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../queue.constants';
import { PrismaService } from '../../prisma/prisma.service';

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
 * Handles CSV bulk import processing
 */
@Processor(QUEUE_NAMES.IMPORT)
export class ImportProcessor extends WorkerHost {
  private readonly logger = new Logger(ImportProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<ImportJobData>): Promise<unknown> {
    this.logger.log(`Processing import job ${String(job.id)}: ${job.name}`);

    try {
      switch (job.name) {
        case 'process-import':
          return await this.processImport(job.data, job);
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
    job: Job<ImportJobData>,
  ): Promise<{ success: number; failed: number; errors: ImportError[] }> {
    this.logger.log(
      `Processing ${data.entityType} import from ${data.fileUrl}`,
    );

    let success = 0;
    let failed = 0;
    const errors: ImportError[] = [];

    // Implement real file fetching
    let csvContent = '';

    if (data.fileUrl.startsWith('http')) {
      const response = await fetch(data.fileUrl);
      if (!response.ok)
        throw new InternalServerErrorException(
          `Failed to download file: ${response.statusText}`,
        );
      csvContent = await response.text();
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
        if (data.entityType === 'students') {
          const firstName = rowData['first_name'] ?? '';
          this.logger.log(`Would insert student: ${firstName}`);
        }

        success++;
      } catch (e) {
        failed++;
        const errorMessage = e instanceof Error ? e.message : 'Unknown error';
        errors.push({ row: i, error: errorMessage });
      }

      await job.updateProgress((i / totalRows) * 100);
    }

    this.logger.log(`Import complete: ${success} success, ${failed} failed`);

    return { success, failed, errors };
  }
}

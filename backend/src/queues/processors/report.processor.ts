import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../queue.constants';
import { ReportCardsService } from '../../academic/report-cards/report-cards.service';
import { createClient } from '@supabase/supabase-js';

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

type ReportJobData = GenerateReportCardData | GenerateBulkReportsData;

/**
 * Report Queue Processor
 * Handles report card generation asynchronously
 * Uploads to Supabase Storage for web-accessible URLs
 */
@Processor(QUEUE_NAMES.REPORT)
export class ReportProcessor extends WorkerHost {
  private readonly logger = new Logger(ReportProcessor.name);
  private readonly supabase: ReturnType<typeof createClient> | null = null;

  constructor(private readonly reportCardsService: ReportCardsService) {
    super();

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

  async process(job: Job<ReportJobData>): Promise<unknown> {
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
  ): Promise<{ pdfUrl: string }> {
    this.logger.log(`Generating report card for student ${data.studentId}`);

    const pdfBuffer = await this.reportCardsService.generateReportCard(
      data.studentId,
      data.termId,
      data.tenantId,
    );

    // Generate filename with timestamp for uniqueness
    const timestamp = Date.now();
    const filename = `${data.tenantId}/${data.termId}/${data.studentId}-${timestamp}.pdf`;

    // Upload to Supabase Storage if available
    if (this.supabase) {
      const { error } = await this.supabase.storage
        .from('report-cards')
        .upload(filename, pdfBuffer, {
          contentType: 'application/pdf',
          upsert: true,
        });

      if (error) {
        this.logger.error('Failed to upload report card to storage:', error);
        throw new InternalServerErrorException(
          `Storage upload failed: ${error.message}`,
        );
      }

      // Get public URL
      const { data: urlData } = this.supabase.storage
        .from('report-cards')
        .getPublicUrl(filename);

      const pdfUrl = urlData.publicUrl;
      this.logger.log(`Report card uploaded: ${pdfUrl}`);

      return { pdfUrl };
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

      return { pdfUrl };
    }
  }

  private async generateBulkReports(
    data: GenerateBulkReportsData,
  ): Promise<{ count: number; urls: string[] }> {
    this.logger.log(`Generating bulk reports for class ${data.classId}`);

    const results = await this.reportCardsService.generateBulkReportCards(
      data.classId,
      data.termId,
      data.tenantId,
    );

    const urls: string[] = [];
    let savedCount = 0;

    for (const res of results) {
      const timestamp = Date.now();
      const filename = `${data.tenantId}/${data.termId}/${res.studentId}-${timestamp}.pdf`;

      if (this.supabase) {
        const { error } = await this.supabase.storage
          .from('report-cards')
          .upload(filename, res.pdfBuffer, {
            contentType: 'application/pdf',
            upsert: true,
          });

        if (!error) {
          const { data: urlData } = this.supabase.storage
            .from('report-cards')
            .getPublicUrl(filename);
          urls.push(urlData.publicUrl);
          savedCount++;
        } else {
          this.logger.error(
            `Failed to upload report for student ${res.studentId}:`,
            error,
          );
        }
      } else {
        // Fallback to local storage
        const fs = await import('fs');
        const path = await import('path');

        const uploadsDir = path.join(process.cwd(), 'uploads', 'reports');
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
        }

        const localFilename = `${data.tenantId}-${res.studentId}-${data.termId}.pdf`;
        const filePath = path.join(uploadsDir, localFilename);
        fs.writeFileSync(filePath, res.pdfBuffer);
        urls.push(`/api/reports/download/${localFilename}`);
        savedCount++;
      }
    }

    this.logger.log(`Generated ${savedCount} report cards`);

    return { count: savedCount, urls };
  }
}

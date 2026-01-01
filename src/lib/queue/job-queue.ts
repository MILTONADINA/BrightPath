/**
 * BullMQ Job Queue Configuration
 * 
 * Handles background jobs:
 * - Report generation
 * - Email sending
 * - SMS dispatch
 * - Data export
 */

import { Queue, Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { pdfGenerator } from '../pdf/pdf-generator';
import { smsService } from '../sms/sms-service';
import { supabase } from '@/integrations/supabase/client';

// Redis connection
const connection = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    maxRetriesPerRequest: null,
});

// Job queues
export const reportQueue = new Queue('reports', { connection });
export const emailQueue = new Queue('emails', { connection });
export const smsQueue = new Queue('sms', { connection });
export const exportQueue = new Queue('exports', { connection });

// ============================================
// Report Generation Worker
// ============================================

const reportWorker = new Worker(
    'reports',
    async (job: Job) => {
        const { type, params } = job.data;

        try {
            switch (type) {
                case 'report_card':
                    await generateReportCard(params.studentId, params.termId);
                    break;

                case 'bulk_report_cards':
                    await generateBulkReportCards(params.classId, params.termId);
                    break;

                case 'transcript':
                    await generateTranscript(params.studentId);
                    break;

                case 'invoice':
                    await generateInvoice(params.invoiceId);
                    break;

                default:
                    throw new Error(`Unknown report type: ${type}`);
            }

            return { success: true };
        } catch (error) {
            console.error('Report generation failed:', error);
            throw error;
        }
    },
    {
        connection,
        concurrency: 5,
    }
);

async function generateReportCard(studentId: string, termId: string) {
    const blob = await pdfGenerator.generateReportCard(studentId, termId);

    // Upload to storage
    const fileName = `report-cards/${studentId}-${termId}.pdf`;
    await supabase.storage
        .from('reports')
        .upload(fileName, blob);

  // Notify user
  // Use Edge Function for notification creation
  await supabase.functions.invoke('process-notifications', {
    body: {
      recipientId: studentId,
      subject: 'Report Card Ready',
      body: 'Your report card is ready for download',
      type: 'report_ready',
      metadata: { fileName },
    }
  });
}

async function generateBulkReportCards(classId: string, termId: string) {
  const { data: students } = await supabase
    .from('students')
    .select('id')
    .eq('class_id', classId);

  if (!students) return;

  // Queue individual report cards
  for (const student of students) {
    await reportQueue.add('report_card', {
      type: 'report_card',
      params: { studentId: student.id, termId },
    });
  }
}

async function generateTranscript(studentId: string) {
  const blob = await pdfGenerator.generateTranscript(studentId);
  
  const fileName = `transcripts/${studentId}.pdf`;
  await supabase.storage
    .from('reports')
    .upload(fileName, blob, { upsert: true });

  // Use Edge Function for notification creation
  await supabase.functions.invoke('process-notifications', {
    body: {
      recipientId: studentId,
      subject: 'Transcript Ready',
      body: 'Your academic transcript is ready for download',
      type: 'transcript_ready',
      metadata: { fileName },
    }
  });
}

async function generateInvoice(invoiceId: string) {
  const blob = await pdfGenerator.generateInvoice(invoiceId);
  
  const fileName = `invoices/${invoiceId}.pdf`;
  await supabase.storage
    .from('invoices')
    .upload(fileName, blob, { upsert: true });
}

// ============================================
// SMS Worker
// ============================================

export const smsWorker = new Worker(
  'sms',
  async (job: Job) => {
    const {  to, message, senderId } = job.data;

    try {
      const result = await smsService.send({
        to,
        message,
        senderId,
      });

      if (!result.success) {
        throw new Error(result.error || 'SMS send failed');
      }

      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('SMS send failed:', error);
      throw error;
    }
  },
  {
    connection,
    concurrency: 10,
  }
);

// ============================================
// Email Worker
// ============================================

export const emailWorker = new Worker(
  'emails',
  async (job: Job) => {
    const { to, subject, body, html, from, replyTo } = job.data;

    try {
      // Try Resend API first (if API key is available)
      const resendApiKey = process.env.RESEND_API_KEY;
      
      if (resendApiKey) {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: from || process.env.EMAIL_FROM || 'BrightPath <noreply@brightpath.school>',
            to: Array.isArray(to) ? to : [to],
            subject,
            text: body,
            html: html || body,
            reply_to: replyTo,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(`Resend API error: ${JSON.stringify(error)}`);
        }

        const result = await response.json();
        // Production logging for successful send
        return { success: true, provider: 'resend', messageId: result.id };
      }

      // Fallback: Use Supabase Edge Function for email
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: Array.isArray(to) ? to : [to],
          subject,
          body,
          html: html || body,
        },
      });

      if (error) {
        throw new Error(`Supabase email function error: ${error.message}`);
      }

      // Email sent successfully via Edge Function
      return { success: true, provider: 'supabase', data };

    } catch (error) {
      console.error('Email send failed:', error);
      
      // Log failed email for retry/manual processing
      await supabase.from('communication_logs').insert({
        type: 'email',
        message: body || '',
        recipient_contact: Array.isArray(to) ? to.join(', ') : to,
        recipient_type: 'user',
        subject,
        status: 'failed',
        error_message: error instanceof Error ? error.message : 'Unknown error',
        metadata: JSON.parse(JSON.stringify({ to, body: body?.substring(0, 500) })),
        created_at: new Date().toISOString(),
      }).then(() => { /* logged successfully */ }, (logError: Error) => console.error('Failed to log email error:', logError));
      
      throw error;
    }
  },
  {
    connection,
    concurrency: 10,
  }
);

// ============================================
// Data Export Worker
// ============================================

export const exportWorker = new Worker(
  'exports',
  async (job: Job) => {
    const { userId, exportId } = job.data;

    try {
      // Update status
      await supabase
        .from('data_export_requests')
        .update({ status: 'processing', started_at: new Date().toISOString() })
        .eq('id', exportId);

      // Collect all user data
      const [user, students, payments, messages] = await Promise.all([
        supabase.from('users').select('*').eq('id', userId).single(),
        supabase.from('students').select('*').eq('user_id', userId),
        supabase.from('payments').select('*').eq('user_id', userId),
        supabase.from('messages').select('*').eq('sender_id', userId),
      ]);

      const exportData = {
        exportDate: new Date().toISOString(),
        user: user.data,
        students: students.data,
        payments: payments.data,
        messages: messages.data,
      };

      // Generate JSON file
      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });

      // Upload to storage
      const fileName = `exports/user-${userId}-${Date.now()}.json`;
      await supabase.storage
        .from('exports')
        .upload(fileName, blob);

      // Get download URL
      const { data: urlData } = await supabase.storage
        .from('exports')
        .createSignedUrl(fileName, 60 * 60 * 24 * 7); // 7 days

      // Update export request
      await supabase
        .from('data_export_requests')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          download_url: urlData?.signedUrl,
          download_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          file_size_bytes: blob.size,
        })
        .eq('id', exportId);

      // Notify user
      await supabase.from('notifications').insert({
        recipient_id: userId,
        subject: 'Data Export Ready',
        body: 'Your data export is ready for download. Link expires in 7 days.',
        type: 'export_ready',
      });

      return { success: true };
    } catch (error) {
      console.error('Export failed:', error);

      await supabase
        .from('data_export_requests')
        .update({
          status: 'failed',
          error_message: error instanceof Error ? error.message : 'Unknown error',
        })
        .eq('id', exportId);

      throw error;
    }
  },
  {
    connection,
    concurrency: 2, // Limit concurrent exports
  }
);

// ============================================
// Job Queue Helpers
// ============================================

export async function queueReportGeneration(type: string, params: Record<string, unknown>) {
  return await reportQueue.add(type, { type, params });
}

export async function queueSMS(to: string | string[], message: string) {
  return await smsQueue.add('send_sms', { to, message });
}

export async function queueEmail(to: string, subject: string, body: string) {
  return await emailQueue.add('send_email', { to, subject, body });
}

export async function queueDataExport(userId: string, exportId: string) {
  return await exportQueue.add('export_data', { userId, exportId });
}

// ============================================
// Monitoring
// ============================================

export async function getQueueStats() {
  const [reportCounts, smsCounts, emailCounts, exportCounts] = await Promise.all([
    reportQueue.getJobCounts(),
    smsQueue.getJobCounts(),
    emailQueue.getJobCounts(),
    exportQueue.getJobCounts(),
  ]);

  return {
    reports: reportCounts,
    sms: smsCounts,
    emails: emailCounts,
    exports: exportCounts,
  };
}

// Event listeners for logging
reportWorker.on('completed', (_job: Job) => {
  // Production logging - job completed successfully
});

reportWorker.on('failed', (job: Job | undefined, error: Error) => {
  console.error(`Report job ${job?.id} failed: `, error);
});

// Workers initialized

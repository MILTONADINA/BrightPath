import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { trackEvent } from '@/lib/posthog';
import {
  downloadBulkReportFiles,
  fetchBulkReportJobResult,
} from './bulk-report-delivery';

interface ApiError {
  response?: { data?: { message?: string } };
}

export interface GenerateReportCardInput {
  studentId: string;
  termId: string;
}
export interface GenerateBulkReportCardsInput {
  classId: string;
  termId: string;
}
export interface BulkReportCardJob {
  message: string;
  jobId: string;
}

export function useGenerateReportCard() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ studentId, termId }: GenerateReportCardInput) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error('Not authenticated');

      await requirePermission(profile.id, 'create', 'report_cards');

      // Blob download: pass the axios config through and read response.data
      // (a Blob) directly. The backendApi response interceptor only unwraps
      // plain {success,data} objects, so a Blob passes through untouched.
      const response = await backendApi.get(
        `/report-cards/student/${studentId}?termId=${termId}`,
        { responseType: 'blob' },
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'report_card.generated',
        entityType: 'report_card',
        details: { studentId, termId },
      });

      return response.data as Blob;
    },
    onSuccess: (blob, variables) => {
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `report-card-${variables.studentId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Report card generated successfully');
      // SG-8 product funnel: a report card was generated.
      trackEvent('report_generated', {
        report_type: 'report_card',
        format: 'pdf',
      });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(
        err.response?.data?.message || 'Failed to generate report card',
      );
    },
  });
}

export function useGenerateBulkReportCards() {
  const { profile } = useAuth();
  const [jobId, setJobId] = useState<string | null>(null);
  const notified = useRef<string | null>(null);

  const mutation = useMutation({
    mutationFn: async ({ classId, termId }: GenerateBulkReportCardsInput) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error('Not authenticated');

      await requirePermission(profile.id, 'create', 'report_cards');

      const { data } = await backendApi.get<BulkReportCardJob>(
        `/report-cards/class/${classId}/bulk?termId=${termId}`,
      );
      const result = ((data as unknown as { data?: BulkReportCardJob })?.data ??
        data) as BulkReportCardJob;

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'report_cards.bulk_queued',
        entityType: 'report_card',
        entityId: result.jobId,
        details: { classId, termId, jobId: result.jobId },
      });

      return result;
    },
    onSuccess: (data) => {
      setJobId(data.jobId);
      notified.current = null;
      toast.success(`Bulk report generation queued (job ${data.jobId})`);
      trackEvent('report_generation_queued', {
        report_type: 'report_card_bulk',
        format: 'pdf',
        job_id: data.jobId,
      });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(
        err.response?.data?.message || 'Failed to generate report cards',
      );
    },
  });

  const delivery = useQuery({
    queryKey: ['bulk-report-delivery', jobId],
    queryFn: () => fetchBulkReportJobResult(jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'pending' || status === 'processing' ? 2_000 : false;
    },
  });
  const {
    data: deliveryData,
    error: deliveryError,
    isError: deliveryIsError,
    refetch: retryDelivery,
  } = delivery;

  useEffect(() => {
    if (!jobId) return;

    if (deliveryIsError) {
      const key = `lookup-error:${jobId}:${deliveryError.message}`;
      if (notified.current === key) return;
      notified.current = key;
      toast.error('Could not check report generation status', {
        description: deliveryError.message,
        action: {
          label: 'Retry',
          onClick: () => {
            void retryDelivery();
          },
        },
      });
      return;
    }

    const job = deliveryData;
    if (!job || (job.status !== 'completed' && job.status !== 'failed')) return;
    const key = `${job.status}:${job.jobId}`;
    if (notified.current === key) return;
    notified.current = key;

    if (job.status === 'failed') {
      toast.error('Bulk report generation failed', {
        description: job.error ?? undefined,
        action: {
          label: 'Retry status',
          onClick: () => {
            void retryDelivery();
          },
        },
      });
    } else if (job.result?.count === 0) {
      toast.info('No report cards were generated for this class');
    } else if (job.result) {
      const result = job.result;
      toast.success(
        `${result.count} report card${result.count === 1 ? '' : 's'} ready`,
        {
          action: {
            label: 'Download reports',
            onClick: () => downloadBulkReportFiles(result),
          },
          duration: 30_000,
        },
      );
    }
  }, [
    deliveryData,
    deliveryError,
    deliveryIsError,
    jobId,
    retryDelivery,
  ]);

  const failedJobError =
    deliveryData?.status === 'failed'
      ? new Error(deliveryData.error ?? 'Bulk report generation failed')
      : null;
  const deliveryInProgress =
    deliveryData?.status === 'pending' ||
    deliveryData?.status === 'processing';

  return {
    ...mutation,
    isPending: mutation.isPending || deliveryInProgress,
    jobStatus: deliveryData?.status,
    deliveryResult:
      deliveryData?.status === 'completed' ? deliveryData.result : null,
    jobError: mutation.error ?? deliveryError ?? failedJobError,
    retryDelivery,
  };
}

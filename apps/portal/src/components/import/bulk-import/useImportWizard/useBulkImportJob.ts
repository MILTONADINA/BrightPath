import { useCallback, useEffect, useRef, useState } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import { useToast } from '@/hooks/useToast';
import {
  cancelBulkImportJob,
  createBulkImportJob,
  getBulkImportJob,
  getBulkImportJobErrors,
  retryBulkImportJob,
  type BulkImportJob,
  type BulkImportRequest,
} from '@/lib/api/imports';
import { safeLogger } from '@/lib/pii-safe-logger';

const ACTIVE = new Set(['pending', 'processing', 'cancel_requested']);

// Matches the canonical bulk-import DTO's admitted source-row ceiling.
const MAX_IMPORT_ERRORS = 500;

async function readJobWithErrors(jobId: string): Promise<BulkImportJob> {
  const current = await getBulkImportJob(jobId);
  if (!current.errorsTruncated) return current;
  const errors: BulkImportJob['errors'] = [];
  let page = 1;
  for (;;) {
    const result = await getBulkImportJobErrors(jobId, page, 100);
    if (errors.length + result.data.length > MAX_IMPORT_ERRORS) {
      throw new Error('Bulk import errors exceeded the 500-row bound');
    }
    errors.push(...result.data);
    if (!result.meta.hasMore) {
      return {
        ...current,
        errors,
        errorsTotal: result.meta.total,
        errorsTruncated: false,
      };
    }
    page += 1;
    if (page > 5) throw new Error('Bulk import error pagination exceeded its row bound');
  }
}

export function useBulkImportJob(onComplete?: () => void) {
  const [job, setJob] = useState<BulkImportJob | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const announced = useRef<string | null>(null);
  const { toast } = useToast();
  const jobId = job?.id;
  const jobStatus = job?.status;

  useEffect(() => {
    const recoveredId = browserStore.getItem('bulkImportJob');
    if (!recoveredId) return;
    let mounted = true;
    void readJobWithErrors(recoveredId)
      .then((recovered) => {
        if (mounted) setJob(recovered);
      })
      .catch((error) => {
        browserStore.removeItem('bulkImportJob');
        safeLogger.error('Unable to recover active bulk import', error);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!jobId || !jobStatus || !ACTIVE.has(jobStatus)) return;
    let mounted = true;
    const poll = async () => {
      try {
        const current = await readJobWithErrors(jobId);
        if (mounted) setJob(current);
      } catch (error) {
        safeLogger.error('Unable to refresh bulk import progress', error);
      }
    };
    const timer = window.setInterval(() => void poll(), 2_000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [jobId, jobStatus]);

  useEffect(() => {
    if (!job || ACTIVE.has(job.status)) return;
    browserStore.removeItem('bulkImportJob');
    const marker = `${job.id}:${job.status}`;
    if (announced.current === marker) return;
    announced.current = marker;
    if (job.status === 'completed') {
      toast({ title: 'Import complete', description: `${job.createdRows} rows created` });
      onComplete?.();
    } else if (job.status === 'completed_with_errors') {
      toast({
        title: 'Import completed with errors',
        description: `${job.createdRows} created, ${job.failedRows} failed. The failed source rows remain below.`,
        variant: 'destructive',
      });
    } else if (job.status === 'cancelled') {
      toast({
        title: 'Import cancelled',
        description: `${job.processedRows} rows were processed before cancellation.`,
      });
    } else {
      toast({
        title:
          job.status === 'reconciliation_required'
            ? 'Import needs reconciliation'
            : 'Import paused',
        description: 'No uncertain row was counted as failed. Retry resumes this same durable job.',
        variant: 'destructive',
      });
    }
  }, [job, onComplete, toast]);

  const start = useCallback(
    async (request: BulkImportRequest & { idempotencyKey: string; fileName?: string }) => {
      setIsSubmitting(true);
      try {
        const accepted = await createBulkImportJob(request);
        announced.current = null;
        browserStore.setItem('bulkImportJob', accepted.id);
        setJob(accepted);
        toast({
          title: 'Import queued',
          description: 'You can leave this page; processing will continue safely.',
        });
        return accepted;
      } finally {
        setIsSubmitting(false);
      }
    },
    [toast]
  );

  const cancel = useCallback(async () => {
    if (!job?.canCancel) return;
    try {
      setJob(await cancelBulkImportJob(job.id));
    } catch (error) {
      toast({
        title: 'Could not cancel import',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  }, [job, toast]);

  const retry = useCallback(async () => {
    if (!job?.canRetry) return;
    announced.current = null;
    try {
      setJob(await retryBulkImportJob(job.id));
    } catch (error) {
      toast({
        title: 'Could not retry import',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  }, [job, toast]);

  return {
    importJob: job,
    isJobProcessing: isSubmitting || (!!job && ACTIVE.has(job.status)),
    startImportJob: start,
    cancelImportJob: cancel,
    retryImportJob: retry,
  };
}

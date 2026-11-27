import { useNavigate } from 'react-router-dom';
import { useCohortExportsEnabled } from '@/hooks/useCohortExports';
import {
  closeCohortExportRequest,
  useCohortExportRequestPrefill,
} from '@/lib/cohort-exports/request-intent-store';
import { ExportRequestDialog } from './ExportRequestDialog';

/**
 * FR-008 host: the one place the server-export request dialog is mounted. Entry points
 * (useExport, the Exports list) call openCohortExportRequest; this host renders the
 * dialog and, once a job exists, opens its status page. Renders nothing while the
 * cohort-export flag is off, so no flag-off screen ever shows an export dialog.
 */
export function CohortExportRequestHost() {
  const { enabled } = useCohortExportsEnabled();
  const prefill = useCohortExportRequestPrefill();
  const navigate = useNavigate();
  if (!enabled || !prefill) return null;
  return (
    <ExportRequestDialog
      open
      source={prefill.source}
      filters={prefill.filters}
      initialPurpose={prefill.purpose}
      onClose={closeCohortExportRequest}
      onRequested={(job) => { void navigate(`/exports/${job.id}`); }}
    />
  );
}

export default CohortExportRequestHost;

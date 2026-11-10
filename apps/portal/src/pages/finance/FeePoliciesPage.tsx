/**
 * Fee policies: finance preparers draft a fee policy for one academic year;
 * a different finance approver publishes an immutable version. Invoices are
 * issued only from a published version (BP-FEE-POLICY-PUBLISH-001).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ErrorState } from '@/components/shared/ErrorState';
import { FeePoliciesTable } from '@/components/finance/fee-policies/FeePoliciesTable';
import { FeePolicyFormDialog } from '@/components/finance/fee-policies/FeePolicyFormDialog';
import { FeePolicyPublishDialog } from '@/components/finance/fee-policies/FeePolicyPublishDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useAcademicYears } from '@/hooks/useAcademicData';
import { useGradeLevels } from '@/hooks/queries/useGradeLevels';
import { fetchFeePolicies, type FeePolicyVersion } from '@/lib/api/financial/fee-policies';

/** `undefined` = form closed, `null` = new draft, otherwise edit that draft. */
type FormTarget = FeePolicyVersion | null | undefined;

export default function FeePoliciesPage() {
  const { user, hasRole, getCurrentOrganizationId } = useAuth();
  const [yearId, setYearId] = useState('');
  const [formTarget, setFormTarget] = useState<FormTarget>(undefined);
  const [publishTarget, setPublishTarget] = useState<FeePolicyVersion | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const years = useAcademicYears();
  const levels = useGradeLevels();
  const policies = useQuery({
    queryKey: ['fee-policies', yearId],
    queryFn: () => fetchFeePolicies({ academicYearId: yearId || undefined }),
  });

  const yearNames = Object.fromEntries((years.data ?? []).map((year) => [year.id, year.name]));
  const gradeNames = Object.fromEntries((levels.data ?? []).map((level) => [level.id, level.name]));
  // Presentation only: the server checks the approver role and the separation of duties.
  const canPublish = hasRole('admin') || hasRole('bursar');

  if (policies.isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', minHeight: 400, alignItems: 'center' }}>
        <CircularProgress size={32} />
      </Box>
    );
  }
  if (policies.isError) {
    return (
      <ErrorState
        error={policies.error}
        title="Failed to load"
        message="Fee policies could not be loaded. Try again or contact support."
        retry={() => void policies.refetch()}
      />
    );
  }

  const rows = policies.data.data;
  const truncated = policies.data.meta.hasMore;

  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h5">Fee policies</Typography>
          <Typography variant="body2" color="text.secondary">
            Draft a policy, then have a different finance approver publish it.
          </Typography>
        </Box>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <TextField select size="small" label="Academic year" value={yearId} onChange={(e) => setYearId(e.target.value)} sx={{ minWidth: 220 }}>
            <MenuItem value="">All years</MenuItem>
            {(years.data ?? []).map((year) => (
              <MenuItem key={year.id} value={year.id}>{year.name}</MenuItem>
            ))}
          </TextField>
          <Button variant="contained" onClick={() => setFormTarget(null)}>New draft</Button>
        </Stack>
      </Stack>

      {notice && <Alert severity="success" onClose={() => setNotice(null)}>{notice}</Alert>}
      {truncated && (
        <Alert severity="warning">
          Only the first 100 policies are shown. Choose an academic year to narrow the list.
        </Alert>
      )}

      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No fee policies yet.</Typography>
      ) : (
        <FeePoliciesTable
          policies={rows}
          yearNames={yearNames}
          gradeNames={gradeNames}
          currentUserId={user?.id}
          canPublish={canPublish}
          onEdit={(policy) => setFormTarget(policy)}
          onPublish={(policy) => setPublishTarget(policy)}
        />
      )}

      {formTarget !== undefined && (
        <FeePolicyFormDialog
          key={formTarget?.id ?? 'new'}
          policy={formTarget}
          academicYears={years.data ?? []}
          gradeLevels={levels.data ?? []}
          userSchoolId={getCurrentOrganizationId()}
          onClose={() => setFormTarget(undefined)}
          onSaved={(saved) => {
            setFormTarget(undefined);
            setNotice(`Draft “${saved.name}” saved at revision ${saved.revision}.`);
          }}
        />
      )}

      {publishTarget && (
        <FeePolicyPublishDialog
          key={`${publishTarget.id}-${publishTarget.revision}`}
          policy={publishTarget}
          onClose={() => setPublishTarget(null)}
          onPublished={(version) => {
            setPublishTarget(null);
            setNotice(`Published “${version.name}” as version ${version.version_no} (revision ${version.revision}).`);
          }}
        />
      )}
    </Stack>
  );
}

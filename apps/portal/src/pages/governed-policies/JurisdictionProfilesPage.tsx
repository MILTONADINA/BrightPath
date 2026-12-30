import { useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  draftJurisdictionProfile,
  fetchJurisdictionDrafts,
  fetchJurisdictionPublications,
  publishJurisdictionProfile,
} from '@/lib/api/jurisdiction-profiles-api';
import { fetchAllPlatformTenantRows } from '@/lib/api/platform/tenant-pages';
import { useAdmissionsRead } from '@/pages/admissions/components/useAdmissionsRead';
import { instantValue, type FormField } from './form-values';
import { IntentForm } from './IntentForm';
import { PagedSection } from './PagedSection';
import { usePagedList } from './usePagedList';

function TenantProfiles({ tenantId }: { tenantId: string }) {
  const drafts = usePagedList((after) => fetchJurisdictionDrafts(tenantId, after), [tenantId, 'd']);
  const published = usePagedList(
    (after) => fetchJurisdictionPublications(tenantId, after),
    [tenantId, 'p']
  );
  const reload = () => {
    drafts.reload();
    published.reload();
  };
  const fields: FormField[] = [
    { name: 'country_code', label: 'Country code, two capital letters', maxLength: 2 },
    { name: 'matrix_version', label: 'Legal matrix version', maxLength: 50 },
    { name: 'rights_deadline_policy_ref', label: 'Rights deadline policy', maxLength: 200 },
    { name: 'retention_policy_ref', label: 'Retention policy', maxLength: 200 },
    { name: 'effective_from', label: 'In force from', type: 'datetime' },
    { name: 'reason', label: 'Reason', maxLength: 500 },
    {
      name: 'supersedes_profile_id',
      label: 'Replaces',
      type: 'select',
      optional: true,
      options: (published.data?.rows ?? []).map((p) => ({
        value: p.profile_id,
        label: `${p.decision_ref}, from ${new Date(p.effective_from).toLocaleDateString()}`,
      })),
    },
  ];
  return (
    <Stack spacing={2}>
      <IntentForm
        fields={fields}
        submitLabel="Save draft"
        onDone={reload}
        send={(intent_id, v) =>
          draftJurisdictionProfile({
            intent_id,
            tenant_id: tenantId,
            country_code: v.country_code,
            matrix_version: v.matrix_version,
            rights_deadline_policy_ref: v.rights_deadline_policy_ref,
            retention_policy_ref: v.retention_policy_ref,
            effective_from: instantValue(v.effective_from),
            reason: v.reason,
            ...(v.supersedes_profile_id ? { supersedes_profile_id: v.supersedes_profile_id } : {}),
          })
        }
      />
      <PagedSection
        title="Drafts"
        list={drafts}
        empty="There are no drafts."
        renderRow={(d) => (
          <Card key={d.id} variant="outlined">
            <CardContent>
              <Typography sx={{ mb: 1 }}>
                {d.country_code}, matrix {d.matrix_version}. Rights deadline{' '}
                {d.rights_deadline_policy_ref}, retention {d.retention_policy_ref}. {d.reason}
              </Typography>
              <IntentForm
                fields={[{ name: 'decision_ref', label: 'Decision reference', maxLength: 200 }]}
                submitLabel="Publish"
                onDone={reload}
                send={(intent_id, v) =>
                  publishJurisdictionProfile(d.id, {
                    intent_id,
                    tenant_id: tenantId,
                    decision_ref: v.decision_ref,
                  })
                }
              />
            </CardContent>
          </Card>
        )}
      />
      <PagedSection
        title="Publications"
        list={published}
        empty="Nothing has been published."
        renderRow={(p) => (
          <Card key={p.id} variant="outlined">
            <CardContent>
              <Typography>
                {p.decision_ref}, in force from {new Date(p.effective_from).toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        )}
      />
    </Stack>
  );
}

export default function JurisdictionProfilesPage() {
  const [tenantId, setTenantId] = useState('');
  const tenants = useAdmissionsRead(
    () => fetchAllPlatformTenantRows<{ id: string; name: string }>(),
    []
  );
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          Jurisdiction profiles
        </Typography>
        {(tenants.status === 'error' || tenants.status === 'denied') && (
          <Alert severity="error" role="alert">
            Could not load. Try again.
          </Alert>
        )}
        <TextField
          select
          label="Tenant"
          value={tenantId}
          onChange={(e) => setTenantId(e.target.value)}
        >
          {(tenants.data ?? []).map((t) => (
            <MenuItem key={t.id} value={t.id}>
              {t.name}
            </MenuItem>
          ))}
        </TextField>
        {tenantId && <TenantProfiles key={tenantId} tenantId={tenantId} />}
      </Stack>
    </Box>
  );
}

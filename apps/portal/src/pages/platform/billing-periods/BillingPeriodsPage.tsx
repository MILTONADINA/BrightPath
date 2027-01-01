import { Alert, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { listBillingSchools, listBillingTenants } from '@/lib/api/billing-periods';
import { ChoiceField } from './ChoiceField';
import { PeriodList } from './PeriodList';

function Workspace({ actor }: { actor: string }) {
  const [tenantId, setTenantId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">
        Billing periods
      </Typography>
      <Typography>Stored periods of one school. Payment state is not shown here.</Typography>
      <ChoiceField
        label="Organization"
        queryKey={['billing-tenants', actor]}
        load={listBillingTenants}
        value={tenantId}
        onChange={(id) => {
          setTenantId(id);
          setSchoolId('');
        }}
      />
      {tenantId && (
        <ChoiceField
          key={tenantId}
          label="School"
          queryKey={['billing-schools', actor, tenantId]}
          load={(cursor) => listBillingSchools(tenantId, cursor)}
          value={schoolId}
          onChange={setSchoolId}
        />
      )}
      {tenantId && schoolId && (
        <PeriodList key={schoolId} actor={actor} tenantId={tenantId} schoolId={schoolId} />
      )}
    </Stack>
  );
}

export default function BillingPeriodsPage() {
  const { user } = useAuth();
  return (
    <DashboardLayout>
      <Stack sx={{ maxWidth: 880, mx: 'auto', p: 2 }}>
        {user?.id ? (
          <Workspace key={user.id} actor={user.id} />
        ) : (
          <Alert severity="warning">Sign in to view billing periods.</Alert>
        )}
      </Stack>
    </DashboardLayout>
  );
}

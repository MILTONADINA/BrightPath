import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/api/backend-api-client';
import { useAuth } from '@/contexts/AuthContext';
import { UnitVersionsPanel } from './UnitVersionsPanel';
import { AppointmentForm } from './AppointmentForm';

interface UnitOption {
  id: string;
  name: string;
}

type TabKey = 'faculty' | 'department' | 'appointments';

/**
 * features/feature-62 "Academic structure (university)" and "Staff allocation
 * / appointments" screens (FR-016..FR-018). Online-only (LB-18). The route is
 * registered by the integrator behind the profile gate; nothing here enables
 * an operation, and the backend denies by default until capabilities exist.
 */
export default function StructureVersionsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [tab, setTab] = useState<TabKey>('faculty');
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [unitId, setUnitId] = useState('');
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (tab === 'appointments') return;
    let cancelled = false;
    setUnitId('');
    setLoadError(false);
    const path = tab === 'faculty' ? '/university/faculties-simple' : '/university/departments';
    backendApi
      .get<Array<{ id: string; name: string }>>(path)
      .then(({ data }) => {
        if (!cancelled) setUnits((Array.isArray(data) ? data : []).map((u) => ({ id: u.id, name: u.name })));
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Academic structure versions
      </Typography>
      <Tabs value={tab} onChange={(_e, value: TabKey) => setTab(value)} aria-label="Structure sections" sx={{ mb: 2 }}>
        <Tab value="faculty" label="Faculties" />
        <Tab value="department" label="Departments" />
        <Tab value="appointments" label="Appointments" />
      </Tabs>
      <Paper variant="outlined" sx={{ p: 2 }}>
        {tab === 'appointments' ? (
          organizationId ? (
            <AppointmentForm organizationId={organizationId} />
          ) : (
            <Alert severity="info">Choose a school before recording appointments.</Alert>
          )
        ) : (
          <Stack spacing={2}>
            {loadError && <Alert severity="error">The list could not be loaded. This screen needs a connection.</Alert>}
            <TextField
              select
              label={tab === 'faculty' ? 'Faculty' : 'Department'}
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              size="small"
              sx={{ maxWidth: 420 }}
            >
              {units.map((unit) => (
                <MenuItem key={unit.id} value={unit.id}>
                  {unit.name}
                </MenuItem>
              ))}
            </TextField>
            {unitId ? (
              <UnitVersionsPanel kind={tab} stableId={unitId} />
            ) : (
              <Typography color="text.secondary">Choose a {tab} to see its versions.</Typography>
            )}
          </Stack>
        )}
      </Paper>
    </Box>
  );
}

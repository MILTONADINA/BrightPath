/**
 * Feature 93 PLC-2, PLC-3 (J111 to J114): the platform operator's global plan
 * catalogue of features, parameters, add-ons and pricing rules. Entries are
 * created inactive, never edited or deleted. Client guards are presentation
 * only; the server checks the live operator grant.
 */
import { useState } from 'react';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import type { PlanCatalogueKind } from '@/lib/api/platform/plan-catalogue-api';
import { CreateEntryForm } from './CreateEntryForm';
import { EntryList } from './EntryList';
import { TABS } from './plan-catalogue-forms';

export default function PlanCataloguePage() {
  const [kind, setKind] = useState<PlanCatalogueKind>('features');
  const [version, setVersion] = useState(0);
  return (
    <Paper sx={{ maxWidth: 720, mx: 'auto', p: { xs: 2, sm: 3 } }}>
      <Typography component="h1" variant="h5" gutterBottom>Plan catalogue</Typography>
      <Tabs value={kind} onChange={(_event, value: PlanCatalogueKind) => setKind(value)}
        variant="scrollable" allowScrollButtonsMobile aria-label="Catalogue sections">
        {TABS.map((tab) => <Tab key={tab.kind} value={tab.kind} label={tab.label} sx={{ minHeight: 48 }} />)}
      </Tabs>
      <EntryList kind={kind} version={version} />
      <CreateEntryForm key={kind} kind={kind} onCreated={() => setVersion((current) => current + 1)} />
    </Paper>
  );
}

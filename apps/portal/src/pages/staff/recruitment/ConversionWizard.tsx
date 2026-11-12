/**
 * US-32.6: accepted hiring converts to employment exactly once
 * (features/feature-32-recruitment.md; UX: Stepper). Step 1 a person verifies
 * the candidate link (contacts never merge people); step 2 creates the one
 * employment relationship under a stable intent, so a lost response or retry
 * reconciles to the same employment; step 3 confirms that no access, payee or
 * role was granted. An abandoned conversion is shown explicitly and can be
 * resumed. Access is granted only through its own, separate workflow.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { abandonConversion, completeConversion, listOffers, type ConversionResult } from '@/lib/api/recruitment';
import { RecruitmentErrorAlert, RecruitmentPageHeader, RecruitmentStatusGate } from './components/RecruitmentStatus';
import { useRecruitmentAction } from './components/useRecruitmentIntent';

const STEPS = ['Verify person link', 'Create employment', 'Confirm no access granted'];

const SIDE_EFFECT_LABELS: Record<keyof ConversionResult['side_effects'], string> = {
  roleGrants: 'Roles granted',
  sessions: 'Sessions created',
  accounts: 'Accounts created',
  payees: 'Payees created',
};

export default function ConversionWizard() {
  const queryClient = useQueryClient();
  const [offerId, setOfferId] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [conversion, setConversion] = useState<ConversionResult | null>(null);
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));

  const offers = useQuery({
    queryKey: ['recruitment', 'offers', 'accepted'],
    queryFn: () => listOffers({ state: 'accepted', limit: 100 }),
  });
  const accepted = offers.data?.data ?? [];
  const offer = accepted.find((row) => row.id === offerId) ?? null;

  const activeStep = conversion?.state === 'completed' ? 2 : verified && offer ? 1 : 0;

  const complete = async () => {
    if (!offer) return;
    const result = await action.run(`conversion:${offer.id}`, (intent) => completeConversion(offer.id, intent));
    if (result) setConversion(result);
  };
  const abandon = async () => {
    if (!offer) return;
    const result = await action.run(`abandon:${offer.id}`, (intent) => abandonConversion(offer.id, intent));
    if (result) setConversion(result);
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Hiring conversion"
        description="Creates one employment relationship for an accepted offer. It grants no access, payee or role."
      />
      <Stepper activeStep={activeStep} alternativeLabel aria-label="Conversion steps">
        {STEPS.map((label) => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}
      </Stepper>
      {action.error !== null && <RecruitmentErrorAlert error={action.error} />}

      <Paper sx={{ p: 2 }} aria-label="Verify person link">
        <Typography component="h2" variant="h6" sx={{ mb: 1 }}>1. Verify person link</Typography>
        <RecruitmentStatusGate
          loading={offers.isLoading}
          error={offers.error}
          empty={accepted.length === 0}
          emptyText="No accepted offer is waiting for conversion."
          onRetry={() => { void offers.refetch(); }}
        >
          <TextField
            select
            label="Accepted offer"
            value={offerId ?? ''}
            onChange={(event) => { setOfferId(event.target.value); setVerified(false); setConversion(null); }}
            sx={{ minWidth: 320 }}
            disabled={conversion !== null && conversion.state === 'completed'}
          >
            {accepted.map((row) => (
              <MenuItem key={row.id} value={row.id}>
                Offer v{row.version_no} · {row.currency} {row.compensation_min}–{row.compensation_max} · starts {row.start_date}
              </MenuItem>
            ))}
          </TextField>
          {offer && (
            <FormControlLabel
              sx={{ display: 'block', mt: 1 }}
              control={<Checkbox checked={verified} onChange={(event) => setVerified(event.target.checked)} />}
              label="I have checked that this accepted candidate is the person being employed. Matching contact details never merge records."
            />
          )}
        </RecruitmentStatusGate>
      </Paper>

      {offer && verified && (
        <Paper sx={{ p: 2 }} aria-label="Create employment">
          <Typography component="h2" variant="h6" sx={{ mb: 1 }}>2. Create employment</Typography>
          {conversion?.state === 'abandoned' && (
            <Alert severity="warning" sx={{ mb: 1 }} data-testid="conversion-abandoned">
              This conversion was abandoned. No employment exists yet. You can resume it.
            </Alert>
          )}
          <Typography variant="body2" sx={{ mb: 1 }}>
            If the response is lost, try again: the same request reconciles to one employment relationship.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              onClick={() => { void complete(); }}
              disabled={action.busy !== null || conversion?.state === 'completed'}
            >
              {conversion?.state === 'abandoned' ? 'Resume conversion' : 'Create employment'}
            </Button>
            <Button
              color="warning"
              onClick={() => { void abandon(); }}
              disabled={action.busy !== null || conversion?.state === 'completed' || conversion?.state === 'abandoned'}
            >
              Abandon
            </Button>
          </Box>
        </Paper>
      )}

      {conversion?.state === 'completed' && (
        <Paper sx={{ p: 2 }} aria-label="Confirm no access granted">
          <Typography component="h2" variant="h6" sx={{ mb: 1 }}>3. Confirm no access granted</Typography>
          <Alert severity="success" role="status" sx={{ mb: 1 }}>
            One employment relationship exists for this offer{conversion.employment_id ? ` (${conversion.employment_id})` : ''}.
          </Alert>
          <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '12rem 4rem', gap: 0.5, m: 0 }}>
            {(Object.keys(SIDE_EFFECT_LABELS) as Array<keyof ConversionResult['side_effects']>).map((key) => (
              <Box key={key} sx={{ display: 'contents' }}>
                <Box component="dt">{SIDE_EFFECT_LABELS[key]}</Box>
                <Box component="dd" sx={{ m: 0 }} data-testid={`side-effect-${key}`}>{conversion.side_effects[key]}</Box>
              </Box>
            ))}
          </Box>
          {Object.values(conversion.side_effects).some((count) => count !== 0) ? (
            <Alert severity="error" sx={{ mt: 1 }}>
              The backend reported a side effect. Stop and contact support before continuing.
            </Alert>
          ) : (
            <Typography sx={{ mt: 1 }}>
              No access, payee or role was granted. Grant access separately through the access workflow.
            </Typography>
          )}
        </Paper>
      )}
    </Box>
  );
}

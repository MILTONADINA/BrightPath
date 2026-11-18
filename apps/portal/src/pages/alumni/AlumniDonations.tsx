/**
 * Alumni Contributions (feature 44, BPB-ALUMNI-CONTRIBUTION-MODEL).
 *
 * Replaces the legacy free-typed donation table and its totals. Money, goods
 * and service are three separate lifecycles (US-44.1): money counts only from
 * an exact finance settlement (US-44.3), goods only once accepted under an
 * approved valuation policy with evidenced custody (US-44.4), and service only
 * with evidence. An offer is never shown as money, custody or completion, and
 * this page shows no cross-family or cross-currency total. The donation
 * report with its completeness line is a separate report page (spec IA).
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import { ContributionFamilyTabs } from './contributions/ContributionFamilyTabs';
// Feature 48 FR-005/FR-006: capability-gated restricted-fund allocation entry.
import AllocateFundEntry from './fund-allocation/AllocateFundEntry';

export default function AlumniDonations() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Alumni Contributions"
        description="Money, goods and service from alumni, each tracked on its own"
      />
      <Typography variant="body2" color="text.secondary">
        Money is counted only from a finance settlement. Goods count once accepted and received into custody;
        service counts once completed with evidence. An offer alone is never counted.
      </Typography>
      <AllocateFundEntry />
      <ContributionFamilyTabs />
    </Box>
  );
}

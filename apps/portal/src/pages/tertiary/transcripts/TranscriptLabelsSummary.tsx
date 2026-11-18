/**
 * FR-014 / US-90.8: renders scope and authenticity as independent labels, the exact as-of
 * boundary, and every pending, appealed and deliberately omitted result. The issuer seal
 * appears only for an official view the server issued; an unofficial view never shows one,
 * whatever its completeness.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import VerifiedIcon from '@mui/icons-material/Verified';
import { TranscriptTypeChips } from './TranscriptTypeChips';
import { bannerText, formatAsOf, showsSeal, type TranscriptLabelView } from './transcript-labels';

interface Props {
  view: TranscriptLabelView;
}

function MarkerList({ title, items, testId }: { title: string; items: string[]; testId: string }) {
  if (items.length === 0) return null;
  return (
    <Box data-testid={testId}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 3 }}>
        {items.map((code) => (
          <li key={code}>
            <Typography variant="body2">{code}</Typography>
          </li>
        ))}
      </Box>
    </Box>
  );
}

export function TranscriptLabelsSummary({ view }: Props) {
  const sealed = showsSeal(view);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }} data-testid="transcript-labels-summary">
      <TranscriptTypeChips scope={view.scope} authenticity={view.authenticity} />
      <Alert severity={view.authenticity === 'official' ? 'success' : 'info'} role="status">
        {bannerText(view)}
      </Alert>
      {view.scope === 'interim' && (
        <Typography variant="body2" data-testid="transcript-as-of">
          {view.as_of ? `As of ${formatAsOf(view.as_of)}` : 'As-of boundary not stated by the source'}
        </Typography>
      )}
      <MarkerList title="Pending results" items={view.pending_results} testId="transcript-pending" />
      <MarkerList title="Results under appeal" items={view.appealed_results} testId="transcript-appealed" />
      <MarkerList
        title="Deliberately omitted results"
        items={view.omitted_results}
        testId="transcript-omitted"
      />
      {sealed && view.issuance && (
        <Box
          data-testid="transcript-issuer-seal"
          sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'success.main' }}
        >
          <VerifiedIcon fontSize="small" aria-hidden />
          <Typography variant="body2">
            Issuer seal: {view.issuance.issuer_id}, key v{view.issuance.key_version}. Verify the exact bytes
            with the issuer before relying on it.
          </Typography>
        </Box>
      )}
    </Box>
  );
}

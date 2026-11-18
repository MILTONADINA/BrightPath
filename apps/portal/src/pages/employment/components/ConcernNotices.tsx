/**
 * Plain-language confidentiality limits and retaliation-protection notice
 * (feature-16 FR-010, FR-016; Screen Requirements "Report a concern").
 * Statements mirror what the backend actually guarantees: submission creates no
 * finding, sanction or external report; ordinary supervisors see only the
 * permitted minimum; urgent escalation is a separate human step.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ConcernKind } from '../employmentApi';

export function ConfidentialityNotice({ kind }: { kind: ConcernKind | null }) {
  return (
    <Box component="section" aria-labelledby="confidentiality-title" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography id="confidentiality-title" component="h2" variant="h6">
        Who can see this
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <li>Only the restricted reviewer for this kind of concern can read what you send.</li>
        <li>Your supervisor can see at most that a case exists, the date it was received and its status. They cannot see what it is about or who sent it.</li>
        <li>Sending this does not decide anything about anyone. It does not create a finding, a sanction or a report to anyone outside the school.</li>
        {kind === 'safeguarding' && (
          <li>
            If a child or another person may be at risk, an authorised person may escalate the report. Escalation is a separate human
            step; nothing is sent to an outside authority automatically.
          </li>
        )}
        <li>Confidentiality has limits: people who must act on the concern under the school&apos;s policy or the law may be told what they need to know.</li>
      </Box>
    </Box>
  );
}

export function RetaliationNotice() {
  return (
    <Alert severity="info" role="note" aria-labelledby="retaliation-title">
      <AlertTitle id="retaliation-title">You are protected from retaliation</AlertTitle>
      Raising a concern must not lead to unfair treatment. If you experience retaliation, you can report it as a new concern on this page.
    </Alert>
  );
}

export const KIND_HELP: Record<ConcernKind, { title: string; body: string }> = {
  complaint: {
    title: 'Workplace complaint',
    body: 'A concern about how you have been treated at work, or about workplace conduct.',
  },
  safeguarding: {
    title: 'Safeguarding report',
    body: 'A concern that a child or another person may be at risk of harm. This is kept separate from workplace complaints.',
  },
};

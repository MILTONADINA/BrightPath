import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import type { ConsentLearnerAnswers } from '@/lib/api/consents/class-check';

export function ClassConsentResults({ rows, purposes }: { rows: ConsentLearnerAnswers[]; purposes: string[] }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Consent answers">
        <TableHead>
          <TableRow>
            <TableCell>Learner</TableCell>
            {purposes.map((purpose) => (
              <TableCell key={purpose}>{purpose}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.student_id}>
              <TableCell component="th" scope="row">
                {row.full_name} ({row.admission_number})
              </TableCell>
              {purposes.map((purpose) => (
                <TableCell key={purpose}>
                  {row.answers.find((a) => a.purpose === purpose)?.consented ? 'Yes' : 'No'}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

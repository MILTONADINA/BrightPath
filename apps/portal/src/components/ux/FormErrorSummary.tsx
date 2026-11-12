/**
 * Feature 40 FR-009 / FR-011: an error summary that names the next action in
 * plain words and lists any server-named field the form does not render.
 * It never echoes a submitted value or the raw server message.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import type { UxFormErrorView } from './ux-form-errors';

export interface FormErrorSummaryProps {
  view: Pick<UxFormErrorView, 'summary' | 'otherFields'> | null;
  /** Optional readable names for server paths. */
  fieldLabels?: Readonly<Record<string, string>>;
}

export function FormErrorSummary({ view, fieldLabels = {} }: FormErrorSummaryProps) {
  if (!view) return null;
  return (
    <Alert severity="error" role="alert" data-ux-form-error>
      {view.summary}
      {view.otherFields.length > 0 ? (
        <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5 }}>
          {view.otherFields.map((path) => (
            <li key={path}>{fieldLabels[path] ?? path}</li>
          ))}
        </Box>
      ) : null}
    </Alert>
  );
}

export default FormErrorSummary;

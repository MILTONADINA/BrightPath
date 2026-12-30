import { Alert, AlertTitle } from '@mui/material';
import { describeRefusal } from './describe-refusal';

export function RefusalNotice({ error }: { error: unknown }) {
  const { title, text } = describeRefusal(error);
  return (
    <Alert severity="warning" role="alert" sx={{ my: 1 }}>
      <AlertTitle>{title}</AlertTitle>
      {text}
    </Alert>
  );
}

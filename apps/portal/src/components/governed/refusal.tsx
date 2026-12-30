import { Alert, AlertTitle } from '@mui/material';
import { errorCode } from '@/lib/api/comm-safety';

/** Turns a typed refusal into text; the server's code decides, never a role. */
export function describeRefusal(error: unknown): { title: string; text: string } {
  const code = errorCode(error);
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  const suffix = code ? ` (${code})` : '';
  if (code && /SELF|INDEPENDENT/.test(code)) {
    return { title: 'A second person must decide', text: `You cannot approve your own draft or request.${suffix}` };
  }
  if (code && /APPROVER/.test(code)) {
    return {
      title: 'Invite and name an approver',
      text: `No named approver can take this decision yet. Invite a person and name them as an approver.${suffix}`,
    };
  }
  if (status === 401 || status === 403) {
    return { title: 'Refused', text: `This action is not granted to you.${suffix}` };
  }
  if (status === undefined) {
    return { title: 'No answer', text: 'The server did not answer. Reload before trying again.' };
  }
  return { title: 'Not completed', text: `The request was not completed.${suffix}` };
}

export function RefusalNotice({ error }: { error: unknown }) {
  const { title, text } = describeRefusal(error);
  return (
    <Alert severity="warning" sx={{ my: 1 }}>
      <AlertTitle>{title}</AlertTitle>
      {text}
    </Alert>
  );
}

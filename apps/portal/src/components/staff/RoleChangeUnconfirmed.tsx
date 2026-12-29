import Alert from '@mui/material/Alert';

/** INV-VERIFY-191 notice for a role change whose outcome is unknown. */
export function RoleChangeUnconfirmed({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <Alert severity="warning">
      We could not confirm whether the roles were changed. They may have been saved. Check the
      current roles before saving again.
    </Alert>
  );
}

/**
 * PG-90-2: there is no published source for department mean scores, so the panel
 * says so. It shows no sample figures, which would read as the school's results.
 */
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";

export function HODDashboard() {
  return (
    <Alert severity="info">
      <AlertTitle>Department mean scores are not available</AlertTitle>
      This system does not compute department or class mean scores.
    </Alert>
  );
}

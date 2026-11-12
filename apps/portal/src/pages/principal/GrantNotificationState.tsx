/**
 * Grant notification state (FEATURE-30 FR-012). Grant status and notification
 * delivery are shown as two separate facts: a failed delivery never hides an
 * active grant, and a sent notification is never shown as acceptance.
 */
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { backendApi } from "@/lib/api/backendApi";
import { type GrantDeliveriesResponse } from "./accessCapabilities";

const DELIVERY_TEXT: Record<string, string> = {
  PENDING: "Sending",
  SENT: "Sent (not proof the person accepted or used the access)",
  FAILED: "Delivery failed",
};

export function GrantNotificationStateView({ data }: { data: GrantDeliveriesResponse }) {
  const active = data.grant_status === "ACTIVE";
  const anyFailed = data.deliveries.some((d) => d.state === "FAILED");
  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="subtitle2" component="h2">Grant</Typography>
        <Chip
          label={active ? "Grant active" : `Grant ${data.grant_status.toLowerCase()}`}
          color={active ? "success" : "default"}
          aria-label={`Grant status: ${data.grant_status}`}
        />
      </Box>
      {anyFailed && active && (
        <Alert severity="warning">
          The notification could not be delivered. The grant is still active; you can tell the person another way.
        </Alert>
      )}
      <Box>
        <Typography variant="subtitle2" component="h2">Notification delivery</Typography>
        {data.deliveries.length === 0 ? (
          <Typography variant="body2">No notification has been attempted.</Typography>
        ) : (
          <Table size="small" aria-label="Notification deliveries">
            <TableHead>
              <TableRow>
                <TableCell>Channel</TableCell>
                <TableCell>State</TableCell>
                <TableCell>Attempted</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.deliveries.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{d.channel}</TableCell>
                  <TableCell>
                    {DELIVERY_TEXT[d.state] ?? d.state}
                    {d.failure_code ? ` (${d.failure_code})` : ""}
                  </TableCell>
                  <TableCell>{d.attempted_at ? new Date(d.attempted_at).toLocaleString() : "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Box>
    </Stack>
  );
}

export default function GrantNotificationState() {
  const { grantId } = useParams<{ grantId: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ["access-grant-deliveries", grantId],
    enabled: Boolean(grantId),
    queryFn: async () =>
      (await backendApi.get<GrantDeliveriesResponse>(`/access/grants/${grantId}/deliveries`)).data,
  });
  if (isLoading) return <Skeleton variant="rectangular" height={160} aria-label="Loading" />;
  if (error || !data) {
    return <Alert severity="error">This grant is not available to you.</Alert>;
  }
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>Access grant notification</Typography>
      <GrantNotificationStateView data={data} />
    </Box>
  );
}

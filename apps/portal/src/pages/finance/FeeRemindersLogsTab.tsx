import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";

interface ReminderLog {
  id: string;
  sent_at: string;
  recipient_contact: string;
  channel: string;
  status: string;
  rule_name?: string;
}

interface FeeRemindersLogsTabProps {
  logs?: ReminderLog[];
}

export function FeeRemindersLogsTab({ logs }: FeeRemindersLogsTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Send History</CardTitle>
        <CardDescription>Recent reminder delivery log</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sent</TableHead>
              <TableHead>Recipient</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Rule</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs?.map((log) => (
              <TableRow key={log.id}>
                <TableCell>{format(new Date(log.sent_at), "MMM d, h:mm a")}</TableCell>
                <TableCell>{log.recipient_contact}</TableCell>
                <TableCell sx={{ textTransform: 'capitalize' }}>{log.channel}</TableCell>
                <TableCell>
                  <Badge variant={log.status === "delivered" ? "default" : log.status === "failed" ? "destructive" : "secondary"}>
                    {log.status}
                  </Badge>
                </TableCell>
                <TableCell>{log.rule_name || "-"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

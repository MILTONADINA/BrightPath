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
import type { FeeReminderLog } from "@/lib/api/financial";

interface FeeRemindersLogsTabProps {
  logs?: FeeReminderLog[];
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
              <TableHead>Student</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Rule ID</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs?.map((log) => (
              <TableRow key={log.id}>
                <TableCell>{format(new Date(log.sent_at), "MMM d, h:mm a")}</TableCell>
                <TableCell>{log.student_id}</TableCell>
                <TableCell sx={{ textTransform: 'capitalize' }}>{log.channel}</TableCell>
                <TableCell>
                  <Badge variant={log.status === "delivered" ? "default" : log.status === "failed" ? "destructive" : "secondary"}>
                    {log.status}
                  </Badge>
                </TableCell>
                <TableCell>{log.rule_id}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

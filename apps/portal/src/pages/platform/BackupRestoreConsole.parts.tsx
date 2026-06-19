/**
 * Presentational sub-components for BackupRestoreConsole, extracted verbatim to
 * honour the portal file-size limit. No behaviour change: same MUI markup,
 * props are the values the parent already computed.
 */
import BackupIcon from "@mui/icons-material/Backup";
import DownloadIcon from "@mui/icons-material/Download";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ScheduleIcon from "@mui/icons-material/Schedule";
import CloudDoneIcon from "@mui/icons-material/CloudDone";
import { IconButton, Tooltip } from "@mui/material";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow, format } from "date-fns";

export interface BackupRecord {
  id: string;
  created_at: string;
  size_mb: number;
  type: "manual";
  status: "completed";
  retention_days: number;
  storage_location: string;
  total_records: number;
}

export function BackupStatsGrid({
  count,
  totalSize,
  lastBackup,
}: {
  count: number;
  totalSize: number;
  lastBackup: BackupRecord | undefined;
}) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Backups</CardTitle>
          <BackupIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{count}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Size</CardTitle>
          <CloudDoneIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{(totalSize / 1024).toFixed(1)} GB</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Last Backup</CardTitle>
          <ScheduleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {lastBackup ? formatDistanceToNow(new Date(lastBackup.created_at), { addSuffix: true }) : "Never"}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: lastBackup ? 'success.main' : 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: lastBackup ? 'green.600' : 'text.secondary' }}>
            {lastBackup ? "Healthy" : "No backups"}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

export function BackupHistoryTable({
  backups,
  onExport,
  busy,
}: {
  backups: BackupRecord[];
  onExport: () => void;
  busy: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Backup History</CardTitle>
        <CardDescription>Manual exports taken from this console</CardDescription>
      </CardHeader>
      <CardContent>
        {backups.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <BackupIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.3 }} />
            <Box component="p">No backups yet</Box>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>Create a backup to export this tenant's data.</Box>
          </Box>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Records</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {backups.map((backup) => (
                <TableRow key={backup.id}>
                  <TableCell>
                    <div>
                      <Box sx={{ fontWeight: 500 }}>
                        {format(new Date(backup.created_at), "MMM d, yyyy")}
                      </Box>
                      <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {format(new Date(backup.created_at), "h:mm a")}
                      </Box>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="default">{backup.type}</Badge>
                  </TableCell>
                  <TableCell>{backup.total_records.toLocaleString()}</TableCell>
                  <TableCell>{backup.size_mb} MB</TableCell>
                  <TableCell>
                    <Badge variant="default">{backup.status}</Badge>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Tooltip title="Export a fresh snapshot">
                      <span>
                        <IconButton
                          aria-label="Export snapshot"
                          size="small"
                          onClick={onExport}
                          disabled={busy}
                        >
                          <DownloadIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

import CircularProgress from "@mui/material/CircularProgress";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow, format } from "date-fns";
import Box from "@mui/material/Box";

interface ScheduledJob {
  id: string;
  name: string;
  description: string;
  cron: string;
  // R57: the scheduled_jobs table columns are next_run / last_run (NOT
  // next_run_at / last_run_at) — reading the *_at names yielded undefined and
  // format(new Date(undefined)) crashed the table on any row.
  next_run?: string | null;
  last_run?: string | null;
  last_status?: "success" | "failed" | "running";
  last_duration_ms?: number;
  is_enabled: boolean;
  category: "billing" | "reports" | "cleanup" | "notifications" | "sync";
}

interface ScheduledJobsTableProps {
  jobs?: ScheduledJob[];
  runningJob: string | null;
  onRunNow: (job: ScheduledJob) => void;
  onToggle: (jobId: string) => void;
  getCategoryColor: (category: string) => "default" | "secondary" | "destructive" | "outline" | "success" | "warning";
}

export function ScheduledJobsTable({ jobs, runningJob, onRunNow, onToggle, getCategoryColor }: ScheduledJobsTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Background Jobs</CardTitle>
        <CardDescription>Automated tasks and their schedules</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Schedule</TableHead>
              <TableHead>Next Run</TableHead>
              <TableHead>Last Run</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs?.map((job) => (
              <TableRow key={job.id}>
                <TableCell>
                  <div>
                    <Box sx={{ fontWeight: 500 }}>{job.name}</Box>
                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{job.description}</Box>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={getCategoryColor(job.category)}>
                    {job.category}
                  </Badge>
                </TableCell>
                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{job.cron}</TableCell>
                <TableCell sx={{ fontSize: '0.875rem' }}>
                  {job.next_run ? format(new Date(job.next_run), "MMM d, h:mm a") : "—"}
                </TableCell>
                <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {job.last_run
                    ? formatDistanceToNow(new Date(job.last_run), { addSuffix: true })
                    : "Never"}
                </TableCell>
                <TableCell>
                  {runningJob === job.id ? (
                    <Badge variant="secondary" sx={{ gap: 0.5 }}>
                      <CircularProgress sx={{ height: 12, width: 12 }} /> Running
                    </Badge>
                  ) : (
                    <Badge
                      variant={
                        job.last_status === "success" ? "default" :
                        job.last_status === "failed" ? "destructive" : "secondary"
                      }
                    >
                      {job.last_status || "pending"}
                    </Badge>
                  )}
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Tooltip title="Run Job Now">
                      <span>
                        <IconButton
                          size="small"
                          onClick={() => onRunNow(job)}
                          disabled={runningJob !== null || !job.is_enabled}
                          aria-label={`Run ${job.name} now`}
                        >
                          <PlayArrowIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title={job.is_enabled ? "Disable Job" : "Enable Job"}>
                      <IconButton
                        size="small"
                        onClick={() => onToggle(job.id)}
                        color={job.is_enabled ? "default" : "primary"}
                        aria-label={job.is_enabled ? `Disable ${job.name}` : `Enable ${job.name}`}
                      >
                        {job.is_enabled ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
                      </IconButton>
                    </Tooltip>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

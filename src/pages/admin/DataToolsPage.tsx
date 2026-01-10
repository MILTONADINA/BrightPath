/**
 * Data Tools Page
 * Import data and run health checks
 */

import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { ErrorState } from "@/components/shared/ErrorState";
import HealthAndSafetyIcon from "@mui/icons-material/HealthAndSafety";
import HistoryIcon from "@mui/icons-material/History";
import CircularProgress from "@mui/material/CircularProgress";
import HealthAndSafetyIcon from "@mui/icons-material/HealthAndSafety";
import HistoryIcon from "@mui/icons-material/History";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useImportHistory, useDataHealthChecks } from "@/hooks/useDataTools";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface ImportRecord { id: string; import_type?: string; file_name?: string; records_total?: number; records_success?: number; records_failed?: number; created_at?: string; status?: string }
interface HealthCheck { id: string; check_name?: string; status?: string; message?: string; severity?: string }

export default function DataToolsPage() {
  const { t } = useTranslation('pages');
  const failedChecks = typedChecks.filter(c => c.status === "failed" || c.status === "error");

  const statusColors: Record<string, string> = { passed: "bg-green-100 text-green-800", ok: "bg-green-100 text-green-800", warning: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800", error: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Data Tools" description="Import data and run health checks" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Imports</CardTitle>
            <CloudUploadIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedHistory.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Health Checks</CardTitle>
            <HealthAndSafetyIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedChecks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Passed</CardTitle>
            <HealthAndSafetyIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{passedChecks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Issues</CardTitle>
            <HealthAndSafetyIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{failedChecks.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Health Checks</CardTitle><CardDescription>{typedChecks.length} checks</CardDescription></CardHeader>
        <CardContent>
          {typedChecks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Check</TableHead><TableHead>Message</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedChecks.map((c, i) => (
                  <TableRow key={c.id || i}>
                    <TableCell className="font-medium">{c.check_name || "-"}</TableCell>
                    <TableCell className="text-muted-foreground">{c.message || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[c.status || ""] || ""}>{c.status || "-"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-8 text-muted-foreground"><p>No health checks</p></div>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Import History</CardTitle><CardDescription>{typedHistory.length} imports</CardDescription></CardHeader>
        <CardContent>
          {typedHistory.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>File</TableHead><TableHead className="text-right">Records</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedHistory.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.created_at ? format(new Date(r.created_at), "MMM d, h:mm a") : "-"}</TableCell>
                    <TableCell className="capitalize">{r.import_type || "-"}</TableCell>
                    <TableCell className="max-w-[150px] truncate">{r.file_name || "-"}</TableCell>
                    <TableCell className="text-right">{r.records_success}/{r.records_total} <span className="text-red-600">{r.records_failed ? `(${r.records_failed} failed)` : ""}</span></TableCell>
                    <TableCell className="text-center"><Badge className={r.status === "completed" ? "bg-green-100 text-green-800" : ""}>{r.status || "-"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-8 text-muted-foreground"><HistoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No import history</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
